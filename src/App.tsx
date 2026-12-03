import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import type {
  Bootstrap,
  DonePayload,
  ErrorPayload,
  ModelPack,
  ModelProgress,
  PartialPayload,
  QueueItem,
  Settings,
  StagePayload,
  TranscriptDetail,
  TranscriptSummary,
} from "./types";
import {
  api,
  copyText,
  isTauri,
  onEvent,
  pickMediaFiles,
  pickModelFiles,
  revealPath,
} from "./lib/api";
import {
  baseName,
  extensionOf,
  faNum,
  formatDuration,
  isSupportedMedia,
  localeName,
} from "./lib/format";
import { Sidebar, type View } from "./components/Sidebar";
import { SetupScreen } from "./components/SetupScreen";
import { DropZone } from "./components/DropZone";
import { LivePanel } from "./components/LivePanel";
import { Library } from "./components/Library";
import { TranscriptView } from "./components/TranscriptView";
import { ModelsView } from "./components/ModelsView";
import { SettingsView } from "./components/SettingsView";
import { Toasts, type ToastItem } from "./components/Toasts";
import {
  IconAlert,
  IconCheck,
  IconClock,
  IconFileAudio,
  IconFilm,
  IconForward,
  IconLoader,
  IconMoon,
  IconNew,
  IconSun,
  IconWaveform,
  LogoMark,
} from "./components/Icons";
import { Badge } from "./components/ui";

interface ActiveJob {
  jobId: string;
  path: string;
  name: string;
  mediaKind: string;
  startedAt: number;
}

interface JobRejection {
  canceled?: boolean;
  message?: string;
}

const PAGE_TITLES: Record<View, string> = {
  workspace: "میزکار",
  library: "کتابخانه",
  models: "مدل‌ها",
  settings: "تنظیمات",
  detail: "رونویسی",
};

