import type {
  Bootstrap,
  DonePayload,
  ErrorPayload,
  ModelPack,
  ModelProgress,
  PartialPayload,
  Segment,
  Settings,
  StagePayload,
  TranscribeRequest,
  TranscriptDetail,
  TranscriptSummary,
  Word,
} from "../types";
import { baseName, extensionOf, fileStem } from "./format";

type Handler = (payload: unknown) => void;

const listeners = new Map<string, Set<Handler>>();

export function demoListen<T>(event: string, handler: (payload: T) => void): () => void {
  const set = listeners.get(event) ?? new Set<Handler>();
  set.add(handler as Handler);
  listeners.set(event, set);
  return () => set.delete(handler as Handler);
}

function emit(event: string, payload: unknown) {
  listeners.get(event)?.forEach((handler) => handler(payload));
}

const WORDS: Array<[string, number, number]> = [
  ["سلام،", 0.24, 0.48],
  ["این", 1.36, 1.4],
  ["یک", 1.68, 1.72],
  ["پیام", 2.0, 2.04],
  ["صوتی", 2.28, 2.56],
  ["آزمایشی", 2.8, 3.32],
  ["است؛", 3.64, 3.68],
  ["تلگرام", 4.6, 5.0],
  ["پیام‌های", 5.28, 5.6],
  ["صوتی", 5.76, 6.08],
  ["را", 6.08, 6.2],
  ["به", 6.2, 6.36],
  ["متن", 6.36, 6.72],
  ["تبدیل", 6.72, 7.2],
  ["می‌کند", 7.2, 7.24],
  ["و", 7.52, 7.56],
  ["همه", 7.8, 7.84],
  ["چیز", 8.04, 8.36],
  ["روی", 8.36, 8.4],
  ["گوشی", 8.6, 8.84],
  ["انجام", 9.12, 9.16],
  ["می‌شود.", 9.56, 9.6],
];

function makeWords(): Word[] {
  return WORDS.map(([text, start, end]) => ({ text, start, end, join: false }));
}

function segmentFrom(words: Word[]): Segment {
  return {
    start: words[0]?.start ?? 0,
    end: words[words.length - 1]?.end ?? 0,
    text: words.map((w) => w.text).join(" "),
  };
}

function peaks(seed = 1): number[] {
  return Array.from({ length: 180 }, (_, i) => {
    const v =
      Math.abs(Math.sin((i + seed) * 0.37)) * Math.abs(Math.cos((i + seed) * 0.11)) +
      Math.abs(Math.sin((i + seed) * 0.71)) * 0.28;
    const envelope = Math.min(1, i / 12) * Math.min(1, (180 - i) / 12);
    return Math.max(0.06, v * envelope);
  });
}

function detailFrom(
  id: string,
  title: string,
  source: string,
  duration: number,
  words: Word[],
  createdOffset: number,
  locale = "fa",
): TranscriptDetail {
  const now = Math.floor(Date.now() / 1000) - createdOffset;
  const segments: Segment[] = [
    segmentFrom(words.slice(0, 7)),
    segmentFrom(words.slice(7, 15)),
    segmentFrom(words.slice(15)),
  ].filter((s) => s.text.length > 0);
  return {
    id,
    title,
    source_name: source,
    source_path: `/Users/ava/Music/${source}`,
    audio_path: `/Users/ava/Library/Application Support/ir.ava.persianstt/audio/${id}.wav`,
    media_kind: extensionOf(source) === "mp4" ? "video" : "audio",
    duration,
    locale,
    model: "fa.tzf",
    text: words.map((w) => w.text).join(" "),
    segments,
    words,
    peaks: peaks(3),
    word_count: words.length,
    created_at: now,
    updated_at: now,
  };
}

const sampleWords = makeWords();
const SECOND: Array<[string, number, number]> = [
  ["جلسهٔ", 0.3, 0.72],
  ["تیم", 0.9, 1.2],
  ["فردا", 1.45, 1.9],
  ["ساعت", 2.3, 2.7],
  ["ده", 2.9, 3.1],
  ["صبح", 3.25, 3.6],
  ["برگزار", 4.0, 4.5],
  ["می‌شود.", 4.62, 5.0],
];
const THIRD: Array<[string, number, number]> = [
  ["این", 0.2, 0.45],
  ["فایل", 0.6, 0.95],
  ["برای", 1.2, 1.5],
  ["آزمون", 1.75, 2.3],
  ["کتابخانهٔ", 2.55, 3.2],
  ["آوا", 3.4, 3.8],
  ["ذخیره", 4.0, 4.5],
  ["شده", 4.6, 4.9],
  ["است.", 5.0, 5.35],
];

