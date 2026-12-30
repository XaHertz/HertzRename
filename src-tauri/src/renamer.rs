use crate::models::{
    FileEntry, PreviewStatus, RenameError, RenameExecutionResult, RenamePreviewItem, RenameRequest,
    UndoBatch, UndoEntry, UndoResult,
};
use regex::Regex;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

const ALLOWED_EXTENSIONS: &[&str] = &[
    "mkv", "mp4", "avi", "mov", "wmv", "webm", "m4v", "flv", "ts", "mpg", "mpeg", "ogm", "m2ts",
    "srt", "ass", "ssa", "vtt", "sub",
];

const WINDOWS_RESERVED: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

pub fn list_media_files(input_paths: Vec<String>) -> Vec<FileEntry> {
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();

    for raw in input_paths {
        let p = PathBuf::from(&raw);
        if p.is_dir() {
            if let Ok(read_dir) = fs::read_dir(&p) {
                let mut children: Vec<PathBuf> = read_dir
                    .filter_map(|e| e.ok().map(|entry| entry.path()))
                    .filter(|c| c.is_file() && is_supported_extension(c))
                    .collect();
                children.sort_by(|a, b| {
                    natural_cmp(
                        &a.file_name().unwrap_or_default().to_string_lossy(),
                        &b.file_name().unwrap_or_default().to_string_lossy(),
                    )
                });
                for child in children {
                    let key = normalize_path_key(&child);
                    if seen.insert(key) {
                        out.push(build_file_entry(&child));
                    }
                }
            }
        } else if p.is_file() {
            let key = normalize_path_key(&p);
            if seen.insert(key) {
                out.push(build_file_entry(&p));
            }
        }
    }

    out.sort_by(|a, b| natural_cmp(&a.name, &b.name));
    out
}

fn is_supported_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| ALLOWED_EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn normalize_path_key(path: &Path) -> String {
    let s = path.to_string_lossy().to_string();
    if cfg!(windows) {
        s.to_lowercase()
    } else {
        s
    }
}

fn build_file_entry(path: &Path) -> FileEntry {
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let ext = path
        .extension()
        .map(|e| e.to_string_lossy().to_string())
        .unwrap_or_default();
    let dir = path
        .parent()
        .map(|d| d.to_string_lossy().to_string())
        .unwrap_or_default();
    let (parsed_season, parsed_episode) = extract_episode_info(&stem);

    FileEntry {
        path: path.to_string_lossy().to_string(),
        name,
        stem,
        ext,
        dir,
        parsed_season,
        parsed_episode,
    }
}

pub fn natural_cmp(a: &str, b: &str) -> std::cmp::Ordering {
    let mut ai = a.chars().peekable();
    let mut bi = b.chars().peekable();

    while let (Some(&ac), Some(&bc)) = (ai.peek(), bi.peek()) {
        if ac.is_ascii_digit() && bc.is_ascii_digit() {
            let mut an = String::new();
            while let Some(&c) = ai.peek() {
                if c.is_ascii_digit() {
                    an.push(c);
                    ai.next();
                } else {
                    break;
                }
            }
            let mut bn = String::new();
            while let Some(&c) = bi.peek() {
                if c.is_ascii_digit() {
                    bn.push(c);
                    bi.next();
                } else {
                    break;
                }
            }
            let av: u128 = an.parse().unwrap_or(0);
            let bv: u128 = bn.parse().unwrap_or(0);
            match av.cmp(&bv) {
                std::cmp::Ordering::Equal => {
                    if an.len() != bn.len() {
                        return an.len().cmp(&bn.len());
                    }
                }
                ord => return ord,
            }
        } else {
            let al = ac.to_ascii_lowercase();
            let bl = bc.to_ascii_lowercase();
            match al.cmp(&bl) {
                std::cmp::Ordering::Equal => {
                    ai.next();
                    bi.next();
                }
                ord => return ord,
            }
        }
    }
    ai.count().cmp(&bi.count())
}

