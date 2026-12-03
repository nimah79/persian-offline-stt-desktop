# آوا · Ava

<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="128" alt="Ava icon" />
</p>

<p align="center">
  <strong>Native, offline Persian speech-to-text for macOS, Windows, and Linux.</strong><br />
  Telegram's own <code>fa.tzf</code> pack, running on the desktop in a native TZF2 engine.
</p>

<p align="center">
  <img alt="platforms" src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-2dd4bf" />
  <img alt="offline" src="https://img.shields.io/badge/network-none%20needed-4ee0c8" />
  <img alt="engine" src="https://img.shields.io/badge/engine-tinyasr%20%C2%B7%20TZF2-f6b552" />
  <img alt="license" src="https://img.shields.io/badge/code-GPL--3.0--or--later-8b5cf6" />
</p>

---

**Ava** is a complete desktop rewrite of
[`ampl0/persian-offline-stt`](https://github.com/ampl0/persian-offline-stt):
a beautiful, RTL, Persian-first application that transcribes Persian audio and
video **entirely on your machine**, with the text streaming in as it is decoded,
word-level timestamps, a searchable library, and TXT/SRT/VTT/JSON/Markdown export.

It is not a Vosk or Whisper wrapper and it does not substitute a "similar" model.
Ava loads **Telegram's original `fa.tzf` pack** and **`silero_vad.onnx`**, verified
by SHA-256, through [`tinyasr`](https://github.com/dkaraush/tinyasr) — the
open-source, dependency-free Rust implementation of the same Zipformer2 / TZF2
engine family Telegram ships.

<table>
  <tr>
    <td><img src="docs/screenshots/workspace.png" alt="Workspace" /></td>
    <td><img src="docs/screenshots/live.png" alt="Streaming transcription" /></td>
  </tr>
  <tr>
    <td align="center"><em>Drag &amp; drop workspace</em></td>
    <td align="center"><em>Text streams word by word</em></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/detail.png" alt="Transcript detail" /></td>
    <td><img src="docs/screenshots/library.png" alt="Library" /></td>
  </tr>
  <tr>
    <td align="center"><em>Timed transcript + audio player</em></td>
    <td align="center"><em>Searchable library per locale</em></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/models.png" alt="Models" /></td>
    <td><img src="docs/screenshots/settings.png" alt="Settings" /></td>
  </tr>
  <tr>
    <td align="center"><em>Model packs for every locale</em></td>
    <td align="center"><em>Persian RTL settings</em></td>
  </tr>
</table>

> **Why not the Android `.so`?** Telegram's Android engine lives in
> `libtmessages.49.so`, an **arm64 Android ELF** that cannot be `dlopen`ed by
> macOS, Windows, or Linux (different object format, libc, JNI runtime, and OS
> ABI). Ava therefore uses the upstream open-source engine from which that TZF2
> stack comes, and keeps the **exact model files** — same `fa.tzf`, same
> `silero_vad.onnx`, same transcripts. No alternative model is used. This is the
> same choice the original repository's own desktop pipeline documents as the
> portable path.

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Models: the exact Telegram files](#models-the-exact-telegram-files)
- [Audio & video formats](#audio--video-formats)
- [Install & build](#install--build)
  - [macOS (Apple Silicon and Intel)](#macos-apple-silicon-and-intel)
  - [Windows](#windows)
  - [Linux](#linux)
  - [Universal and cross-compiled builds](#universal-and-cross-compiled-builds)
- [Using Ava](#using-ava)
- [Headless CLI](#headless-cli)
- [Where your data lives](#where-your-data-lives)
- [Privacy](#privacy)
- [Project layout](#project-layout)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [Verification](#verification)
- [Licenses](#licenses)
- [فارسی](#فارسی)

---

## Features

- **Native desktop app** — Tauri 2 + Rust + React. No browser server, no Python
  runtime, no network permission. One signed bundle per platform.
- **Exact Telegram models** — `fa.tzf` (34,619,123 bytes, SHA-256
  `9611cbc9…422b`) and `silero_vad.onnx` (2,327,524 bytes), plus the original
  `en.tzf` if you want English. Imported packs keep their own locale code.
- **Telegram-style streaming** — tinyasr emits partial words while it decodes;
  the UI reveals them at a controlled, smooth pace with a blinking caret, instead
  of dumping the finished paragraph.
- **Word-level timeline** — every recognised word carries `start`/`end`; Ava
  stores the flat word stream, sentence-sized segments, and a 180-bucket waveform
  peak array in SQLite.
- **Drag & drop anything** — drop one or many audio/video files on the window.
  ffmpeg extracts the first audio stream and normalizes it to 16 kHz mono PCM.
- **Full audio/video coverage** — MP3, WAV, FLAC, WMA, OGG, Opus, WebA/M4A, AAC,
  AIFF, AMR, AC3, CAF, … and MP4, MOV, WebM, MKV, AVI, M4V, WMV, FLV, MPEG-TS,
  3GP, OGV, VOB, … because ffmpeg does the demuxing.
- **A real library** — every transcript is stored with its source name, media
  kind, duration, locale, model, word count, peaks, segments, words, and dates.
  Search across titles, filenames, and full text; filter by locale.
- **Save converted text** — one-click TXT, SRT, WebVTT, Markdown, or full JSON
  (including the timeline) through the native save dialog; copy the text to the
  clipboard instantly.
- **Audio playback in sync** — the extracted WAV is kept for playback; clicking
  a segment or a word seeks the player. The active cue/word highlights as it
  plays.
- **Model manager** — download the official packs from the upstream release with
  live progress and SHA-256 verification, import any `.tzf`/`.onnx`, inspect the
  languages inside a pack, switch the active pack, and delete packs without
  touching your library.
- **Beautiful Persian UI** — RTL layout, Vazirmatn variable font, dark and light
  themes, saffron/turquoise accents, Alembic-like geometric backdrop, reduced
  motion support.
- **Multi-locale by design** — packages and transcripts are stored per locale, so
  Persian, English, or any other TZF pack you import live side by side.
- **Cross-platform from one codebase** — macOS (arm64/x86_64/universal), Windows
  (x64, arm64), Linux (x64, arm64). See the CI matrix in
  `.github/workflows/build.yml`.

## Screenshots

| Workspace | Streaming |
|---|---|
| ![Workspace](docs/screenshots/workspace.png) | ![Live](docs/screenshots/live.png) |

| Transcript + timeline | Library |
|---|---|
| ![Detail](docs/screenshots/detail.png) | ![Library](docs/screenshots/library.png) |

| Models | Settings |
|---|---|
| ![Models](docs/screenshots/models.png) | ![Settings](docs/screenshots/settings.png) |

First-run setup is shown in [`docs/screenshots/setup.png`](docs/screenshots/setup.png).

## How it works

```
                ┌──────────────────────────── macOS / Windows / Linux ───────────────────────────┐
  drag & drop   │                                                                                │
  or picker ───▶│  ffmpeg  ──▶  16 kHz mono s16 WAV  ──▶  PCM f32  ──▶  tinyasr (TZF2)            │
                │   │             (kept for playback)          │           ├─ fa.tzf             │
                │   │                                          │           ├─ silero_vad.onnx    │
                │   │                                          │           └─ word start/end     │
                │   ▼                                          ▼                                │
                │  peaks[180]                            events: partial / commit              │
                │   │                                          │                                │
                │   └──────────────┬───────────────────────────┘                                │
                │                  ▼                                                            │
                │          SQLite library (ava.db)  ──▶  React RTL UI (Vazirmatn, streaming caret)│
                └────────────────────────────────────────────────────────────────────────────────┘
```

1. **Decode** — `ffmpeg -vn -map 0:a:0 -ac 1 -ar 16000 -c:a pcm_s16le` extracts
   the first audio track from any container.
2. **VAD + streaming recognition** — Silero VAD marks speech; tinyasr's
   `Transcription` decodes sentence-sized pieces with full context, returning
   final words and timings. The backend emits each piece as a `stt://partial`
   event.
3. **Stream** — the React layer keeps a reveal cursor and writes the incoming
   target text at the configured characters/second rate, so the UI behaves like
   Telegram's voice transcription instead of flashing the final result.
4. **Persist** — the backend groups words into readable cues (sentence
   punctuation, ≥1 s pause, or ~12 s), stores words/segments/peaks and metadata in
   SQLite, and writes the normalized WAV under the app data directory.
5. **Play & export** — the detail view renders a real waveform from the stored
   peaks, seeks on cue/word clicks, and renders TXT/SRT/VTT/JSON/MD on demand.

The engine lives in the Rust backend (`src-tauri/vendor/tinyasr`), so inference
runs with SIMD on the native CPU: NEON/i8mm on ARM, AVX2/AVX-512 VNNI on x86,
multi-threaded, with no network and no Python.

## Models: the exact Telegram files

Telegram 13.3 introduced on-device transcription: a Rust engine called `tinyasr`
inside its Android library, fed by a per-language **TZF2** pack and Silero VAD.
The original repository attaches those exact files to its release:

| File | Bytes | SHA-256 |
|---|---:|---|
| `fa.tzf` | 34,619,123 | `9611cbc97a151a205038d7dbb8062d1ad0c7844084706cd4eed804db2305422b` |
| `en.tzf` | 35,860,640 | `3316a3f320c1335b88b9e6707e954b1a3ec184cb8b24d55f14cbe6ab2dd467ed` |
| `silero_vad.onnx` | 2,327,524 | `1a153a22f4509e292a94e67d6f9b85e8deb25b4988682b7e174c65279d8788e3` |

Ava's first-run screen can download them from
`https://github.com/ampl0/persian-offline-stt/releases/tag/v1.0.0` with progress
and SHA-256 verification. You can also use **وارد کردن فایل‌ها** to import files
you already have. Nothing is bundled in this repository: the packs are
Telegram's, not MIT/GPL, and are not redistributed here.

**Any language, not just Persian.** TZF2 packs are per-language. Ava discovers
the language codes inside a pack (`fa.tzf` reports `en, fa`), stores each
transcript's locale, and lets you import additional `.tzf` packs. Those are kept
under `models/` and listed in the Models screen; the library can filter by locale.
This is what "store all STT files for all locales" means in practice: every model
pack and every transcript stays on disk, keyed by locale, with no upload.

> Accuracy is governed by Telegram's pack. `fa.tzf` is a 34.6 MB int4 streaming
> transducer; it punctuates and capitalizes, but it is still a mobile-sized model.
> See the upstream repository for WER and model internals.

## Audio & video formats

Ava delegates demuxing to **ffmpeg**, so support is intentionally broad and does
not depend on the webview:

| Kind | Extensions |
|---|---|
| Audio | `mp3`, `wav`, `flac`, `wma`, `ogg`, `oga`, `opus`, `weba`, `m4a`, `aac`, `aiff`, `aif`, `amr`, `ac3`, `au`, `caf`, `mp2`, `mpga`, `ra`, `wv` |
| Video (audio extracted) | `mp4`, `mov`, `webm`, `mkv`, `avi`, `m4v`, `wmv`, `flv`, `mpg`, `mpeg`, `ts`, `mts`, `m2ts`, `3gp`, `ogv`, `vob`, `divx` |

Drop multiple files at once; they are queued and transcribed one after another.
The first audio stream is used (`-map 0:a:0`). Files without audio fail with a
clear message.

ffmpeg resolution order:

1. `PERSIAN_STT_FFMPEG` environment variable
2. a bundled binary inside the app bundle (`Contents/Resources/resources/ffmpeg`)
3. `ffmpeg` next to the executable
4. `/opt/homebrew/bin`, `/usr/local/bin`, `/usr/bin`
5. `ffmpeg` on `PATH`

During `tauri build`, `scripts/stage-ffmpeg.mjs` copies the `ffmpeg-static`
binary into `src-tauri/resources/` when available, so a normal release bundle is
self-contained. If no binary is found, the app still works with a system ffmpeg.

## Install & build

### Prerequisites

- **Node.js 22+** and npm
- **Rust 1.85+** with `cargo` (Rust 1.100+ recommended because current Tauri
  plugins declare newer MSRVs)
- **ffmpeg** on `PATH` for development (or rely on the staged `ffmpeg-static`)
- **macOS 13 Ventura or newer** (the RTL design system uses modern WebKit CSS)
- Platform toolchain:
  - macOS: Xcode Command Line Tools (`xcode-select --install`)
  - Windows: Microsoft C++ Build Tools + WebView2 (Windows 10/11 usually ships it)
  - Linux: `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`,
    `librsvg2-dev`, `patchelf`, `build-essential`, `pkg-config`, `libssl-dev`

```bash
git clone <this-repo> ava
cd ava
npm install
npm run tauri:dev
```

### macOS (Apple Silicon and Intel)

```bash
npm run build:macos
# -> src-tauri/target/release/bundle/macos/Ava.app
# -> src-tauri/target/release/bundle/dmg/Ava_1.0.0_*.dmg
```

For an Intel build on an Apple Silicon Mac:

```bash
rustup target add x86_64-apple-darwin
npm run tauri build -- --target x86_64-apple-darwin --bundles app,dmg
```

For a Universal 2 app:

```bash
rustup target add aarch64-apple-darwin x86_64-apple-darwin
PERSIAN_STT_UNIVERSAL=1 npm run build:macos:universal
```

Universal builds skip the single-architecture ffmpeg staging step; use a
universal ffmpeg via `PERSIAN_STT_FFMPEG_PATH`, or let the app use the system
`ffmpeg` on each machine.

### Windows

On Windows 10/11 x64:

```powershell
npm install
npm run build:windows
# -> src-tauri/target/release/bundle/nsis/*.exe
# -> src-tauri/target/release/bundle/msi/*.msi
```

Windows arm64: install the Rust `aarch64-pc-windows-msvc` target and build on an
arm64 host (WebView2 arm64 runtime required):

```powershell
rustup target add aarch64-pc-windows-msvc
npm run tauri build -- --target aarch64-pc-windows-msvc
```

### Linux

```bash
sudo apt update
sudo apt install -y build-essential curl wget file libssl-dev libgtk-3-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf ffmpeg
npm install
npm run build:linux
# -> src-tauri/target/release/bundle/appimage/*.AppImage
# -> src-tauri/target/release/bundle/deb/*.deb
```

arm64 Linux (on an arm64 host, or with a cross toolchain):

```bash
rustup target add aarch64-unknown-linux-gnu
npm run tauri build -- --target aarch64-unknown-linux-gnu
```

### Universal and cross-compiled builds

Ava is pure Rust at the inference layer and uses Rustls instead of OpenSSL, so
the Rust side cross-compiles cleanly. The remaining platform-specific pieces are:

- **WebView** — Tauri uses the OS webview; builds must run on the target OS or use
  the platform's official cross toolchain.
- **ffmpeg** — `ffmpeg-static` ships a binary for the host that ran
  `npm install`. For a different target, set `PERSIAN_STT_FFMPEG_PATH` to a
  matching static ffmpeg or ship none and rely on `PATH`. The CI does this for
  Windows arm64 (BtbN's winarm64 build).
- **Signing/notarization** — add your Apple Developer ID / Authenticode
  certificate in CI; Ava does not embed any credentials.

The GitHub Actions workflow builds **six** bundles:

| OS | Architecture | Runner | Artifacts |
|---|---|---|---|
| macOS | arm64 | `macos-15-intel` (cross-built) | `.app.zip`, `.dmg` |
| macOS | amd64 | `macos-15-intel` | `.app.zip`, `.dmg` |
| Linux | amd64 | `ubuntu-22.04` | `.AppImage`, `.deb` |
| Linux | arm64 | `ubuntu-24.04-arm` | `.AppImage`, `.deb` |
| Windows | amd64 | `windows-2022` | NSIS `.exe`, `.msi` |
| Windows | arm64 | `windows-11-arm` | NSIS `.exe` |

On every push and pull request these are uploaded as workflow artifacts. Pushing
a tag also creates a GitHub Release:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The release job downloads all six artifacts and attaches the installers,
`.app.zip` archives, AppImages, and `.deb` packages. Keep the version in
`src-tauri/tauri.conf.json` in sync with the tag.

Notes for maintainers:

- Linux/Windows arm64 use GitHub's `ubuntu-24.04-arm` / `windows-11-arm`
  runners. macOS arm64 is **cross-built on an Intel `macos-15-intel` runner**:
  native arm64 macOS runners frequently sit in the hosted-runner queue, while
  Apple's toolchain and Rust cross-compile to `aarch64-apple-darwin` reliably.
  The workflow downloads the arm64 static ffmpeg and passes it as
  `PERSIAN_STT_FFMPEG_PATH`. If you prefer native arm64 builds, change the
  `macos-arm64` matrix row back to `macos-15` and drop that staging step.
- Builds are unsigned by default. Add your Apple Developer ID / notarization and
  Windows Authenticode secrets to the workflow environment for distributable
  installers.
- `ffmpeg-static` has no Windows arm64 binary. The workflow downloads
  `ffmpeg-master-latest-winarm64-gpl.zip` from BtbN's FFmpeg builds and sets
  `PERSIAN_STT_FFMPEG_PATH`, so the arm64 installer is self-contained too. If you
  cross-compile manually, set `PERSIAN_STT_FFMPEG_PATH` to a matching binary; the
  staging script skips host/target arch mismatches.
- Never attach model packs to a release. Ava downloads or imports them at
  runtime; see [Models](#models-the-exact-telegram-files).

## Using Ava

1. **First run** — install the Persian pack (downloads `fa.tzf` + Silero VAD) or
   import files. The app verifies SHA-256 and stores them under its data folder.
2. **Drop a file** — drag audio/video anywhere on the window, or click
   «انتخاب فایل از رایانه». Multiple files are queued.
3. **Watch it stream** — the stage strip shows decode → engine → recognition →
   save; text appears word by word with a caret.
4. **Open the result** — the detail view has a waveform player, a readable
   transcript, and a word-by-word timeline. Click any cue or word to seek.
5. **Save** — «ذخیره» offers TXT, SRT, WebVTT, JSON (timeline included), or
   Markdown. «کپی متن» copies the plain text.
6. **Come back later** — everything is in the library; search full text, filter by
   locale, rename, re-export, or delete.

Settings include theme (dark/light/system), model pack and language, beam width,
CPU threads, streaming speed, auto-copy, whether to keep the extracted WAV, data
folder shortcuts, and ffmpeg status.

## Headless CLI

The same binary can transcribe without the GUI — useful for scripting, CI, and
verifying a pack:

```bash
"src-tauri/target/release/persian-stt" \
  --transcribe voice.ogg \
  --model /path/to/fa.tzf \
  --vad /path/to/silero_vad.onnx \
  --json

# write subtitles directly
".../persian-stt" --transcribe movie.mp4 --out movie.srt

# inspect a pack's languages
".../persian-stt" --list-langs --model fa.tzf --vad silero_vad.onnx
```

Options: `--lang fa`, `--beam 4`, `--threads 4`, `--json`, `--out <file>`
(`.txt`, `.srt`, `.vtt`, `.json`, `.md`). Defaults are the active pack and VAD in
the app data folder, or `AVA_MODEL` / `AVA_VAD`.

## Where your data lives

| Platform | Folder |
|---|---|
| macOS | `~/Library/Application Support/ir.ava.persianstt` |
| Windows | `%APPDATA%\ir.ava.persianstt` |
| Linux | `~/.local/share/ir.ava.persianstt` (or `$XDG_DATA_HOME/ir.ava.persianstt`) |

```
ir.ava.persianstt/
├── ava.db                 SQLite: transcripts, settings
├── models/
│   ├── manifest.json      source + SHA + discovered languages
│   ├── telegram/fa.tzf    downloaded official pack
│   ├── telegram/en.tzf
│   ├── imported/*.tzf     packs you imported
│   └── shared/silero_vad.onnx
└── audio/<transcript-id>.wav  normalized 16 kHz mono playback copy
```

Transcript rows store: title, source name/path, audio path, media kind, duration,
locale, model filename, full text, segments JSON, words JSON, waveform peaks,
word count, created/updated timestamps. Deleting a transcript removes its WAV
only if it lives inside `audio/` (never the original source).

## Privacy

- No `INTERNET` traffic at runtime except the two optional first-run downloads
  (GitHub release). After that, the app is fully offline.
- No analytics, no crash reporting, no accounts, no telemetry.
- Files never leave the machine; recognition is local.
- The extracted audio and SQLite database stay in the app data folder.
- Network permission is a user action, not a background capability. You can
  import models once and never connect again.

## Project layout

```
.
├── src/                          React + TypeScript UI
│   ├── App.tsx                   app shell, queue, event wiring
│   ├── components/               Sidebar, DropZone, LivePanel, Player, Library,
│   │                             TranscriptView, ModelsView, SettingsView, Setup
│   ├── lib/api.ts                Tauri invoke/listen wrappers + demo fallback
│   ├── lib/demo.ts               browser-only demo data for UI development
│   ├── lib/format.ts             Persian digits, durations, locales, extensions
│   └── styles.css                full RTL design system (Vazirmatn, themes)
├── src-tauri/
│   ├── src/
│   │   ├── lib.rs                Tauri builder, plugins, setup
│   │   ├── commands.rs           invoke handlers
│   │   ├── transcribe.rs         decode → tinyasr → events → SQLite
│   │   ├── headless.rs           CLI transcription
│   │   ├── audio.rs              ffmpeg/ffprobe discovery, decode, WAV read
│   │   ├── models.rs             pack scanning, download, SHA, manifest, import
│   │   ├── db.rs                 SQLite schema + queries
│   │   ├── export.rs             TXT/SRT/VTT/JSON/Markdown rendering
│   │   ├── state.rs              app paths, job registry, model cache
│   │   └── types.rs              shared serde structs + segment grouping
│   ├── vendor/tinyasr/           GPL-3.0 speech engine (vendored source)
│   └── tauri.conf.json           window, bundle, CSP, resources
├── scripts/stage-ffmpeg.mjs      optional self-contained ffmpeg bundling
├── public/fonts/                 Vazirmatn variable woff2 + OFL
├── docs/screenshots/             generated UI screenshots
├── AGENTS.md                     guide for AI coding agents
├── NOTICE.md                     attribution and model licensing
└── LICENSE                       GPL-3.0
```

## Development

```bash
npm run dev          # Vite-only UI with demo data (open http://localhost:1420)
npm run tauri:dev    # real Tauri window + Rust backend
npm run build        # tsc + Vite production build
npm run check        # tsc + cargo check
npm run tauri:build  # production bundles for the host
```

The Vite-only mode automatically uses `src/lib/demo.ts` when
`window.__TAURI_INTERNALS__` is absent, including a simulated streaming
transcription and seeded Persian library. Append `?setup` to preview the
first-run screen.

```bash
# backend-only smoke test with the exact pack
cargo build --manifest-path src-tauri/Cargo.toml --release
./src-tauri/target/release/persian-stt \
  --transcribe sample.ogg \
  --model /path/to/fa.tzf --vad /path/to/silero_vad.onnx --json
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| «ffmpeg پیدا نشد» | Install ffmpeg (`brew install ffmpeg`, `winget install ffmpeg`, `sudo apt install ffmpeg`), set `PERSIAN_STT_FFMPEG`, or stage a binary and rebuild. |
| Download fails / SHA mismatch | Use «وارد کردن فایل‌ها» and pick local `fa.tzf` + `silero_vad.onnx`; the app verifies the pack by loading it. Check that the download is not truncated. |
| «بستهٔ مدل بارگذاری نشد» | Ensure the file is an **uncompressed** `.tzf` (not `.tzf.gz`) and the TZF version is readable (TZF1–TZF7). The upstream release files are verified. |
| No text produced | The file may be silent/music-only, or the audio stream is corrupt; try another file and check the CLI output. |
| App shows setup again | The model files were moved/deleted. Re-import them; the library rows are untouched. |
| Audio player unavailable | `keep_audio` was disabled, or the source moved. The transcript and exports still work. |
| Build fails on `rustc 1.93 is not supported` | Update Rust (`rustup update stable`) — current Tauri plugins require 1.94+. |
| macOS says app is damaged / unsigned | Local unsigned builds are ad-hoc signed; for distribution sign and notarize with your Developer ID. |
| Linux webview is blank | Install `libwebkit2gtk-4.1-dev` and matching runtime; check `WEBKIT_DISABLE_COMPOSITING_MODE=1` on some GPU drivers. |

Logs: run the binary from a terminal (`.../Ava.app/Contents/MacOS/persian-stt`)
to see backend output. The UI also surfaces errors as toasts.

## Verification

The engine integration was verified on macOS arm64 with Telegram's exact pack:

```text
$ persian-stt --list-langs --model fa.tzf --vad silero_vad.onnx
en, fa

$ persian-stt --transcribe fa_test.ogg --model fa.tzf --vad silero_vad.onnx --json
{
  "text": "سلام، این یک پیام صوتی آزمایشی است؛ تلگرام پیام‌های صوتی را به متن تبدیل می‌کند و همه چیز روی گوشی انجام می‌شود.",
  "duration": 10.6145,
  "language": "fa",
  "segments": [ … 3 timed cues … ],
  "words": [ { "text": "سلام،", "start": 0.24, "end": 0.48 }, … ]
}
```

- SHA-256 of the downloaded packs is checked before use.
- The pack is loaded by the engine (`tinyasr::Models::load`) before it is listed.
- `npm run build` performs a strict TypeScript check; `npm run check` also
  compiles the Rust backend.
- The CI matrix builds and uploads macOS, Linux, and Windows bundles for both
  amd64 and arm64, and publishes them on `v*` tags.

## Licenses

- **Ava code:** GPL-3.0-or-later. See [`LICENSE`](LICENSE).
- **tinyasr engine:** GPL-3.0-or-later, vendored at
  `src-tauri/vendor/tinyasr` (commit
  `5144cc9dc6251fc6f451d59f3431e1664ab07fc3`). Because the engine is linked into
  the app, the app is GPL-3.0-or-later.
- **Telegram packs** (`fa.tzf`, `en.tzf`) and `silero_vad.onnx`: Telegram's,
  not redistributed here; download/import them yourself and respect their terms.
- **Vazirmatn:** SIL OFL 1.1 (`public/fonts/OFL.txt`).
- **original project:** MIT (ideas, documentation, Android/Python pipeline).
- **ffmpeg:** separate process, LGPL/GPL depending on the build you ship.

This project is not affiliated with Telegram. See [`NOTICE.md`](NOTICE.md).

---

## فارسی

**آوا** یک برنامهٔ دسکتاپ بومی برای رونویسی آفلاین فارسی است؛ بازنویسی کامل پروژهٔ
[`persian-offline-stt`](https://github.com/ampl0/persian-offline-stt) با رابط فارسی،
راست‌به‌چپ، قلم وزیرمتن و معماری چندسکویی.

- **همان فایل‌های تلگرام:** بستهٔ `fa.tzf` و `silero_vad.onnx` (با بررسی SHA-256)
  روی موتور متن‌باز `tinyasr` (TZF2) اجرا می‌شوند. هیچ مدل جایگزینی استفاده نمی‌شود.
- **جریان زندهٔ متن:** متن همان‌طور که موتور می‌شنود، کلمه‌به‌کلمه نوشته می‌شود.
- **زمان‌بندی:** زمان شروع و پایان هر واژه، بخش‌های جمله‌ای و شکل موج صدا ذخیره می‌شوند.
- **همهٔ قالب‌ها:** صدا (mp3، wav، flac، wma، ogg، opus، weba و…) و ویدیو (mp4، mov،
  webm، mkv و…) با استخراج خودکار صدا؛ کشیدن و رها کردن چند فایل هم‌زمان.
- **کتابخانه و ذخیره:** جست‌وجو در متن‌ها، فیلتر زبان، پخش هم‌زمان با متن، تغییر نام،
  حذف، و خروجی TXT / SRT / VTT / JSON / Markdown.
- **همهٔ زبان‌ها:** هر بستهٔ `.tzf` دیگری را وارد کنید؛ مدل‌ها و رونویسی‌ها به تفکیک
  زبان در حافظهٔ دستگاه می‌مانند.
- **آفلاین:** هیچ داده‌ای آپلود نمی‌شود. تنها اتصال، دانلود اختیاری مدل در اجرای اول است.

ساخت روی macOS:

```bash
npm install
npm run build:macos
```

خروجی در `src-tauri/target/release/bundle/macos/Ava.app` و پوشهٔ `dmg` ساخته می‌شود.
برای ساخت نسخهٔ ویندوز و لینوکس و معماری‌های دیگر، بخش
[Install & build](#install--build) را ببینید.

**مجوز:** کد آوا GPL-3.0-or-later است (به دلیل موتور tinyasr). بسته‌های گفتار
تلگرام متعلق به تلگرام‌اند و در این مخزن توزیع نمی‌شوند.
