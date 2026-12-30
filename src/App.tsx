import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { AlertCircle, CheckCircle2, Settings, Sparkles, X } from "lucide-react";
import { SearchPane } from "./components/SearchPane";
import { EpisodeList } from "./components/EpisodeList";
import { buildPairedRows, RenamePanel } from "./components/RenamePanel";
import { SettingsModal } from "./components/SettingsModal";
import { api } from "./lib/tauri";
import { episodeKey } from "./lib/formatter";
import {
  AppSettings,
  DEFAULT_SETTINGS,
  Episode,
  FileEntry,
  MatchMode,
  ProviderId,
  RenamePreviewItem,
  SeriesSummary,
  TitleLanguage,
} from "./lib/types";

interface Toast {
  id: number;
  kind: "success" | "error" | "info";
  text: string;
}

const MEDIA_FILTER_EXTS = [
  "mkv",
  "mp4",
  "avi",
  "mov",
  "wmv",
  "webm",
  "m4v",
  "flv",
  "ts",
  "mpg",
  "mpeg",
  "ogm",
  "m2ts",
  "srt",
  "ass",
  "ssa",
  "vtt",
  "sub",
];

function applyThemeClass(theme: AppSettings["theme"]) {
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else if (theme === "light") {
    root.classList.remove("dark");
  } else {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.classList.toggle("dark", prefersDark);
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [provider, setProvider] = useState<ProviderId>(DEFAULT_SETTINGS.defaultProvider);
  const [matchMode, setMatchMode] = useState<MatchMode>(DEFAULT_SETTINGS.defaultMatchMode);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Search state
  const [searchResults, setSearchResults] = useState<SeriesSummary[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchReqId = useRef(0);

  // Selected series & episodes
  const [selectedSeries, setSelectedSeries] = useState<SeriesSummary | null>(null);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [episodesError, setEpisodesError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [seasonFilter, setSeasonFilter] = useState("all");
  const [hideSpecials, setHideSpecials] = useState(true);
  const [seasonOverride, setSeasonOverride] = useState("");
  const detailsReqId = useRef(0);

  // Files & rename state
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [previews, setPreviews] = useState<Map<string, RenamePreviewItem>>(new Map());
  const [applying, setApplying] = useState(false);
  const [canUndo, setCanUndo] = useState(false);

  // Toast notifications
  const [toast, setToast] = useState<Toast | null>(null);
  const showToast = useCallback((kind: Toast["kind"], text: string) => {
    setToast({ id: Date.now(), kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Initial settings load
  useEffect(() => {
    applyThemeClass(DEFAULT_SETTINGS.theme);
    api
      .getSettings()
      .then((loaded) => {
        setSettings(loaded);
        setProvider(loaded.defaultProvider);
        setMatchMode(loaded.defaultMatchMode);
        applyThemeClass(loaded.theme);
      })
      .catch(() => {});
    api.canUndo().then(setCanUndo).catch(() => {});
  }, []);

  useEffect(() => {
    applyThemeClass(settings.theme);
  }, [settings.theme]);

  const addScannedPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;
      try {
        const scanned = await api.scanMediaPaths(paths);
        if (scanned.length === 0) {
          showToast("info", "No supported video or subtitle files found.");
          return;
        }
        setFiles((prev) => {
          const existing = new Set(prev.map((f) => f.path.toLowerCase()));
          const merged = [...prev];
          for (const item of scanned) {
            if (!existing.has(item.path.toLowerCase())) {
              existing.add(item.path.toLowerCase());
              merged.push(item);
            }
          }
          return merged;
        });
      } catch (e) {
        showToast("error", String(e));
      }
    },
    [showToast]
  );

  // Native Tauri drag-and-drop listener
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "enter" || event.payload.type === "over") {
          setIsDraggingOver(true);
        } else if (event.payload.type === "leave") {
          setIsDraggingOver(false);
        } else if (event.payload.type === "drop") {
          setIsDraggingOver(false);
          addScannedPaths(event.payload.paths);
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, [addScannedPaths]);

  const handleSearch = async (query: string, forceRefresh = false) => {
    const reqId = ++searchReqId.current;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const results = await api.searchSeries(provider, query, forceRefresh);
      if (reqId === searchReqId.current) {
        setSearchResults(results);
        if (results.length === 0) {
          setSearchError("No matching series found. Try another keyword or provider.");
        }
      }
    } catch (e) {
      if (reqId === searchReqId.current) {
        setSearchError(String(e));
        setSearchResults([]);
      }
    } finally {
      if (reqId === searchReqId.current) {
        setSearchLoading(false);
      }
    }
  };

  const loadSeriesDetails = useCallback(async (series: SeriesSummary, forceRefresh = false) => {
    const reqId = ++detailsReqId.current;
    setSelectedSeries(series);
    setEpisodesLoading(true);
    setEpisodesError(null);
    setSeasonFilter("all");
    setSeasonOverride("");
    try {
      const details = await api.getSeriesDetails(series.provider, series.id, forceRefresh);
      if (reqId === detailsReqId.current) {
        setSelectedSeries(details.series);
        setEpisodes(details.episodes);
        const regularKeys = new Set(
          details.episodes.filter((ep) => !ep.isSpecial).map((ep) => episodeKey(ep))
        );
        setSelectedKeys(regularKeys);
      }
    } catch (e) {
      if (reqId === detailsReqId.current) {
        setEpisodes([]);
        setSelectedKeys(new Set());
        setEpisodesError(String(e));
      }
    } finally {
      if (reqId === detailsReqId.current) {
        setEpisodesLoading(false);
      }
    }
  }, []);

  const handleProviderChange = (next: ProviderId) => {
    setProvider(next);
    setSearchError(null);
    setSearchResults([]);
  };

  const handleTitleLanguageChange = async (lang: TitleLanguage) => {
    const next = { ...settings, animeTitleLanguage: lang };
    setSettings(next);
    try {
      await api.saveSettings(next);
    } catch {
      // Keep UI responsive even if persist fails
    }
  };

  const handleSaveSettings = async (next: AppSettings) => {
    const saved = await api.saveSettings(next);
    setSettings(saved);
    applyThemeClass(saved.theme);
    showToast("success", "Settings saved.");
  };

  const handleClearCache = async () => {
    await api.clearCache();
    showToast("info", "Metadata cache cleared.");
  };

  const handleAddFiles = async () => {
    try {
      const picked = await openDialog({
        multiple: true,
        directory: false,
        filters: [{ name: "Video & Subtitle Files", extensions: MEDIA_FILTER_EXTS }],
      });
      if (!picked) return;
      const paths = Array.isArray(picked) ? picked : [picked];
      await addScannedPaths(paths);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleAddFolder = async () => {
    try {
      const picked = await openDialog({
        multiple: false,
        directory: true,
      });
      if (!picked || Array.isArray(picked)) return;
      await addScannedPaths([picked]);
    } catch (e) {
      showToast("error", String(e));
    }
  };

  const handleMoveFile = (idx: number, delta: -1 | 1) => {
    setFiles((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleRemoveFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const checkedEpisodes = useMemo(() => {
    return episodes.filter((ep) => {
      if (hideSpecials && ep.isSpecial) return false;
      if (seasonFilter !== "all" && String(ep.season) !== seasonFilter) return false;
      return selectedKeys.has(episodeKey(ep));
    });
  }, [episodes, hideSpecials, seasonFilter, selectedKeys]);

  // Debounced Rust-side filesystem conflict / reserved-name verification
  useEffect(() => {
    if (files.length === 0 || !selectedSeries || checkedEpisodes.length === 0) {
      setPreviews(new Map());
      return;
    }
    const timer = setTimeout(() => {
      const rows = buildPairedRows(
        files,
        checkedEpisodes,
        selectedSeries,
        settings,
        seasonOverride,
        matchMode
      );
      const requests = rows
        .filter((r) => r.newName != null)
        .map((r) => ({ sourcePath: r.file.path, newName: r.newName! }));

      if (requests.length === 0) {
        setPreviews(new Map());
        return;
      }

      api
        .previewRenames(requests)
        .then((items) => {
          const map = new Map<string, RenamePreviewItem>();
          for (const item of items) {
            map.set(item.sourcePath, item);
          }
          setPreviews(map);
        })
        .catch(() => {});
    }, 100);

    return () => clearTimeout(timer);
  }, [files, checkedEpisodes, selectedSeries, settings, seasonOverride, matchMode]);

  const handleApplyRename = async () => {
    if (!selectedSeries) return;
    const rows = buildPairedRows(
      files,
      checkedEpisodes,
      selectedSeries,
      settings,
      seasonOverride,
      matchMode,
      previews
    );
    const requests = rows
      .filter((r) => r.newName != null && (!r.preview || r.preview.status === "ok"))
      .map((r) => ({ sourcePath: r.file.path, newName: r.newName! }));

    if (requests.length === 0) return;

    setApplying(true);
    try {
      const res = await api.applyRenames(requests);
      setCanUndo(res.canUndo);

      if (res.renamedCount > 0) {
        const renamedBySrc = new Map<string, string>();
        for (const req of requests) {
          renamedBySrc.set(req.sourcePath, req.newName);
        }
        const failedSet = new Set(res.errors.map((e) => e.sourcePath));
        setFiles((prev) =>
          prev.map((f) => {
            const nextName = renamedBySrc.get(f.path);
            if (!nextName || failedSet.has(f.path)) return f;
            const sep = f.dir.includes("\\") ? "\\" : "/";
            const nextPath = f.dir ? `${f.dir}${sep}${nextName}` : nextName;
            const dot = nextName.lastIndexOf(".");
            return {
              ...f,
              path: nextPath,
              name: nextName,
              stem: dot > 0 ? nextName.slice(0, dot) : nextName,
            };
          })
        );
      }

      if (res.errors.length > 0) {
        showToast(
          "error",
          `Renamed ${res.renamedCount}, failed ${res.errors.length}: ${res.errors[0].error}`
        );
      } else {
        showToast(
          "success",
          `Renamed ${res.renamedCount} ${res.renamedCount === 1 ? "file" : "files"}.`
        );
      }
    } catch (e) {
      showToast("error", String(e));
    } finally {
      setApplying(false);
    }
  };

  const handleUndo = async () => {
    try {
      const res = await api.undoLastRename();
      setCanUndo(res.canUndo);
      setFiles([]);
      setPreviews(new Map());
      if (res.errors.length > 0) {
        showToast(
          "error",
          `Restored ${res.restoredCount}, errors: ${res.errors[0].error}`
        );
      } else {
        showToast(
          "success",
          `Undid last batch — restored ${res.restoredCount} ${
            res.restoredCount === 1 ? "file" : "files"
          }.`
        );
      }
    } catch (e) {
      showToast("error", String(e));
    }
  };

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none">
      {/* Top Bar */}
      <header className="h-11 shrink-0 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-600 to-sky-500 flex items-center justify-center text-white shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="text-sm font-bold tracking-tight">HertzRename</span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">
            Fast anime &amp; TV episode renamer
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="h-7 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          Settings
        </button>
      </header>

      {/* Main Dual-Pane Body */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col md:flex-row">
        {/* Left Pane: Search + Episode List */}
        <div className="w-full h-[55%] md:h-full md:w-[44%] lg:w-[42%] md:max-w-[540px] md:min-w-[340px] shrink-0 min-h-0 overflow-hidden flex flex-col border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800">
          <div className="h-[44%] min-h-0 overflow-hidden flex flex-col">
            <SearchPane
              provider={provider}
              onProviderChange={handleProviderChange}
              results={searchResults}
              selectedSeries={selectedSeries}
              onSelectSeries={(s) => loadSeriesDetails(s, false)}
              loading={searchLoading}
              error={searchError}
              onSearch={handleSearch}
              titleLanguage={settings.animeTitleLanguage}
              onTitleLanguageChange={handleTitleLanguageChange}
              onOpenSettings={() => setSettingsOpen(true)}
              hasTmdbKey={settings.tmdbApiKey.trim().length > 0}
            />
          </div>
          <div className="h-[56%] min-h-0 overflow-hidden flex flex-col">
            <EpisodeList
              series={selectedSeries}
              episodes={episodes}
              loading={episodesLoading}
              error={episodesError}
              selectedKeys={selectedKeys}
              onChangeSelectedKeys={setSelectedKeys}
              seasonFilter={seasonFilter}
              onSeasonFilterChange={setSeasonFilter}
              hideSpecials={hideSpecials}
              onHideSpecialsChange={setHideSpecials}
              seasonOverride={seasonOverride}
              onSeasonOverrideChange={setSeasonOverride}
              titleLanguage={settings.animeTitleLanguage}
              onRefresh={() => selectedSeries && loadSeriesDetails(selectedSeries, true)}
            />
          </div>
        </div>

        {/* Right Pane: Rename Panel */}
        <RenamePanel
          files={files}
          onAddFiles={handleAddFiles}
          onAddFolder={handleAddFolder}
          onClearFiles={() => {
            setFiles([]);
            setPreviews(new Map());
          }}
          onMoveFile={handleMoveFile}
          onRemoveFile={handleRemoveFile}
          selectedEpisodes={checkedEpisodes}
          series={selectedSeries}
          settings={settings}
          seasonOverride={seasonOverride}
          matchMode={matchMode}
          onMatchModeChange={setMatchMode}
          isDraggingOver={isDraggingOver}
          previews={previews}
          onApplyRename={handleApplyRename}
          applying={applying}
          canUndo={canUndo}
          onUndo={handleUndo}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </main>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onClearCache={handleClearCache}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-[68px] right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-lg shadow-lg border text-xs font-medium ${
            toast.kind === "success"
              ? "bg-emerald-600 text-white border-emerald-500"
              : toast.kind === "error"
                ? "bg-rose-600 text-white border-rose-500"
                : "bg-slate-800 text-slate-100 border-slate-700"
          }`}
        >
          {toast.kind === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span className="max-w-xs truncate">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
