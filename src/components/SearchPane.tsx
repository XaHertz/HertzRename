import React, { useState } from "react";
import { Loader2, Search, Settings, Sparkles, Tv, X } from "lucide-react";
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
    <section className="flex-1 flex flex-col min-h-0 overflow-hidden border-b border-[var(--adw-border)] bg-[var(--adw-sidebar)]">
      {/* Header & Controls */}
      <div className="shrink-0 px-4 pt-3.5 pb-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--adw-text-muted)]">
            <Search className="w-3.5 h-3.5" />
            <span>Find Series</span>
          </div>

          {isAnimeProvider && (
            <div className="adw-segmented flex items-center text-[11px] font-medium">
              <button
                type="button"
                onClick={() => onTitleLanguageChange("english")}
                className={`px-2.5 py-0.5 rounded-[7px] transition-all cursor-pointer ${
                  titleLanguage === "english"
                    ? "adw-segmented-active"
                    : "text-[var(--adw-text-muted)] hover:text-[var(--adw-text)]"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onTitleLanguageChange("romaji")}
                className={`px-2.5 py-0.5 rounded-[7px] transition-all cursor-pointer ${
                  titleLanguage === "romaji"
                    ? "adw-segmented-active"
                    : "text-[var(--adw-text-muted)] hover:text-[var(--adw-text)]"
                }`}
              >
                Romaji
              </button>
            </div>
          )}
        </div>

        {/* Provider Pills */}
        <div className="flex flex-wrap gap-1.5">
          {PROVIDER_ORDER.map((id) => {
            const meta = PROVIDER_META[id];
            const active = id === provider;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onProviderChange(id)}
                title={meta.hint}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-[var(--adw-accent)] text-white shadow-sm"
                    : "bg-[var(--adw-control)] text-[var(--adw-text-muted)] hover:bg-[var(--adw-control-hover)] hover:text-[var(--adw-text)]"
                }`}
              >
                {meta.isAnime && <Sparkles className="w-3 h-3 opacity-80" />}
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Search Entry */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--adw-text-subtle)] pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isAnimeProvider
                  ? `Search Anime on ${PROVIDER_META[provider].label}…`
                  : `Search TV Series on ${PROVIDER_META[provider].label}…`
              }
              className="w-full h-9 pl-9 pr-8 text-[13px] adw-entry"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[var(--adw-text-subtle)] hover:text-[var(--adw-text)] hover:bg-[var(--adw-control-hover)] transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-9 px-3.5 adw-btn-primary disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Search"}
          </button>
        </form>
      </div>

      {/* Results List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">
        {provider === "tmdb" && !hasTmdbKey && !loading && (
          <div className="p-3 rounded-xl bg-[var(--adw-warning-soft)] text-[var(--adw-warning-text)] text-xs flex items-center justify-between gap-2.5 mb-2">
            <span>Add your free TMDB API key in Preferences to search TMDB.</span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--adw-card)] text-[var(--adw-text)] font-medium shadow-sm cursor-pointer"
            >
              <Settings className="w-3 h-3" />
              Open
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-[var(--adw-danger-soft)] text-[var(--adw-danger-text)] text-xs mb-2">
            {error}
          </div>
        )}

        {!loading && !error && results.length === 0 && (
          <div className="min-h-full flex flex-col items-center justify-center text-center px-6 py-4 text-[var(--adw-text-subtle)]">
            <div className="w-11 h-11 rounded-2xl bg-[var(--adw-control)] flex items-center justify-center mb-2.5">
              <Tv className="w-5 h-5 opacity-70" />
            </div>
            <p className="text-xs font-medium text-[var(--adw-text-muted)]">
              Search for an Anime or TV Series
            </p>
            <p className="text-[11px] mt-0.5">{PROVIDER_META[provider].hint}</p>
          </div>
        )}

        {results.length > 0 && (
          <div className="adw-card overflow-hidden divide-y divide-[var(--adw-border)]">
            {results.map((item) => {
              const isSelected =
                selectedSeries?.provider === item.provider && selectedSeries?.id === item.id;
              const displayTitle = pickSeriesTitle(item, titleLanguage);
              return (
                <button
                  key={`${item.provider}-${item.id}`}
                  type="button"
                  onClick={() => onSelectSeries(item)}
                  className={`w-full text-left flex items-center gap-3 px-2.5 py-2 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[var(--adw-accent-soft)]"
                      : "hover:bg-[var(--adw-control)]/55"
                  }`}
                >
                  <div className="w-9 h-12 rounded-lg overflow-hidden shrink-0 bg-[var(--adw-control)] flex items-center justify-center shadow-sm">
                    {item.posterUrl ? (
                      <img
                        src={item.posterUrl}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Tv className="w-4 h-4 text-[var(--adw-text-subtle)]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[13px] font-medium truncate ${
                        isSelected
                          ? "text-[var(--adw-accent-text)]"
                          : "text-[var(--adw-text)]"
                      }`}
                    >
                      {displayTitle}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--adw-text-subtle)] mt-0.5 tabular-nums">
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
        )}
      </div>
    </section>
  );
};
