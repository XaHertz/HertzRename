import React, { useState } from "react";
import { Loader2, Search, Settings, Tv, X, Sparkles } from "lucide-react";
import {
  PROVIDER_META,
  ProviderId,
  SeriesSummary,
  TitleLanguage,
} from "../lib/types";
import { pickSeriesTitle } from "../lib/formatter";

interface SearchPaneProps {
  provider: ProviderId;
  onProviderChange: (p: ProviderId) => void;
  results: SeriesSummary[];
  selectedSeries: SeriesSummary | null;
  onSelectSeries: (s: SeriesSummary) => void;
  loading: boolean;
  error: string | null;
  onSearch: (query: string, forceRefresh?: boolean) => void;
  titleLanguage: TitleLanguage;
  onTitleLanguageChange: (lang: TitleLanguage) => void;
  onOpenSettings: () => void;
  hasTmdbKey: boolean;
}

const PROVIDER_ORDER: ProviderId[] = ["jikan", "kitsu", "anilist", "tvmaze", "tmdb"];

export const SearchPane: React.FC<SearchPaneProps> = ({
  provider,
  onProviderChange,
  results,
  selectedSeries,
  onSelectSeries,
  loading,
  error,
  onSearch,
  titleLanguage,
  onTitleLanguageChange,
  onOpenSettings,
  hasTmdbKey,
}) => {
  const [query, setQuery] = useState("");
  const isAnimeProvider = PROVIDER_META[provider].isAnime;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query.trim(), false);
    }
  };

  return (
    <section className="flex-1 flex flex-col min-h-0 overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
      {/* Header & Provider Pills */}
      <div className="shrink-0 px-3.5 pt-3 pb-2 space-y-2 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Search className="w-3.5 h-3.5" />
            <span>Find Series</span>
          </div>

          {isAnimeProvider && (
            <div className="flex items-center rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => onTitleLanguageChange("english")}
                className={`px-2 py-0.5 rounded transition-colors ${
                  titleLanguage === "english"
                    ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onTitleLanguageChange("romaji")}
                className={`px-2 py-0.5 rounded transition-colors ${
                  titleLanguage === "romaji"
                    ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Romaji
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1">
          {PROVIDER_ORDER.map((id) => {
            const meta = PROVIDER_META[id];
            const active = id === provider;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onProviderChange(id)}
                title={meta.hint}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {meta.isAnime && <Sparkles className="w-3 h-3 opacity-80" />}
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <form onSubmit={handleSubmit} className="flex gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isAnimeProvider
                  ? `Search anime on ${PROVIDER_META[provider].label}...`
                  : `Search TV series on ${PROVIDER_META[provider].label}...`
              }
              className="w-full h-8 pl-8 pr-7 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Search"}
          </button>
        </form>
      </div>

      {/* Results List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-1">
        {provider === "tmdb" && !hasTmdbKey && !loading && (
          <div className="m-2 p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs flex items-start justify-between gap-2">
            <span>Add your free TMDB API key in Settings to search TMDB.</span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-medium cursor-pointer"
            >
              <Settings className="w-3 h-3" />
              Open
            </button>
          </div>
        )}

        {error && (
          <div className="m-2 p-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs">
            {error}
          </div>
        )}

        {!loading && !error && results.length === 0 && (
          <div className="min-h-full flex flex-col items-center justify-center text-center px-6 py-4 text-slate-400 dark:text-slate-500">
            <Tv className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-xs font-medium">Search for an anime or TV series to begin</p>
            <p className="text-[11px] mt-0.5 opacity-80">{PROVIDER_META[provider].hint}</p>
          </div>
        )}

        {results.map((item) => {
          const isSelected =
            selectedSeries?.provider === item.provider && selectedSeries?.id === item.id;
          const displayTitle = pickSeriesTitle(item, titleLanguage);
          return (
            <button
              key={`${item.provider}-${item.id}`}
              type="button"
              onClick={() => onSelectSeries(item)}
              className={`w-full text-left flex items-center gap-2.5 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isSelected
                  ? "border-indigo-500/60 bg-indigo-50 dark:bg-indigo-500/15"
                  : "border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70"
              }`}
            >
              <div className="w-9 h-12 rounded overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
                {item.posterUrl ? (
                  <img
                    src={item.posterUrl}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Tv className="w-4 h-4 text-slate-400" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {displayTitle}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {item.year && <span>{item.year}</span>}
                  {item.mediaType && (
                    <>
                      <span>·</span>
                      <span>{item.mediaType}</span>
                    </>
                  )}
                  {item.episodeCount != null && (
                    <>
                      <span>·</span>
                      <span>{item.episodeCount} eps</span>
                    </>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
