import { IconAlert, IconFileAudio, IconFilm, IconUpload, IconWaveform } from "./Icons";

export function DropZone({
  onPick,
  dragActive,
  ffmpegReady,
}: {
  onPick: () => void;
  dragActive: boolean;
  ffmpegReady: boolean;
}) {
  return (
    <section className={`dropzone ${dragActive ? "is-dragging" : ""}`}>
      <div className="dropzone-glow" aria-hidden="true" />
      <div className="dropzone-inner">
        <div className="orb" aria-hidden="true">
          <div className="orb-ring ring-1" />
          <div className="orb-ring ring-2" />
          <div className="orb-core">
            <IconWaveform size={34} />
          </div>
          <span className="orb-bar bar-1" />
          <span className="orb-bar bar-2" />
          <span className="orb-bar bar-3" />
          <span className="orb-bar bar-4" />
          <span className="orb-bar bar-5" />
        </div>

        <h2>فایل صوتی یا تصویری را اینجا رها کنید</h2>
        <p className="dropzone-sub">
          صدا استخراج می‌شود و متن، کلمه‌به‌کلمه و هم‌زمان با رونویسی، روی صفحه جریان می‌گیرد.
        </p>

        <button type="button" className="btn btn-primary btn-lg" onClick={onPick}>
          <IconUpload size={19} />
          انتخاب فایل از رایانه
        </button>

        <div className="format-row">
          <span className="format-pill">
            <IconFileAudio size={14} /> mp3 · wav · flac · wma · ogg · opus · weba
          </span>
          <span className="format-pill">
            <IconFilm size={14} /> mp4 · mov · webm · mkv · …
          </span>
        </div>

        {!ffmpegReady ? (
          <div className="inline-alert">
            <IconAlert size={16} />
            ffmpeg پیدا نشد؛ بدون آن استخراج صدا از فایل‌های فشرده و ویدیو ممکن نیست. در تنظیمات
            راهنمای نصب را ببینید.
          </div>
        ) : null}

        <div className="dropzone-foot">
          <span className="privacy-dot" />
          هیچ بایتی از دستگاه شما خارج نمی‌شود
        </div>
      </div>
    </section>
  );
}
