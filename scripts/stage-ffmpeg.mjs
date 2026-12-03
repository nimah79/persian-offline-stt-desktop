#!/usr/bin/env node
/**
 * Stages a platform ffmpeg binary into src-tauri/resources so release bundles
 * are self-contained. Optional: Ava falls back to ffmpeg on PATH.
 *
 * Sources, in order:
 *   1. PERSIAN_STT_FFMPEG_PATH
 *   2. the `ffmpeg-static` dev dependency (installed for this platform)
 *   3. `ffmpeg` on PATH
 *   4. Homebrew locations on macOS
 *
 * Cross-building: install dependencies on the target platform, or set
 * PERSIAN_STT_FFMPEG_PATH to a binary that matches the target CPU. Universal
 * macOS builds skip staging unless you provide a universal ffmpeg.
 */
import { createRequire } from "node:module";
import { copyFileSync, existsSync, mkdirSync, statSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const resources = join(root, "src-tauri", "resources");
const isWindows = process.platform === "win32";
const name = isWindows ? "ffmpeg.exe" : "ffmpeg";
const dest = join(resources, name);
const target = process.env.TAURI_ENV_TARGET_TRIPLE || "";
const universal =
  target.includes("universal") || process.env.PERSIAN_STT_UNIVERSAL === "1";
const hostArch = process.arch === "x64" ? "amd64" : process.arch;
const targetArch =
  process.env.PERSIAN_STT_TARGET_ARCH ||
  (target.includes("aarch64")
    ? "arm64"
    : target.includes("x86_64")
      ? "amd64"
      : hostArch);

mkdirSync(resources, { recursive: true });

function log(message) {
  console.log(`[ffmpeg] ${message}`);
}

if (universal && !process.env.PERSIAN_STT_FFMPEG_PATH) {
  log("universal build: skipping bundled ffmpeg (use a universal binary or system ffmpeg)");
  process.exit(0);
}

if (targetArch !== hostArch && !process.env.PERSIAN_STT_FFMPEG_PATH) {
  log(
    `cross build (${hostArch} -> ${targetArch}): skipping bundled ffmpeg; ` +
      "the app will use ffmpeg from PATH, or set PERSIAN_STT_FFMPEG_PATH to a matching binary",
  );
  process.exit(0);
}

const candidates = [];
if (process.env.PERSIAN_STT_FFMPEG_PATH) {
  candidates.push(process.env.PERSIAN_STT_FFMPEG_PATH);
}
try {
  candidates.push(require("ffmpeg-static"));
} catch {
  /* optional dependency */
}
if (process.platform === "darwin") {
  candidates.push("/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg");
}
candidates.push(isWindows ? "ffmpeg.exe" : "ffmpeg");

function resolveCandidate(candidate) {
  if (!candidate) return null;
  if (candidate.includes("/") || candidate.includes("\\")) {
    return existsSync(candidate) ? candidate : null;
  }
  try {
    const which = isWindows ? "where" : "which";
    const out = execFileSync(which, [candidate], { encoding: "utf8" }).trim().split(/\r?\n/)[0];
    return out && existsSync(out) ? out : null;
  } catch {
    return null;
  }
}

let source = null;
for (const candidate of candidates) {
  source = resolveCandidate(candidate);
  if (source) break;
}

if (!source) {
  log("no ffmpeg found; the app will use ffmpeg from PATH at runtime");
  process.exit(0);
}

try {
  copyFileSync(source, dest);
  if (!isWindows) chmodSync(dest, 0o755);
  const size = (statSync(dest).size / (1024 * 1024)).toFixed(0);
  log(`bundled ${source} -> ${dest} (${size} MB)`);
} catch (error) {
  log(`could not stage ffmpeg: ${error.message}`);
  log("continuing without a bundled binary");
}
