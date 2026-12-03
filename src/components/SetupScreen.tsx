import { faNum } from "../lib/format";
import type { ModelProgress } from "../types";
import {
  IconAlert,
  IconCheck,
  IconDownload,
  IconGlobe,
  IconLoader,
  IconShield,
  IconUpload,
  IconWaveform,
  LogoMark,
} from "./Icons";
import { ProgressBar } from "./ui";

export function SetupScreen({
  busy,
  progress,
  error,
  onInstall,
  onImport,
  hasLibrary = false,
  onSkip,
}: {
  busy: string | null;
  progress: ModelProgress | null;
  error: string | null;
  onInstall: (locale: string) => void;
  onImport: () => void;
  hasLibrary?: boolean;
  onSkip?: () => void;
}) {
  return (
    <div className="setup">
      <div className="setup-visual">
        <div className="setup-orbit" aria-hidden="true">
          <span className="orbit-ring ring-a" />
          <span className="orbit-ring ring-b" />
          <span className="orbit-ring ring-c" />
          <span className="orbit-glyph">آ</span>
          <span className="orbit-dot dot-a" />
          <span className="orbit-dot dot-b" />
          <span className="orbit-dot dot-c" />
        </div>
        <div className="setup-brand">
          <LogoMark size={54} />
          <div>
            <div className="setup-name">آوا</div>
            <div className="setup-tag">رونویسی آفلاین فارسی</div>
          </div>
        </div>
        <h2>موتور تلگرام، روی رایانهٔ شما.</h2>
        <p>
          همان بستهٔ زبان <span className="mono">fa.tzf</span> و همان موتور tinyasr که تلگرام برای
          رونویسی روی گوشی به کار می‌برد، این بار بومی روی macOS، Windows و Linux.
        </p>
        <ul className="setup-features">
          <li><IconShield size={17} /> بدون اینترنت، بدون حساب، بدون آپلود</li>
          <li><IconWaveform size={17} /> جریان زندهٔ متن با زمان‌بندی واژه‌ها</li>
          <li><IconGlobe size={17} /> کتابخانهٔ چندزبانه با خروجی TXT/SRT/VTT/JSON</li>
        </ul>
      </div>

      <div className="setup-card">
        <span className="eyebrow">شروع به کار</span>
        <h1>دو فایل، یک دقیقه، بعد آفلاین برای همیشه</h1>
        <p className="setup-sub">
          برای فعال‌سازی رونویسی، بستهٔ فارسی و مدل تشخیص گفتار (Silero VAD) را نصب کنید. هر دو
          از انتشار رسمی مخزن اصلی دریافت و با SHA-256 بررسی می‌شوند.
        </p>

        {busy ? (
          <div className="setup-progress">
            <div className="setup-progress-head">
              <span>
                <IconLoader size={17} />{" "}
                {progress ? `در حال دریافت ${progress.label}` : "در حال آماده‌سازی فایل‌ها"}
              </span>
              <strong>{progress ? `${faNum(Math.round(progress.progress * 100))}٪` : ""}</strong>
            </div>
            <ProgressBar value={progress?.progress ?? 0} animated />
            <span className="setup-progress-hint">
              حدود ۳۶ مگابایت · اتصال فقط برای همین دانلود استفاده می‌شود
            </span>
          </div>
        ) : (
          <div className="setup-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => onInstall("fa")}>
              <IconDownload size={19} />
              نصب بستهٔ فارسی + VAD
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => onInstall("en")}>
              <IconGlobe size={17} />
              نصب بستهٔ انگلیسی
            </button>
            <div className="setup-divider"><span>یا</span></div>
            <button type="button" className="btn btn-outline btn-block" onClick={onImport}>
              <IconUpload size={17} />
              وارد کردن فایل‌های موجود (fa.tzf و silero_vad.onnx)
            </button>
          </div>
        )}

        {error ? (
          <div className="setup-error">
            <IconAlert size={17} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="setup-checklist">
          <div><IconCheck size={15} /> فایل‌ها داخل حافظهٔ برنامه ذخیره می‌شوند</div>
          <div><IconCheck size={15} /> هیچ داده‌ای به سرور فرستاده نمی‌شود</div>
          <div><IconCheck size={15} /> امکان افزودن بسته‌های .tzf دیگر زبان‌ها</div>
        </div>

        {hasLibrary && onSkip ? (
          <button type="button" className="link-btn setup-skip" onClick={onSkip}>
            فعلاً به کتابخانه برو (برای رونویسی تازه، مدل لازم است)
          </button>
        ) : null}

        <p className="setup-legal">
          بسته‌های گفتار تلگرام تحت مجوز بازتوزیع نیستند و آوا آن‌ها را همراه برنامه توزیع نمی‌کند؛
          دانلود از مخزن اصلی پروژه، برای استفادهٔ شخصی است.
        </p>
      </div>
    </div>
  );
}
