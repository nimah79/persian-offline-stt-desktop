# NOTICE

Ava (آوا) is a desktop rewrite of the ideas and model packaging documented by
[`ampl0/persian-offline-stt`](https://github.com/ampl0/persian-offline-stt).
That project is MIT-licensed; its Android application, documentation, and Python
pipeline inspired this app. This repository contains an independent desktop
implementation.

## Speech engine

Ava runs [`tinyasr`](https://github.com/dkaraush/tinyasr), a dependency-free Rust
speech recognition library for Zipformer2 TZF models, vendored under
`src-tauri/vendor/tinyasr` (commit `5144cc9dc6251fc6f451d59f3431e1664ab07fc3`).

- tinyasr and the models distributed by its authors: **GNU GPL v3.0 or later**.
- Because Ava links tinyasr, the application source is released under
  **GPL-3.0-or-later**. See `LICENSE`.
- Local patch: `LangInfo::code0` is annotated with
  `#[cfg_attr(not(feature = "c-api"), allow(dead_code))]` because the field is
  only read by the C API, which Ava does not enable. Behavior is unchanged.

## Telegram model packs

- `fa.tzf`, `en.tzf`, and `silero_vad.onnx` are **not** part of this repository.
- They are Telegram documents / Telegram's files. They are **not** MIT-licensed and
  are **not** redistributed here. The app can download the exact files published by
  the upstream `ampl0/persian-offline-stt` release, or import copies you already
  have. Check `NOTICE.md` and Telegram's terms before redistributing them.
- Silero VAD is by the Silero team (MIT); the copy used by Telegram is Telegram's
  distributed build.

## Fonts

[Vazirmatn](https://github.com/rastikerdar/vazirmatn) is bundled under the
SIL Open Font License 1.1 (`public/fonts/OFL.txt`).

## Other components

- Tauri, React, Vite, rusqlite (SQLite), and reqwest are used under their
  respective licenses.
- ffmpeg is invoked as a separate process; if bundled, it remains under its own
  license. Release CI stages the `ffmpeg-static` build for macOS/Linux/Windows
  x64 and BtbN's winarm64 GPL build for Windows arm64. Those are third-party
  binaries; their source is available from the respective upstream projects.
  See `scripts/stage-ffmpeg.mjs`.
