import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  FilePlus2,
  FolderOpen,
  MinusCircle,
  Play,
  SlidersHorizontal,
  Trash2,
  Undo2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  AppSettings,
  Episode,
  FileEntry,
  MatchMode,
  RenamePreviewItem,
  SeriesSummary,
} from "../lib/types";
import { formatEpisodeFilename, pickEpisodeTitle, pickSeriesTitle } from "../lib/formatter";

export interface PairedRow {
  file: FileEntry;
  episode: Episode | null;
  effectiveSeason: number | null;
  newName: string | null;
  preview?: RenamePreviewItem;
}

interface RenamePanelProps {
  files: FileEntry[];
  onAddFiles: () => void;
  onAddFolder: () => void;
  onClearFiles: () => void;
  onMoveFile: (index: number, delta: -1 | 1) => void;
  onRemoveFile: (index: number) => void;
  selectedEpisodes: Episode[];
  series: SeriesSummary | null;
  settings: AppSettings;
  seasonOverride: string;
  matchMode: MatchMode;
  onMatchModeChange: (m: MatchMode) => void;
  isDraggingOver: boolean;
  previews: Map<string, RenamePreviewItem>;
  onApplyRename: () => void;
  applying: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onOpenSettings: () => void;
}

export function buildPairedRows(
  files: FileEntry[],
  selectedEpisodes: Episode[],
  series: SeriesSummary | null,
  settings: AppSettings,
  seasonOverride: string,
  matchMode: MatchMode,
  previews?: Map<string, RenamePreviewItem>
): PairedRow[] {
  const overrideNum =
    seasonOverride.trim() !== "" && !Number.isNaN(Number(seasonOverride))
      ? Math.max(0, Math.floor(Number(seasonOverride)))
      : null;

  const showTitle = series ? pickSeriesTitle(series, settings.animeTitleLanguage) : "";
  const year = series?.year ?? null;

  return files.map((file, idx) => {
    let ep: Episode | null = null;
    if (selectedEpisodes.length > 0) {
      if (matchMode === "sequential") {
        ep = selectedEpisodes[idx] ?? null;
      } else {
        // Smart match: try (season, episode) first, then episode number match, then fallback to nothing.
        if (file.parsedEpisode != null) {
          if (file.parsedSeason != null && overrideNum == null) {
            ep =
              selectedEpisodes.find(
                (e) => e.season === file.parsedSeason && e.number === file.parsedEpisode
              ) ?? null;
          }
          if (!ep) {
            ep = selectedEpisodes.find((e) => e.number === file.parsedEpisode) ?? null;
          }
        }
      }
    }

    const effectiveSeason = ep ? overrideNum ?? ep.season : null;
    const newName =
      ep && series
        ? formatEpisodeFilename(
            showTitle,
            year,
            effectiveSeason ?? 1,
            ep.number,
            pickEpisodeTitle(ep, settings.animeTitleLanguage),
            file.ext,
            settings
          )
        : null;

    return {
      file,
      episode: ep,
      effectiveSeason,
      newName,
      preview: previews?.get(file.path),
    };
  });
}

