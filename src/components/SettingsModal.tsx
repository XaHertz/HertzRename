import React, { useEffect, useState } from "react";
import { RotateCcw, Trash2, X } from "lucide-react";
import {
  AppSettings,
  MatchMode,
  PATTERN_PRESETS,
  PATTERN_TOKENS,
  PROVIDER_META,
  ProviderId,
  ThemeMode,
  TitleLanguage,
} from "../lib/types";
import { formatEpisodeFilename } from "../lib/formatter";

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (next: AppSettings) => Promise<void>;
  onClearCache: () => Promise<void>;
}

const PROVIDERS: ProviderId[] = ["jikan", "kitsu", "anilist", "tvmaze", "tmdb"];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onSave,
  onClearCache,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(settings);
    }
  }, [open, settings]);

  if (!open) return null;

  const samplePreview = formatEpisodeFilename(
    "Frieren: Beyond Journey's End",
    "2023",
    1,
    4,
    "The Land Where Souls Rest?",
    "mkv",
    draft
  );

  const insertToken = (token: string) => {
    setDraft((prev) => ({ ...prev, pattern: prev.pattern + token }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Rename Pattern & Settings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize filename templates, sanitization rules, and providers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5 text-xs">
          {/* Rename Pattern */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Filename Pattern
            </label>
            <input
              type="text"
              value={draft.pattern}
              onChange={(e) => setDraft({ ...draft, pattern: e.target.value })}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />

            {/* Token Chips */}
            <div className="flex flex-wrap gap-1.5">
              {PATTERN_TOKENS.map((t) => (
                <button
                  key={t.token}
                  type="button"
                  onClick={() => insertToken(t.token)}
                  title={`Insert ${t.desc}`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-indigo-500 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <code className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    {t.token}
                  </code>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{t.desc}</span>
                </button>
              ))}
            </div>

            {/* Live Preview */}
            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-0.5">
                Live Preview
              </div>
              <div className="font-mono text-xs text-slate-900 dark:text-slate-100 break-all">
                {samplePreview}
              </div>
            </div>

            {/* Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {PATTERN_PRESETS.map((preset) => {
                const active = draft.pattern === preset.pattern;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, pattern: preset.pattern })}
                    className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15"
                        : "border-slate-200 dark:border-slate-700/80 hover:border-indigo-400 bg-slate-50/70 dark:bg-slate-800/50"
                    }`}
                  >
                    <div className="font-semibold text-slate-800 dark:text-slate-100">
                      {preset.label}
                    </div>
                    <code className="block font-mono text-[11px] text-indigo-600 dark:text-indigo-300 mt-0.5">
                      {preset.pattern}
                    </code>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {preset.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Padding & Cleanup */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Number Padding
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-700 dark:text-slate-300">Episode digits (%EZ)</span>
                <select
                  value={draft.padWidth}
                  onChange={(e) => setDraft({ ...draft, padWidth: Number(e.target.value) })}
                  className="h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value={2}>2 (01, 12)</option>
                  <option value={3}>3 (001, 042)</option>
                  <option value={4}>4 (0001)</option>
                </select>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-700 dark:text-slate-300">Season digits (%SZ)</span>
                <select
                  value={draft.seasonPadWidth}
                  onChange={(e) => setDraft({ ...draft, seasonPadWidth: Number(e.target.value) })}
                  className="h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value={2}>2 (01)</option>
                  <option value={1}>1 (1)</option>
                  <option value={3}>3 (001)</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-700 dark:text-slate-300">
                  Replace illegal chars with
                </span>
                <input
                  type="text"
                  maxLength={3}
                  value={draft.illegalCharReplacement}
                  onChange={(e) =>
                    setDraft({ ...draft, illegalCharReplacement: e.target.value })
                  }
                  placeholder="(remove)"
                  className="w-20 h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-center font-mono placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Sanitization
              </div>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={draft.collapseSpaces}
                  onChange={(e) => setDraft({ ...draft, collapseSpaces: e.target.checked })}
                  className="accent-indigo-600"
                />
                Collapse repeated spaces
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={draft.trimDotsAndSpaces}
                  onChange={(e) => setDraft({ ...draft, trimDotsAndSpaces: e.target.checked })}
                  className="accent-indigo-600"
                />
                Trim trailing dots & spaces (Windows-safe)
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={draft.replaceUnderscores}
                  onChange={(e) => setDraft({ ...draft, replaceUnderscores: e.target.checked })}
                  className="accent-indigo-600"
                />
                Replace underscores with spaces
              </label>
            </div>
          </div>

          {/* Providers & Defaults */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Providers & App Defaults
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 dark:text-slate-300 font-medium">
                TMDB API Key (optional — free for non-commercial use)
              </label>
              <input
                type="password"
                value={draft.tmdbApiKey}
                onChange={(e) => setDraft({ ...draft, tmdbApiKey: e.target.value })}
                placeholder="Paste your TMDB v3 API key..."
                className="w-full h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="text-slate-500 dark:text-slate-400 block">Default Provider</span>
                <select
                  value={draft.defaultProvider}
                  onChange={(e) =>
                    setDraft({ ...draft, defaultProvider: e.target.value as ProviderId })
                  }
                  className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {PROVIDERS.map((p) => (
                    <option key={p} value={p}>
                      {PROVIDER_META[p].shortLabel}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-500 dark:text-slate-400 block">Anime Titles</span>
                <select
                  value={draft.animeTitleLanguage}
                  onChange={(e) =>
                    setDraft({ ...draft, animeTitleLanguage: e.target.value as TitleLanguage })
                  }
                  className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="english">English</option>
                  <option value="romaji">Romaji</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-500 dark:text-slate-400 block">Match Mode</span>
                <select
                  value={draft.defaultMatchMode}
                  onChange={(e) =>
                    setDraft({ ...draft, defaultMatchMode: e.target.value as MatchMode })
                  }
                  className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="smart">Smart Match</option>
                  <option value="sequential">Sequential</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-500 dark:text-slate-400 block">Theme</span>
                <select
                  value={draft.theme}
                  onChange={(e) => setDraft({ ...draft, theme: e.target.value as ThemeMode })}
                  className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                  <option value="system">System</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearCache}
              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Cache
            </button>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  pattern: "%N - Episode %EZ - %T",
                  padWidth: 2,
                  seasonPadWidth: 2,
                  illegalCharReplacement: "",
                  trimDotsAndSpaces: true,
                  collapseSpaces: true,
                  replaceUnderscores: false,
                }))
              }
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Pattern
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-8 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
