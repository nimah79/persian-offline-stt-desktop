import type { TranscriptSummary } from "../types";
import { faNum, formatDuration, formatRelative, localeName } from "../lib/format";
import {
  IconCpu,
  IconFolder,
  IconLibrary,
  IconNew,
  IconSettings,
  IconShield,
  LogoMark,
} from "./Icons";

export type View = "workspace" | "library" | "models" | "settings" | "detail";

interface SidebarProps {
  view: View;
  onNavigate: (view: View) => void;
  recent: TranscriptSummary[];
  activeId: string | null;
  onOpen: (id: string) => void;
  modelsReady: boolean;
  modelLabel: string;
  transcriptCount: number;
  onRevealData: () => void;
  version: string;
}

const NAV: Array<{ id: View; label: string; icon: typeof IconNew }> = [
  { id: "workspace", label: "رونویسی تازه", icon: IconNew },
  { id: "library", label: "کتابخانه", icon: IconLibrary },
  { id: "models", label: "مدل‌ها", icon: IconCpu },
  { id: "settings", label: "تنظیمات", icon: IconSettings },
];

export function Sidebar({
  view,
  onNavigate,
  recent,
  activeId,
  onOpen,
  modelsReady,
  modelLabel,
  transcriptCount,
  onRevealData,
  version,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand" onClick={() => onNavigate("workspace")} role="button" tabIndex={0}>
        <LogoMark size={42} />
        <div className="brand-copy">
          <div className="brand-name">آوا</div>
          <div className="brand-sub">رونویسی آفلاین فارسی</div>
        </div>
      </div>

      <nav className="nav">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.id || (view === "detail" && item.id === "library");
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${active ? "is-active" : ""}`}
              onClick={() => onNavigate(item.id)}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{item.label}</span>
              {item.id === "library" && transcriptCount > 0 ? (
                <span className="nav-count">{faNum(transcriptCount)}</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-section">
        <div className="sidebar-heading">
          <span>آخرین رونویسی‌ها</span>
          {recent.length > 0 ? (
            <button type="button" className="link-btn" onClick={() => onNavigate("library")}>
              همه
            </button>
          ) : null}
        </div>
        <div className="recent-list">
          {recent.length === 0 ? (
            <div className="recent-empty">
              <IconLibrary size={18} />
              <span>هنوز چیزی اینجا نیست</span>
            </div>
          ) : (
            recent.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`recent-item ${activeId === item.id ? "is-active" : ""}`}
                onClick={() => onOpen(item.id)}
              >
                <span className="recent-dot" data-kind={item.media_kind} />
                <span className="recent-copy">
                  <span className="recent-title">{item.title}</span>
                  <span className="recent-meta">
                    {formatDuration(item.duration)} · {formatRelative(item.created_at)}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="sidebar-foot">
        <div className={`status-card ${modelsReady ? "is-ready" : "is-warning"}`}>
          <span className="status-dot" />
          <div className="status-copy">
            <strong>{modelsReady ? "آماده و کاملاً آفلاین" : "مدل نصب نشده"}</strong>
            <span>{modelsReady ? modelLabel : "برای شروع یک بستهٔ زبان نصب کنید"}</span>
          </div>
          <IconShield size={18} />
        </div>
        <div className="sidebar-meta">
          <button type="button" className="link-btn with-icon" onClick={onRevealData}>
            <IconFolder size={15} />
            پوشهٔ داده‌ها
          </button>
          <span>نسخهٔ {faNum(version)}</span>
        </div>
        {recent.length > 0 ? (
          <div className="locale-hint">{localeName(recent[0].locale)} · tinyasr</div>
        ) : null}
      </div>
    </aside>
  );
}
