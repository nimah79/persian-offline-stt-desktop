import type { TranscriptSummary } from "../types";
import {
  faNum,
  formatDuration,
  formatRelative,
  localeName,
  mediaLabel,
} from "../lib/format";
import {
  IconFileAudio,
  IconFilm,
  IconForward,
  IconLibrary,
  IconNew,
  IconSearch,
  IconX,
} from "./Icons";
import { Badge, EmptyState } from "./ui";

export function Library({
  items,
  loading,
  query,
  locale,
  locales,
  onQuery,
  onLocale,
  onOpen,
  onNew,
}: {
  items: TranscriptSummary[];
  loading: boolean;
  query: string;
  locale: string;
  locales: string[];
  onQuery: (value: string) => void;
  onLocale: (value: string) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <div className="library view">
      <header className="view-head">
        <div>
          <span className="eyebrow">آرشیو</span>
          <h1>کتابخانهٔ رونویسی‌ها</h1>
          <p>همهٔ متن‌ها، زمان‌بندی‌ها و فایل‌های صوتی، آفلاین و روی همین رایانه.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <IconNew size={17} />
          رونویسی تازه
        </button>
      </header>

      <div className="library-toolbar">
        <div className="search-field">
          <IconSearch size={18} />
          <input
            type="search"
            value={query}
            placeholder="جست‌وجو در متن، عنوان یا نام فایل…"
            onChange={(event) => onQuery(event.target.value)}
            aria-label="جست‌وجو"
          />
          {query ? (
            <button type="button" className="icon-btn subtle" onClick={() => onQuery("")} aria-label="پاک کردن">
              <IconX size={15} />
            </button>
          ) : null}
        </div>
        <div className="filter-chips">
          <button
            type="button"
            className={`chip ${locale === "" ? "is-active" : ""}`}
            onClick={() => onLocale("")}
          >
            همه
            <span className="chip-count">{faNum(items.length)}</span>
          </button>
          {locales.map((code) => (
            <button
              key={code}
              type="button"
              className={`chip ${locale === code ? "is-active" : ""}`}
              onClick={() => onLocale(code)}
            >
              {localeName(code)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="library-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="lib-card skeleton" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconLibrary size={32} />}
          title={query ? "چیزی پیدا نشد" : "کتابخانه هنوز خالی است"}
          description={
            query
              ? "عبارت دیگری را جست‌وجو کنید یا فیلتر زبان را بردارید."
              : "اولین فایل صوتی یا ویدیویی خود را رها کنید تا متن و زمان‌بندی آن برای همیشه اینجا بماند."
          }
          action={
            !query ? (
              <button type="button" className="btn btn-primary" onClick={onNew}>
                <IconNew size={17} />
                شروع رونویسی
              </button>
            ) : null
          }
        />
      ) : (
        <div className="library-grid">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="lib-card"
              onClick={() => onOpen(item.id)}
            >
              <span className="lib-card-top">
                <span className={`kind-icon ${item.media_kind === "video" ? "is-video" : ""}`}>
                  {item.media_kind === "video" ? <IconFilm size={17} /> : <IconFileAudio size={17} />}
                </span>
                <Badge tone="accent">{localeName(item.locale)}</Badge>
                <span className="lib-duration">{formatDuration(item.duration)}</span>
              </span>
              <span className="lib-title">{item.title}</span>
              <span className="lib-preview">{item.preview || "—"}</span>
              <span className="lib-card-foot">
                <span>{formatRelative(item.created_at)}</span>
                <span>{faNum(item.word_count)} واژه</span>
                <span>{mediaLabel(item.media_kind)}</span>
                <span className="lib-open">
                  <IconForward size={16} />
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
