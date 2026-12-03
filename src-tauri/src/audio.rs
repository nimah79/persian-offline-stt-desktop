use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

use tauri::{AppHandle, Manager};

use crate::state::Job;

pub fn resolve_ffmpeg(app: &AppHandle) -> Option<PathBuf> {
    let exe_name = if cfg!(windows) {
        "ffmpeg.exe"
    } else {
        "ffmpeg"
    };
    let mut candidates: Vec<PathBuf> = Vec::new();

    if let Ok(resources) = app.path().resource_dir() {
        candidates.push(resources.join(exe_name));
        candidates.push(resources.join("resources").join(exe_name));
        candidates.push(resources.join("bin").join(exe_name));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join(exe_name));
            if cfg!(target_os = "macos") {
                if let Some(contents) = dir.parent() {
                    candidates.push(contents.join("Resources").join(exe_name));
                }
            }
        }
    }
    for candidate in candidates {
        if candidate.is_file() {
            return Some(candidate);
        }
    }

    resolve_ffmpeg_any()
}

pub fn resolve_ffmpeg_any() -> Option<PathBuf> {
    if let Ok(p) = std::env::var("PERSIAN_STT_FFMPEG") {
        let path = PathBuf::from(p);
        if path.is_file() {
            return Some(path);
        }
    }
    let exe_name = if cfg!(windows) {
        "ffmpeg.exe"
    } else {
        "ffmpeg"
    };
    for candidate in [
        PathBuf::from("/opt/homebrew/bin").join(exe_name),
        PathBuf::from("/usr/local/bin").join(exe_name),
        PathBuf::from("/usr/bin").join(exe_name),
    ] {
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    which(exe_name)
}

fn which(name: &str) -> Option<PathBuf> {
    let output = Command::new(name).arg("-version").output().ok()?;
    if output.status.success() {
        let text = String::from_utf8_lossy(&output.stdout);
        let first = text.lines().next().unwrap_or("");
        if first.to_ascii_lowercase().contains("ffmpeg") {
            return Some(PathBuf::from(name));
        }
    }
    None
}

pub fn resolve_ffprobe(ffmpeg: &Path) -> Option<PathBuf> {
    let name = if cfg!(windows) {
        "ffprobe.exe"
    } else {
        "ffprobe"
    };
    if let Some(parent) = ffmpeg.parent() {
        let sibling = parent.join(name);
        if sibling.is_file() {
            return Some(sibling);
        }
    }
    let output = Command::new(name).arg("-version").output().ok()?;
    output.status.success().then(|| PathBuf::from(name))
}

pub fn probe_duration(ffprobe: &Path, input: &Path) -> Option<f64> {
    let output = Command::new(ffprobe)
        .args([
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
        ])
        .arg(input)
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&output.stdout);
    text.trim().parse::<f64>().ok().filter(|d| *d > 0.0)
}

pub fn decode(ffmpeg: &Path, job: &Job, input: &Path, out: &Path) -> Result<(), String> {
    if let Some(parent) = out.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let log_path = out.with_extension("ffmpeg.log");
    let log = std::fs::File::create(&log_path).map_err(|e| e.to_string())?;

    let mut child = Command::new(ffmpeg)
        .args(["-nostdin", "-hide_banner", "-v", "error", "-y", "-i"])
        .arg(input)
        .args([
            "-vn",
            "-map",
            "0:a:0",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-c:a",
            "pcm_s16le",
            "-f",
            "wav",
        ])
        .arg(out)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::from(log))
        .spawn()
        .map_err(|e| format!("اجرای ffmpeg ممکن نشد: {e}"))?;

    if let Ok(mut guard) = job.child.lock() {
        *guard = Some(child);
    } else {
        let _ = child.kill();
        return Err("وضعیت پردازش در دسترس نیست.".into());
    }

    loop {
        if job.is_canceled() {
            if let Ok(mut guard) = job.child.lock() {
                if let Some(mut c) = guard.take() {
                    let _ = c.kill();
                    let _ = c.wait();
                }
            }
            let _ = std::fs::remove_file(&log_path);
            return Err("__CANCELED__".into());
        }

        let status = {
            let mut guard = job.child.lock().map_err(|e| e.to_string())?;
            match guard.as_mut() {
                Some(child) => child.try_wait().map_err(|e| e.to_string())?,
                None => return Err("پردازش متوقف شد.".into()),
            }
        };

        if let Some(status) = status {
            if let Ok(mut guard) = job.child.lock() {
                *guard = None;
            }
            if status.success() {
                let _ = std::fs::remove_file(&log_path);
                return Ok(());
            }
            let detail = std::fs::read_to_string(&log_path).unwrap_or_default();
            let _ = std::fs::remove_file(&log_path);
            let detail = detail.lines().rev().take(4).collect::<Vec<_>>();
            let detail = detail.into_iter().rev().collect::<Vec<_>>().join(" · ");
            return Err(if detail.is_empty() {
                "ffmpeg نتوانست صدای این فایل را استخراج کند.".into()
            } else {
                format!("استخراج صدا ناموفق بود: {detail}")
            });
        }

        std::thread::sleep(Duration::from_millis(120));
    }
}

pub fn read_wav(path: &Path) -> Result<(Vec<f32>, f64), String> {
    let mut reader = hound::WavReader::open(path).map_err(|e| format!("خواندن WAV: {e}"))?;
    let spec = reader.spec();
    if spec.channels != 1 || spec.sample_rate != 16_000 {
        return Err(format!(
            "صدای استخراج‌شده باید ۱۶ کیلوهرتز مونو باشد (دریافت‌شده: {} هرتز، {} کانال).",
            spec.sample_rate, spec.channels
        ));
    }
    let samples: Result<Vec<f32>, _> = reader
        .samples::<i16>()
        .map(|s| s.map(|v| v as f32 / 32768.0))
        .collect();
    let samples = samples.map_err(|e| format!("خواندن نمونه‌های صدا: {e}"))?;
    let duration = samples.len() as f64 / 16_000.0;
    Ok((samples, duration))
}
