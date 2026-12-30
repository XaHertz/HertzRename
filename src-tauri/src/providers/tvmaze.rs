use crate::models::{Episode, ProviderId, SeriesDetails, SeriesSummary};
use crate::providers::{format_reqwest_error, HttpProviders};
use regex::Regex;
use serde::Deserialize;
use std::sync::OnceLock;

const BASE: &str = "https://api.tvmaze.com";

#[derive(Deserialize)]
struct SearchItem {
    show: TvMazeShow,
}

#[derive(Deserialize)]
struct TvMazeShow {
    id: u64,
    name: String,
    #[serde(rename = "type")]
    media_type: Option<String>,
    status: Option<String>,
    premiered: Option<String>,
    summary: Option<String>,
    image: Option<TvMazeImage>,
}

#[derive(Deserialize)]
struct TvMazeImage {
    medium: Option<String>,
    original: Option<String>,
}

#[derive(Deserialize)]
struct TvMazeEpisode {
    name: Option<String>,
    season: Option<u32>,
    number: Option<u32>,
    airdate: Option<String>,
    #[serde(rename = "type")]
    ep_type: Option<String>,
}

fn strip_html(input: &str) -> String {
    static RE_TAG: OnceLock<Regex> = OnceLock::new();
    let re = RE_TAG.get_or_init(|| Regex::new(r"<[^>]+>").expect("tag regex"));
    re.replace_all(input, "").to_string()
}

fn map_summary(s: TvMazeShow) -> SeriesSummary {
    let year = s.premiered.map(|p| p.chars().take(4).collect());
    SeriesSummary {
        provider: ProviderId::Tvmaze,
        id: s.id.to_string(),
        title: s.name.clone(),
        title_english: Some(s.name),
        title_romaji: None,
        year,
        media_type: s.media_type,
        episode_count: None,
        poster_url: s.image.and_then(|i| i.medium.or(i.original)),
        status: s.status,
        overview: s.summary.as_deref().map(strip_html),
    }
}

pub async fn search(providers: &HttpProviders, query: &str) -> Result<Vec<SeriesSummary>, String> {
    let url = format!("{BASE}/search/shows?q={}", urlencoding::encode(query));
    let resp = providers
        .client
        .get(&url)
        .send()
        .await
        .map_err(|e| format_reqwest_error("TVmaze", e))?;
    if !resp.status().is_success() {
        return Err(format!("TVmaze returned HTTP {}", resp.status()));
    }
    let items: Vec<SearchItem> = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse TVmaze response: {e}"))?;
    Ok(items.into_iter().map(|i| map_summary(i.show)).collect())
}

pub async fn get_series_details(
    providers: &HttpProviders,
    series_id: &str,
) -> Result<SeriesDetails, String> {
    let show_url = format!("{BASE}/shows/{series_id}");
    let ep_url = format!("{BASE}/shows/{series_id}/episodes?specials=1");

    let (show_res, ep_res) = tokio::join!(
        providers.client.get(&show_url).send(),
        providers.client.get(&ep_url).send(),
    );

    let show_resp = show_res.map_err(|e| format_reqwest_error("TVmaze", e))?;
    if !show_resp.status().is_success() {
        return Err(format!("TVmaze returned HTTP {}", show_resp.status()));
    }
    let show: TvMazeShow = show_resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse TVmaze show: {e}"))?;

    let ep_resp = ep_res.map_err(|e| format_reqwest_error("TVmaze", e))?;
    if !ep_resp.status().is_success() {
        return Err(format!("TVmaze episodes returned HTTP {}", ep_resp.status()));
    }
    let raw_eps: Vec<TvMazeEpisode> = ep_resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse TVmaze episodes: {e}"))?;

    let mut special_counter = 0u32;
    let episodes: Vec<Episode> = raw_eps
        .into_iter()
        .map(|ep| {
            let is_special = ep
                .ep_type
                .as_deref()
                .map(|t| t != "regular")
                .unwrap_or(false)
                || ep.number.is_none();
            let season = if is_special { 0 } else { ep.season.unwrap_or(1) };
            let number = if let Some(n) = ep.number {
                n
            } else {
                special_counter += 1;
                special_counter
            };
            let title = ep
                .name
                .filter(|n| !n.trim().is_empty())
                .unwrap_or_else(|| format!("Episode {number}"));
            Episode {
                season,
                number,
                title: title.clone(),
                title_english: Some(title),
                title_romaji: None,
                air_date: ep.airdate,
                is_special,
                is_filler: false,
                is_recap: false,
            }
        })
        .collect();

    let mut series = map_summary(show);
    series.episode_count = Some(episodes.iter().filter(|e| !e.is_special).count() as u32);
    Ok(SeriesDetails { series, episodes })
}
