# AGENTS.md

Guidance for AI coding agents working in this repository. Read it before editing.
It describes the invariants that keep the app correct, the contracts between the
Rust backend and the React frontend, and the checks expected before finishing.

## 1. What this project is

**Ava (آوا)** is a native, offline Persian speech-to-text desktop app. It is a
rewrite of [`ampl0/persian-offline-stt`](https://github.com/ampl0/persian-offline-stt)
with:

- a Tauri 2 shell (Rust) and a React 19 + TypeScript + Vite UI,
- the original Telegram TZF2 model packs (`fa.tzf`, `en.tzf`) and
  `silero_vad.onnx`,
- the `tinyasr` Rust engine vendored at `src-tauri/vendor/tinyasr`,
- ffmpeg for demuxing/decoding any audio or video input,
- SQLite for a persistent transcript library with word-level timelines.

### Non-negotiable product invariants

1. **Use the exact model files.** Do not swap in Vosk, Whisper, sherpa-onnx, or a
   re-trained model. `fa.tzf`, `en.tzf`, and `silero_vad.onnx` come from the
   upstream release (`https://github.com/ampl0/persian-offline-stt/releases/tag/v1.0.0`).
   Their SHA-256 values are constants in `src-tauri/src/models.rs`; keep them in
   sync with the upstream release if it ever changes.
2. **Do not commit or bundle model files.** They are Telegram's and are not
   redistributable under this project's license. The app downloads or imports
   them at runtime.
3. **The UI is Persian and RTL.** Every user-visible string is Persian; the
   document direction is `rtl`. Technical paths, filenames, and `.tzf` names may
   stay Latin and use `.mono`.
4. **Vazirmatn is the only UI typeface.** Use `public/fonts/Vazirmatn[wght].woff2`
   and the `--font` token. Do not add another font family.
5. **No runtime network except optional model downloads.** Recognition,
   playback, export, and library access must remain fully local.
6. **The app is GPL-3.0-or-later** because tinyasr is GPL-3.0-or-later. Do not add
   dependencies with incompatible licenses without updating `NOTICE.md`.

## 2. Quick commands

```bash
npm install                 # Node 22+
npm run dev                 # Vite UI only, demo data, http://localhost:1420
npm run tauri:dev           # real desktop window (Rust + webview)
npm run build               # tsc --noEmit + vite build
npm run check               # tsc --noEmit + cargo check
npm run tauri:build         # bundle for the host platform
npm run build:macos         # .app + .dmg
npm run build:windows       # NSIS + MSI
npm run build:linux         # AppImage + deb
```

Rust lives in `src-tauri`. If several toolchains are installed and `cargo` is not
on `PATH`, invoke it explicitly, e.g.
`$HOME/.rustup/toolchains/stable-aarch64-apple-darwin/bin/cargo`.

Headless smoke test (no GUI, uses the real pipeline):

```bash
cargo build --manifest-path src-tauri/Cargo.toml --release
./src-tauri/target/release/persian-stt \
  --transcribe sample.ogg \
  --model /path/to/fa.tzf \
  --vad /path/to/silero_vad.onnx \
  --json
```

`--list-langs` prints the language codes discovered inside a pack. `--out
file.srt` renders subtitles. The same binary launches the GUI when no CLI flag is
present.

## 3. Repository map

```
src/
  App.tsx                 app shell, bootstrap, queue, event wiring, navigation
  types.ts                frontend mirror of Rust payloads (keep in sync!)
  components/
    Sidebar.tsx           brand, nav, recent transcripts, status
    DropZone.tsx          hero / drag target
    LivePanel.tsx         stage strip + streaming text + typewriter hook
    Player.tsx            audio element, waveform, seek, speed
    TranscriptView.tsx    detail header, tabs, segments, words, export, delete
    Library.tsx           search, locale chips, cards
    ModelsView.tsx        install/download, packs, inspect, activate, delete
    SettingsView.tsx      theme, model/locale, beam/threads, paths, about
    SetupScreen.tsx       first-run model install/import gate
    Toasts.tsx / ui.tsx   shared primitives
  lib/
    api.ts                invoke/listen wrappers; selects demo mode outside Tauri
    demo.ts               seeded demo library + fake streaming (browser only)
    format.ts             Persian digits, durations, dates, locales, extensions
  styles.css              complete RTL design system; CSS variables for themes
src-tauri/
  src/lib.rs              plugin setup + invoke handler registration
  src/commands.rs         all #[tauri::command] handlers
  src/transcribe.rs       decode → model cache → tinyasr → events → SQLite
  src/headless.rs         CLI pipeline (same engine, no Tauri)
  src/audio.rs            ffmpeg/ffprobe discovery, decode, WAV → f32
  src/models.rs           scan, manifest, download+SHA, import, delete, inspect
  src/db.rs               schema, migrations, CRUD
  src/export.rs           TXT/SRT/VTT/JSON/MD rendering
  src/state.rs            app paths, job registry, model cache
  src/types.rs            serde types + word→cue grouping
  vendor/tinyasr/         vendored GPL engine (do not edit unless necessary)
  tauri.conf.json         window, CSP, asset protocol scope, resources
  capabilities/default.json
scripts/stage-ffmpeg.mjs  optional ffmpeg bundling during build
docs/screenshots/         UI screenshots used by README
```

## 4. Backend contracts

### 4.1 Commands (`src-tauri/src/commands.rs`)

| Command | Arguments | Returns |
|---|---|---|
| `get_bootstrap` | — | `Bootstrap` (paths, packs, VAD, settings, ffmpeg, platform) |
| `save_settings` | `{ settings: Settings }` | repaired `Settings` |
| `list_transcripts` | `{ query, locale }` | `TranscriptSummary[]` |
| `get_transcript` | `{ id }` | `TranscriptDetail` |
| `delete_transcript` | `{ id }` | `void` |
| `rename_transcript` | `{ id, title }` | `void` |
| `export_transcript` | `{ id, format, dest }` | written path |
| `install_models` | `{ locale }` | `ModelPack[]` |
| `import_models` | `{ paths }` | `ModelPack[]` |
| `delete_model` | `{ path }` | `ModelPack[]` |
| `inspect_model` | `{ path }` | language codes (`string[]`) |
| `transcribe_file` | `{ request: TranscribeRequest }` | `job_id` (returns immediately) |
| `cancel_transcription` | `{ jobId }` | `void` |

Tauri camelCases command argument names in JS (`jobId` → `job_id`), but **struct
field names are snake_case** and are not transformed inside `request`/`settings`.

### 4.2 Events

| Event | Payload | When |
|---|---|---|
| `stt://stage` | `StagePayload { job_id, file_name, stage, progress }` | decode / load / transcribe / save |
| `stt://partial` | `PartialPayload { job_id, text, segments, words, progress, language }` | after every decoded piece |
| `stt://done` | `DonePayload { job_id, transcript, elapsed_ms }` | after SQLite insert |
| `stt://error` | `ErrorPayload { job_id, message, canceled }` | failure or cancellation |
| `models://progress` | `ModelProgress { file, label, received, total, progress }` | download progress |

`job_id` is also the transcript id after success, which is why the queue can open
a finished item by `jobId`.

### 4.3 Transcription pipeline (`transcribe.rs`)

1. Resolve model (`request.model_path` → settings → first pack) and VAD.
2. Resolve ffmpeg (`audio::resolve_ffmpeg`, which also checks bundle resources).
3. Allocate `job_id`, register `Arc<Job>` (atomic cancel flag + child handle).
4. `spawn_blocking`:
   - `audio::decode` → `audio/<job>.wav` (16 kHz mono s16);
   - `audio::read_wav` → `Vec<f32>`;
   - load/caches `tinyasr::Models` keyed by model/VAD path + mtime;
   - `Models::set_threads(settings.threads)`;
   - choose a language the pack actually contains (prefer requested, then `fa`,
     then first);
   - iterate `tinyasr::Transcription`, append words, emit partials, check cancel;
   - group words into cues with `types::group_words`;
   - compute 180 waveform peaks from PCM;
   - insert into SQLite, emit done.
5. Any failure deletes the partial WAV and emits `stt://error`.
6. The job is always removed from the registry.

### 4.4 Data model / SQLite

`db.rs` opens `ava.db` with WAL and migrates via `PRAGMA user_version`
(currently 2). `transcripts` columns:

```
id, title, source_name, source_path, audio_path, media_kind, duration,
locale, model, text, segments_json, words_json, peaks_json, word_count,
created_at, updated_at
```

`settings` is a key/value table; key `app` stores the serialized `Settings`.
There is no model table: model state is discovered from the filesystem and
`models/manifest.json`. Do not add a column or table without a versioned
migration.

### 4.5 Model storage / lifecycle

- `models::scan` walks `models/**/*.tzf`; locale comes from the manifest or the
  filename stem (last `-`/`_` segment).
- `models::find_vad` prefers `models/shared/silero_vad.onnx`, then any `.onnx`
  whose name contains `vad`.
- `models::install` downloads `fa.tzf`/`en.tzf` + VAD from the upstream release,
  checks SHA-256 during streaming, writes `.part`, then renames.
- `models::import_files` copies `.tzf`/`.onnx`, validates packs by loading them
  with the current VAD, and records discovered languages in the manifest.
- Never write outside the app data `models/` directory from these commands.

## 5. Frontend contracts

### 5.1 Tauri vs demo mode

`src/lib/api.ts` checks `window.__TAURI_INTERNALS__`. In a normal browser it
delegates to `src/lib/demo.ts`, which provides a seeded Persian library and a
simulated streaming transcription. This exists for UI development, screenshots,
and design review; production always runs in Tauri. Keep demo payloads identical
in shape to the Rust types.

### 5.2 Event wiring and queue

- Listeners are registered once in `App.tsx` with refs for current job/settings.
- `pendingRef` resolves the queue promise on `stt://done` / rejects on
  `stt://error`; cancellation is a rejection with `canceled: true` and produces no
  toast.
- Do not set `activeJob` state without also setting `activeJobRef`; the event
  handlers read the ref.
- Files are processed sequentially (`runningRef`); do not parallelize model
  inference by spawning multiple jobs — `Models` is guarded by a mutex and the
  UI designs a single live stream.

### 5.3 Streaming animation

`LivePanel` keeps a reveal cursor and writes `target.slice(0, visible)` at
`settings.stream_speed / 25` characters every 40 ms. This pacing is deliberate:
inference can finish much faster than real time, and the product requirement is
Telegram-like progressive text. Preserve the caret and auto-scroll.

### 5.4 Persian UI conventions

- Use `faNum()` for digits in UI; durations use `formatDuration()`.
- Use ZWNJ in Persian compounds (`میشود`, `پیامهای`, `زمانبندی`, `کتابخانهٔ`).
- Avoid literal English in labels; technical identifiers (`.tzf`, `ffmpeg`,
  `tinyasr`, file paths) are exceptions and use `.mono` with `dir=ltr`.
- Persian question marks `؟` and semicolons `؛`.
- Keep the existing warm dark palette and saffron/turquoise accents; CSS tokens
  are in `:root` and `[data-theme="light"]`.
- Respect `prefers-reduced-motion` (the global rule disables animations).

### 5.5 Design system

Do not introduce Tailwind or a component library. The app uses a hand-written
design system in `src/styles.css`:

- `.app`, `.sidebar`, `.topbar`, `.content`, `.view`, `.panel`
- `.btn`, `.btn-primary`, `.btn-ghost`, `.icon-btn`
- `.badge-*`, `.chip`, `.segmented`, `.toggle-row`, `.switch`, `.progress`
- `.dropzone`, `.orb`, `.live-panel`, `.stream-card`, `.caret`
- `.lib-card`, `.detail-*`, `.segment`, `.word-chip`, `.player`, `.waveform`
- `.setup-*`, `.toast-*`, `.modal-*`

Use CSS variables (`--bg`, `--panel`, `--text`, `--muted`, `--line`, `--accent`,
`--teal`, `--danger`, `--radius-*`, `--ease`) rather than hard-coded colors.
Dark is the default; light must remain legible.

## 6. Configuration and platform details

### Tauri window / security

`tauri.conf.json`:

- macOS overlay title bar with traffic lights at `(18, 22)`; the top bar reserves
  100 px of inline-end padding for them.
- CSP allows `ipc:` / `http://ipc.localhost`, asset protocol media, inline styles,
  and local fonts. If you add a remote resource you must update the CSP and,
  ideally, don't — the app is offline.
- `assetProtocol.scope` includes `$APPDATA/**`; the audio player uses
  `convertFileSrc(stored_wav)`.

### ffmpeg

`audio::resolve_ffmpeg` tries:

1. `PERSIAN_STT_FFMPEG`
2. bundle resources (`resource_dir/ffmpeg`, `resource_dir/resources/ffmpeg`)
3. executable directory / adjacent Resources
4. Homebrew and `/usr/local/bin`, `/usr/bin`
5. `ffmpeg` on `PATH`

`scripts/stage-ffmpeg.mjs` copies `ffmpeg-static` into `src-tauri/resources/`
before build. It is optional; a missing binary only disables compressed/video
input. For cross-target builds, stage a binary matching the target, or rely on
the system ffmpeg. Universal macOS builds skip staging unless
`PERSIAN_STT_UNIVERSAL` is unset and a universal binary is provided.

### Cross-platform

- Engine: pure Rust (`tinyasr`), `std` feature, SIMD runtime dispatch. Builds for
  aarch64/x86_64 macOS, Linux, Windows, plus arm64 variants.
- HTTP: `reqwest` with `rustls-tls` (no OpenSSL dependency).
- SQLite: `rusqlite` with `bundled`.
- ffmpeg is the only external runtime binary; see above.
- `ffmpeg-static` is an **optional** dependency so `npm ci` succeeds on Windows
  arm64, where no binary exists. `scripts/stage-ffmpeg.mjs` compares
  `PERSIAN_STT_TARGET_ARCH` with the host arch and skips mismatched cross builds;
  those targets use `ffmpeg` from PATH.
- Release CI is `.github/workflows/build.yml`:
  - `check` — Linux typecheck + `cargo check`.
  - `build` — matrix of macOS arm64/amd64, Linux amd64/arm64, Windows
    amd64/arm64; uploads artifacts.
  - `release` — on `v*` tags, downloads all artifacts and publishes a GitHub
    Release.
  - Linux/Windows arm64 use `ubuntu-24.04-arm` / `windows-11-arm`. macOS builds
    both run on `macos-15-intel`; arm64 is cross-compiled to
    `aarch64-apple-darwin` because native arm64 macOS runners can queue for a
    long time. Keep runner labels and `PERSIAN_STT_TARGET_ARCH` aligned with the
    matrix.
  - macOS arm64 cross-builds stage `ffmpeg-static`'s darwin-arm64 binary via
    `PERSIAN_STT_FFMPEG_PATH`, since the Intel host's `ffmpeg-static` is x64.
  - Windows arm64 has no `ffmpeg-static` binary; CI downloads BtbN's winarm64
    ffmpeg and sets `PERSIAN_STT_FFMPEG_PATH` before `tauri build`.

## 7. Change recipes

### Add a backend command

1. Add the handler in `src-tauri/src/commands.rs` (return `Result<T, String>`).
2. Register it in `generate_handler!` in `src-tauri/src/lib.rs`.
3. Add a typed wrapper in `src/lib/api.ts` (and a demo equivalent if the UI uses
   it in browser mode).
4. Mirror payload types in `src/types.ts`.
5. Add capabilities only if you use a new Tauri plugin/API.

### Add an export format

1. Implement rendering in `src-tauri/src/export.rs`.
2. Add the extension/handler in `pickExportPath` in `src/lib/api.ts`.
3. Add a menu entry in `TranscriptView.tsx`.
4. Keep SRT/VTT timestamps locale-neutral (`00:00:00,000`).

### Add a locale pack

1. Import any uncompressed `.tzf` (TZF1–TZF7) through Models → Import.
2. `models::import_files` copies it, loads it, records discovered language codes
   in `models/manifest.json`, and the UI lists it.
3. To offer a one-click official download, add URL + SHA to
   `src-tauri/src/models.rs` and a card in `ModelsView.tsx`. Only add upstream
   files you may reference; never commit the pack.

## 8. Testing checklist

Run before declaring work complete:

```bash
npm run build                         # strict TS + Vite
cargo check --manifest-path src-tauri/Cargo.toml
cargo build --manifest-path src-tauri/Cargo.toml --release
```

Engine smoke test (requires a pack + VAD + any speech clip):

```bash
./src-tauri/target/release/persian-stt --list-langs --model fa.tzf --vad silero_vad.onnx
./src-tauri/target/release/persian-stt --transcribe clip.ogg --model fa.tzf --vad silero_vad.onnx --json
```

Expected: `en, fa`, non-empty Persian text, `segments`, and `words` with
`start`/`end`. A 10 s clip should finish quickly in a release build.

UI checks (`npm run dev`):

- The demo library renders cards; opening a card shows waveform + 3+ cues.
- «انتخاب فایل» in demo mode starts a simulated transcription; text streams with
  a caret; on completion the detail opens and the library count increments.
- Settings changes persist (demo) and theme switches dark/light.
- `?setup` shows the first-run screen with install/import/skip.
- No uncaught console errors (a favicon 404 should not occur).

Bundle check:

```bash
npm run tauri:build
# macOS: open src-tauri/target/release/bundle/macos/Ava.app
```

Verify the app launches, creates `ava.db`, and reads a seeded
`models/telegram/fa.tzf` (check the settings row).

## 9. Pitfalls

- **Rust MSRV:** current `tauri-plugin-dialog`/`fs` require Rust ≥ 1.94. If
  `cargo` says a crate requires 1.94, run `rustup update stable`; do not pin Tauri
  to old versions without checking compatibility.
- **Model loading is expensive** (~2 s, ~46 MB RAM). Keep the cache keyed by
  path + mtime; do not reload per piece.
- **Do not hold a `std::sync::MutexGuard` across `.await`.** The transcription
  loop is synchronous inside `spawn_blocking`; keep it that way.
- **Progress events can arrive before `invoke` resolves** with the job id. The
  frontend accepts partials while `pendingRef` is set; preserve that.
- **`tinyasr::Transcription` is an iterator that borrows `Models`.** Do not call
  `transcription.lang()` while iterating with `for … in &mut`; use `while let
  Some(piece) = transcription.next()` or capture the language first.
- **Cancel is cooperative.** Cancellation kills ffmpeg and is checked between
  decoded pieces/words. Do not expect an immediate interrupt inside a single
  tinyasr decode.
- **Model packs are proprietary.** Never add them to git, Docker images, release
  artifacts, or test fixtures.
- **Tauri assets:** audio playback only works if the path is inside the
  `assetProtocol` scope and `convertFileSrc` is used. Do not pass `file://` URLs
  to `<audio>`.
- **DB migrations:** bump `user_version` and write an idempotent migration; never
  edit the schema without considering existing installs.
- **Persian text in code:** use ZWNJ, `؟`, `؛`; avoid Arabic `ي`/`ك` where Persian
  `ی`/`ک` is intended.
- **Vendored tinyasr:** patch only for a concrete bug, record the change in
  `NOTICE.md`/commit message, and keep it GPL-compatible.

## 10. Definition of done

A change is complete when:

- `npm run build` and `cargo check` pass,
- the headless CLI still transcribes the sample with the exact pack,
- the relevant UI flow works in demo mode and, when possible, inside
  `npm run tauri:dev`,
- Persian/RTL text and dark/light themes remain intact,
- no model files, secrets, `target/`, `node_modules/`, or staged ffmpeg binaries
  are staged for commit,
- README/AGENTS are updated if commands, data paths, or contracts changed.