pub fn extract_episode_info(stem: &str) -> (Option<u32>, Option<u32>) {
    static RE_SXE: OnceLock<Regex> = OnceLock::new();
    static RE_NXN: OnceLock<Regex> = OnceLock::new();
    static RE_EP_WORD: OnceLock<Regex> = OnceLock::new();
    static RE_BRACKET_STRIP: OnceLock<Regex> = OnceLock::new();
    static RE_TECH_STRIP: OnceLock<Regex> = OnceLock::new();
    static RE_DASH_EP: OnceLock<Regex> = OnceLock::new();
    static RE_HASH_EP: OnceLock<Regex> = OnceLock::new();
    static RE_TRAILING_NUM: OnceLock<Regex> = OnceLock::new();

    // 1. S01E02 / s1e2 / S01.E02 / S01 - E02
    let re_sxe = RE_SXE.get_or_init(|| {
        Regex::new(r"(?i)\bS(\d{1,2})[\s._-]*E(\d{1,4})\b").expect("valid sxe regex")
    });
    if let Some(c) = re_sxe.captures(stem) {
        return (c[1].parse().ok(), c[2].parse().ok());
    }

    // 2. 1x02 / 01x12
    let re_nxn =
        RE_NXN.get_or_init(|| Regex::new(r"(?i)\b(\d{1,2})x(\d{1,4})\b").expect("valid nxn regex"));
    if let Some(c) = re_nxn.captures(stem) {
        return (c[1].parse().ok(), c[2].parse().ok());
    }

    // 3. Episode 02 / Ep.02 / Ep 2 / E02
    let re_ep_word = RE_EP_WORD.get_or_init(|| {
        Regex::new(r"(?i)(?:\bepisode|\bep\.?|\bE)[\s._-]*(\d{1,4})(?:v\d)?\b")
            .expect("valid ep regex")
    });
    if let Some(c) = re_ep_word.captures(stem) {
        return (None, c[1].parse().ok());
    }

    // Strip release brackets [SubGroup], [1080p], [DEADBEEF] and tech tokens before loose anime matching
    let re_bracket = RE_BRACKET_STRIP
        .get_or_init(|| Regex::new(r"\[[^\]]*\]|\([^\)]*\)").expect("valid bracket regex"));
    let re_tech = RE_TECH_STRIP.get_or_init(|| {
        Regex::new(r"(?i)\b(2160p|1080p|720p|480p|360p|x264|x265|h264|h265|hevc|av1|10bit|8bit|aac|flac|opus|web-?dl|webrip|bluray|bdrip|dvdrip|hdr|dual\s*audio)\b")
            .expect("valid tech regex")
    });
    let cleaned = re_bracket.replace_all(stem, " ");
    let cleaned = re_tech.replace_all(&cleaned, " ");

    // 4. Anime fansub: "Show Name - 02" / "Show Name - 02v2" / "Show Name - 02 Episode Title"
    let re_dash = RE_DASH_EP.get_or_init(|| {
        Regex::new(r"(?:^|\s)[-_]\s*(\d{1,4})(?:v\d)?(?:\s|$|[._-])").expect("valid dash regex")
    });
    if let Some(c) = re_dash.captures(&cleaned) {
        if let Ok(n) = c[1].parse::<u32>() {
            if n > 0 && n < 2000 {
                return (None, Some(n));
            }
        }
    }

    // 5. "#02"
    let re_hash =
        RE_HASH_EP.get_or_init(|| Regex::new(r"#(\d{1,4})(?:v\d)?\b").expect("valid hash regex"));
    if let Some(c) = re_hash.captures(&cleaned) {
        return (None, c[1].parse().ok());
    }

    // 6. Last standalone number (not looking like a year 1900-2099 unless <= 3 digits)
    let re_trail = RE_TRAILING_NUM.get_or_init(|| {
        Regex::new(r"(?:^|[\s._])(\d{1,3})(?:v\d)?\s*$").expect("valid trailing regex")
    });
    if let Some(c) = re_trail.captures(cleaned.trim()) {
        if let Ok(n) = c[1].parse::<u32>() {
            return (None, Some(n));
        }
    }

    (None, None)
}

