import type { Bootstrap, ModelPack, ModelProgress, Settings } from "../types";
import { faNum, formatBytes, localeName } from "../lib/format";
import {
  IconAlert,
  IconCheck,
  IconCpu,
  IconDownload,
  IconFolder,
  IconGlobe,
  IconInfo,
  IconLoader,
  IconShield,
  IconTrash,
  IconUpload,
} from "./Icons";
import { Badge, Modal, ProgressBar } from "./ui";
import { useState } from "react";

export function ModelsView({
  boot,
  settings,
  progress,
  busyLocale,
  onInstall,
  onImport,
  onDelete,
  onActivate,
  onInspect,
  onReveal,
  notify,
}: {
  boot: Bootstrap;
  settings: Settings;
  progress: ModelProgress | null;
  busyLocale: string | null;
  onInstall: (locale: string) => void;
  onImport: () => void;
  onDelete: (pack: ModelPack) => Promise<void>;
  onActivate: (pack: ModelPack) => void;
  onInspect: (pack: ModelPack) => Promise<string[]>;
  onReveal: () => void;
  notify: (tone: "success" | "error" | "info", title: string, message?: string) => void;
}) {
  const [pendingDelete, setPendingDelete] = useState<ModelPack | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [inspecting, setInspecting] = useState<string | null>(null);
  const [inspected, setInspected] = useState<Record<string, string[]>>({});

  const installed = new Map(boot.models.map((pack) => [pack.locale, pack]));
  const faPack = installed.get("fa");
  const enPack = installed.get("en");
  const vadReady = !!boot.vad;

  async function inspect(pack: ModelPack) {
    setInspecting(pack.id);
    try {
      const langs = await onInspect(pack);
      setInspected((prev) => ({ ...prev, [pack.id]: langs }));
      notify("info", "زبان‌های بسته", langs.map(localeName).join("، "));
    } catch (error) {
      notify("error", "بررسی مدل ناموفق بود", String(error));
    } finally {
      setInspecting(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setBusyDelete(true);
    try {
      await onDelete(pendingDelete);
      setPendingDelete(null);
    } finally {
      setBusyDelete(false);
    }
  }

  const activePath = settings.model_path;

  return (
    <div className="models view">
      <header className="view-head">
        <div>
          <span className="eyebrow">موتور و بسته‌ها</span>
          <h1>مدل‌های گفتار</h1>
          <p>
            آوا همان بستهٔ <span className="mono">fa.tzf</span> تلگرام را با موتور بومی tinyasr
            اجرا می‌کند؛ همهٔ بسته‌ها در حافظهٔ دستگاه نگه داشته می‌شوند.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onImport}>
          <IconUpload size={17} />
          وارد کردن فایل مدل
        </button>
      </header>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-icon"><IconCpu size={20} /></span>
          <div>
            <span className="stat-label">موتور</span>
            <strong>tinyasr · TZF2</strong>
            <span className="stat-hint">بومی، چندسکویی و آفلاین</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><IconGlobe size={20} /></span>
          <div>
            <span className="stat-label">بسته‌های نصب‌شده</span>
            <strong>{faNum(boot.models.length)} بسته</strong>
            <span className="stat-hint">
              {boot.models.map((pack) => localeName(pack.locale)).join("، ") || "هنوز خالی"}
            </span>
          </div>
        </div>
        <div className={`stat-card ${vadReady ? "" : "is-warn"}`}>
          <span className="stat-icon">{vadReady ? <IconShield size={20} /> : <IconAlert size={20} />}</span>
          <div>
            <span className="stat-label">تشخیص فعالیت گفتار</span>
            <strong>{vadReady ? "Silero VAD v5" : "نصب نشده"}</strong>
            <span className="stat-hint">
              {vadReady && boot.vad ? formatBytes(boot.vad.size) : "برای رونویسی لازم است"}
            </span>
          </div>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>بسته‌های رسمی مخزن</h2>
            <p>همان فایل‌هایی که پروژهٔ اصلی منتشر کرده است، با بررسی SHA-256.</p>
          </div>
          <Badge tone="teal">
            <IconCheck size={13} /> تأییدشده
          </Badge>
        </div>

        <div className="install-grid">
          {[
            { locale: "fa", label: "فارسی", pack: faPack, size: "۳۳ مگابایت", note: "fa.tzf · ۲ زبان" },
            { locale: "en", label: "انگلیسی", pack: enPack, size: "۳۴ مگابایت", note: "en.tzf · انگلیسی" },
          ].map((item) => {
            const isBusy = busyLocale === item.locale;
            const isInstalled = !!item.pack;
            return (
              <div key={item.locale} className={`install-card ${isInstalled ? "is-installed" : ""}`}>
                <div className="install-head">
                  <span className="install-icon"><IconGlobe size={22} /></span>
                  <div>
                    <h3>{item.label}</h3>
                    <span className="install-note">{item.note}</span>
                  </div>
                  {isInstalled ? <Badge tone="teal">نصب‌شده</Badge> : <Badge tone="ghost">{item.size}</Badge>}
                </div>
                {isBusy && progress ? (
                  <div className="install-progress">
                    <ProgressBar value={progress.progress} animated />
                    <span>
                      {progress.label} · {faNum(Math.round(progress.progress * 100))}٪
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`btn ${isInstalled ? "btn-ghost" : "btn-primary"} btn-block`}
                    onClick={() => onInstall(item.locale)}
                    disabled={!!busyLocale}
                  >
                    {isBusy ? <IconLoader size={17} /> : <IconDownload size={17} />}
                    {isInstalled ? "دریافت دوباره و بررسی" : "دریافت از مخزن اصلی"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>بسته‌های موجود</h2>
            <p>بستهٔ فعال برای رونویسی‌های بعدی استفاده می‌شود. می‌توانید هر بستهٔ .tzf را وارد کنید.</p>
          </div>
          <span className="panel-count">{faNum(boot.models.length)}</span>
        </div>

        {boot.models.length === 0 ? (
          <div className="models-empty">
            <IconAlert size={22} />
            <div>
              <strong>هیچ بسته‌ای نصب نیست</strong>
              <p>یکی از بسته‌های بالا را دریافت کنید یا فایل fa.tzf را دستی وارد کنید.</p>
            </div>
          </div>
        ) : (
          <div className="pack-list">
            {boot.models.map((pack) => {
              const active = pack.path === activePath;
              const langs = inspected[pack.id] ?? pack.langs;
              return (
                <div key={pack.id} className={`pack-row ${active ? "is-active" : ""}`}>
                  <button
                    type="button"
                    className={`radio ${active ? "is-on" : ""}`}
                    aria-label="فعال‌سازی بسته"
                    onClick={() => onActivate(pack)}
                  >
                    <span />
                  </button>
                  <div className="pack-main">
                    <div className="pack-title">
                      <strong>{pack.name}</strong>
                      <span className="mono">{pack.id}</span>
                      {pack.is_telegram ? <Badge tone="accent">تلگرام</Badge> : <Badge tone="ghost">واردشده</Badge>}
                      {active ? <Badge tone="teal">فعال</Badge> : null}
                    </div>
                    <div className="pack-meta">
                      <span>{formatBytes(pack.size)}</span>
                      <span>
                        زبان‌ها: {langs.map(localeName).join("، ")}
                      </span>
                      <span>.tzf</span>
                    </div>
                  </div>
                  <div className="pack-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void inspect(pack)}
                      disabled={inspecting === pack.id}
                    >
                      {inspecting === pack.id ? <IconLoader size={15} /> : <IconInfo size={15} />}
                      بررسی
                    </button>
                    <button
                      type="button"
                      className="icon-btn subtle danger-hover"
                      aria-label="حذف بسته"
                      onClick={() => setPendingDelete(pack)}
                    >
                      <IconTrash size={17} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="panel-foot">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReveal}>
            <IconFolder size={16} />
            نمایش پوشهٔ مدل‌ها
          </button>
          <span className="muted">
            فایل‌های مدل تلگرام متعلق به تلگرام‌اند و مجوز بازتوزیع ندارند؛ آوا آن‌ها را همراه برنامه
            توزیع نمی‌کند.
          </span>
        </div>
      </section>

      <Modal
        open={!!pendingDelete}
        title="حذف بستهٔ مدل؟"
        onClose={() => setPendingDelete(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setPendingDelete(null)}>
              انصراف
            </button>
            <button
              type="button"
              className="btn btn-danger-solid"
              onClick={() => void confirmDelete()}
              disabled={busyDelete}
            >
              <IconTrash size={17} />
              حذف بسته
            </button>
          </>
        }
      >
        <p>
          بستهٔ «{pendingDelete?.name}» از پوشهٔ مدل‌ها حذف می‌شود. رونویسی‌های قبلی دست‌نخورده
          می‌مانند.
        </p>
        <p className="mono small">{pendingDelete?.path}</p>
      </Modal>
    </div>
  );
}
