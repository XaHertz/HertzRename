use crate::models::{Episode, ProviderId, SeriesDetails, SeriesSummary};
use crate::providers::{format_reqwest_error, pick_non_empty, HttpProviders};
use reqwest::StatusCode;
use serde::Deserialize;
use std::time::Duration;

const BASE: &str = "https://api.jikan.moe/v4";
const MAX_EPISODE_PAGES: u32 = 12; // Up to 1,200 episodes safeguard

#[derive(Deserialize)]
struct SearchResponse {
    data: Vec<JikanAnime>,
}

#[derive(Deserialize)]
struct SingleResponse {
    data: JikanAnime,
}

#[derive(Deserialize)]
struct JikanAnime {
    mal_id: u64,
    title: Option<String>,
    title_english: Option<String>,
    #[serde(rename = "type")]
    media_type: Option<String>,
    episodes: Option<u32>,
    year: Option<u32>,
    status: Option<String>,
    synopsis: Option<String>,
    aired: Option<JikanAired>,
    images: Option<JikanImages>,
}

#[derive(Deserialize)]
struct JikanAired {
    from: Option<String>,
}

#[derive(Deserialize)]
struct JikanImages {
    jpg: Option<JikanImageUrls>,
}

#[derive(Deserialize)]
struct JikanImageUrls {
    image_url: Option<String>,
    small_image_url: Option<String>,
}

#[derive(Deserialize)]
struct EpisodesResponse {
    data: Vec<JikanEpisode>,
    pagination: JikanPagination,
}

#[derive(Deserialize)]
struct JikanPagination {
    has_next_page: bool,
}

#[derive(Deserialize)]
struct JikanEpisode {
    mal_id: u32,
    title: Option<String>,
    title_romanji: Option<String>,
    aired: Option<String>,
    filler: Option<bool>,
    recap: Option<bool>,
}

fn map_summary(a: JikanAnime) -> SeriesSummary {
    let year = a
        .year
        .map(|y| y.to_string())
        .or_else(|| a.aired.and_then(|air| air.from).map(|f| f.chars().take(4).collect()));
    let romaji = a.title.clone();
    let english = a.title_english.clone();
    let primary = pick_non_empty(&[english.as_deref(), romaji.as_deref()], "Untitled");
    let poster_url = a.images.and_then(|i| i.jpg).and_then(|j| j.image_url.or(j.small_image_url));

    SeriesSummary {
        provider: ProviderId::Jikan,
        id: a.mal_id.to_string(),
        title: primary,
        title_english: english,
        title_romaji: romaji,
        year,
        media_type: a.media_type,
        episode_count: a.episodes,
        poster_url,
        status: a.status,
        overview: a.synopsis,
    }
}

async fn get_with_retry<T: for<'de> Deserialize<'de>>(
    providers: &HttpProviders,
    url: &str,
) -> Result<T, String> {
    for attempt in 0..3 {
        providers.throttle_jikan().await;
        let resp = providers
            .client
            .get(url)
            .send()
            .await
            .map_err(|e| format_reqwest_error("Jikan", e))?;

        if resp.status() == StatusCode::TOO_MANY_REQUESTS && attempt < 2 {
            tokio::time::sleep(Duration::from_millis(900 * (attempt + 1) as u64)).await;
            continue;
        }
        if !resp.status().is_success() {
            return Err(format!("Jikan returned HTTP {}", resp.status()));
        }
        return resp
            .json::<T>()
            .await
            .map_err(|e| format!("Failed to parse Jikan response: {e}"));
    }
    Err("Jikan rate limit exceeded. Please wait a moment and try again.".to_string())
}

pub async fn search(providers: &HttpProviders, query: &str) -> Result<Vec<SeriesSummary>, String> {
    let url = format!("{BASE}/anime?q={}&limit=15", urlencoding::encode(query));
    let parsed: SearchResponse = get_with_retry(providers, &url).await?;
    Ok(parsed.data.into_iter().map(map_summary).collect())
}

pub async fn get_series_details(
    providers: &HttpProviders,
    series_id: &str,
) -> Result<SeriesDetails, String> {
    let info_url = format!("{BASE}/anime/{series_id}");
    let info: SingleResponse = get_with_retry(providers, &info_url).await?;
    let series = map_summary(info.data);

    let mut episodes = Vec::new();
    let mut page = 1u32;
    while page <= MAX_EPISODE_PAGES {
        let ep_url = format!("{BASE}/anime/{series_id}/episodes?page={page}");
        let res: EpisodesResponse = get_with_retry(providers, &ep_url).await?;
        for ep in res.data {
            let eng = ep.title.clone();
            let rom = ep.title_romanji.clone();
            let title = pick_non_empty(
                &[eng.as_deref(), rom.as_deref()],
                &format!("Episode {}", ep.mal_id),
            );
            let air_date = ep.aired.map(|d| d.chars().take(10).collect());
            episodes.push(Episode {
                season: 1,
                number: ep.mal_id,
                title,
                title_english: eng,
                title_romaji: rom,
                air_date,
                is_special: false,
                is_filler: ep.filler.unwrap_or(false),
                is_recap: ep.recap.unwrap_or(false),
            });
        }
        if !res.pagination.has_next_page {
            break;
        }
        page += 1;
    }

    Ok(SeriesDetails { series, episodes })
}