const secondWords: Word[] = SECOND.map(([text, start, end]) => ({ text, start, end, join: false }));
const thirdWords: Word[] = THIRD.map(([text, start, end]) => ({ text, start, end, join: false }));

let transcripts: TranscriptDetail[] = [
  detailFrom("demo-1", "پیام صوتی تلگرام", "telegram-voice.ogg", 10.61, sampleWords, 60 * 22),
  detailFrom("demo-2", "یادداشت جلسهٔ تیم", "team-sync.m4a", 5.4, secondWords, 86400),
  detailFrom("demo-3", "آزمون کتابخانه", "library-test.mp3", 5.6, thirdWords, 86400 * 3),
];

const PACK_FA: ModelPack = {
  id: "telegram/fa.tzf",
  path: "/Users/ava/Library/Application Support/ir.ava.persianstt/models/telegram/fa.tzf",
  name: "فارسی",
  locale: "fa",
  langs: ["en", "fa"],
  size: 34619123,
  source: "telegram",
  is_telegram: true,
};

const PACK_EN: ModelPack = {
  id: "telegram/en.tzf",
  path: "/Users/ava/Library/Application Support/ir.ava.persianstt/models/telegram/en.tzf",
  name: "انگلیسی",
  locale: "en",
  langs: ["en"],
  size: 35860640,
  source: "telegram",
  is_telegram: true,
};

let settings: Settings = {
  theme: "dark",
  model_path: PACK_FA.path,
  locale: "fa",
  beam: 4,
  threads: 4,
  stream_speed: 55,
  keep_audio: true,
  auto_copy: false,
};

let packs: ModelPack[] = [PACK_FA, PACK_EN];
const FORCE_SETUP =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).has("setup");

export const demoBootstrap: Bootstrap = {
  version: "1.0.0",
  data_dir: "/Users/ava/Library/Application Support/ir.ava.persianstt",
  models_dir: "/Users/ava/Library/Application Support/ir.ava.persianstt/models",
  audio_dir: "/Users/ava/Library/Application Support/ir.ava.persianstt/audio",
  models: FORCE_SETUP ? [] : packs,
  vad: FORCE_SETUP
    ? null
    : {
        path: "/Users/ava/Library/Application Support/ir.ava.persianstt/models/shared/silero_vad.onnx",
        size: 2327524,
      },
  settings,
  ffmpeg: "/opt/homebrew/bin/ffmpeg",
  platform: "macos",
  arch: "aarch64",
  transcript_count: FORCE_SETUP ? 0 : transcripts.length,
};

function summary(t: TranscriptDetail): TranscriptSummary {
  return {
    id: t.id,
    title: t.title,
    source_name: t.source_name,
    source_path: t.source_path,
    audio_path: t.audio_path,
    media_kind: t.media_kind,
    duration: t.duration,
    locale: t.locale,
    model: t.model,
    preview: t.text.slice(0, 220),
    word_count: t.word_count,
    created_at: t.created_at,
    updated_at: t.updated_at,
  };
}

export function demoList(query: string, locale: string): TranscriptSummary[] {
  if (FORCE_SETUP) return [];
  const q = query.trim().toLowerCase();
  return transcripts
    .filter((t) => (locale ? t.locale === locale : true))
    .filter((t) => (q ? `${t.title} ${t.text}`.toLowerCase().includes(q) : true))
    .sort((a, b) => b.created_at - a.created_at)
    .map(summary);
}

export function demoGet(id: string): TranscriptDetail {
  const found = transcripts.find((t) => t.id === id);
  if (!found) throw new Error("رونویسی پیدا نشد.");
  return found;
}

export function demoDelete(id: string): void {
  transcripts = transcripts.filter((t) => t.id !== id);
  demoBootstrap.transcript_count = transcripts.length;
}

export function demoRename(id: string, title: string): void {
  const t = transcripts.find((x) => x.id === id);
  if (t) {
    t.title = title;
    t.updated_at = Math.floor(Date.now() / 1000);
  }
}

export function demoSaveSettings(next: Settings): Settings {
  settings = { ...next };
  demoBootstrap.settings = settings;
  return settings;
}

export function demoExport(_id: string, _format: string, dest: string): string {
  return dest;
}

