use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ProviderId {
    Jikan,
    Kitsu,
    Anilist,
    Tvmaze,
    Tmdb,
}

impl Default for ProviderId {
    fn default() -> Self {
        Self::Jikan
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TitleLanguage {
    English,
    Romaji,
}

impl Default for TitleLanguage {
    fn default() -> Self {
        Self::English
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MatchMode {
    Smart,
    Sequential,
}

impl Default for MatchMode {
    fn default() -> Self {
        Self::Smart
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    Dark,
    Light,
    System,
}

impl Default for ThemeMode {
    fn default() -> Self {
        Self::Light
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeriesSummary {
    pub provider: ProviderId,
    pub id: String,
    pub title: String,
    pub title_english: Option<String>,
    pub title_romaji: Option<String>,
    pub year: Option<String>,
    pub media_type: Option<String>,
    pub episode_count: Option<u32>,
    pub poster_url: Option<String>,
    pub status: Option<String>,
    pub overview: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Episode {
    pub season: u32,
    pub number: u32,
    pub title: String,
    pub title_english: Option<String>,
    pub title_romaji: Option<String>,
    pub air_date: Option<String>,
    pub is_special: bool,
    pub is_filler: bool,
    pub is_recap: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeriesDetails {
    pub series: SeriesSummary,
    pub episodes: Vec<Episode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub pattern: String,
    pub pad_width: usize,
    pub season_pad_width: usize,
    pub illegal_char_replacement: String,
    pub trim_dots_and_spaces: bool,
    pub collapse_spaces: bool,
    pub replace_underscores: bool,
    pub tmdb_api_key: String,
    pub anime_title_language: TitleLanguage,
    pub default_match_mode: MatchMode,
    pub default_provider: ProviderId,
    pub theme: ThemeMode,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            pattern: "%N - Episode %EZ - %T".to_string(),
            pad_width: 2,
            season_pad_width: 2,
            illegal_char_replacement: "".to_string(),
            trim_dots_and_spaces: true,
            collapse_spaces: true,
            replace_underscores: false,
            tmdb_api_key: String::new(),
            anime_title_language: TitleLanguage::English,
            default_match_mode: MatchMode::Smart,
            default_provider: ProviderId::Jikan,
            theme: ThemeMode::Light,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub path: String,
    pub name: String,
    pub stem: String,
    pub ext: String,
    pub dir: String,
    pub parsed_season: Option<u32>,
    pub parsed_episode: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameRequest {
    pub source_path: String,
    pub new_name: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PreviewStatus {
    Ok,
    Unchanged,
    Collision,
    Exists,
    Invalid,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenamePreviewItem {
    pub source_path: String,
    pub target_path: String,
    pub new_name: String,
    pub status: PreviewStatus,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameError {
    pub source_path: String,
    pub target_path: String,
    pub error: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameExecutionResult {
    pub renamed_count: usize,
    pub skipped_count: usize,
    pub errors: Vec<RenameError>,
    pub can_undo: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UndoEntry {
    pub from_path: String,
    pub to_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UndoBatch {
    pub timestamp: String,
    pub entries: Vec<UndoEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UndoResult {
    pub restored_count: usize,
    pub errors: Vec<RenameError>,
    pub can_undo: bool,
}
