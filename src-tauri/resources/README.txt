# Bundled runtime resources
Place a platform `ffmpeg` binary in this folder to ship it inside the app.
`scripts/stage-ffmpeg.mjs` copies one automatically during `tauri build`.
Without it, Ava uses the `ffmpeg` found on the system PATH.
