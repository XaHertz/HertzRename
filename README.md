# HertzRename

A fast, lightweight, and responsive **Anime & TV Series episode renamer** built with **Tauri**, **Rust**, **React**, **TypeScript**, and **Tailwind CSS**, inspired by **Rename My TV Series 2**.

<a href="https://github.com/XaHertz/HertzRename/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/XaHertz/HertzRename?color=1b78e2"></a>
<a><img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20(x64%20%7C%20ARM64)%20%7C%20Linux%20(x64)-1b78e2"></a>
<a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-blue"></a>

![HertzRename showing Overlord episodes matched and previewed for renaming](docs/screenshot.png)

## Contents

- [Features](#features)
- [Supported Metadata Providers](#supported-metadata-providers)
- [Quick Start](#quick-start)
- [Filename Tokens & Presets](#filename-tokens--presets)
- [Supported File Types](#supported-file-types)
- [Development](#development)
- [License](#license)

## Features

- **Episode List** — Checkboxes, Shift-click range selection, season filter, **No Specials** toggle, **Season # (`S#`) override** for split anime seasons, and force refresh.
- **Smart & Sequential Matching** — Drag and drop files or entire folders. Pair episodes automatically with **Smart Match** (`S01E02`, `1x02`, `[SubGroup] Show - 02 [1080p]`, `Episode 02`) or strictly in order with **Sequential** mode.
- **Safe Renaming** — Live side-by-side preview with collision, already-exists, and invalid-filename checks. Uses temp-hop renaming (so case-only renames work on Windows) and includes **Undo Last** batch restore.
- **Customizable Templates** — Editable filename pattern with clickable tokens, live preview, configurable zero-padding, and Windows-safe sanitization rules.
- **Clean, Responsive UI** — Libadwaita-inspired design with a unified header bar and quick Light/Dark toggle (**Light** by default, or **Dark / Light / System** in Preferences).

## Supported Metadata Providers

| Provider | Focus | API Key | Notes |
| --- | --- | --- | --- |
| **MAL (Tenrai)** | Anime | Not required | Primary `api.tenrai.org/v1` with automatic `jikan.lucashdo.com/v4` fallback, English + Romaji titles, filler/recap badges |
| **Kitsu** | Anime | Not required | Backfills missing, generic, and Romaji episode titles via AniZip |
| **AniList** | Anime | Not required | Uses AniZip as the primary episode metadata source with accurate episode counts |
| **TVmaze** | TV Series | Not required | Free TV episode metadata |
| **TMDB** | TV & Anime | Required | Season grouping — add your free API key in **Preferences** |

## Quick Start

1. **Pick a provider** and search for your Anime or TV Series.
2. **Select the episodes** you want to rename (filter by season, toggle specials, or override `S#` if needed).
3. **Add your files** via drag-and-drop or the file/folder picker.
4. **Review the live preview** for conflicts, then click **Rename**. Use **Undo Last** if you want to revert the batch.

## Filename Tokens & Presets

Available template tokens:

| Token | Description | Example |
| --- | --- | --- |
| `%N` | Show Name | `Frieren Beyond Journey's End` |
| `%Y` | Year | `2023` |
| `%S` | Season number | `1` |
| `%SZ` | Zero-padded season | `01` |
| `%E` | Episode number | `4` |
| `%EZ` | Zero-padded episode | `04` |
| `%T` | Episode title | `The Land Where Souls Rest` |

Built-in presets (configurable in **Preferences**):

- **Single-Season Anime** *(default)*: `%N - Episode %EZ - %T`
- **Plex / Jellyfin**: `%N - S%SZE%EZ - %T`
- **Anime Bracket**: `[%N] %EZ - %T`
- **Compact**: `%N %Sx%EZ %T`

Sanitization options include illegal-character replacement, trimming trailing dots and spaces, collapsing duplicate spaces, and replacing underscores.

## Supported File Types

- **Video:** `.mkv`, `.mp4`, `.avi`, `.mov`, `.wmv`, `.webm`, `.m4v`, `.flv`, `.ts`, `.mpg`, `.mpeg`, `.ogm`, `.m2ts`
- **Subtitles:** `.srt`, `.ass`, `.ssa`, `.vtt`, `.sub`

## Development

### Requirements

**All platforms**
- [Node.js](https://nodejs.org/) (LTS) with `npm`
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain via `rustup`)

**Windows**
- **Microsoft C++ Build Tools** (Visual Studio Build Tools with the *Desktop development with C++* workload, which provides `link.exe`)
- **WebView2 Runtime** (pre-installed on Windows 11 and modern Windows 10)

**Linux (Ubuntu / Debian)**
```bash
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev patchelf rpm
```

### Setup & Commands

```bash
# Install frontend dependencies
npm install

# Run in development mode with hot reload
npm run tauri dev

# Build production installer(s)
npm run tauri build

# Windows: build release binary without creating an installer
npx tauri build --no-bundle

# Run offline Rust unit tests
cargo test --manifest-path src-tauri/Cargo.toml
```

> **Windows Build Notes**
> - If Cargo reports `link.exe not found`, run from the *Developer Command Prompt / PowerShell for VS*, or initialize `vcvars64.bat` before running `cargo` / `tauri` commands.
> - Always build release executables through `npm run tauri build` or `npx tauri build --no-bundle`. Avoid raw `cargo build --release`, which omits Tauri's `custom-protocol` feature and causes the app to look for `http://localhost:1420`.

## License

Licensed under the [Apache License 2.0](LICENSE).