export function demoDeleteModel(path: string): ModelPack[] {
  packs = packs.filter((p) => p.path !== path);
  demoBootstrap.models = packs;
  settings.model_path = packs[0]?.path ?? null;
  return packs;
}

export function demoInspect(path: string): string[] {
  const pack = packs.find((p) => p.path === path);
  return pack?.langs ?? ["fa"];
}

export async function demoInstall(locale: string): Promise<ModelPack[]> {
  const label = locale === "fa" ? "fa.tzf" : "en.tzf";
  for (let i = 0; i <= 20; i++) {
    const payload: ModelProgress = {
      file: label,
      label,
      received: Math.round((i / 20) * 34_000_000),
      total: 34_000_000,
      progress: i / 20,
    };
    emit("models://progress", payload);
    await new Promise((resolve) => setTimeout(resolve, 90));
  }
  const pack = locale === "fa" ? PACK_FA : PACK_EN;
  if (!packs.some((p) => p.path === pack.path)) packs = [...packs, pack];
  demoBootstrap.models = packs;
  demoBootstrap.vad = {
    path: "/Users/ava/Library/Application Support/ir.ava.persianstt/models/shared/silero_vad.onnx",
    size: 2327524,
  };
  settings.model_path = pack.path;
  settings.locale = locale;
  return packs;
}

export function demoImport(paths: string[]): ModelPack[] {
  for (const path of paths) {
    const name = baseName(path);
    if (name.endsWith(".tzf")) {
      const locale = fileStem(name).split("-").pop() || "fa";
      const pack: ModelPack = {
        id: `imported/${name}`,
        path: `/Users/ava/Library/Application Support/ir.ava.persianstt/models/imported/${name}`,
        name: locale === "fa" ? "فارسی" : locale,
        locale,
        langs: [locale],
        size: 30_000_000,
        source: "imported",
        is_telegram: false,
      };
      packs = [...packs, pack];
    }
  }
  demoBootstrap.models = packs;
  return packs;
}

const demoJobs = new Map<string, { timer: number; canceled: boolean }>();

export function demoTranscribe(request: TranscribeRequest): string {
  const id = `demo-${Date.now()}`;
  const title = request.title?.trim() || fileStem(request.path) || "رونویسی تازه";
  const source = baseName(request.path) || "voice.ogg";
  const words = sampleWords;
  let tick = 0;
  const state = { timer: 0, canceled: false };

  emit("stt://stage", {
    job_id: id,
    file_name: source,
    stage: "decode",
    progress: 0,
  } satisfies StagePayload);

  const timer = window.setInterval(() => {
    if (state.canceled) return;
    tick += 1;
    if (tick === 3) {
      emit("stt://stage", {
        job_id: id,
        file_name: source,
        stage: "load",
        progress: 0.12,
      } satisfies StagePayload);
    }
    if (tick === 6) {
      emit("stt://stage", {
        job_id: id,
        file_name: source,
        stage: "transcribe",
        progress: 0.2,
      } satisfies StagePayload);
    }
    if (tick < 6) return;

    const count = Math.min(words.length, tick - 5);
    const current = words.slice(0, count);
    const partial = {
      job_id: id,
      text: current.map((w) => w.text).join(" "),
      segments: current.length ? [segmentFrom(current)] : [],
      words: current,
      progress: Math.min(0.99, 0.2 + (count / words.length) * 0.78),
      language: "fa",
    } satisfies PartialPayload;
    emit("stt://partial", partial);

    if (count >= words.length) {
      window.clearInterval(timer);
      demoJobs.delete(id);
      const detail = detailFrom(id, title, source, 10.61, words, 0, request.locale || "fa");
      detail.audio_path = request.path;
      detail.media_kind = ["mp4", "mov", "webm", "mkv"].includes(extensionOf(source))
        ? "video"
        : "audio";
      transcripts = [detail, ...transcripts];
      demoBootstrap.transcript_count = transcripts.length;
      emit("stt://done", {
        job_id: id,
        transcript: detail,
        elapsed_ms: 3900,
      } satisfies DonePayload);
    }
  }, 150);

  state.timer = timer;
  demoJobs.set(id, state);
  return id;
}

export function demoCancel(jobId: string): void {
  const job = demoJobs.get(jobId);
  if (!job) return;
  job.canceled = true;
  window.clearInterval(job.timer);
  demoJobs.delete(jobId);
  emit("stt://error", {
    job_id: jobId,
    message: "رونویسی لغو شد.",
    canceled: true,
  } satisfies ErrorPayload);
}