function mediaKindOf(path: string): string {
  return ["mp4", "mov", "webm", "mkv", "avi", "m4v", "wmv", "flv", "mpg", "mpeg", "ts", "3gp"].includes(
    extensionOf(path),
  )
    ? "video"
    : "audio";
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function App() {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [view, setView] = useState<View>("workspace");
  const [previousView, setPreviousView] = useState<View>("workspace");
  const [recent, setRecent] = useState<TranscriptSummary[]>([]);
  const [library, setLibrary] = useState<TranscriptSummary[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [localeFilter, setLocaleFilter] = useState("");
  const [detail, setDetail] = useState<TranscriptDetail | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [theme, setTheme] = useState<string>("dark");
  const [systemDark, setSystemDark] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [stage, setStage] = useState<StagePayload | null>(null);
  const [partial, setPartial] = useState<PartialPayload | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [installBusy, setInstallBusy] = useState<string | null>(null);
  const [modelProgress, setModelProgress] = useState<ModelProgress | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupSkipped, setSetupSkipped] = useState(false);

  const bootRef = useRef<Bootstrap | null>(null);
  const settingsRef = useRef<Settings | null>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const runningRef = useRef(false);
  const activeJobRef = useRef<ActiveJob | null>(null);
  const pendingRef = useRef<{
    resolve: (detail: TranscriptDetail) => void;
    reject: (error: JobRejection) => void;
  } | null>(null);
  const queryRef = useRef("");
  const localeRef = useRef("");
  const notifyRef = useRef<(tone: ToastItem["tone"], title: string, message?: string) => void>(
    () => undefined,
  );
  const saveTimerRef = useRef<number | null>(null);

  const notify = useCallback((tone: ToastItem["tone"], title: string, message?: string) => {
    const id = newId();
    setToasts((current) => [...current, { id, tone, title, message }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 5200);
  }, []);
  notifyRef.current = notify;

  useEffect(() => {
    bootRef.current = boot;
  }, [boot]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    activeJobRef.current = activeJob;
  }, [activeJob]);
  useEffect(() => {
    queryRef.current = query;
  }, [query]);
  useEffect(() => {
    localeRef.current = localeFilter;
  }, [localeFilter]);

  const refreshData = useCallback(async () => {
    try {
      const all = await api.listTranscripts("", "");
      setRecent(all.slice(0, 6));
      setBoot((current) =>
        current ? { ...current, transcript_count: all.length } : current,
      );
      const filtered = await api.listTranscripts(queryRef.current, localeRef.current);
      setLibrary(filtered);
    } catch {
      /* keep the current view */
    }
  }, []);

  const reloadBoot = useCallback(async () => {
    const next = await api.bootstrap();
    setBoot(next);
    bootRef.current = next;
    setSettings(next.settings);
    settingsRef.current = next.settings;
    setTheme(next.settings.theme);
    await refreshData();
    return next;
  }, [refreshData]);

  useEffect(() => {
    reloadBoot()
      .catch((error) => setBootError(String(error)))
      .finally(() => undefined);
  }, [reloadBoot]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  const effectiveTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme;
    document.documentElement.style.colorScheme = effectiveTheme;
  }, [effectiveTheme]);

  useEffect(() => {
    if (view !== "library") return;
    setLibraryLoading(true);
    const timer = window.setTimeout(() => {
      api
        .listTranscripts(query, localeFilter)
        .then((items) => setLibrary(items))
        .catch((error) => notifyRef.current("error", "بارگذاری کتابخانه ناموفق بود", String(error)))
        .finally(() => setLibraryLoading(false));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [view, query, localeFilter]);

  const runJob = useCallback((item: QueueItem) => {
    return new Promise<TranscriptDetail>((resolve, reject) => {
      pendingRef.current = { resolve, reject };
      const currentSettings = settingsRef.current;
      api
        .transcribe({
          path: item.path,
          model_path: currentSettings?.model_path ?? null,
          locale: currentSettings?.locale ?? null,
        })
        .then((jobId) => {
          const current = activeJobRef.current;
          if (current) {
            const updated = { ...current, jobId };
            activeJobRef.current = updated;
            setActiveJob(updated);
          }
          item.jobId = jobId;
          setQueue([...queueRef.current]);
        })
        .catch((error) => {
          pendingRef.current = null;
          reject({ canceled: false, message: String(error) });
        });
    });
  }, []);

  const processQueue = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    while (true) {
      const item = queueRef.current.find((entry) => entry.status === "waiting");
      if (!item) break;
      item.status = "running";
      setQueue([...queueRef.current]);
      setStage(null);
      setPartial(null);
      const job: ActiveJob = {
        jobId: "",
        path: item.path,
        name: item.name,
        mediaKind: mediaKindOf(item.path),
        startedAt: Date.now(),
      };
      activeJobRef.current = job;
      setActiveJob(job);
      try {
        await runJob(item);
        item.status = "done";
      } catch (error) {
        item.status = "error";
        const failure = error as JobRejection;
        if (!failure?.canceled) {
          notifyRef.current("error", "رونویسی ناموفق بود", failure?.message || "خطای ناشناخته");
        }
      }
      setQueue([...queueRef.current]);
      activeJobRef.current = null;
      setActiveJob(null);
      setStage(null);
      setPartial(null);
    }
    runningRef.current = false;
  }, [runJob]);

  const enqueue = useCallback(
    (paths: string[]) => {
      const items: QueueItem[] = paths
        .filter((path) => isSupportedMedia(path))
        .map((path) => ({
          id: newId(),
          path,
          name: baseName(path) || "audio",
          status: "waiting",
        }));
      if (items.length === 0) {
        if (paths.length > 0) {
          notifyRef.current(
            "error",
            "قالب فایل پشتیبانی نمی‌شود",
            "از فرمت‌های صوتی یا ویدیویی رایج استفاده کنید.",
          );
        }
        return;
      }
      queueRef.current = [...queueRef.current, ...items];
      setQueue([...queueRef.current]);
      void processQueue();
    },
    [processQueue],
  );

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    Promise.all([
      onEvent<StagePayload>("stt://stage", (payload) => {
        if (!pendingRef.current) return;
        setStage(payload);
      }),
      onEvent<PartialPayload>("stt://partial", (payload) => {
        if (!pendingRef.current) return;
        const current = activeJobRef.current;
        if (current?.jobId && current.jobId !== payload.job_id) return;
        setPartial(payload);
        setStage((previous) =>
          previous
            ? { ...previous, stage: "transcribe", progress: payload.progress }
            : {
                job_id: payload.job_id,
                file_name: current?.name ?? "",
                stage: "transcribe",
                progress: payload.progress,
              },
        );
      }),
      onEvent<DonePayload>("stt://done", (payload) => {
        const pending = pendingRef.current;
        pendingRef.current = null;
        setDetail(payload.transcript);
        setActiveId(payload.transcript.id);
        setPreviousView("workspace");
        setView("detail");
        notifyRef.current(
          "success",
          "رونویسی کامل شد",
          `${formatDuration(payload.transcript.duration)} · ${faNum(
            payload.transcript.word_count,
          )} واژه`,
        );
        if (settingsRef.current?.auto_copy) {
          void copyText(payload.transcript.text).catch(() => undefined);
        }
        void refreshData();
        pending?.resolve(payload.transcript);
      }),
      onEvent<ErrorPayload>("stt://error", (payload) => {
        const pending = pendingRef.current;
        pendingRef.current = null;
        pending?.reject({ canceled: payload.canceled, message: payload.message });
        if (!payload.canceled) {
          notifyRef.current("error", "رونویسی ناموفق بود", payload.message);
        }
      }),
      onEvent<ModelProgress>("models://progress", (payload) => {
        setModelProgress(payload);
      }),
    ]).then((unlisteners) => {
      if (disposed) {
        unlisteners.forEach((fn) => fn());
      } else {
        unlisten = () => unlisteners.forEach((fn) => fn());
      }
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [refreshData]);

  useEffect(() => {
    if (!isTauri) return;
    let unlisten: (() => void) | undefined;
    let disposed = false;
    getCurrentWebviewWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type === "over") {
          setDragActive(true);
        } else if (event.payload.type === "drop") {
          setDragActive(false);
          enqueue(event.payload.paths);
        } else {
          setDragActive(false);
        }
      })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [enqueue]);

  useEffect(() => {
    const prevent = (event: DragEvent) => {
      event.preventDefault();
    };
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", prevent);
    return () => {
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", prevent);
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    const current = settingsRef.current;
    if (!current) return;
    const next = { ...current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    setBoot((currentBoot) => (currentBoot ? { ...currentBoot, settings: next } : currentBoot));
    if (patch.theme) setTheme(patch.theme);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const snapshot = settingsRef.current;
      if (!snapshot) return;
      api
        .saveSettings(snapshot)
        .then((saved) => {
          settingsRef.current = saved;
          setSettings(saved);
          setBoot((currentBoot) =>
            currentBoot ? { ...currentBoot, settings: saved } : currentBoot,
          );
        })
        .catch((error) => {
          notifyRef.current("error", "ذخیرهٔ تنظیمات ناموفق بود", String(error));
        });
    }, 260);
  }, []);

  const installModels = useCallback(
    async (locale: string) => {
      setInstallBusy(locale);
      setSetupError(null);
      setModelProgress(null);
      try {
        await api.installModels(locale);
        await reloadBoot();
        setSetupSkipped(false);
        notifyRef.current(
          "success",
          "مدل نصب شد",
          `بستهٔ ${localeName(locale)} آماده است. حالا می‌توانید رونویسی کنید.`,
        );
      } catch (error) {
        setSetupError(String(error));
        notifyRef.current("error", "نصب مدل ناموفق بود", String(error));
      } finally {
        setInstallBusy(null);
        setModelProgress(null);
      }
    },
    [reloadBoot],
  );

  const importModels = useCallback(async () => {
    setSetupError(null);
    try {
      const paths = await pickModelFiles();
      if (paths.length === 0) return;
      setInstallBusy("import");
      await api.importModels(paths);
      await reloadBoot();
      setSetupSkipped(false);
      notifyRef.current("success", "فایل‌های مدل وارد شدند");
    } catch (error) {
      setSetupError(String(error));
      notifyRef.current("error", "ورود مدل ناموفق بود", String(error));
    } finally {
      setInstallBusy(null);
    }
  }, [reloadBoot]);

  const pickAndEnqueue = useCallback(async () => {
    const paths = await pickMediaFiles();
    if (paths.length > 0) {
      enqueue(paths);
      return;
    }
    if (!isTauri) {
      enqueue(["/Users/ava/Music/نمونه-صوتی.ogg"]);
    }
  }, [enqueue]);

  const openDetail = useCallback(
    async (id: string, origin?: View) => {
      setPreviousView(origin ?? (view === "detail" ? previousView : view));
      setActiveId(id);
      setView("detail");
      try {
        const found = await api.getTranscript(id);
        setDetail(found);
      } catch (error) {
        notifyRef.current("error", "باز کردن رونویسی ناموفق بود", String(error));
      }
    },
    [view, previousView],
  );

  const handleNavigate = useCallback((next: View) => {
    if (next === "detail") return;
    setView(next);
  }, []);

  const cancelActive = useCallback(async () => {
    const job = activeJobRef.current;
    if (!job?.jobId) return;
    try {
      await api.cancel(job.jobId);
    } catch (error) {
      notifyRef.current("error", "لغو ناموفق بود", String(error));
    }
  }, []);

  const deleteModel = useCallback(
    async (pack: ModelPack) => {
      try {
        await api.deleteModel(pack.path);
        await reloadBoot();
        notifyRef.current("success", "بستهٔ مدل حذف شد", pack.name);
      } catch (error) {
        notifyRef.current("error", "حذف مدل ناموفق بود", String(error));
      }
    },
    [reloadBoot],
  );

  const activateModel = useCallback(
    (pack: ModelPack) => {
      const locale = pack.langs.includes("fa") ? "fa" : pack.langs[0] ?? pack.locale;
      void updateSettings({ model_path: pack.path, locale });
      notifyRef.current("success", "بستهٔ فعال تغییر کرد", pack.name);
    },
    [updateSettings],
  );

  const inspectModel = useCallback(
    async (pack: ModelPack) => {
      const langs = await api.inspectModel(pack.path);
      await reloadBoot();
      return langs;
    },
    [reloadBoot],
  );

  const revealData = useCallback(() => {
    if (bootRef.current) void revealPath(bootRef.current.data_dir);
  }, []);
  const revealModels = useCallback(() => {
    if (bootRef.current) void revealPath(bootRef.current.models_dir);
  }, []);

  const modelPack = useMemo(() => {
    if (!boot || !settings) return null;
    return (
      boot.models.find((pack) => pack.path === settings.model_path) ?? boot.models[0] ?? null
    );
  }, [boot, settings]);

  const ready = !!boot?.models.length && !!boot?.vad;
  const waiting = queue.filter((item) => item.status === "waiting").length;
  const locales = useMemo(
    () => Array.from(new Set(library.map((item) => item.locale))),
    [library],
  );
  const dragOverlay = dragActive;

  if (bootError) {
    return (
      <div className="fatal">
        <LogoMark size={64} />
        <h1>راه‌اندازی آوا ممکن نشد</h1>
        <p>{bootError}</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          تلاش دوباره
        </button>
      </div>
    );
  }

  if (!boot || !settings) {
    return (
      <div className="splash">
        <LogoMark size={76} />
        <div className="splash-bars" aria-hidden="true">
          <i /> <i /> <i /> <i /> <i />
        </div>
        <p>آوا در حال آماده‌سازی…</p>
      </div>
    );
  }

  if (!ready && !setupSkipped) {
    return (
      <>
        <SetupScreen
          busy={installBusy}
          progress={modelProgress}
          error={setupError}
          onInstall={installModels}
          onImport={importModels}
          hasLibrary={boot.transcript_count > 0}
          onSkip={() => setSetupSkipped(true)}
        />
        <Toasts items={toasts} onDismiss={(id) => setToasts((items) => items.filter((t) => t.id !== id))} />
      </>
    );
  }

  return (
    <div className="app">
      <Sidebar
        view={view}
        onNavigate={handleNavigate}
        recent={recent}
        activeId={activeId}
        onOpen={(id) => void openDetail(id)}
        modelsReady={ready}
        modelLabel={
          modelPack
            ? `${modelPack.name} · ${modelPack.is_telegram ? "بستهٔ تلگرام" : "بستهٔ محلی"}`
            : "بستهٔ فعال"
        }
        transcriptCount={boot.transcript_count}
        onRevealData={revealData}
        version={boot.version}
      />

      <main className="main">
        <header className="topbar" data-tauri-drag-region>
          <div className="topbar-title" data-tauri-drag-region>
            <span className="topbar-crumb">{PAGE_TITLES[view]}</span>
            {activeJob ? (
              <span className="topbar-live">
                <span className="pulse-dot" />
                رونویسی در جریان
              </span>
            ) : null}
          </div>
          <div className="topbar-actions">
            {!ready ? (
              <Badge tone="danger">
                <IconAlert size={13} /> مدل نصب نیست
              </Badge>
            ) : (
              <Badge tone="teal">
                <span className="dot" /> آفلاین
              </Badge>
            )}
            <button
              type="button"
              className="icon-btn"
              aria-label="تغییر پوسته"
              onClick={() => void updateSettings({ theme: effectiveTheme === "dark" ? "light" : "dark" })}
            >
              {effectiveTheme === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setView("workspace")}>
              <IconNew size={16} />
              تازه
            </button>
          </div>
        </header>

        <div className="content">
          {view === "workspace" ? (
            <div className="workspace view">
              <header className="view-head">
                <div>
                  <span className="eyebrow">میزکار</span>
                  <h1>رونویسی تازه</h1>
                  <p>
                    فایل صوتی یا ویدیویی را رها کنید؛ آوا صدا را جدا می‌کند و متن را زنده می‌نویسد.
                  </p>
                </div>
                {modelPack ? (
                  <div className="model-chip">
                    <IconWaveform size={18} />
                    <div>
                      <span>بستهٔ فعال</span>
                      <strong>{modelPack.name}</strong>
                    </div>
                    <Badge tone="accent">{localeName(settings.locale)}</Badge>
                  </div>
                ) : null}
              </header>

              {!ready ? (
                <div className="notice">
                  <IconAlert size={18} />
                  <div>
                    <strong>برای رونویسی به بستهٔ زبان نیاز دارید</strong>
                    <span>از بخش مدل‌ها بستهٔ فارسی را نصب کنید یا فایل tzf خود را وارد کنید.</span>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setView("models")}>
                    رفتن به مدل‌ها
                  </button>
                </div>
              ) : null}

              {activeJob ? (
                <LivePanel
                  key={activeJob.startedAt}
                  fileName={activeJob.name}
                  mediaKind={activeJob.mediaKind}
                  stage={stage}
                  partial={partial}
                  startedAt={activeJob.startedAt}
                  queued={waiting}
                  streamSpeed={settings.stream_speed}
                  onCancel={() => void cancelActive()}
                />
              ) : (
                <>
                  <DropZone
                    onPick={() => void pickAndEnqueue()}
                    dragActive={dragOverlay}
                    ffmpegReady={!!boot.ffmpeg}
                  />

                  {queue.length > 0 ? (
                    <div className="queue-strip">
                      <div className="queue-head">
                        <span>صف پردازش</span>
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => {
                            queueRef.current = queueRef.current.filter(
                              (item) => item.status === "waiting" || item.status === "running",
                            );
                            setQueue([...queueRef.current]);
                          }}
                        >
                          پاک کردن پایان‌یافته‌ها
                        </button>
                      </div>
                      <div className="queue-items">
                        {queue.map((item) => (
                          <div key={item.id} className={`queue-item is-${item.status}`}>
                            <span className="queue-status">
                              {item.status === "running" ? (
                                <IconLoader size={15} />
                              ) : item.status === "done" ? (
                                <IconCheck size={15} />
                              ) : item.status === "error" ? (
                                <IconAlert size={15} />
                              ) : (
                                <IconClock size={15} />
                              )}
                            </span>
                            <span className="queue-name">{item.name}</span>
                            <span className="queue-kind">
                              {mediaKindOf(item.path) === "video" ? <IconFilm size={14} /> : <IconFileAudio size={14} />}
                            </span>
                            <button
                              type="button"
                              className="icon-btn subtle"
                              aria-label="باز کردن"
                              onClick={() => item.jobId && void openDetail(item.jobId, "workspace")}
                              disabled={item.status !== "done"}
                            >
                              <IconForward size={15} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="workspace-grid">
                    <section className="panel how-panel">
                      <div className="panel-head">
                        <h2>چطور کار می‌کند</h2>
                        <Badge tone="ghost">۳ گام</Badge>
                      </div>
                      <ol className="how-list">
                        <li>
                          <span className="how-num">۱</span>
                          <div>
                            <strong>فایل را رها کنید</strong>
                            <p>صدا از هر فرمت یا ویدیو با ffmpeg استخراج و به ۱۶ کیلوهرتز تبدیل می‌شود.</p>
                          </div>
                        </li>
                        <li>
                          <span className="how-num">۲</span>
                          <div>
                            <strong>موتور تلگرام می‌شنود</strong>
                            <p>
                              بستهٔ <span className="mono">fa.tzf</span> با tinyasr و Silero VAD اجرا می‌شود؛
                              متن و زمان هر واژه ساخته می‌شود.
                            </p>
                          </div>
                        </li>
                        <li>
                          <span className="how-num">۳</span>
                          <div>
                            <strong>ذخیره و زمان‌بندی</strong>
                            <p>رونویسی در کتابخانه می‌ماند و با یک کلیک به TXT، SRT، VTT یا JSON صادر می‌شود.</p>
                          </div>
                        </li>
                      </ol>
                    </section>

                    <section className="panel recent-panel">
                      <div className="panel-head">
                        <h2>آخرین رونویسی‌ها</h2>
                        <button type="button" className="link-btn" onClick={() => setView("library")}>
                          همه
                        </button>
                      </div>
                      {recent.length === 0 ? (
                        <div className="recent-empty tall">هنوز رونویسی‌ای ثبت نشده است.</div>
                      ) : (
                        <div className="recent-cards">
                          {recent.slice(0, 4).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              className="recent-card"
                              onClick={() => void openDetail(item.id, "workspace")}
                            >
                              <span className={`kind-icon ${item.media_kind === "video" ? "is-video" : ""}`}>
                                {item.media_kind === "video" ? <IconFilm size={16} /> : <IconFileAudio size={16} />}
                              </span>
                              <span className="recent-card-copy">
                                <span className="recent-card-title">{item.title}</span>
                                <span className="recent-card-meta">
                                  {formatDuration(item.duration)} · {faNum(item.word_count)} واژه
                                </span>
                              </span>
                              <IconForward size={16} />
                            </button>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                </>
              )}
            </div>
          ) : null}

          {view === "library" ? (
            <Library
              items={library}
              loading={libraryLoading}
              query={query}
              locale={localeFilter}
              locales={locales}
              onQuery={setQuery}
              onLocale={setLocaleFilter}
              onOpen={(id) => void openDetail(id, "library")}
              onNew={() => setView("workspace")}
            />
          ) : null}

          {view === "detail" ? (
            detail ? (
              <TranscriptView
                detail={detail}
                onBack={() => setView(previousView === "detail" ? "library" : previousView)}
                onDeleted={() => {
                  setDetail(null);
                  setActiveId(null);
                  setView("library");
                  void refreshData();
                }}
                onChanged={() => void refreshData()}
                notify={notify}
              />
            ) : (
              <div className="detail-loading">
                <IconLoader size={26} />
                <span>در حال باز کردن رونویسی…</span>
              </div>
            )
          ) : null}

          {view === "models" ? (
            <ModelsView
              boot={boot}
              settings={settings}
              progress={modelProgress}
              busyLocale={installBusy}
              onInstall={(locale) => void installModels(locale)}
              onImport={() => void importModels()}
              onDelete={deleteModel}
              onActivate={activateModel}
              onInspect={inspectModel}
              onReveal={revealModels}
              notify={notify}
            />
          ) : null}

          {view === "settings" ? (
            <SettingsView
              boot={boot}
              settings={settings}
              onChange={(patch) => void updateSettings(patch)}
              onRevealData={revealData}
              onRevealModels={revealModels}
            />
          ) : null}
        </div>
      </main>

      {dragOverlay ? (
        <div className="drop-overlay">
          <div className="drop-overlay-inner">
            <IconWaveform size={36} />
            <strong>رها کنید تا رونویسی شروع شود</strong>
            <span>صدا و ویدیو · چند فایل هم‌زمان</span>
          </div>
        </div>
      ) : null}

      <Toasts items={toasts} onDismiss={(id) => setToasts((items) => items.filter((t) => t.id !== id))} />
    </div>
  );
}
