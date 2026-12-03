export type Theme = "dark" | "light" | "system";

export interface Settings {
  theme: string;
  model_path: string | null;
  locale: string;
  beam: number;
  threads: number;
  stream_speed: number;
  keep_audio: boolean;
  auto_copy: boolean;
}

export interface ModelPack {
  id: string;
  path: string;
  name: string;
  locale: string;
  langs: string[];
  size: number;
  source: string;
  is_telegram: boolean;
}

export interface VadFile {
  path: string;
  size: number;
}

export interface Bootstrap {
  version: string;
  data_dir: string;
  models_dir: string;
  audio_dir: string;
  models: ModelPack[];
  vad: VadFile | null;
  settings: Settings;
  ffmpeg: string | null;
  platform: string;
  arch: string;
  transcript_count: number;
}

export interface Word {
  text: string;
  start: number;
  end: number;
  join: boolean;
}

export interface Segment {
  start: number;
  end: number;
  text: string;
}

export interface TranscriptSummary {
  id: string;
  title: string;
  source_name: string;
  source_path: string | null;
  audio_path: string;
  media_kind: string;
  duration: number;
  locale: string;
  model: string;
  preview: string;
  word_count: number;
  created_at: number;
  updated_at: number;
}

export interface TranscriptDetail {
  id: string;
  title: string;
  source_name: string;
  source_path: string | null;
  audio_path: string;
  media_kind: string;
  duration: number;
  locale: string;
  model: string;
  text: string;
  segments: Segment[];
  words: Word[];
  peaks: number[];
  word_count: number;
  created_at: number;
  updated_at: number;
}

export interface StagePayload {
  job_id: string;
  file_name: string;
  stage: "decode" | "load" | "transcribe" | "save";
  progress: number | null;
}

export interface PartialPayload {
  job_id: string;
  text: string;
  segments: Segment[];
  words: Word[];
  progress: number;
  language: string;
}

export interface DonePayload {
  job_id: string;
  transcript: TranscriptDetail;
  elapsed_ms: number;
}

export interface ErrorPayload {
  job_id: string;
  message: string;
  canceled: boolean;
}

export interface ModelProgress {
  file: string;
  label: string;
  received: number;
  total: number;
  progress: number;
}

export interface TranscribeRequest {
  path: string;
  model_path?: string | null;
  locale?: string | null;
  title?: string | null;
}

export type ExportFormat = "txt" | "srt" | "vtt" | "json" | "md";

export interface QueueItem {
  id: string;
  path: string;
  name: string;
  status: "waiting" | "running" | "done" | "error";
  jobId?: string;
}
