pub mod anilist;
pub mod anizip;
pub mod jikan;
pub mod kitsu;
pub mod tmdb;
pub mod tvmaze;

use crate::models::{AppSettings, ProviderId, SeriesDetails, SeriesSummary};
use reqwest::Client;
use std::time::{Duration, Instant};
use tokio::sync::Mutex;

pub struct HttpProviders {
    pub client: Client,
    jikan_last_req: Mutex<Instant>,
}

impl HttpProviders {
    pub fn new() -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(12))
            .connect_timeout(Duration::from_secs(8))
            .user_agent("HertzRename/0.1.0 (Desktop App)")
            .build()
            .expect("failed to construct HTTP client");
        Self {
            client,
            jikan_last_req: Mutex::new(Instant::now() - Duration::from_secs(2)),
        }
    }

    pub async fn throttle_jikan(&self) {
        let mut last = self.jikan_last_req.lock().await;
        let min_gap = Duration::from_millis(400);
        let elapsed = last.elapsed();
        if elapsed < min_gap {
            tokio::time::sleep(min_gap - elapsed).await;
        }
        *last = Instant::now();
    }

    pub async fn search(
        &self,
        provider: ProviderId,
        query: &str,
        settings: &AppSettings,
    ) -> Result<Vec<SeriesSummary>, String> {
        let trimmed = query.trim();
        if trimmed.is_empty() {
            return Ok(Vec::new());
        }
        match provider {
            ProviderId::Jikan => jikan::search(self, trimmed).await,
            ProviderId::Kitsu => kitsu::search(self, trimmed).await,
            ProviderId::Anilist => anilist::search(self, trimmed).await,
            ProviderId::Tvmaze => tvmaze::search(self, trimmed).await,
            ProviderId::Tmdb => tmdb::search(self, trimmed, &settings.tmdb_api_key).await,
        }
    }

    pub async fn get_series_details(
        &self,
        provider: ProviderId,
        series_id: &str,
        settings: &AppSettings,
    ) -> Result<SeriesDetails, String> {
        match provider {
            ProviderId::Jikan => jikan::get_series_details(self, series_id).await,
            ProviderId::Kitsu => kitsu::get_series_details(self, series_id).await,
            ProviderId::Anilist => anilist::get_series_details(self, series_id).await,
            ProviderId::Tvmaze => tvmaze::get_series_details(self, series_id).await,
            ProviderId::Tmdb => tmdb::get_series_details(self, series_id, &settings.tmdb_api_key).await,
        }
    }
}

pub fn pick_non_empty(options: &[Option<&str>], fallback: &str) -> String {
    for opt in options {
        if let Some(s) = opt {
            let t = s.trim();
            if !t.is_empty() {
                return t.to_string();
            }
        }
    }
    fallback.to_string()
}

pub fn format_reqwest_error(provider: &str, err: reqwest::Error) -> String {
    if err.is_timeout() {
        format!("{provider} timed out. Please try again.")
    } else if err.is_connect() {
        format!("Could not connect to {provider}. Check your internet connection.")
    } else {
        format!("{provider} request failed: {err}")
    }
}
