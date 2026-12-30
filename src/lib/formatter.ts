import { AppSettings, Episode, SeriesSummary, TitleLanguage } from "./types";

const ILLEGAL_RE = /[\\/:*?"<>|\x00-\x1f]/g;

export function pickSeriesTitle(series: SeriesSummary, lang: TitleLanguage): string {
  if (lang === "romaji") {
    return series.titleRomaji?.trim() || series.titleEnglish?.trim() || series.title;
  }
  return series.titleEnglish?.trim() || series.title || series.titleRomaji?.trim() || "Untitled";
}

export function pickEpisodeTitle(ep: Episode, lang: TitleLanguage): string {
  if (lang === "romaji") {
    return ep.titleRomaji?.trim() || ep.titleEnglish?.trim() || ep.title;
  }
  return ep.titleEnglish?.trim() || ep.title || ep.titleRomaji?.trim() || `Episode ${ep.number}`;
}

export function sanitizeSegment(raw: string, settings: AppSettings): string {
  let s = raw;
  if (settings.replaceUnderscores) {
    s = s.replace(/_/g, " ");
  }
  s = s.replace(ILLEGAL_RE, settings.illegalCharReplacement);
  if (settings.collapseSpaces) {
    s = s.replace(/\s{2,}/g, " ");
  }
  s = s.trimStart();
  if (settings.trimDotsAndSpaces) {
    s = s.replace(/[ .]+$/g, "");
  } else {
    s = s.trimEnd();
  }
  return s;
}

export function formatEpisodeFilename(
  showTitle: string,
  year: string | null,
  season: number,
  episode: number,
  epTitle: string,
  ext: string,
  settings: AppSettings
): string {
  const epPad = Math.max(1, Math.min(5, settings.padWidth || 2));
  const seasonPad = Math.max(1, Math.min(4, settings.seasonPadWidth || 2));

  const safeShow = sanitizeSegment(showTitle, settings);
  const safeTitle = sanitizeSegment(epTitle, settings);
  const safeYear = sanitizeSegment(year ?? "", settings);

  const epPadded = String(episode).padStart(epPad, "0");
  const epRaw = String(episode);
  const sPadded = String(season).padStart(seasonPad, "0");
  const sRaw = String(season);

  let base = settings.pattern
    .replaceAll("%SZ", sPadded)
    .replaceAll("%EZ", epPadded)
    .replaceAll("%S", sRaw)
    .replaceAll("%E", epRaw)
    .replaceAll("%N", safeShow)
    .replaceAll("%Y", safeYear)
    .replaceAll("%T", safeTitle);

  if (!safeYear) {
    base = base.replace(/\(\s*\)|\[\s*\]/g, "");
  }

  let sanitized = sanitizeSegment(base, settings);
  if (!safeTitle) {
    sanitized = sanitized.replace(/[ \-_.]*$/, "");
  }

  const cleanExt = ext.replace(/^\./, "");
  return cleanExt ? `${sanitized}.${cleanExt}` : sanitized;
}

export function episodeKey(ep: Episode): string {
  return `s${ep.season}-e${ep.number}-${ep.isSpecial ? "sp" : "rg"}`;
}
