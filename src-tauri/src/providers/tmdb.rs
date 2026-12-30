use crate::models::{Episode, ProviderId, SeriesDetails, SeriesSummary};
use crate::providers::{format_reqwest_error, HttpProviders};
use serde::Deserialize;
use std::sync::Arc;
use tokio::sync::Semaphore;

const BASE: &str = "https://api.themoviedb.org/3";
const IMG_BASE: &str = "https://image.tmdb.org/t/p/w185";

#[derive(Deserialize)]
struct TmdbSearchResponse {
    results: Vec<TmdbShowSummary>,
}

#[derive(Deserialize)]
struct TmdbShowSummary {
    id: u64,
    name: String,
    first_air_date: Option<String>,
    poster_path: Option<String>,
    overview: Option<String>,
}

#[derive(Deserialize)]
struct TmdbShowDetails {
    id: u64,
    name: String,
    first_air_date: Option<String>,
    poster_path: Option<String>,
    overview: Option<String>,
    status: Option<String>,
    number_of_episodes: Option<u32>,
    seasons: Vec<TmdbSeasonStub>,
}

#[derive(Deserialize)]
struct TmdbSeasonStub {
    season_number: u32,
}

#[derive(Deserialize)]
struct TmdbSeasonDetails {
    episodes: Vec<TmdbEpisode>,
}

#[derive(Deserialize)]
struct TmdbEpisode {
    season_number: u32,
    episode_number: u32,
    name: Option<String>,
    air_date: Option<String>,
}

fn require_key(api_key: &str) -> Result<String, String> {
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        return Err("TMDB API key is not set. Add your free TMDB key in Settings.".to_string());
    }
    Ok(trimmed.to_string())
}

pub async fn search(
    providers: &HttpProviders,
    query: &str,
    api_key: &str,
) -> Result<Vec<SeriesSummary>, String> {
    let key = require_key(api_key)?;
    let url = format!(
        "{BASE}/search/tv?api_key={}&query={}&include_adult=false",
        urlencoding::encode(&key),
        urlencoding::encode(query)
    );
    let resp = providers
        .client
        .get(&url)
        .send()
        .await
        .map_err(|e| format_reqwest_error("TMDB", e))?;
    if !resp.status().is_success() {
        return Err(format!("TMDB returned HTTP {} (verify your API key).", resp.status()));
    }
    let parsed: TmdbSearchResponse = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse TMDB search response: {e}"))?;

    Ok(parsed
        .results
        .into_iter()
        .map(|s| SeriesSummary {
            provider: ProviderId::Tmdb,
            id: s.id.to_string(),
            title: s.name.clone(),
            title_english: Some(s.name),
            title_romaji: None,
            year: s.first_air_date.map(|d| d.chars().take(4).collect()),
            media_type: Some("TV".to_string()),
            episode_count: None,
            poster_url: s.poster_path.map(|p| format!("{IMG_BASE}{p}")),
            status: None,
            overview: s.overview,
        })
        .collect())
}

pub async fn get_series_details(
    providers: &HttpProviders,
    series_id: &str,
    api_key: &str,
) -> Result<SeriesDetails, String> {
    let key = require_key(api_key)?;
    let show_url = format!("{BASE}/tv/{series_id}?api_key={}", urlencoding::encode(&key));
    let show_resp = providers
        .client
        .get(&show_url)
        .send()
        .await
        .map_err(|e| format_reqwest_error("TMDB", e))?;
    if !show_resp.status().is_success() {
        return Err(format!("TMDB returned HTTP {}.", show_resp.status()));
    }
    let show: TmdbShowDetails = show_resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse TMDB series details: {e}"))?;

    let sem = Arc::new(Semaphore::new(4));
    let mut handles = Vec::new();
    for season_stub in show.seasons {
        let sn = season_stub.season_number;
        let client = providers.client.clone();
        let key_clone = key.clone();
        let sid = series_id.to_string();
        let permit_sem = sem.clone();

        handles.push(tokio::spawn(async move {
            let _permit = permit_sem.acquire().await.ok()?;
            let url = format!(
                "{BASE}/tv/{sid}/season/{sn}?api_key={}",
                urlencoding::encode(&key_clone)
            );
            let resp = client.get(&url).send().await.ok()?;
            if !resp.status().is_success() {
                return None;
            }
            resp.json::<TmdbSeasonDetails>().await.ok()
        }));
    }

    let mut episodes = Vec::new();
    for handle in handles {
        if let Ok(Some(season_data)) = handle.await {
            for ep in season_data.episodes {
                let title = ep
                    .name
                    .filter(|n| !n.trim().is_empty())
                    .unwrap_or_else(|| format!("Episode {}", ep.episode_number));
                episodes.push(Episode {
                    season: ep.season_number,
                    number: ep.episode_number,
                    title: title.clone(),
                    title_english: Some(title),
                    title_romaji: None,
                    air_date: ep.air_date,
                    is_special: ep.season_number == 0,
                    is_filler: false,
                    is_recap: false,
                });
            }
        }
    }
    episodes.sort_by_key(|e| (if e.season == 0 { u32::MAX } else { e.season }, e.number));

    let series = SeriesSummary {
        provider: ProviderId::Tmdb,
        id: show.id.to_string(),
        title: show.name.clone(),
        title_english: Some(show.name),
        title_romaji: None,
        year: show.first_air_date.map(|d| d.chars().take(4).collect()),
        media_type: Some("TV".to_string()),
        episode_count: show.number_of_episodes,
        poster_url: show.poster_path.map(|p| format!("{IMG_BASE}{p}")),
        status: show.status,
        overview: show.overview,
    };

    Ok(SeriesDetails { series, episodes })
}
