const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function faNum(value: string | number): string {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function formatDuration(seconds: number, persian = true): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const total = Math.floor(seconds);
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  const text = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  return persian ? faNum(text) : text;
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const total = Math.floor(seconds);
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatDate(epochSeconds: number): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(epochSeconds * 1000));
  } catch {
    return new Date(epochSeconds * 1000).toLocaleString();
  }
}

export function formatRelative(epochSeconds: number): string {
  const diff = Date.now() / 1000 - epochSeconds;
  if (diff < 60) return "همین حالا";
  if (diff < 3600) return `${faNum(Math.floor(diff / 60))} دقیقه پیش`;
  if (diff < 86400) return `${faNum(Math.floor(diff / 3600))} ساعت پیش`;
  if (diff < 86400 * 7) return `${faNum(Math.floor(diff / 86400))} روز پیش`;
  return formatDate(epochSeconds);
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "۰ مگابایت";
  const units = ["بایت", "کیلوبایت", "مگابایت", "گیگابایت"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 10 || unit === 0 ? 0 : 1;
  return `${faNum(value.toFixed(digits))} ${units[unit]}`;
}

const LOCALE_NAMES: Record<string, string> = {
  fa: "فارسی",
  en: "انگلیسی",
  ru: "روسی",
  uk: "اوکراینی",
  es: "اسپانیایی",
  it: "ایتالیایی",
  pt: "پرتغالی",
  km: "خمری",
  uz: "ازبکی",
  ar: "عربی",
  tr: "ترکی",
  de: "آلمانی",
  fr: "فرانسوی",
  zh: "چینی",
  hi: "هندی",
  ur: "اردو",
  id: "اندونزیایی",
  ms: "مالایی",
  az: "آذری",
  mr: "مراتی",
};

export function localeName(code: string): string {
  return LOCALE_NAMES[code.toLowerCase()] ?? code.toUpperCase();
}

export function baseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

export function fileStem(path: string): string {
  const name = baseName(path);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

export function extensionOf(path: string): string {
  const name = baseName(path);
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export const AUDIO_EXTENSIONS = [
  "mp3", "wav", "flac", "wma", "ogg", "oga", "opus", "weba", "m4a", "aac", "aiff",
  "aif", "amr", "ac3", "au", "caf", "mp2", "mpga", "ra", "wv",
];

export const VIDEO_EXTENSIONS = [
  "mp4", "mov", "webm", "mkv", "avi", "m4v", "wmv", "flv", "mpg", "mpeg",
  "ts", "mts", "m2ts", "3gp", "ogv", "vob", "divx",
];

export const MEDIA_EXTENSIONS = [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS];

export function isSupportedMedia(path: string): boolean {
  return MEDIA_EXTENSIONS.includes(extensionOf(path));
}

export function mediaLabel(kind: string): string {
  return kind === "video" ? "ویدیو" : "صدا";
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() || "transcript";
}

export function formatPercent(progress: number): string {
  return `${faNum(Math.round(Math.max(0, Math.min(1, progress)) * 100))}٪`;
}
