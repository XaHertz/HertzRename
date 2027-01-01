export type ProviderId = "jikan" | "kitsu" | "anilist" | "tvmaze" | "tmdb";
export type TitleLanguage = "english" | "romaji";
export type MatchMode = "smart" | "sequential";
export type ThemeMode = "dark" | "light" | "system";
export type PreviewStatus = "ok" | "unchanged" | "collision" | "exists" | "invalid";

export interface SeriesSummary {
  provider: ProviderId;
  id: string;
  title: string;
  titleEnglish: string | null;
  titleRomaji: string | null;
  year: string | null;
  mediaType: string | null;
  episodeCount: number | null;
  posterUrl: string | null;
  status: string | null;
  overview: string | null;
}

export interface Episode {
  season: number;
  number: number;
  title: string;
  titleEnglish: string | null;
  titleRomaji: string | null;
  airDate: string | null;
  isSpecial: boolean;
  isFiller: boolean;
  isRecap: boolean;
}

export interface SeriesDetails {
  series: SeriesSummary;
  episodes: Episode[];
}

export interface AppSettings {
  pattern: string;
  padWidth: number;
  seasonPadWidth: number;
  illegalCharReplacement: string;
  trimDotsAndSpaces: boolean;
  collapseSpaces: boolean;
  replaceUnderscores: boolean;
  tmdbApiKey: string;
  animeTitleLanguage: TitleLanguage;
  defaultMatchMode: MatchMode;
  defaultProvider: ProviderId;
  theme: ThemeMode;
}

export interface FileEntry {
  path: string;
  name: string;
  stem: string;
  ext: string;
  dir: string;
  parsedSeason: number | null;
  parsedEpisode: number | null;
}

export interface RenameRequest {
  sourcePath: string;
  newName: string;
}

export interface RenamePreviewItem {
  sourcePath: string;
  targetPath: string;
  newName: string;
  status: PreviewStatus;
  message: string | null;
}

export interface RenameError {
  sourcePath: string;
  targetPath: string;
  error: string;
}

export interface RenameExecutionResult {
  renamedCount: number;
  skippedCount: number;
  errors: RenameError[];
  canUndo: boolean;
}

export interface UndoResult {
  restoredCount: number;
  errors: RenameError[];
  canUndo: boolean;
}

export const PROVIDER_META: Record<
  ProviderId,
  { label: string; shortLabel: string; hint: string; isAnime: boolean }
> = {
  jikan: {
    label: "MAL (Tenrai)",
    shortLabel: "MAL",
    hint: "Anime · Free, no key",
    isAnime: true,
  },
  kitsu: {
    label: "Kitsu",
    shortLabel: "Kitsu",
    hint: "Anime · Free, no key",
    isAnime: true,
  },
  anilist: {
    label: "AniList",
    shortLabel: "AniList",
    hint: "Anime · Free, no key",
    isAnime: true,
  },
  tvmaze: {
    label: "TVmaze",
    shortLabel: "TVmaze",
    hint: "TV Series · Free, no key",
    isAnime: false,
  },
  tmdb: {
    label: "TMDB",
    shortLabel: "TMDB",
    hint: "TV & Anime · API key required",
    isAnime: false,
  },
};

export interface PatternPreset {
  id: string;
  label: string;
  pattern: string;
  description: string;
}

export const PATTERN_PRESETS: PatternPreset[] = [
  {
    id: "single-anime",
    label: "Single-Season Anime",
    pattern: "%N - Episode %EZ - %T",
    description: "Simple preset for single-season anime",
  },
  {
    id: "plex",
    label: "Plex / Jellyfin",
    pattern: "%N - S%SZE%EZ - %T",
    description: "Standard multi-season media server format",
  },
  {
    id: "anime-bracket",
    label: "Anime Bracket",
    pattern: "[%N] %EZ - %T",
    description: "Clean fansub-style bracketed format",
  },
  {
    id: "compact",
    label: "Compact",
    pattern: "%N %Sx%EZ %T",
    description: "Short season × episode format",
  },
];

export const PATTERN_TOKENS: { token: string; desc: string }[] = [
  { token: "%N", desc: "Show Name" },
  { token: "%Y", desc: "Year" },
  { token: "%S", desc: "Season (1)" },
  { token: "%SZ", desc: "Season padded (01)" },
  { token: "%E", desc: "Episode (1)" },
  { token: "%EZ", desc: "Episode padded (01)" },
  { token: "%T", desc: "Episode Title" },
];

export const DEFAULT_SETTINGS: AppSettings = {
  pattern: "%N - Episode %EZ - %T",
  padWidth: 2,
  seasonPadWidth: 2,
  illegalCharReplacement: "",
  trimDotsAndSpaces: true,
  collapseSpaces: true,
  replaceUnderscores: false,
  tmdbApiKey: "",
  animeTitleLanguage: "english",
  defaultMatchMode: "smart",
  defaultProvider: "jikan",
  theme: "light",
};