export const RenamePanel: React.FC<RenamePanelProps> = ({
  files,
  onAddFiles,
  onAddFolder,
  onClearFiles,
  onMoveFile,
  onRemoveFile,
  selectedEpisodes,
  series,
  settings,
  seasonOverride,
  matchMode,
  onMatchModeChange,
  isDraggingOver,
  previews,
  onApplyRename,
  applying,
  canUndo,
  onUndo,
  onOpenSettings,
}) => {
  const rows = useMemo(
    () =>
      buildPairedRows(
        files,
        selectedEpisodes,
        series,
        settings,
        seasonOverride,
        matchMode,
        previews
      ),
    [files, selectedEpisodes, series, settings, seasonOverride, matchMode, previews]
  );

  const counts = useMemo(() => {
    let ready = 0;
    let unchanged = 0;
    let unmatched = 0;
    let issues = 0;

    for (const r of rows) {
      if (!r.episode || !r.newName) {
        unmatched++;
      } else if (r.preview) {
        if (r.preview.status === "ok") ready++;
        else if (r.preview.status === "unchanged") unchanged++;
        else issues++;
      } else if (r.newName === r.file.name) {
        unchanged++;
      } else {
        ready++;
      }
    }
    return { ready, unchanged, unmatched, issues };
  }, [rows]);

  return (
    <section
      className={`relative flex flex-col min-h-0 min-w-0 flex-1 overflow-hidden bg-[var(--adw-window)] transition-colors ${
        isDraggingOver ? "bg-[var(--adw-accent-soft)]" : ""
      }`}
    >
      {/* Drag overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-4 z-20 rounded-2xl border-2 border-dashed border-[var(--adw-accent)] bg-[var(--adw-card)]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2.5 text-[var(--adw-accent-text)]">
          <div className="w-14 h-14 rounded-2xl bg-[var(--adw-accent-soft)] flex items-center justify-center">
            <UploadCloud className="w-7 h-7" />
          </div>
          <span className="text-sm font-semibold">Drop video files or a folder here</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="shrink-0 px-4 pt-3.5 pb-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAddFiles}
            className="h-8 px-3 adw-btn-tonal text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-[var(--adw-text-muted)]" />
            Add Files
          </button>
          <button
            type="button"
            onClick={onAddFolder}
            className="h-8 px-3 adw-btn-tonal text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[var(--adw-text-muted)]" />
            Add Folder
          </button>
          {files.length > 0 && (
            <button
              type="button"
              onClick={onClearFiles}
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--adw-text-muted)] hover:text-[var(--adw-danger-text)] hover:bg-[var(--adw-danger-soft)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        <div
          className="adw-segmented flex items-center text-xs font-medium"
          title="Choose how files are paired to checked episodes"
        >
          <button
            type="button"
            onClick={() => onMatchModeChange("smart")}
            className={`px-3 py-1 rounded-[7px] transition-all cursor-pointer ${
              matchMode === "smart"
                ? "adw-segmented-active"
                : "text-[var(--adw-text-muted)] hover:text-[var(--adw-text)]"
            }`}
          >
            Smart Match
          </button>
          <button
            type="button"
            onClick={() => onMatchModeChange("sequential")}
            className={`px-3 py-1 rounded-[7px] transition-all cursor-pointer ${
              matchMode === "sequential"
                ? "adw-segmented-active"
                : "text-[var(--adw-text-muted)] hover:text-[var(--adw-text)]"
            }`}
          >
            Sequential
          </button>
        </div>
      </div>

      {/* Active Pattern Strip */}
      <div className="shrink-0 px-4 pb-2.5">
        <div className="px-3 py-1.5 rounded-xl bg-[var(--adw-card)]/75 border border-[var(--adw-border)] flex items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0 flex items-center gap-2">
            <span className="text-[var(--adw-text-subtle)] font-medium shrink-0">Pattern</span>
            <code className="px-2 py-0.5 rounded-md bg-[var(--adw-accent-soft)] text-[var(--adw-accent-text)] font-mono truncate">
              {settings.pattern}
            </code>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[var(--adw-text-muted)] hover:text-[var(--adw-accent-text)] hover:bg-[var(--adw-accent-soft)] font-medium transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            Edit
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4">
        {files.length === 0 ? (
          <div
            onClick={onAddFiles}
            className="min-h-full rounded-2xl border-2 border-dashed border-[var(--adw-border-strong)] bg-[var(--adw-card)]/55 hover:bg-[var(--adw-card)] hover:border-[var(--adw-accent)]/60 flex flex-col items-center justify-center text-center p-8 gap-2.5 transition-all cursor-pointer"
          >
            <div className="w-14 h-14 rounded-2xl bg-[var(--adw-accent-soft)] text-[var(--adw-accent)] flex items-center justify-center mb-1">
              <UploadCloud className="w-7 h-7" />
            </div>
            <p className="text-sm font-semibold text-[var(--adw-text)]">
              Drop episode files or a folder here
            </p>
            <p className="text-xs text-[var(--adw-text-muted)] max-w-sm leading-relaxed">
              Supports MKV, MP4, AVI, MOV, WEBM, and companion subtitles (SRT, ASS, VTT). Nothing
              is changed until you click <strong className="text-[var(--adw-text)]">Apply Rename</strong>.
            </p>
            <span className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--adw-control)] text-xs font-medium text-[var(--adw-text)]">
              <FilePlus2 className="w-3.5 h-3.5 text-[var(--adw-text-muted)]" />
              Browse files…
            </span>
          </div>
        ) : (
          <div className="adw-card overflow-hidden divide-y divide-[var(--adw-border)]">
            {rows.map((row, idx) => {
              const status = row.preview?.status;
              const isProblem =
                status === "collision" || status === "exists" || status === "invalid";
              const isUnmatched = !row.episode || !row.newName;
              const isUnchanged =
                status === "unchanged" || (row.newName === row.file.name && !isProblem);

              return (
                <div
                  key={row.file.path}
                  className={`group px-3.5 py-2.5 transition-colors ${
                    isProblem
                      ? "bg-[var(--adw-danger-soft)]"
                      : isUnmatched
                        ? "bg-[var(--adw-warning-soft)]/60"
                        : "hover:bg-[var(--adw-control)]/45"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className="text-[11px] font-mono text-[var(--adw-text-subtle)] w-5 text-right shrink-0 tabular-nums pt-0.5">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Current Filename */}
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            title={row.file.path}
                            className="text-xs text-[var(--adw-text-muted)] truncate"
                          >
                            {row.file.name}
                          </span>
                          {row.file.parsedEpisode != null && (
                            <span className="shrink-0 text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-md bg-[var(--adw-control)] text-[var(--adw-text-muted)] tabular-nums">
                              {row.file.parsedSeason != null
                                ? `S${String(row.file.parsedSeason).padStart(2, "0")}E${String(
                                    row.file.parsedEpisode
                                  ).padStart(2, "0")}`
                                : `Ep ${row.file.parsedEpisode}`}
                            </span>
                          )}
                        </div>

                        {/* New Filename Preview */}
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ArrowRight className="w-3 h-3 text-[var(--adw-text-subtle)] shrink-0" />
                          {row.newName ? (
                            <span
                              title={row.newName}
                              className={`text-[12.5px] font-semibold truncate ${
                                isProblem
                                  ? "text-[var(--adw-danger-text)]"
                                  : isUnchanged
                                    ? "text-[var(--adw-text-subtle)]"
                                    : "text-[var(--adw-success-text)]"
                              }`}
                            >
                              {row.newName}
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--adw-warning-text)] italic">
                              {!series
                                ? "Select a series first"
                                : selectedEpisodes.length === 0
                                  ? "Check episodes to match"
                                  : "No matching episode found"}
                            </span>
                          )}
                        </div>

                        {row.preview?.message && isProblem && (
                          <div className="text-[11px] text-[var(--adw-danger-text)]">
                            {row.preview.message}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status + Quick Row Actions */}
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {isProblem ? (
                        <span title={row.preview?.message ?? "Conflict"}>
                          <AlertTriangle className="w-4 h-4 text-[var(--adw-danger)]" />
                        </span>
                      ) : isUnmatched ? (
                        <span title="Unmatched">
                          <MinusCircle className="w-4 h-4 text-[var(--adw-warning)]" />
                        </span>
                      ) : isUnchanged ? (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--adw-control)] text-[var(--adw-text-subtle)]">
                          Same
                        </span>
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[var(--adw-success)]" />
                      )}

                      <div className="flex items-center ml-1 opacity-55 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => onMoveFile(idx, -1)}
                          disabled={idx === 0}
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--adw-control-hover)] disabled:opacity-25 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveFile(idx, 1)}
                          disabled={idx === files.length - 1}
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--adw-control-hover)] disabled:opacity-25 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFile(idx)}
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--adw-danger-soft)] hover:text-[var(--adw-danger)] cursor-pointer"
                          title="Remove from list"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="shrink-0 px-4 py-3 border-t border-[var(--adw-border)] bg-[var(--adw-headerbar)] flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--adw-success-soft)] text-[var(--adw-success-text)] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--adw-success)]" />
            {counts.ready} ready
          </span>
          {counts.unchanged > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[var(--adw-control)] text-[var(--adw-text-muted)] font-medium">
              {counts.unchanged} same
            </span>
          )}
          {counts.unmatched > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[var(--adw-warning-soft)] text-[var(--adw-warning-text)] font-medium">
              {counts.unmatched} unmatched
            </span>
          )}
          {counts.issues > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[var(--adw-danger-soft)] text-[var(--adw-danger-text)] font-medium">
              {counts.issues} {counts.issues === 1 ? "conflict" : "conflicts"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo || applying}
            className="h-9 px-3.5 adw-btn-tonal disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            title="Revert the most recent rename batch"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo Last
          </button>
          <button
            type="button"
            onClick={onApplyRename}
            disabled={counts.ready === 0 || applying}
            className="h-9 px-4 adw-btn-primary disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {applying ? "Renaming…" : `Apply Rename${counts.ready > 0 ? ` (${counts.ready})` : ""}`}
          </button>
        </div>
      </div>
    </section>
  );
};
