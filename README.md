# HertzRename

A fast, lightweight desktop anime & TV series episode renamer built with **Tauri v2**, **Rust**, **React**, and **TypeScript**—inspired by **Rename My TV Series 2**, stripped down to the four core workflows with zero UI freezes.

## Features

- **Search TV Series & Anime** across 5 providers:
  - **MyAnimeList (via Tenrai + Jikan mirror fallback)** — anime-focused, free, no key required, English + Romaji (`title_romanji`) titles, filler/recap badges
  - **Kitsu** — anime-focused, free, no key required
  - **AniList** — anime-focused fallback, free, no key required
  - **TVmaze** — TV series, free, no key required
  - **TMDB** — TV & anime with season grouping (add your free API key in Settings)
- **Episode List** — checkboxes, Shift-click range select, season filter, **No Specials** toggle, **Season # (`S#`) override** for split anime seasons, and force refresh.
- **Rename Panel** — native drag-and-drop (files or folders), **Smart Match** (`S01E02`, `1x02`, `[SubGroup] Show - 02 [1080p]`, `Episode 02`) & **Sequential** pairing, live side-by-side preview, collision/exists/invalid-name checks, safe temp-hop renaming (handles Windows case-only renames), and **Undo Last** batch restore.
- **Rename Pattern Settings** — editable template with clickable tokens (`%N`, `%Y`, `%S`, `%SZ`, `%E`, `%EZ`, `%T`), live sample preview, presets including **`%N - Episode %EZ - %T`** (Single-Season Anime), configurable zero-padding, Windows sanitization rules, and Dark / Light / System theme.

## Development

```powershell
# Install frontend dependencies
npm install

# Run in dev mode (hot reload)
npm run tauri dev

# Build production installer / executable
npm run tauri build
```

> **Windows Note:** If Cargo reports `link.exe not found`, run from the *Developer Command Prompt / PowerShell for VS* or initialize `vcvars64.bat` first.

## License

Licensed under the [Apache License 2.0](LICENSE).
