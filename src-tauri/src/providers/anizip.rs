use crate::providers::HttpProviders;
use serde::Deserialize;
use std::collections::HashMap;

const BASE: &str = "https://api.ani.zip/mappings";

#[derive(Debug, Clone)]
pub struct AnizipEpisode {
    pub title_english: Option<String>,
    pub title_romaji: Option<String>,
    pub air_date: Option<String>,
}

#[derive(Deserialize)]
struct AnizipResponse {
    episodes: Option<HashMap<String, AnizipRawEpisode>>,
}

#[derive(Deserialize)]
struct AnizipRawEpisode {
    title: Option<HashMap<String, String>>,
    #[serde(rename = "airDate")]
    air_date: Option<String>,
    airdate: Option<String>,
}

fn clean_title(raw: &str) -> Option<String> {
    // AniDB titles frequently encode ASCII apostrophes as backticks (`).
    let cleaned = raw.trim().replace('`', "'");
    if cleaned.is_empty() {
        None
    } else {
        Some(cleaned)
    }
}

/// Best-effort fetch of per-episode titles and air dates from api.ani.zip.
/// `id_param` is typically `"anilist_id"`, `"kitsu_id"`, or `"mal_id"`.
/// Returns only regular numbered episodes (numeric keys `"1"`, `"2"`, ...),
/// excluding specials/openings/credits (`"S1"`, `"OP1"`, `"C1"`, etc.).
pub async fn fetch_episodes(
    providers: &HttpProviders,
    id_param: &str,
    id: &str,
) -> Option<HashMap<u32, AnizipEpisode>> {
    let url = format!("{BASE}?{id_param}={}", urlencoding::encode(id));
    let resp = providers.client.get(&url).send().await.ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let parsed: AnizipResponse = resp.json().await.ok()?;
    let raw_eps = parsed.episodes?;

    let mut out = HashMap::new();
    for (key, ep) in raw_eps {
        let Ok(num) = key.parse::<u32>() else {
            continue;
        };
        if num == 0 {
            continue;
        }
        let titles = ep.title.as_ref();
        let title_english = titles
            .and_then(|t| t.get("en"))
            .and_then(|s| clean_title(s));
        let title_romaji = titles
            .and_then(|t| t.get("x-jat"))
            .and_then(|s| clean_title(s));
        let air_date = ep
            .air_date
            .or(ep.airdate)
            .map(|d| d.chars().take(10).collect::<String>())
            .filter(|d| !d.is_empty());

        if title_english.is_some() || title_romaji.is_some() || air_date.is_some() {
            out.insert(
                num,
                AnizipEpisode {
                    title_english,
                    title_romaji,
                    air_date,
                },
            );
        }
    }

    if out.is_empty() {
        None
    } else {
        Some(out)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::providers::{anilist, kitsu};

    #[test]
    fn clean_title_replaces_anidb_backticks_and_trims() {
        assert_eq!(
            clean_title("  Rimuru`s Busy Life  "),
            Some("Rimuru's Busy Life".to_string())
        );
        assert_eq!(clean_title("   "), None);
    }

    #[tokio::test]
    #[ignore = "hits live Kitsu, AniList, and api.ani.zip endpoints"]
    async fn live_verify_slime_and_overlord_titles() {
        let providers = HttpProviders::new();

        let cases = [
            ("kitsu", "41024", "Slime S1", 24usize),
            ("kitsu", "42196", "Slime S2", 12usize),
            ("kitsu", "9965", "Overlord I", 13usize),
            ("kitsu", "13237", "Overlord II", 13usize),
            ("kitsu", "41174", "Overlord III", 13usize),
            ("kitsu", "44529", "Overlord IV", 13usize),
            ("anilist", "101280", "Slime S1", 24usize),
            ("anilist", "108511", "Slime S2", 12usize),
            ("anilist", "20832", "Overlord I", 13usize),
            ("anilist", "98437", "Overlord II", 13usize),
            ("anilist", "101474", "Overlord III", 13usize),
            ("anilist", "133844", "Overlord IV", 13usize),
        ];

        for (src, id, label, expected_eps) in cases {
            let details = match src {
                "kitsu" => kitsu::get_series_details(&providers, id).await.unwrap(),
                "anilist" => anilist::get_series_details(&providers, id).await.unwrap(),
                _ => unreachable!(),
            };
            let generic_count = details
                .episodes
                .iter()
                .filter(|e| e.title == format!("Episode {}", e.number))
                .count();
            let first = details.episodes.first().map(|e| e.title.as_str()).unwrap_or("");
            let third = details.episodes.get(2).map(|e| e.title.as_str()).unwrap_or("");
            println!(
                "[{src}] {label} ({id}): {} eps, {generic_count} generic | Ep1={first:?} | Ep3={third:?}",
                details.episodes.len()
            );
            assert_eq!(details.episodes.len(), expected_eps, "{src} {label} episode count");
            assert_eq!(generic_count, 0, "{src} {label} had generic episode titles");
        }
    }
}
