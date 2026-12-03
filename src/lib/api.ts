import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import { revealItemInDir, openPath } from "@tauri-apps/plugin-opener";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import type {
  Bootstrap,
  ExportFormat,
  ModelPack,
  Settings,
  TranscribeRequest,
  TranscriptDetail,
  TranscriptSummary,
} from "../types";
import { AUDIO_EXTENSIONS, VIDEO_EXTENSIONS, fileStem, sanitizeFileName } from "./format";
import * as demo from "./demo";

export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in (window as unknown as Record<string, unknown>);

export async function onEvent<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<() => void> {
  if (!isTauri) return demo.demoListen<T>(event, handler);
  const unlisten = await listen<T>(event, (e) => handler(e.payload));
  return () => {
    unlisten();
  };
}

export const api = {
  bootstrap: (): Promise<Bootstrap> =>
    isTauri ? invoke<Bootstrap>("get_bootstrap") : Promise.resolve(demo.demoBootstrap),

  saveSettings: (settings: Settings): Promise<Settings> =>
    isTauri
      ? invoke<Settings>("save_settings", { settings })
      : Promise.resolve(demo.demoSaveSettings(settings)),

  listTranscripts: (query = "", locale = ""): Promise<TranscriptSummary[]> =>
    isTauri
      ? invoke<TranscriptSummary[]>("list_transcripts", { query, locale })
      : Promise.resolve(demo.demoList(query, locale)),

  getTranscript: (id: string): Promise<TranscriptDetail> =>
    isTauri ? invoke<TranscriptDetail>("get_transcript", { id }) : Promise.resolve(demo.demoGet(id)),

  deleteTranscript: (id: string): Promise<void> =>
    isTauri ? invoke<void>("delete_transcript", { id }) : Promise.resolve(demo.demoDelete(id)),

  renameTranscript: (id: string, title: string): Promise<void> =>
    isTauri
      ? invoke<void>("rename_transcript", { id, title })
      : Promise.resolve(demo.demoRename(id, title)),

  exportTranscript: (id: string, format: ExportFormat, dest: string): Promise<string> =>
    isTauri
      ? invoke<string>("export_transcript", { id, format, dest })
      : Promise.resolve(demo.demoExport(id, format, dest)),

  installModels: (locale: string): Promise<ModelPack[]> =>
    isTauri
      ? invoke<ModelPack[]>("install_models", { locale })
      : demo.demoInstall(locale),

  importModels: (paths: string[]): Promise<ModelPack[]> =>
    isTauri
      ? invoke<ModelPack[]>("import_models", { paths })
      : Promise.resolve(demo.demoImport(paths)),

  deleteModel: (path: string): Promise<ModelPack[]> =>
    isTauri
      ? invoke<ModelPack[]>("delete_model", { path })
      : Promise.resolve(demo.demoDeleteModel(path)),

  inspectModel: (path: string): Promise<string[]> =>
    isTauri ? invoke<string[]>("inspect_model", { path }) : Promise.resolve(demo.demoInspect(path)),

  transcribe: (request: TranscribeRequest): Promise<string> =>
    isTauri
      ? invoke<string>("transcribe_file", { request })
      : Promise.resolve(demo.demoTranscribe(request)),

  cancel: (jobId: string): Promise<void> =>
    isTauri ? invoke<void>("cancel_transcription", { jobId }) : Promise.resolve(demo.demoCancel(jobId)),
};

export async function pickMediaFiles(): Promise<string[]> {
  if (!isTauri) return [];
  const result = await open({
    multiple: true,
    directory: false,
    title: "انتخاب فایل صوتی یا ویدیویی",
    filters: [
      {
        name: "صدا و ویدیو",
        extensions: [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS],
      },
    ],
  });
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

export async function pickModelFiles(): Promise<string[]> {
  if (!isTauri) return [];
  const result = await open({
    multiple: true,
    directory: false,
    title: "انتخاب فایل‌های مدل (fa.tzf و silero_vad.onnx)",
    filters: [{ name: "مدل‌های تلگرام", extensions: ["tzf", "onnx"] }],
  });
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

const EXPORT_FILTERS: Record<ExportFormat, { name: string; extensions: string[] }> = {
  txt: { name: "متن ساده", extensions: ["txt"] },
  srt: { name: "زیرنویس SRT", extensions: ["srt"] },
  vtt: { name: "زیرنویس WebVTT", extensions: ["vtt"] },
  json: { name: "JSON با زمان‌بندی", extensions: ["json"] },
  md: { name: "مارک‌داون", extensions: ["md"] },
};

export async function pickExportPath(
  title: string,
  format: ExportFormat,
): Promise<string | null> {
  if (!isTauri) return `/Users/ava/Desktop/${sanitizeFileName(fileStem(title))}.${format}`;
  const result = await save({
    title: "ذخیرهٔ رونویسی",
    defaultPath: `${sanitizeFileName(title)}.${format}`,
    filters: [EXPORT_FILTERS[format]],
  });
  if (!result) return null;
  return result.toLowerCase().endsWith(`.${format}`) ? result : `${result}.${format}`;
}

export function audioUrl(path: string): string {
  if (!isTauri || !path) return "";
  try {
    return convertFileSrc(path);
  } catch {
    return "";
  }
}

export async function copyText(text: string): Promise<void> {
  if (isTauri) {
    await writeText(text);
    return;
  }
  await navigator.clipboard.writeText(text);
}

export async function revealPath(path: string): Promise<void> {
  if (!isTauri) return;
  try {
    await revealItemInDir(path);
  } catch {
    try {
      await openPath(path);
    } catch {
      /* ignore */
    }
  }
}
