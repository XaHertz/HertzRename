use crate::models::{Episode, ProviderId, SeriesDetails, SeriesSummary};
use crate::providers::{format_reqwest_error, pick_non_empty, HttpProviders};
use serde::Deserialize;

const BASE: &str = "https://kitsu.io/api/edge";
const MAX_EPISODE_PAGES: usize = 15; // 20 eps/page -> up to 300 episodes per load

#[derive(Deserialize)]
struct KitsuListResponse<T> {
    data: Vec<T>,
    links: Option<KitsuLinks>,
}

#[derive(Deserialize)]
struct KitsuSingleResponse<T> {
    data: T,
}

#[derive(Deserialize)]
struct KitsuLinks {
    next: Option<String>,
}

#[derive(Deserialize)]
struct KitsuAnimeResource {
    id: String,
    attributes: KitsuAnimeAttrs,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct KitsuAnimeAttrs {
    canonical_title: Option<String>,
    titles: Option<KitsuTitles>,
    synopsis: Option<String>,
    start_date: Option<String>,
    subtype: Option<String>,
    status: Option<String>,
    episode_count: Option<u32>,
    poster_image: Option<KitsuPoster>,
}

#[derive(Deserialize)]
struct KitsuTitles {
    en: Option<String>,
    en_us: Option<String>,
    en_jp: Option<String>,
}

#[derive(Deserialize)]
struct KitsuPoster {
    small: Option<String>,
    medium: Option<String>,
    original: Option<String>,
}

#[derive(Deserialize)]
struct KitsuEpisodeResource {
    attributes: KitsuEpisodeAttrs,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct KitsuEpisodeAttrs {
    number: Option<u32>,
    relative_number: Option<u32>,
    season_number: Option<u32>,
    canonical_title: Option<String>,
    titles: Option<KitsuTitles>,
    airdate: Option<String>,
}

fn map_summary(res: KitsuAnimeResource) -> SeriesSummary {
    let a = res.attributes;
    let titles = a.titles.as_ref();
    let english = titles.and_then(|t| t.en.clone().or_else(|| t.en_us.clone()));
    let romaji = titles.and_then(|t| t.en_jp.clone()).or_else(|| a.canonical_title.clone());
    let primary = pick_non_empty(
        &[
            english.as_deref(),
            a.canonical_title.as_deref(),
            romaji.as_deref(),
        ],
        "Untitled",
    );
    let year = a.start_date.map(|d| d.chars().take(4).collect());
    let poster_url = a.poster_image.and_then(|p| p.small.or(p.medium).or(p.original));

    SeriesSummary {
        provider: ProviderId::Kitsu,
        id: res.id,
        title: primary,
        title_english: english,
        title_romaji: romaji,
        year,
        media_type: a.subtype.map(|s| s.to_uppercase()),
        episode_count: a.episode_count,
        poster_url,
        status: a.status,
        overview: a.synopsis,
    }
}

pub async fn search(providers: &HttpProviders, query: &str) -> Result<Vec<SeriesSummary>, String> {
    let url = format!(
        "{BASE}/anime?filter[text]={}&page[limit]=15",
        urlencoding::encode(query)
    );
    let resp = providers
        .client
        .get(&url)
        .header("Accept", "application/vnd.api+json")
        .send()
        .await
        .map_err(|e| format_reqwest_error("Kitsu", e))?;
    if !resp.status().is_success() {
        return Err(format!("Kitsu returned HTTP {}", resp.status()));
    }
    let parsed: KitsuListResponse<KitsuAnimeResource> = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse Kitsu response: {e}"))?;
    Ok(parsed.data.into_iter().map(map_summary).collect())
}

pub async fn get_series_details(
    providers: &HttpProviders,
    series_id: &str,
) -> Result<SeriesDetails, String> {
    let info_url = format!("{BASE}/anime/{series_id}");
    let info_resp = providers
        .client
        .get(&info_url)
        .header("Accept", "application/vnd.api+json")
        .send()
        .await
        .map_err(|e| format_reqwest_error("Kitsu", e))?;
    if !info_resp.status().is_success() {
        return Err(format!("Kitsu returned HTTP {}", info_resp.status()));
    }
    let info: KitsuSingleResponse<KitsuAnimeResource> = info_resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse Kitsu anime info: {e}"))?;
    let series = map_summary(info.data);

    let mut episodes = Vec::new();
    let mut next_url = Some(format!(
        "{BASE}/anime/{series_id}/episodes?page[limit]=20&page[offset]=0&sort=number"
    ));
    let mut pages = 0usize;

    while let Some(url) = next_url {
        if pages >= MAX_EPISODE_PAGES {
            break;
        }
        pages += 1;
        let resp = providers
            .client
            .get(&url)
            .header("Accept", "application/vnd.api+json")
            .send()
            .await
            .map_err(|e| format_reqwest_error("Kitsu", e))?;
        if !resp.status().is_success() {
            return Err(format!("Kitsu episodes returned HTTP {}", resp.status()));
        }
        let page: KitsuListResponse<KitsuEpisodeResource> = resp
            .json()
            .await
            .map_err(|e| format!("Failed to parse Kitsu episodes: {e}"))?;

        for res in page.data {
            let a = res.attributes;
            let ep_num = a.number.or(a.relative_number).unwrap_or((episodes.len() + 1) as u32);
            let season = a.season_number.unwrap_or(1);
            let english = a.titles.as_ref().and_then(|t| t.en_us.clone().or_else(|| t.en.clone()));
            let romaji = a.titles.as_ref().and_then(|t| t.en_jp.clone());
            let canonical_cleaned = a.canonical_title.filter(|c| c.trim() != ep_num.to_string());
            let title = pick_non_empty(
                &[
                    english.as_deref(),
                    canonical_cleaned.as_deref(),
                    romaji.as_deref(),
                ],
                &format!("Episode {ep_num}"),
            );
            episodes.push(Episode {
                season,
                number: ep_num,
                title,
                title_english: english.or(canonical_cleaned),
                title_romaji: romaji,
                air_date: a.airdate,
                is_special: season == 0,
                is_filler: false,
                is_recap: false,
            });
        }
        next_url = page.links.and_then(|l| l.next);
    }

    Ok(SeriesDetails { series, episodes })
}
