import { useEffect, useRef, useState } from "react";
import type { PartialPayload, StagePayload } from "../types";
import { faNum, formatDuration, formatPercent, localeName } from "../lib/format";
import { IconCheck, IconFileAudio, IconFilm, IconLoader, IconWaveform, IconX } from "./Icons";
import { Badge, ProgressBar } from "./ui";

const STEPS = [
  { id: "decode", label: "استخراج صدا" },
  { id: "load", label: "آماده‌سازی موتور" },
  { id: "transcribe", label: "تشخیص گفتار" },
  { id: "save", label: "ذخیره" },
];

function stepIndex(stage?: string): number {
  const index = STEPS.findIndex((step) => step.id === stage);
  return index < 0 ? 0 : index;
}

function useStreamedText(target: string, charsPerSecond: number): string {
  const [visible, setVisible] = useState(0);
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setVisible((current) => {
        const length = targetRef.current.length;
        if (current >= length) return current;
        const step = Math.max(1, Math.round(charsPerSecond / 25));
        return Math.min(length, current + step);
      });
    }, 40);
    return () => window.clearInterval(timer);
  }, [charsPerSecond]);

  return target.slice(0, Math.min(visible, target.length));
}

export function LivePanel({
  fileName,
  mediaKind,
  stage,
  partial,
  startedAt,
  queued,
  streamSpeed,
  onCancel,
}: {
  fileName: string;
  mediaKind: string;
  stage: StagePayload | null;
  partial: PartialPayload | null;
  startedAt: number;
  queued: number;
  streamSpeed: number;
  onCancel: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  const target = partial?.text ?? "";
  const shown = useStreamedText(target, streamSpeed);
  const progress = partial?.progress ?? stage?.progress ?? 0.02;
  const currentStep = stepIndex(stage?.stage);
  const typing = shown.length < target.length;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed((Date.now() - startedAt) / 1000);
    }, 500);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [shown]);

  return (
    <section className="live-panel">
      <div className="live-head">
        <div className={`file-orb ${mediaKind === "video" ? "is-video" : ""}`}>
          {mediaKind === "video" ? <IconFilm size={22} /> : <IconFileAudio size={22} />}
        </div>
        <div className="live-title">
          <span className="eyebrow">
            <span className="pulse-dot" />
            در حال رونویسی
          </span>
          <h2>{fileName}</h2>
          <span className="live-sub">
            {queued > 0 ? `${faNum(queued)} فایل در صف · ` : ""}
            {formatDuration(elapsed)} سپری شده
          </span>
        </div>
        <button type="button" className="btn btn-ghost btn-danger" onClick={onCancel}>
          <IconX size={17} />
          لغو
        </button>
      </div>

      <div className="stage-strip">
        {STEPS.map((step, index) => {
          const done = index < currentStep || progress >= 0.995;
          const active = index === currentStep && !done;
          return (
            <div key={step.id} className={`stage ${done ? "is-done" : ""} ${active ? "is-active" : ""}`}>
              <span className="stage-mark">
                {done ? <IconCheck size={14} /> : active ? <IconLoader size={14} /> : faNum(index + 1)}
              </span>
              <span className="stage-label">{step.label}</span>
              {index < STEPS.length - 1 ? <span className="stage-line" /> : null}
            </div>
          );
        })}
      </div>

      <div className="live-progress">
        <ProgressBar value={progress} animated={!partial} />
        <span className="live-percent">{formatPercent(progress)}</span>
      </div>

      <div className="stream-card">
        <div className="stream-head">
          <div className="stream-title">
            <IconWaveform size={18} />
            <span>متن زنده</span>
            {typing ? <span className="typing-badge">در حال نوشتن…</span> : null}
          </div>
          <div className="stream-meta">
            <Badge tone="teal">{localeName(partial?.language ?? "fa")}</Badge>
            <span className="char-count">{faNum(shown.length)} نویسه</span>
          </div>
        </div>
        <div className="stream-body" ref={scroller}>
          {shown.length === 0 ? (
            <div className="stream-placeholder">
              <span className="equalizer" aria-hidden="true">
                <i /> <i /> <i /> <i /> <i />
              </span>
              <span>در حال شنیدن… اولین واژه‌ها همین حالا می‌رسند</span>
            </div>
          ) : (
            <p className="stream-text">
              {shown}
              <span className={`caret ${typing ? "is-typing" : ""}`} />
            </p>
          )}
        </div>
        <div className="stream-foot">
          <span>خروجی موتور tinyasr با بستهٔ اصلی تلگرام</span>
          <span className="mono">{formatPercent(progress)}</span>
        </div>
      </div>
    </section>
  );
}
