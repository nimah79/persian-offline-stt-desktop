import type { Bootstrap, Settings } from "../types";
import { faNum, localeName } from "../lib/format";
import {
  IconDatabase,
  IconFolder,
  IconInfo,
  IconMoon,
  IconShield,
  IconSun,
  IconType,
  IconWaveform,
} from "./Icons";
import { Badge, Segmented, SliderRow, Toggle } from "./ui";

export function SettingsView({
  boot,
  settings,
  onChange,
  onRevealData,
  onRevealModels,
}: {
  boot: Bootstrap;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onRevealData: () => void;
  onRevealModels: () => void;
}) {
  const pack = boot.models.find((item) => item.path === settings.model_path) ?? boot.models[0];
  const locales = Array.from(
    new Set([...(pack?.langs ?? []), pack?.locale ?? "fa", settings.locale].filter(Boolean)),
  );
  const ffmpegHint =
    boot.platform === "macos"
      ? "brew install ffmpeg"
      : boot.platform === "windows"
        ? "winget install ffmpeg"
        : "sudo apt install ffmpeg";

  return (
    <div className="settings view">
      <header className="view-head">
        <div>
          <span className="eyebrow">تنظیمات</span>
          <h1>ترجیحات آوا</h1>
          <p>همهٔ تنظیمات روی همین دستگاه ذخیره می‌شوند و بلافاصله اعمال می‌شوند.</p>
        </div>
        <Badge tone="teal">
          <IconShield size={13} /> کاملاً آفلاین
        </Badge>
      </header>

      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>ظاهر</h2>
          </div>
          <div className="setting-block">
            <span className="setting-label">پوسته</span>
            <Segmented
              value={settings.theme as "dark" | "light" | "system"}
              onChange={(theme) => onChange({ theme })}
              options={[
                { value: "dark", label: "شب", icon: <IconMoon size={16} /> },
                { value: "light", label: "روز", icon: <IconSun size={16} /> },
                { value: "system", label: "سیستم", icon: <IconType size={16} /> },
              ]}
            />
          </div>
          <div className="setting-block">
            <span className="setting-label">سرعت نمایش متن زنده</span>
            <SliderRow
              label="نویسه بر ثانیه"
              value={settings.stream_speed}
              min={15}
              max={140}
              step={5}
              onChange={(stream_speed) => onChange({ stream_speed })}
              format={(value) => `${faNum(value)} نویسه/ثانیه`}
              hint="متن حتی وقتی پردازش سریع‌تر است، نرم و پیوسته نوشته می‌شود."
            />
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>موتور گفتار</h2>
            <Badge tone="accent">tinyasr</Badge>
          </div>

          <label className="field">
            <span className="setting-label">بستهٔ فعال</span>
            <select
              value={settings.model_path ?? ""}
              onChange={(event) => {
                const next = boot.models.find((item) => item.path === event.target.value);
                if (next) {
                  onChange({
                    model_path: next.path,
                    locale: next.langs.includes("fa")
                      ? "fa"
                      : next.langs[0] ?? next.locale,
                  });
                }
              }}
            >
              {boot.models.map((item) => (
                <option key={item.id} value={item.path}>
                  {item.name} — {item.locale} ({item.is_telegram ? "تلگرام" : "واردشده"})
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="setting-label">زبان رونویسی</span>
            <select
              value={settings.locale}
              onChange={(event) => onChange({ locale: event.target.value })}
            >
              {locales.map((code) => (
                <option key={code} value={code}>
                  {localeName(code)}
                </option>
              ))}
            </select>
          </label>

          <SliderRow
            label="عرض جست‌وجو (beam)"
            value={settings.beam}
            min={1}
            max={8}
            onChange={(beam) => onChange({ beam })}
            format={(value) => (value === 1 ? "۱ · سریع" : `${faNum(value)} · دقیق‌تر`)}
            hint="۱ سریع‌ترین حالت حریصانه است؛ مقدارهای بیشتر دقت را کمی بالا می‌برند."
          />

          <SliderRow
            label="هسته‌های پردازش"
            value={settings.threads}
            min={1}
            max={16}
            onChange={(threads) => onChange({ threads })}
            format={(value) => `${faNum(value)} هسته`}
            hint="روی پردازنده‌های Apple Silicon و x86 چند برابر سریع‌تر می‌شود."
          />
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>رفتار</h2>
          </div>
          <Toggle
            checked={settings.auto_copy}
            onChange={(auto_copy) => onChange({ auto_copy })}
            label="کپی خودکار متن پس از رونویسی"
            hint="متن نهایی بلافاصله در کلیپ‌بورد قرار می‌گیرد."
          />
          <Toggle
            checked={settings.keep_audio}
            onChange={(keep_audio) => onChange({ keep_audio })}
            label="نگه‌داشتن صدای استخراج‌شده"
            hint="برای پخش هم‌زمان با متن و پرش از روی زمان‌بندی. اگر خاموش باشد، فقط مسیر فایل اصلی ذخیره می‌شود."
          />
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>فضای ذخیره‌سازی</h2>
          </div>
          <div className="path-row">
            <span className="path-icon"><IconFolder size={17} /></span>
            <div className="path-copy">
              <span className="setting-label">پوشهٔ داده‌ها</span>
              <span className="mono small">{boot.data_dir}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRevealData}>
              نمایش
            </button>
          </div>
          <div className="path-row">
            <span className="path-icon"><IconDatabase size={17} /></span>
            <div className="path-copy">
              <span className="setting-label">پوشهٔ مدل‌ها</span>
              <span className="mono small">{boot.models_dir}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRevealModels}>
              نمایش
            </button>
          </div>
          <div className={`path-row ${boot.ffmpeg ? "" : "is-warn"}`}>
            <span className="path-icon"><IconWaveform size={17} /></span>
            <div className="path-copy">
              <span className="setting-label">ffmpeg</span>
              <span className="mono small">
                {boot.ffmpeg ?? `پیدا نشد — نصب کنید: ${ffmpegHint}`}
              </span>
            </div>
            <Badge tone={boot.ffmpeg ? "teal" : "danger"}>
              {boot.ffmpeg ? "آماده" : "نصب نشده"}
            </Badge>
          </div>
        </section>

        <section className="panel about-panel">
          <div className="panel-head">
            <h2>دربارهٔ آوا</h2>
            <span className="mono">v{boot.version}</span>
          </div>
          <div className="about-grid">
            <div>
              <span className="stat-label">سکو</span>
              <strong>
                {boot.platform} · {boot.arch}
              </strong>
            </div>
            <div>
              <span className="stat-label">موتور</span>
              <strong>tinyasr · TZF2</strong>
            </div>
            <div>
              <span className="stat-label">قلم</span>
              <strong>Vazirmatn</strong>
            </div>
            <div>
              <span className="stat-label">کد</span>
              <strong>GPL-3.0-or-later</strong>
            </div>
          </div>
          <div className="about-note">
            <IconInfo size={16} />
            <p>
              کد آوا آزاد است، اما بسته‌های گفتار تلگرام (<span className="mono">fa.tzf</span>،
              <span className="mono"> en.tzf</span>) و <span className="mono">silero_vad.onnx</span>{" "}
              متعلق به تلگرام‌اند و همراه این برنامه توزیع نمی‌شوند. قلم Vazirmatn با مجوز OFL
              ارائه شده است.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
