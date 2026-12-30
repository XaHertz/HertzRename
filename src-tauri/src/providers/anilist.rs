use crate::models::{Episode, ProviderId, SeriesDetails, SeriesSummary};
use crate::providers::{anizip, format_reqwest_error, pick_non_empty, HttpProviders};
use regex::Regex;
use serde::Deserialize;
use serde_json::json;
use std::collections::HashMap;
use std::sync::OnceLock;

const ENDPOINT: &str = "https://graphql.anilist.co";

#[derive(Deserialize)]
struct GqlResponse<T> {
    data: T,
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct SearchData {
    page: SearchPage,
}

#[derive(Deserialize)]
struct SearchPage {
    media: Vec<AnilistMedia>,
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct SingleData {
    media: AnilistMedia,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AnilistMedia {
    id: u64,
    title: AnilistTitle,
    format: Option<String>,
    episodes: Option<u32>,
    season_year: Option<u32>,
    status: Option<String>,
    description: Option<String>,
    cover_image: Option<AnilistCover>,
    streaming_episodes: Option<Vec<AnilistStreamingEp>>,
}

#[derive(Deserialize)]
struct AnilistTitle {
    english: Option<String>,
    romaji: Option<String>,
}

#[derive(Deserialize)]
struct AnilistCover {
    medium: Option<String>,
    large: Option<String>,
}

#[derive(Deserialize)]
struct AnilistStreamingEp {
    title: Option<String>,
}

fn strip_html(input: &str) -> String {
    static RE_TAG: OnceLock<Regex> = OnceLock::new();
    let re = RE_TAG.get_or_init(|| Regex::new(r"<[^>]+>").expect("tag regex"));
    re.replace_all(input, "").to_string()
}

fn parse_streaming_ep(raw: &str) -> Option<(u32, String)> {
    // Typical AniList format: "Episode 1 - To You, in 2000 Years"
    static RE_EP: OnceLock<Regex> = OnceLock::new();
    let re = RE_EP.get_or_init(|| {
        Regex::new(r"(?i)^Episode\s+(\d+)\s*[-–:]\s*(.+)$").expect("anilist ep regex")
    });
    if let Some(c) = re.captures(raw.trim()) {
        let num = c[1].parse::<u32>().ok()?;
        let title = c[2].trim().to_string();
        return Some((num, title));
    }
    None
}

fn map_summary(m: &AnilistMedia) -> SeriesSummary {
    let english = m.title.english.clone();
    let romaji = m.title.romaji.clone();
    let primary = pick_non_empty(&[english.as_deref(), romaji.as_deref()], "Untitled");

    SeriesSummary {
        provider: ProviderId::Anilist,
        id: m.id.to_string(),
        title: primary,
        title_english: english,
        title_romaji: romaji,
        year: m.season_year.map(|y| y.to_string()),
        media_type: m.format.clone(),
        episode_count: m.episodes,
        poster_url: m
            .cover_image
            .as_ref()
            .and_then(|c| c.medium.clone().or_else(|| c.large.clone())),
        status: m.status.clone(),
        overview: m.description.as_deref().map(strip_html),
    }
}

pub async fn search(providers: &HttpProviders, query: &str) -> Result<Vec<SeriesSummary>, String> {
    let gql = r#"
    query ($search: String) {
      Page(page: 1, perPage: 15) {
        media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
          id
          title { english romaji }
          format
          episodes
          seasonYear
          status
          description(asHtml: false)
          coverImage { medium large }
        }
      }
    }"#;

    let resp = providers
        .client
        .post(ENDPOINT)
        .json(&json!({ "query": gql, "variables": { "search": query } }))
        .send()
        .await
        .map_err(|e| format_reqwest_error("AniList", e))?;
    if !resp.status().is_success() {
        return Err(format!("AniList returned HTTP {}", resp.status()));
    }
    let parsed: GqlResponse<SearchData> = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse AniList response: {e}"))?;
    Ok(parsed.data.page.media.iter().map(map_summary).collect())
}

pub async fn get_series_details(
    providers: &HttpProviders,
    series_id: &str,
) -> Result<SeriesDetails, String> {
    let id: i64 = series_id
        .parse()
        .map_err(|_| format!("Invalid AniList ID: {series_id}"))?;
    let gql = r#"
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id
        title { english romaji }
        format
        episodes
        seasonYear
        status
        description(asHtml: false)
        coverImage { medium large }
        streamingEpisodes { title }
      }
    }"#;

    let gql_fut = async {
        let resp = providers
            .client
            .post(ENDPOINT)
            .json(&json!({ "query": gql, "variables": { "id": id } }))
            .send()
            .await
            .map_err(|e| format_reqwest_error("AniList", e))?;
        if !resp.status().is_success() {
            return Err(format!("AniList returned HTTP {}", resp.status()));
        }
        resp.json::<GqlResponse<SingleData>>()
            .await
            .map_err(|e| format!("Failed to parse AniList details: {e}"))
    };

    // Fetch episode titles concurrently from api.ani.zip.
    // AniList's streamingEpisodes are often missing or polluted with the wrong season
    // (e.g., Slime S1 returns S3 eps 48.5–72; Overlord II returns S1 eps 1–13).
    let (gql_res, az_opt) = tokio::join!(
        gql_fut,
        anizip::fetch_episodes(providers, "anilist_id", series_id)
    );
    let parsed = gql_res?;
    let m = parsed.data.media;
    let series = map_summary(&m);

    let mut stream_map: HashMap<u32, String> = HashMap::new();
    let mut max_from_stream = 0u32;
    if let Some(stream_eps) = m.streaming_episodes {
        for se in stream_eps {
            if let Some(raw) = se.title {
                if let Some((num, title)) = parse_streaming_ep(&raw) {
                    max_from_stream = max_from_stream.max(num);
                    stream_map.insert(num, title);
                }
            }
        }
    }

    let max_from_az = az_opt
        .as_ref()
        .and_then(|map| map.keys().copied().max())
        .unwrap_or(0);
    let total = m
        .episodes
        .filter(|&c| c > 0)
        .unwrap_or_else(|| if max_from_az > 0 { max_from_az } else { max_from_stream });

    let mut episodes = Vec::with_capacity(total as usize);
    for num in 1..=total {
        let az = az_opt.as_ref().and_then(|map| map.get(&num));
        let fallback_stream = if az_opt.is_none() && max_from_stream <= total {
            stream_map.remove(&num)
        } else {
            None
        };
        let eng = az
            .and_then(|a| a.title_english.clone())
            .or(fallback_stream);
        let rom = az.and_then(|a| a.title_romaji.clone());
        let air_date = az.and_then(|a| a.air_date.clone());
        let title = pick_non_empty(
            &[eng.as_deref(), rom.as_deref()],
            &format!("Episode {num}"),
        );
        episodes.push(Episode {
            season: 1,
            number: num,
            title,
            title_english: eng,
            title_romaji: rom,
            air_date,
            is_special: false,
            is_filler: false,
            is_recap: false,
        });
    }

    Ok(SeriesDetails { series, episodes })
}
