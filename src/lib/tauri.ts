import { invoke } from "@tauri-apps/api/core";
import {
  AppSettings,
  FileEntry,
  ProviderId,
  RenameExecutionResult,
  RenamePreviewItem,
  RenameRequest,
  SeriesDetails,
  SeriesSummary,
  UndoResult,
} from "./types";

export const api = {
  getSettings: () => invoke<AppSettings>("get_settings"),
  saveSettings: (settings: AppSettings) => invoke<AppSettings>("save_settings", { settings }),
  clearCache: () => invoke<void>("clear_cache"),
  searchSeries: (provider: ProviderId, query: string, forceRefresh = false) =>
    invoke<SeriesSummary[]>("search_series", { provider, query, forceRefresh }),
  getSeriesDetails: (provider: ProviderId, seriesId: string, forceRefresh = false) =>
    invoke<SeriesDetails>("get_series_details", { provider, seriesId, forceRefresh }),
  scanMediaPaths: (paths: string[]) => invoke<FileEntry[]>("scan_media_paths", { paths }),
  previewRenames: (requests: RenameRequest[]) =>
    invoke<RenamePreviewItem[]>("preview_renames", { requests }),
  applyRenames: (requests: RenameRequest[]) =>
    invoke<RenameExecutionResult>("apply_renames", { requests }),
  canUndo: () => invoke<boolean>("can_undo"),
  undoLastRename: () => invoke<UndoResult>("undo_last_rename"),
};
