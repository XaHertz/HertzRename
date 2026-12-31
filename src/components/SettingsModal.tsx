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

const Switch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    data-checked={checked ? "true" : "false"}
    onClick={() => onChange(!checked)}
    className="adw-switch"
  >
    <span className="adw-switch-thumb" />
  </button>
);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 dark:bg-black/55 backdrop-blur-[3px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[var(--adw-window)] shadow-2xl border border-[var(--adw-border-strong)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* AdwHeaderBar */}
        <div className="shrink-0 px-5 py-3.5 bg-[var(--adw-headerbar)] border-b border-[var(--adw-border)] flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--adw-text)]">Preferences</h2>
            <p className="text-[11px] text-[var(--adw-text-subtle)]">
              Filename templates, sanitization rules, and providers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--adw-text-muted)] hover:text-[var(--adw-text)] hover:bg-[var(--adw-control)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5 text-xs">
          {/* Group 1: Rename Pattern */}
          <div className="space-y-2.5">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--adw-text-muted)]">
              Filename Pattern
            </div>

            <div className="adw-card p-3.5 space-y-3">
              <input
                type="text"
                value={draft.pattern}
                onChange={(e) => setDraft({ ...draft, pattern: e.target.value })}
                className="w-full h-9 px-3 adw-entry font-mono text-[13px]"
              />

              {/* Token Chips */}
              <div className="flex flex-wrap gap-1.5">
                {PATTERN_TOKENS.map((t) => (
                  <button
                    key={t.token}
                    type="button"
                    onClick={() => insertToken(t.token)}
                    title={`Insert ${t.desc}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--adw-control)] hover:bg-[var(--adw-accent-soft)] hover:text-[var(--adw-accent-text)] text-[var(--adw-text)] transition-colors cursor-pointer"
                  >
                    <code className="font-mono font-semibold text-[var(--adw-accent-text)]">
                      {t.token}
                    </code>
                    <span className="text-[11px] text-[var(--adw-text-muted)]">{t.desc}</span>
                  </button>
                ))}
              </div>

              {/* Live Preview */}
              <div className="p-3 rounded-xl bg-[var(--adw-success-soft)]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--adw-success-text)] mb-0.5">
                  Live Preview
                </div>
                <div className="font-mono text-xs text-[var(--adw-text)] break-all">
                  {samplePreview}
                </div>
              </div>
            </div>

            {/* Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PATTERN_PRESETS.map((preset) => {
                const active = draft.pattern === preset.pattern;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, pattern: preset.pattern })}
                    className={`text-left p-3 rounded-xl transition-all cursor-pointer ${
                      active
                        ? "bg-[var(--adw-accent-soft)] ring-1.5 ring-[var(--adw-accent)]"
                        : "adw-card hover:bg-[var(--adw-control)]/50"
                    }`}
                  >
                    <div className="font-semibold text-[var(--adw-text)]">{preset.label}</div>
                    <code className="block font-mono text-[11px] text-[var(--adw-accent-text)] mt-0.5">
                      {preset.pattern}
                    </code>
                    <div className="text-[10px] text-[var(--adw-text-subtle)] mt-0.5">
                      {preset.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Group 2: Number Padding */}
          <div className="space-y-2">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--adw-text-muted)]">
              Number Padding
            </div>
            <div className="adw-card overflow-hidden divide-y divide-[var(--adw-border)]">
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-[var(--adw-text)]">Episode digits (%EZ)</div>
                  <div className="text-[11px] text-[var(--adw-text-subtle)]">
                    Zero-padding width for episode numbers
                  </div>
                </div>
                <select
                  value={draft.padWidth}
                  onChange={(e) => setDraft({ ...draft, padWidth: Number(e.target.value) })}
                  className="h-8 px-2.5 adw-entry text-xs cursor-pointer"
                >
                  <option value={2}>2 (01, 12)</option>
                  <option value={3}>3 (001, 042)</option>
                  <option value={4}>4 (0001)</option>
                </select>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-[var(--adw-text)]">Season digits (%SZ)</div>
                  <div className="text-[11px] text-[var(--adw-text-subtle)]">
                    Zero-padding width for season numbers
                  </div>
                </div>
                <select
                  value={draft.seasonPadWidth}
                  onChange={(e) => setDraft({ ...draft, seasonPadWidth: Number(e.target.value) })}
                  className="h-8 px-2.5 adw-entry text-xs cursor-pointer"
                >
                  <option value={2}>2 (01)</option>
                  <option value={1}>1 (1)</option>
                  <option value={3}>3 (001)</option>
                </select>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-[var(--adw-text)]">
                    Replace illegal characters with
                  </div>
                  <div className="text-[11px] text-[var(--adw-text-subtle)]">
                    Leave empty to remove Windows-reserved characters
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={3}
                  value={draft.illegalCharReplacement}
                  onChange={(e) =>
                    setDraft({ ...draft, illegalCharReplacement: e.target.value })
                  }
                  placeholder="(remove)"
                  className="w-24 h-8 px-2 adw-entry text-center font-mono text-xs"
                />
              </div>
            </div>
          </div>

          {/* Group 3: Sanitization */}
          <div className="space-y-2">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--adw-text-muted)]">
              Sanitization
            </div>
            <div className="adw-card overflow-hidden divide-y divide-[var(--adw-border)]">
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-[var(--adw-text)]">Collapse repeated spaces</div>
                  <div className="text-[11px] text-[var(--adw-text-subtle)]">
                    Turns multiple consecutive spaces into one
                  </div>
                </div>
                <Switch
                  checked={draft.collapseSpaces}
                  ariaLabel="Collapse repeated spaces"
                  onChange={(v) => setDraft({ ...draft, collapseSpaces: v })}
                />
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-[var(--adw-text)]">
                    Trim trailing dots &amp; spaces
                  </div>
                  <div className="text-[11px] text-[var(--adw-text-subtle)]">
                    Ensures generated filenames are Windows-safe
                  </div>
                </div>
                <Switch
                  checked={draft.trimDotsAndSpaces}
                  ariaLabel="Trim trailing dots and spaces"
                  onChange={(v) => setDraft({ ...draft, trimDotsAndSpaces: v })}
                />
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-[var(--adw-text)]">
                    Replace underscores with spaces
                  </div>
                  <div className="text-[11px] text-[var(--adw-text-subtle)]">
                    Cleans up underscore-separated titles
                  </div>
                </div>
                <Switch
                  checked={draft.replaceUnderscores}
                  ariaLabel="Replace underscores with spaces"
                  onChange={(v) => setDraft({ ...draft, replaceUnderscores: v })}
                />
              </div>
            </div>
          </div>

          {/* Group 4: Providers & Defaults */}
          <div className="space-y-2">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--adw-text-muted)]">
              Providers &amp; Appearance
            </div>
            <div className="adw-card overflow-hidden divide-y divide-[var(--adw-border)]">
              <div className="px-4 py-3 space-y-1.5">
                <label className="font-medium text-[var(--adw-text)] block">
                  TMDB API Key
                </label>
                <input
                  type="password"
                  value={draft.tmdbApiKey}
                  onChange={(e) => setDraft({ ...draft, tmdbApiKey: e.target.value })}
                  placeholder="Optional — paste your free TMDB v3 API key…"
                  className="w-full h-9 px-3 adw-entry font-mono text-xs"
                />
              </div>

              <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--adw-text-subtle)] block font-medium">
                    Default Provider
                  </span>
                  <select
                    value={draft.defaultProvider}
                    onChange={(e) =>
                      setDraft({ ...draft, defaultProvider: e.target.value as ProviderId })
                    }
                    className="w-full h-8 px-2 adw-entry text-xs cursor-pointer"
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {PROVIDER_META[p].shortLabel}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--adw-text-subtle)] block font-medium">
                    Anime Titles
                  </span>
                  <select
                    value={draft.animeTitleLanguage}
                    onChange={(e) =>
                      setDraft({ ...draft, animeTitleLanguage: e.target.value as TitleLanguage })
                    }
                    className="w-full h-8 px-2 adw-entry text-xs cursor-pointer"
                  >
                    <option value="english">English</option>
                    <option value="romaji">Romaji</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--adw-text-subtle)] block font-medium">
                    Match Mode
                  </span>
                  <select
                    value={draft.defaultMatchMode}
                    onChange={(e) =>
                      setDraft({ ...draft, defaultMatchMode: e.target.value as MatchMode })
                    }
                    className="w-full h-8 px-2 adw-entry text-xs cursor-pointer"
                  >
                    <option value="smart">Smart Match</option>
                    <option value="sequential">Sequential</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--adw-text-subtle)] block font-medium">
                    Theme
                  </span>
                  <select
                    value={draft.theme}
                    onChange={(e) => setDraft({ ...draft, theme: e.target.value as ThemeMode })}
                    className="w-full h-8 px-2 adw-entry text-xs cursor-pointer"
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                    <option value="system">System</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-[var(--adw-border)] bg-[var(--adw-headerbar)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearCache}
              className="h-8 px-3 adw-btn-tonal text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-[var(--adw-text-muted)]" />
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
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-[var(--adw-text-muted)] hover:text-[var(--adw-text)] hover:bg-[var(--adw-control)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Pattern
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3.5 rounded-lg text-xs font-medium text-[var(--adw-text-muted)] hover:text-[var(--adw-text)] hover:bg-[var(--adw-control)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-8 px-4 adw-btn-primary disabled:opacity-45 text-xs font-semibold cursor-pointer"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
