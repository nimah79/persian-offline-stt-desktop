import { useEffect, useMemo, useRef, useState } from "react";
import type { TranscriptDetail } from "../types";
import { audioUrl } from "../lib/api";
import { faNum, formatDuration } from "../lib/format";
import { IconForward10, IconPause, IconPlay, IconRewind, IconSpeed } from "./Icons";

const RATES = [0.75, 1, 1.25, 1.5, 2];

export function Player({
  detail,
  onTime,
  seekRequest,
}: {
  detail: TranscriptDetail;
  onTime: (time: number) => void;
  seekRequest: { t: number; nonce: number } | null;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [rateIndex, setRateIndex] = useState(1);
  const [unavailable, setUnavailable] = useState(false);
  const src = useMemo(() => audioUrl(detail.audio_path), [detail.audio_path]);
  const duration = detail.duration || 1;
  const rate = RATES[rateIndex];

  const bars = useMemo(() => {
    const peaks = detail.peaks.length ? detail.peaks : Array.from({ length: 120 }, () => 0.25);
    const max = Math.max(...peaks, 0.0001);
    const buckets = peaks.length > 180 ? peaks.filter((_, i) => i % 2 === 0) : peaks;
    return buckets.map((value) => Math.max(0.08, Math.min(1, value / max)));
  }, [detail.peaks]);

  useEffect(() => {
    setTime(0);
    setPlaying(false);
    setUnavailable(false);
  }, [detail.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = rate;
  }, [rate, src]);

  useEffect(() => {
    if (!seekRequest) return;
    seek(seekRequest.t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seekRequest?.nonce]);

  function seek(value: number) {
    const clamped = Math.max(0, Math.min(duration, value));
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.currentTime = clamped;
        if (audio.paused) void audio.play().catch(() => setUnavailable(true));
      } catch {
        setUnavailable(true);
      }
    }
    setTime(clamped);
    onTime(clamped);
  }

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => setUnavailable(true));
    } else {
      audio.pause();
    }
  }

  const fraction = duration > 0 ? Math.min(1, time / duration) : 0;

  return (
    <section className="player">
      <audio
        ref={audioRef}
        src={src || undefined}
        onTimeUpdate={(event) => {
          const value = event.currentTarget.currentTime;
          setTime(value);
          onTime(value);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setUnavailable(true)}
      />
      <div className="player-top">
        <button
          type="button"
          className="play-btn"
          onClick={toggle}
          aria-label={playing ? "توقف" : "پخش"}
          disabled={!src}
        >
          {playing ? <IconPause size={24} /> : <IconPlay size={24} />}
        </button>
        <div className="player-main">
          <div
            className="waveform"
            role="slider"
            tabIndex={0}
            aria-label="جای پخش"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(time)}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const ratio = (event.clientX - rect.left) / rect.width;
              seek(ratio * duration);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") seek(time - 5);
              if (event.key === "ArrowRight") seek(time + 5);
            }}
          >
            {bars.map((height, index) => {
              const played = index / bars.length <= fraction;
              return (
                <span
                  key={index}
                  className={`wave-bar ${played ? "is-played" : ""}`}
                  style={{ height: `${Math.round(10 + height * 54)}%` }}
                />
              );
            })}
            <span className="wave-head" style={{ left: `${fraction * 100}%` }} />
          </div>
          <div className="player-times" dir="ltr">
            <span>{formatDuration(time)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>
        <div className="player-tools">
          <button type="button" className="icon-btn" onClick={() => seek(time - 5)} aria-label="پنج ثانیه عقب">
            <IconRewind size={18} />
          </button>
          <button type="button" className="icon-btn" onClick={() => seek(time + 5)} aria-label="پنج ثانیه جلو">
            <IconForward10 size={18} />
          </button>
          <button
            type="button"
            className="rate-btn"
            onClick={() => setRateIndex((index) => (index + 1) % RATES.length)}
            aria-label="سرعت پخش"
          >
            <IconSpeed size={15} />
            {faNum(rate)}×
          </button>
        </div>
      </div>
      {!src ? (
        <div className="player-note">
          برای این رونویسی فایل صوتی نگه داشته نشده است؛ گزینهٔ «نگه‌داشتن صدای استخراج‌شده» را در
          تنظیمات روشن کنید.
        </div>
      ) : unavailable ? (
        <div className="player-note">
          پخش صدا در این نسخه در دسترس نیست؛ فایل استخراج‌شده را در پوشهٔ داده‌ها پیدا می‌کنید.
        </div>
      ) : null}
    </section>
  );
}
