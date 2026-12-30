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
      className={`relative flex flex-col min-h-0 min-w-0 flex-1 overflow-hidden bg-slate-50/70 dark:bg-slate-950 transition-colors ${
        isDraggingOver ? "ring-2 ring-inset ring-indigo-500 bg-indigo-500/5" : ""
      }`}
    >
      {/* Drag overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-3 z-20 rounded-xl border-2 border-dashed border-indigo-500 bg-indigo-500/10 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-indigo-600 dark:text-indigo-300">
          <UploadCloud className="w-10 h-10" />
          <span className="text-sm font-semibold">Drop video files or a folder here</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="shrink-0 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddFiles}
            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Add Files
          </button>
          <button
            type="button"
            onClick={onAddFolder}
            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Add Folder
          </button>
          {files.length > 0 && (
            <button
              type="button"
              onClick={onClearFiles}
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium"
            title="Choose how files are paired to checked episodes"
          >
            <button
              type="button"
              onClick={() => onMatchModeChange("smart")}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                matchMode === "smart"
                  ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Smart Match
            </button>
            <button
              type="button"
              onClick={() => onMatchModeChange("sequential")}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                matchMode === "sequential"
                  ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Sequential
            </button>
          </div>
        </div>
      </div>

      {/* Active Pattern Strip */}
      <div className="shrink-0 px-4 py-1.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-100/60 dark:bg-slate-900/40 flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0 flex items-center gap-2">
          <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">Pattern:</span>
          <code className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-300 font-mono truncate">
            {settings.pattern}
          </code>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="shrink-0 inline-flex items-center gap-1 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 font-medium cursor-pointer"
        >
          <SlidersHorizontal className="w-3 h-3" />
          Edit Pattern
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3">
        {files.length === 0 ? (
          <div
            onClick={onAddFiles}
            className="min-h-full rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700/80 hover:border-indigo-500/70 flex flex-col items-center justify-center text-center p-6 gap-2 transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center mb-1">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Drag & drop episode files or a folder here
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              Supports MKV, MP4, AVI, MOV, WEBM, and companion subtitles (SRT, ASS, VTT). Nothing
              is modified until you click <strong>Apply Rename</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {rows.map((row, idx) => {
              const status = row.preview?.status;
              const isProblem = status === "collision" || status === "exists" || status === "invalid";
              const isUnmatched = !row.episode || !row.newName;
              const isUnchanged = status === "unchanged" || (row.newName === row.file.name && !isProblem);

              return (
                <div
                  key={row.file.path}
                  className={`group rounded-lg border px-3 py-2 bg-white dark:bg-slate-900/80 transition-colors ${
                    isProblem
                      ? "border-rose-500/50 bg-rose-500/5"
                      : isUnmatched
                        ? "border-amber-500/40 bg-amber-500/5"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-[11px] font-mono text-slate-400 w-5 text-right shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Current Filename */}
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            title={row.file.path}
                            className="text-xs text-slate-500 dark:text-slate-400 truncate"
                          >
                            {row.file.name}
                          </span>
                          {row.file.parsedEpisode != null && (
                            <span className="shrink-0 text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 tabular-nums">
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
                          <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                          {row.newName ? (
                            <span
                              title={row.newName}
                              className={`text-xs font-semibold truncate ${
                                isProblem
                                  ? "text-rose-600 dark:text-rose-400"
                                  : isUnchanged
                                    ? "text-slate-500 dark:text-slate-400"
                                    : "text-emerald-700 dark:text-emerald-400"
                              }`}
                            >
                              {row.newName}
                            </span>
                          ) : (
                            <span className="text-xs text-amber-700 dark:text-amber-300 italic">
                              {!series
                                ? "Select a series first"
                                : selectedEpisodes.length === 0
                                  ? "Check episodes to match"
                                  : "No matching episode found"}
                            </span>
                          )}
                        </div>

                        {row.preview?.message && isProblem && (
                          <div className="text-[11px] text-rose-600 dark:text-rose-400">
                            {row.preview.message}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status + Quick Row Actions */}
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {isProblem ? (
                        <span title={row.preview?.message ?? "Conflict"}>
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                        </span>
                      ) : isUnmatched ? (
                        <span title="Unmatched">
                          <MinusCircle className="w-3.5 h-3.5 text-amber-500" />
                        </span>
                      ) : isUnchanged ? (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                          Same
                        </span>
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      )}

                      <div className="flex items-center ml-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => onMoveFile(idx, -1)}
                          disabled={idx === 0}
                          className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-25 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveFile(idx, 1)}
                          disabled={idx === files.length - 1}
                          className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-25 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFile(idx)}
                          className="p-0.5 rounded hover:bg-rose-500/15 hover:text-rose-500 cursor-pointer"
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
      <div className="shrink-0 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span className="font-medium text-emerald-600 dark:text-emerald-400">
            {counts.ready} ready
          </span>
          {counts.unchanged > 0 && (
            <span className="text-slate-500 dark:text-slate-400">{counts.unchanged} same</span>
          )}
          {counts.unmatched > 0 && (
            <span className="text-amber-600 dark:text-amber-400">{counts.unmatched} unmatched</span>
          )}
          {counts.issues > 0 && (
            <span className="font-medium text-rose-600 dark:text-rose-400">
              {counts.issues} {counts.issues === 1 ? "conflict" : "conflicts"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo || applying}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Revert the most recent rename batch"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo Last
          </button>
          <button
            type="button"
            onClick={onApplyRename}
            disabled={counts.ready === 0 || applying}
            className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {applying ? "Renaming..." : `Apply Rename${counts.ready > 0 ? ` (${counts.ready})` : ""}`}
          </button>
        </div>
      </div>
    </section>
  );
};