#[cfg(test)]
pub fn sanitize_segment(raw: &str, settings: &crate::models::AppSettings) -> String {
    let mut s = raw.to_string();
    if settings.replace_underscores {
        s = s.replace('_', " ");
    }

    let rep = &settings.illegal_char_replacement;
    let mut filtered = String::with_capacity(s.len());
    for ch in s.chars() {
        let illegal = matches!(ch, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|')
            || (ch as u32) < 0x20;
        if illegal {
            filtered.push_str(rep);
        } else {
            filtered.push(ch);
        }
    }

    let mut out = if settings.collapse_spaces {
        static RE_SPACES: OnceLock<Regex> = OnceLock::new();
        let re = RE_SPACES.get_or_init(|| Regex::new(r"\s{2,}").expect("spaces regex"));
        re.replace_all(&filtered, " ").to_string()
    } else {
        filtered
    };

    out = out.trim_start().to_string();
    if settings.trim_dots_and_spaces {
        out = out.trim_end_matches(|c: char| c == ' ' || c == '.').to_string();
    } else {
        out = out.trim_end().to_string();
    }

    out
}

#[cfg(test)]
pub fn format_episode_filename(
    show_title: &str,
    year: Option<&str>,
    season: u32,
    episode: u32,
    ep_title: &str,
    ext: &str,
    settings: &crate::models::AppSettings,
) -> String {
    let ep_pad = settings.pad_width.clamp(1, 5);
    let season_pad = settings.season_pad_width.clamp(1, 4);

    let safe_show = sanitize_segment(show_title, settings);
    let safe_title = sanitize_segment(ep_title, settings);
    let safe_year = sanitize_segment(year.unwrap_or(""), settings);

    let ep_padded = format!("{episode:0ep_pad$}");
    let ep_raw = episode.to_string();
    let s_padded = format!("{season:0season_pad$}");
    let s_raw = season.to_string();

    // Replace longer tokens first so %SZ/%EZ don't collide with %S/%E.
    let mut base = settings.pattern.clone();
    base = base.replace("%SZ", &s_padded);
    base = base.replace("%EZ", &ep_padded);
    base = base.replace("%S", &s_raw);
    base = base.replace("%E", &ep_raw);
    base = base.replace("%N", &safe_show);
    base = base.replace("%Y", &safe_year);
    base = base.replace("%T", &safe_title);

    // Clean empty trailing separator artifacts when %T or %Y is missing (e.g., "Show - Episode 01 - ")
    static RE_EMPTY_PARENS: OnceLock<Regex> = OnceLock::new();
    let re_parens =
        RE_EMPTY_PARENS.get_or_init(|| Regex::new(r"\(\s*\)|\[\s*\]").expect("empty parens"));
    if safe_year.is_empty() {
        base = re_parens.replace_all(&base, "").to_string();
    }

    let mut sanitized = sanitize_segment(&base, settings);
    if safe_title.is_empty() {
        sanitized = sanitized
            .trim_end_matches(|c: char| c == ' ' || c == '-' || c == '_' || c == '.')
            .to_string();
    }

    let ext_clean = ext.trim_start_matches('.');
    if ext_clean.is_empty() {
        sanitized
    } else {
        format!("{sanitized}.{ext_clean}")
    }
}

fn is_windows_reserved_name(file_name: &str) -> bool {
    let stem = file_name
        .split('.')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_uppercase();
    WINDOWS_RESERVED.contains(&stem.as_str())
}

pub fn preview_renames(requests: Vec<RenameRequest>) -> Vec<RenamePreviewItem> {
    let mut target_counts: HashMap<String, usize> = HashMap::new();
    let source_keys: std::collections::HashSet<String> = requests
        .iter()
        .map(|r| normalize_path_key(Path::new(&r.source_path)))
        .collect();

    let mut computed: Vec<(RenameRequest, PathBuf, String)> = Vec::with_capacity(requests.len());

    for req in requests {
        let src = PathBuf::from(&req.source_path);
        let target = match src.parent() {
            Some(parent) => parent.join(&req.new_name),
            None => PathBuf::from(&req.new_name),
        };
        let target_key = normalize_path_key(&target);
        *target_counts.entry(target_key.clone()).or_insert(0) += 1;
        computed.push((req, target, target_key));
    }

    computed
        .into_iter()
        .map(|(req, target, target_key)| {
            let src = Path::new(&req.source_path);
            let src_name = src
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default();
            let target_str = target.to_string_lossy().to_string();

            if req.new_name.trim().is_empty()
                || req
                    .new_name
                    .chars()
                    .any(|c| matches!(c, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|'))
            {
                return RenamePreviewItem {
                    source_path: req.source_path,
                    target_path: target_str,
                    new_name: req.new_name,
                    status: PreviewStatus::Invalid,
                    message: Some("Filename contains invalid characters or is empty".to_string()),
                };
            }

            if is_windows_reserved_name(&req.new_name) {
                return RenamePreviewItem {
                    source_path: req.source_path,
                    target_path: target_str,
                    new_name: req.new_name,
                    status: PreviewStatus::Invalid,
                    message: Some("Reserved Windows filename".to_string()),
                };
            }

            if src_name == req.new_name {
                return RenamePreviewItem {
                    source_path: req.source_path,
                    target_path: target_str,
                    new_name: req.new_name,
                    status: PreviewStatus::Unchanged,
                    message: None,
                };
            }

            if target_counts.get(&target_key).copied().unwrap_or(0) > 1 {
                return RenamePreviewItem {
                    source_path: req.source_path,
                    target_path: target_str,
                    new_name: req.new_name,
                    status: PreviewStatus::Collision,
                    message: Some("Multiple files map to this filename".to_string()),
                };
            }

            let same_file_case_change =
                normalize_path_key(src) == target_key && src_name != req.new_name;
            if !same_file_case_change && target.exists() && !source_keys.contains(&target_key) {
                return RenamePreviewItem {
                    source_path: req.source_path,
                    target_path: target_str,
                    new_name: req.new_name,
                    status: PreviewStatus::Exists,
                    message: Some("A file with this name already exists".to_string()),
                };
            }

            RenamePreviewItem {
                source_path: req.source_path,
                target_path: target_str,
                new_name: req.new_name,
                status: PreviewStatus::Ok,
                message: None,
            }
        })
        .collect()
}

pub fn apply_renames(requests: Vec<RenameRequest>) -> (RenameExecutionResult, Option<UndoBatch>) {
    let previews = preview_renames(requests);
    let mut errors = Vec::new();
    let mut skipped_count = 0usize;
    let mut staged: Vec<(PathBuf, PathBuf, PathBuf)> = Vec::new(); // (original, temp, target)
    let mut undo_entries: Vec<UndoEntry> = Vec::new();

    // First pass: rename to temp paths only for items that are Ok and might swap names or change case.
    let mut to_apply: Vec<RenamePreviewItem> = Vec::new();
    for item in previews {
        match item.status {
            PreviewStatus::Ok => to_apply.push(item),
            PreviewStatus::Unchanged => skipped_count += 1,
            _ => {
                errors.push(RenameError {
                    source_path: item.source_path,
                    target_path: item.target_path,
                    error: item.message.unwrap_or_else(|| "Skipped".to_string()),
                });
            }
        }
    }

    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();

    for (idx, item) in to_apply.iter().enumerate() {
        let src = PathBuf::from(&item.source_path);
        let dst = PathBuf::from(&item.target_path);
        let parent = src.parent().unwrap_or_else(|| Path::new("."));
        let tmp = parent.join(format!(".hertzrename_tmp_{ts}_{idx}"));

        if let Err(e) = fs::rename(&src, &tmp) {
            errors.push(RenameError {
                source_path: item.source_path.clone(),
                target_path: item.target_path.clone(),
                error: format!("Failed to rename: {e}"),
            });
            continue;
        }
        staged.push((src, tmp, dst));
    }

    // Second pass: move staged temp files to final destinations.
    for (orig, tmp, dst) in staged {
        match fs::rename(&tmp, &dst) {
            Ok(()) => {
                undo_entries.push(UndoEntry {
                    from_path: orig.to_string_lossy().to_string(),
                    to_path: dst.to_string_lossy().to_string(),
                });
            }
            Err(e) => {
                // Attempt rollback to original path.
                let _ = fs::rename(&tmp, &orig);
                errors.push(RenameError {
                    source_path: orig.to_string_lossy().to_string(),
                    target_path: dst.to_string_lossy().to_string(),
                    error: format!("Failed to finalize rename: {e}"),
                });
            }
        }
    }

    let renamed_count = undo_entries.len();
    let batch = if !undo_entries.is_empty() {
        Some(UndoBatch {
            timestamp: ts.to_string(),
            entries: undo_entries,
        })
    } else {
        None
    };

    let result = RenameExecutionResult {
        renamed_count,
        skipped_count,
        errors,
        can_undo: batch.is_some(),
    };
    (result, batch)
}

pub fn undo_batch(batch: UndoBatch) -> UndoResult {
    let mut restored_count = 0usize;
    let mut errors = Vec::new();

    for entry in batch.entries.into_iter().rev() {
        let from = Path::new(&entry.to_path);
        let to = Path::new(&entry.from_path);
        match fs::rename(from, to) {
            Ok(()) => restored_count += 1,
            Err(e) => errors.push(RenameError {
                source_path: entry.to_path,
                target_path: entry.from_path,
                error: format!("Undo failed: {e}"),
            }),
        }
    }

    UndoResult {
        restored_count,
        errors,
        can_undo: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::AppSettings;

    #[test]
    fn parses_tv_and_anime_filenames() {
        assert_eq!(extract_episode_info("Breaking.Bad.S02E05.1080p"), (Some(2), Some(5)));
        assert_eq!(extract_episode_info("Show Name 1x09 HDTV"), (Some(1), Some(9)));
        assert_eq!(
            extract_episode_info("[SubsPlease] Frieren - 03 (1080p) [A1B2C3D4]"),
            (None, Some(3))
        );
        assert_eq!(
            extract_episode_info("[Erai-raws] Dandadan - 12v2 [1080p][HEVC]"),
            (None, Some(12))
        );
        assert_eq!(extract_episode_info("Anime Name Episode 07 720p"), (None, Some(7)));
    }

    #[test]
    fn formats_single_season_anime_preset() {
        let settings = AppSettings::default(); // "%N - Episode %EZ - %T"
        let out = format_episode_filename(
            "Frieren: Beyond Journey's End",
            Some("2023"),
            1,
            4,
            "The Land Where Souls Rest?",
            "mkv",
            &settings,
        );
        assert_eq!(
            out,
            "Frieren Beyond Journey's End - Episode 04 - The Land Where Souls Rest.mkv"
        );
    }

    #[test]
    fn formats_plex_preset_with_3_digit_pad() {
        let settings = AppSettings {
            pattern: "%N - S%SZE%EZ - %T".to_string(),
            pad_width: 3,
            season_pad_width: 2,
            ..AppSettings::default()
        };
        let out = format_episode_filename("One Piece", None, 1, 42, "Zoro!", "mp4", &settings);
        assert_eq!(out, "One Piece - S01E042 - Zoro!.mp4");
    }

    #[test]
    fn natural_sort_orders_numbers_correctly() {
        let mut names = vec!["ep10.mkv", "ep2.mkv", "ep1.mkv"];
        names.sort_by(|a, b| natural_cmp(a, b));
        assert_eq!(names, vec!["ep1.mkv", "ep2.mkv", "ep10.mkv"]);
    }

    #[test]
    fn rename_and_undo_roundtrip() {
        let temp = std::env::temp_dir().join(format!(
            "hertzrename_test_{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&temp).unwrap();
        let src = temp.join("raw_01.mkv");
        fs::write(&src, b"demo").unwrap();

        let (res, batch) = apply_renames(vec![RenameRequest {
            source_path: src.to_string_lossy().to_string(),
            new_name: "Show - Episode 01 - Pilot.mkv".to_string(),
        }]);
        assert_eq!(res.renamed_count, 1);
        assert!(res.errors.is_empty());
        assert!(temp.join("Show - Episode 01 - Pilot.mkv").exists());
        assert!(!src.exists());

        let undo_res = undo_batch(batch.unwrap());
        assert_eq!(undo_res.restored_count, 1);
        assert!(src.exists());

        let _ = fs::remove_dir_all(&temp);
    }
}
