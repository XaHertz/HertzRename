import React, { useMemo, useRef } from "react";
import { CheckSquare, ListChecks, Loader2, RefreshCw, Square } from "lucide-react";
import { Episode, SeriesSummary, TitleLanguage } from "../lib/types";
import { episodeKey, pickEpisodeTitle, pickSeriesTitle } from "../lib/formatter";

interface EpisodeListProps {
  series: SeriesSummary | null;
  episodes: Episode[];
  loading: boolean;
  error: string | null;
  selectedKeys: Set<string>;
  onChangeSelectedKeys: (next: Set<string>) => void;
  seasonFilter: string;
  onSeasonFilterChange: (val: string) => void;
  hideSpecials: boolean;
  onHideSpecialsChange: (val: boolean) => void;
  seasonOverride: string;
  onSeasonOverrideChange: (val: string) => void;
  titleLanguage: TitleLanguage;
  onRefresh: () => void;
}

export const EpisodeList: React.FC<EpisodeListProps> = ({
  series,
  episodes,
  loading,
  error,
  selectedKeys,
  onChangeSelectedKeys,
  seasonFilter,
  onSeasonFilterChange,
  hideSpecials,
  onHideSpecialsChange,
  seasonOverride,
  onSeasonOverrideChange,
  titleLanguage,
  onRefresh,
}) => {
  const lastClickedIdx = useRef<number | null>(null);

  const seasons = useMemo(() => {
    const set = new Set<number>();
    episodes.forEach((e) => {
      if (!hideSpecials || !e.isSpecial) {
        set.add(e.season);
      }
    });
    return Array.from(set).sort((a, b) => {
      if (a === 0) return 1;
      if (b === 0) return -1;
      return a - b;
    });
  }, [episodes, hideSpecials]);

  const visibleEpisodes = useMemo(() => {
    return episodes.filter((ep) => {
      if (hideSpecials && ep.isSpecial) return false;
      if (seasonFilter !== "all" && String(ep.season) !== seasonFilter) return false;
      return true;
    });
  }, [episodes, hideSpecials, seasonFilter]);

  const allVisibleSelected =
    visibleEpisodes.length > 0 && visibleEpisodes.every((ep) => selectedKeys.has(episodeKey(ep)));
  const selectedVisibleCount = visibleEpisodes.filter((ep) =>
    selectedKeys.has(episodeKey(ep))
  ).length;

  const hasSpecials = episodes.some((e) => e.isSpecial);

  const toggleEpisode = (idx: number, ep: Episode, shiftKey: boolean) => {
    const next = new Set(selectedKeys);
    const key = episodeKey(ep);
    const willSelect = !next.has(key);

    if (shiftKey && lastClickedIdx.current !== null) {
      const start = Math.min(lastClickedIdx.current, idx);
      const end = Math.max(lastClickedIdx.current, idx);
      for (let i = start; i <= end; i++) {
        const target = episodeKey(visibleEpisodes[i]);
        if (willSelect) next.add(target);
        else next.delete(target);
      }
    } else {
      if (willSelect) next.add(key);
      else next.delete(key);
    }

    lastClickedIdx.current = idx;
    onChangeSelectedKeys(next);
  };

  const selectAllVisible = () => {
    const next = new Set(selectedKeys);
    visibleEpisodes.forEach((ep) => next.add(episodeKey(ep)));
    onChangeSelectedKeys(next);
  };

  const clearVisible = () => {
    const next = new Set(selectedKeys);
    visibleEpisodes.forEach((ep) => next.delete(episodeKey(ep)));
    onChangeSelectedKeys(next);
  };

  const parsedOverride =
    seasonOverride.trim() !== "" && !Number.isNaN(Number(seasonOverride))
      ? Math.max(0, Math.floor(Number(seasonOverride)))
      : null;

  return (
    <section className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[var(--adw-sidebar)]">
      {/* Header */}
      <div className="shrink-0 px-4 pt-3 pb-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-1.5">
            <ListChecks className="w-3.5 h-3.5 text-[var(--adw-text-muted)] shrink-0" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--adw-text-muted)] shrink-0">
              Episodes
            </span>
            {series && (
              <span className="text-xs font-medium text-[var(--adw-text)] truncate">
                · {pickSeriesTitle(series, titleLanguage)}
              </span>
            )}
          </div>
          {series && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Force refresh episodes from provider"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--adw-text-muted)] hover:text-[var(--adw-text)] hover:bg-[var(--adw-control)] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          )}
        </div>

        {/* Controls */}
        {series && episodes.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {seasons.length > 1 && (
                <select
                  value={seasonFilter}
                  onChange={(e) => onSeasonFilterChange(e.target.value)}
                  className="h-7 px-2.5 rounded-lg adw-entry text-[11px] font-medium cursor-pointer"
                >
                  <option value="all">
                    All Seasons ({episodes.filter((e) => !hideSpecials || !e.isSpecial).length})
                  </option>
                  {seasons.map((s) => (
                    <option key={s} value={String(s)}>
                      {s === 0 ? "Specials" : `Season ${s}`}
                    </option>
                  ))}
                </select>
              )}

              <label
                className="inline-flex items-center gap-1 text-[var(--adw-text-muted)]"
                title="Override the %S / %SZ season number (handy for split anime seasons)"
              >
                <span className="font-medium">S#</span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={seasonOverride}
                  onChange={(e) => onSeasonOverrideChange(e.target.value)}
                  placeholder="auto"
                  className="w-12 h-7 px-1.5 rounded-lg adw-entry text-center tabular-nums text-[11px]"
                />
              </label>

              {hasSpecials && (
                <label className="inline-flex items-center gap-1.5 px-2 h-7 rounded-lg bg-[var(--adw-control)] text-[var(--adw-text-muted)] cursor-pointer select-none hover:bg-[var(--adw-control-hover)] transition-colors">
                  <input
                    type="checkbox"
                    checked={hideSpecials}
                    onChange={(e) => onHideSpecialsChange(e.target.checked)}
                    className="rounded accent-[#1b78e2]"
                  />
                  <span>No Specials</span>
                </label>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[var(--adw-text-subtle)] tabular-nums font-medium">
                {selectedVisibleCount}/{visibleEpisodes.length}
              </span>
              <button
                type="button"
                onClick={allVisibleSelected ? clearVisible : selectAllVisible}
                className="inline-flex items-center gap-1 h-7 px-2.5 adw-btn-tonal text-[11px] font-medium cursor-pointer"
              >
                {allVisibleSelected ? (
                  <>
                    <Square className="w-3 h-3" /> None
                  </>
                ) : (
                  <>
                    <CheckSquare className="w-3 h-3" /> All
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Boxed Episode List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">
        {loading && (
          <div className="min-h-full flex flex-col items-center justify-center gap-2 text-[var(--adw-text-subtle)] py-4">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--adw-accent)]" />
            <span className="text-xs">Loading episodes…</span>
          </div>
        )}

        {!loading && error && (
          <div className="p-3 rounded-xl bg-[var(--adw-danger-soft)] text-[var(--adw-danger-text)] text-xs">
            {error}
          </div>
        )}

        {!loading && !error && !series && (
          <div className="min-h-full flex items-center justify-center text-xs text-[var(--adw-text-subtle)] px-6 text-center">
            Select a series above to load its episodes.
          </div>
        )}

        {!loading && !error && series && visibleEpisodes.length === 0 && (
          <div className="min-h-full flex items-center justify-center text-xs text-[var(--adw-text-subtle)] px-6 text-center">
            No episodes found for this selection.
          </div>
        )}

        {!loading && !error && visibleEpisodes.length > 0 && (
          <div className="adw-card overflow-hidden divide-y divide-[var(--adw-border)]">
            {visibleEpisodes.map((ep, idx) => {
              const key = episodeKey(ep);
              const checked = selectedKeys.has(key);
              const effectiveSeason = parsedOverride ?? ep.season;
              const title = pickEpisodeTitle(ep, titleLanguage);
              return (
                <div
                  key={key}
                  onClick={(e) => toggleEpisode(idx, ep, e.shiftKey)}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs transition-colors cursor-pointer select-none ${
                    checked
                      ? "bg-[var(--adw-accent-soft)] text-[var(--adw-text)]"
                      : "hover:bg-[var(--adw-control)]/55 text-[var(--adw-text-muted)]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {}}
                    className="accent-[#1b78e2] shrink-0 pointer-events-none"
                  />
                  <span
                    className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 tabular-nums ${
                      checked
                        ? "bg-[var(--adw-accent-soft-strong)] text-[var(--adw-accent-text)]"
                        : "bg-[var(--adw-control)] text-[var(--adw-text-muted)]"
                    }`}
                  >
                    S{String(effectiveSeason).padStart(2, "0")}E{String(ep.number).padStart(2, "0")}
                  </span>
                  <span className="flex-1 min-w-0 truncate font-medium">{title}</span>
                  {ep.isSpecial && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--adw-accent-soft)] text-[var(--adw-accent-text)] shrink-0">
                      SP
                    </span>
                  )}
                  {ep.isFiller && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--adw-warning-soft)] text-[var(--adw-warning-text)] shrink-0">
                      Filler
                    </span>
                  )}
                  {ep.isRecap && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/12 text-purple-600 dark:text-purple-300 shrink-0">
                      Recap
                    </span>
                  )}
                  {ep.airDate && (
                    <span className="text-[11px] text-[var(--adw-text-subtle)] shrink-0 tabular-nums hidden xl:inline">
                      {ep.airDate}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
