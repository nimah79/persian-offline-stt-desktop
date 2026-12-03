import { useEffect, useRef, useState } from "react";
import type { ExportFormat, TranscriptDetail } from "../types";
import { api, copyText, pickExportPath } from "../lib/api";
import {
  faNum,
  formatDate,
  formatDuration,
  localeName,
  mediaLabel,
} from "../lib/format";
import {
  IconBack,
  IconCheck,
  IconClock,
  IconCopy,
  IconDownload,
  IconEdit,
  IconFileAudio,
  IconFilm,
  IconList,
  IconTrash,
  IconType,
} from "./Icons";
import { Badge, Modal, Segmented } from "./ui";
import { Player } from "./Player";

type ToastFn = (tone: "success" | "error" | "info", title: string, message?: string) => void;

const EXPORTS: Array<{ format: ExportFormat; label: string; hint: string }> = [
  { format: "txt", label: "متن ساده", hint: "TXT" },
  { format: "srt", label: "زیرنویس SRT", hint: "SRT" },
  { format: "vtt", label: "زیرنویس WebVTT", hint: "VTT" },
  { format: "json", label: "دادهٔ کامل با زمان‌بندی", hint: "JSON" },
  { format: "md", label: "مارک‌داون", hint: "MD" },
];

export function TranscriptView({
  detail,
  onBack,
  onDeleted,
  onChanged,
  notify,
}: {
  detail: TranscriptDetail;
  onBack: () => void;
  onDeleted: () => void;
  onChanged: () => void;
  notify: ToastFn;
}) {
  const [tab, setTab] = useState<"text" | "timeline">("text");
  const [time, setTime] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{ t: number; nonce: number } | null>(null);
  const [title, setTitle] = useState(detail.title);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(detail.title);
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitle(detail.title);
    setDraft(detail.title);
    setTime(0);
    setTab("text");
  }, [detail.id, detail.title]);

  useEffect(() => {
    if (!exportOpen) return;
    const handler = (event: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    };
    window.addEventListener("mousedown", handler);
    return () => window.removeEventListener("mousedown", handler);
  }, [exportOpen]);

  const activeIndex = (() => {
    let index = -1;
    detail.segments.forEach((segment, i) => {
      if (time + 0.12 >= segment.start) index = i;
    });
    return index;
  })();

  function seekTo(seconds: number) {
    setTime(seconds);
    setSeekRequest({ t: seconds, nonce: Date.now() });
  }

  async function commitTitle() {
    const next = draft.trim();
    setEditing(false);
    if (!next || next === title) {
      setDraft(title);
      return;
    }
    try {
      await api.renameTranscript(detail.id, next);
      setTitle(next);
      notify("success", "عنوان به‌روز شد");
      onChanged();
    } catch (error) {
      notify("error", "تغییر عنوان ناموفق بود", String(error));
    }
  }

  async function handleCopy() {
    try {
      await copyText(detail.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
      notify("success", "متن کپی شد");
    } catch (error) {
      notify("error", "کپی ناموفق بود", String(error));
    }
  }

  async function handleExport(format: ExportFormat) {
    setExportOpen(false);
    try {
      const dest = await pickExportPath(title, format);
      if (!dest) return;
      await api.exportTranscript(detail.id, format, dest);
      notify("success", "فایل ذخیره شد", dest);
    } catch (error) {
      notify("error", "ذخیره ناموفق بود", String(error));
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await api.deleteTranscript(detail.id);
      setDeleteOpen(false);
      notify("success", "رونویسی حذف شد");
      onDeleted();
    } catch (error) {
      notify("error", "حذف ناموفق بود", String(error));
      setBusy(false);
    }
  }

  return (
    <div className="detail view">
      <header className="detail-head">
        <button type="button" className="btn btn-ghost back-btn" onClick={onBack}>
          <IconBack size={18} />
          بازگشت
        </button>

        <div className="detail-heading">
          <span className="eyebrow">رونویسی</span>
          {editing ? (
            <input
              className="title-input"
              value={draft}
              autoFocus
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commitTitle}
              onKeyDown={(event) => {
                if (event.key === "Enter") void commitTitle();
                if (event.key === "Escape") {
                  setDraft(title);
                  setEditing(false);
                }
              }}
            />
          ) : (
            <div className="title-line">
              <h1>{title}</h1>
              <button
                type="button"
                className="icon-btn subtle"
                aria-label="ویرایش عنوان"
                onClick={() => {
                  setDraft(title);
                  setEditing(true);
                }}
              >
                <IconEdit size={16} />
              </button>
            </div>
          )}
          <div className="detail-meta">
            <Badge tone="accent">{localeName(detail.locale)}</Badge>
            <Badge tone="ghost">
              {detail.media_kind === "video" ? <IconFilm size={13} /> : <IconFileAudio size={13} />}
              {mediaLabel(detail.media_kind)}
            </Badge>
            <span>
              <IconClock size={14} />
              {formatDuration(detail.duration)}
            </span>
            <span>{faNum(detail.word_count)} واژه</span>
            <span className="mono">{detail.model}</span>
            <span>{formatDate(detail.created_at)}</span>
          </div>
        </div>

        <div className="detail-actions">
          <button type="button" className="btn btn-ghost" onClick={handleCopy}>
            {copied ? <IconCheck size={17} /> : <IconCopy size={17} />}
            {copied ? "کپی شد" : "کپی متن"}
          </button>
          <div className="menu-wrap" ref={exportRef}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setExportOpen((open) => !open)}
            >
              <IconDownload size={17} />
              ذخیره
            </button>
            {exportOpen ? (
              <div className="menu" role="menu">
                {EXPORTS.map((item) => (
                  <button
                    key={item.format}
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExport(item.format)}
                  >
                    <span className="menu-label">{item.label}</span>
                    <span className="menu-hint">{item.hint}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className="icon-btn subtle danger-hover"
            aria-label="حذف رونویسی"
            onClick={() => setDeleteOpen(true)}
          >
            <IconTrash size={18} />
          </button>
        </div>
      </header>

      <Player detail={detail} onTime={setTime} seekRequest={seekRequest} />

      <div className="detail-body">
        <div className="detail-tabs">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "text", label: "متن", icon: <IconType size={16} /> },
              { value: "timeline", label: "زمان‌بندی", icon: <IconList size={16} /> },
            ]}
            ariaLabel="نمایش رونویسی"
          />
          <span className="tab-note">
            برای پرش، روی هر بخش یا واژه کلیک کنید
          </span>
        </div>

        {tab === "text" ? (
          <div className="transcript-flow">
            {detail.segments.length === 0 ? (
              <p className="plain-text">{detail.text}</p>
            ) : (
              detail.segments.map((segment, index) => (
                <button
                  key={`${segment.start}-${index}`}
                  type="button"
                  className={`segment ${activeIndex === index ? "is-active" : ""}`}
                  onClick={() => seekTo(segment.start)}
                >
                  <span className="segment-time">{formatDuration(segment.start)}</span>
                  <span className="segment-text">{segment.text}</span>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="timeline">
            {detail.segments.map((segment, index) => {
              const words = detail.words.filter(
                (word) => word.start >= segment.start - 0.05 && word.end <= segment.end + 0.05,
              );
              const list = words.length ? words : [];
              return (
                <div key={`${segment.start}-${index}`} className="timeline-group">
                  <div className="timeline-head">
                    <button
                      type="button"
                      className="time-chip"
                      onClick={() => seekTo(segment.start)}
                    >
                      {formatDuration(segment.start)}
                    </button>
                    <span>{formatDuration(segment.end - segment.start)}</span>
                  </div>
                  <div className="word-list">
                    {list.length === 0 ? (
                      <span className="word-empty">{segment.text}</span>
                    ) : (
                      list.slice(0, 400).map((word, wordIndex) => {
                        const active = time >= word.start && time <= word.end;
                        return (
                          <button
                            key={`${word.start}-${wordIndex}`}
                            type="button"
                            className={`word-chip ${active ? "is-active" : ""}`}
                            title={`${formatDuration(word.start)} – ${formatDuration(word.end)}`}
                            onClick={() => seekTo(word.start)}
                          >
                            {word.text}
                            <span className="word-time">{formatDuration(word.start)}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
            {detail.words.length > 0 ? (
              <div className="timeline-note">
                زمان‌بندی واژه‌به‌واژه از موتور tinyasr ذخیره شده و در خروجی JSON و SRT نیز هست.
              </div>
            ) : (
              <p className="plain-text">برای این رونویسی زمان‌بندی واژه‌ای ثبت نشده است.</p>
            )}
          </div>
        )}
      </div>

      <footer className="detail-foot">
        <span>
          منبع: <span className="mono">{detail.source_name}</span>
        </span>
        <span>
          {faNum(detail.segments.length)} بخش · {faNum(detail.words.length)} واژهٔ زمان‌دار
        </span>
      </footer>

      <Modal
        open={deleteOpen}
        title="حذف این رونویسی؟"
        onClose={() => setDeleteOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)}>
              انصراف
            </button>
            <button
              type="button"
              className="btn btn-danger-solid"
              onClick={() => void handleDelete()}
              disabled={busy}
            >
              <IconTrash size={17} />
              حذف
            </button>
          </>
        }
      >
        <p>
          «{title}» و فایل صدای ذخیره‌شدهٔ آن برای همیشه حذف می‌شوند. این کار برگشت‌پذیر نیست.
        </p>
      </Modal>
    </div>
  );
}
