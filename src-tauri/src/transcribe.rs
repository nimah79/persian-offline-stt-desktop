use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Instant;

use tauri::{AppHandle, Emitter};

use crate::audio;
use crate::db;
use crate::models;
use crate::state::{Inner, Job};
use crate::types::{
    group_words, DonePayload, ErrorPayload, PartialPayload, Segment, StagePayload,
    TranscribeRequest, TranscriptDetail, Word,
};

struct Fatal {
    message: String,
    canceled: bool,
}

impl Fatal {
    fn new(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            canceled: false,
        }
    }
}

impl From<String> for Fatal {
    fn from(value: String) -> Self {
        Self::new(value)
    }
}

impl From<&str> for Fatal {
    fn from(value: &str) -> Self {
        Self::new(value)
    }
}

type JResult<T> = Result<T, Fatal>;

fn canceled() -> Fatal {
    Fatal {
        message: "رونویسی لغو شد.".into(),
        canceled: true,
    }
}

fn emit_stage(app: &AppHandle, job_id: &str, file_name: &str, stage: &str, progress: Option<f64>) {
    let _ = app.emit(
        "stt://stage",
        StagePayload {
            job_id: job_id.into(),
            file_name: file_name.into(),
            stage: stage.into(),
            progress,
        },
    );
}

fn media_kind(path: &Path) -> &'static str {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    const VIDEO: &[&str] = &[
        "mp4", "mov", "webm", "mkv", "avi", "m4v", "wmv", "flv", "mpg", "mpeg", "ts", "mts",
        "m2ts", "3gp", "ogv", "vob", "divx",
    ];
    if VIDEO.contains(&ext.as_str()) {
        "video"
    } else {
        "audio"
    }
}

fn clean_title(path: &Path) -> String {
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "رونویسی".into());
    let title = stem
        .replace(['_', '-'], " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    if title.is_empty() {
        "رونویسی بدون نام".into()
    } else if title.chars().count() > 120 {
        title.chars().take(120).collect()
    } else {
        title
    }
}

fn compute_peaks(pcm: &[f32], buckets: usize) -> Vec<f32> {
    if pcm.is_empty() || buckets == 0 {
        return Vec::new();
    }
    let size = (pcm.len() as f64 / buckets as f64).ceil() as usize;
    let mut peaks = Vec::with_capacity(buckets);
    for chunk in pcm.chunks(size.max(1)) {
        let peak = chunk
            .iter()
            .fold(0.0f32, |acc, sample| acc.max(sample.abs()));
        peaks.push(peak);
    }
    peaks.truncate(buckets);
    peaks
}

fn push_word(text: &mut String, word: &tinyasr::Word) {
    if !text.is_empty() && !word.join {
        text.push(' ');
    }
    text.push_str(&word.text);
}

pub fn start(
    app: AppHandle,
    inner: Arc<Inner>,
    request: TranscribeRequest,
) -> Result<String, String> {
    let input = PathBuf::from(&request.path);
    if !input.is_file() {
        return Err("فایل انتخاب‌شده پیدا نشد.".into());
    }

    let settings = {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        db::load_settings(&conn)
    };

    let model_path = request
        .model_path
        .clone()
        .or_else(|| settings.model_path.clone())
        .map(PathBuf::from)
        .filter(|p| p.is_file())
        .or_else(|| {
            let packs = models::scan(&inner.paths.models);
            packs
                .iter()
                .find(|p| p.locale == settings.locale)
                .or_else(|| packs.first())
                .map(|p| PathBuf::from(&p.path))
        })
        .ok_or_else(|| "هیچ بستهٔ زبانی نصب نشده است. ابتدا مدل را نصب یا وارد کنید.".to_string())?;

    let vad = models::find_vad(&inner.paths.models)
        .map(|v| PathBuf::from(v.path))
        .ok_or_else(|| "فایل silero_vad.onnx پیدا نشد. مدل‌ها را دوباره نصب کنید.".to_string())?;

    let ffmpeg = audio::resolve_ffmpeg(&app).ok_or_else(|| {
        "ffmpeg پیدا نشد. آن را نصب کنید یا در تنظیمات مسیر آن را مشخص کنید.".to_string()
    })?;

    let locale = request
        .locale
        .clone()
        .filter(|l| !l.trim().is_empty())
        .unwrap_or_else(|| settings.locale.clone());
    let title = request.title.clone();

    let job_id = uuid::Uuid::new_v4().to_string();
    let job = Arc::new(Job::new(job_id.clone()));
    {
        let mut jobs = inner.jobs.lock().map_err(|e| e.to_string())?;
        jobs.insert(job_id.clone(), job.clone());
    }

    let app_for_task = app.clone();
    let inner_for_task = inner.clone();
    let id_for_task = job_id.clone();
    let file_name = input
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "audio".into());

    tauri::async_runtime::spawn_blocking(move || {
        let started = Instant::now();
        emit_stage(&app_for_task, &id_for_task, &file_name, "decode", Some(0.0));
        let outcome = run(
            &app_for_task,
            &inner_for_task,
            &job,
            &id_for_task,
            &file_name,
            &input,
            &ffmpeg,
            &model_path,
            &vad,
            &locale,
            title,
            &settings,
        );
        match outcome {
            Ok(detail) => {
                let _ = app_for_task.emit(
                    "stt://done",
                    DonePayload {
                        job_id: id_for_task.clone(),
                        transcript: detail,
                        elapsed_ms: started.elapsed().as_millis() as u64,
                    },
                );
            }
            Err(error) => {
                let audio_path = inner_for_task
                    .paths
                    .audio
                    .join(format!("{id_for_task}.wav"));
                let _ = std::fs::remove_file(audio_path);
                let _ = app_for_task.emit(
                    "stt://error",
                    ErrorPayload {
                        job_id: id_for_task.clone(),
                        message: error.message,
                        canceled: error.canceled,
                    },
                );
            }
        }
        if let Ok(mut jobs) = inner_for_task.jobs.lock() {
            jobs.remove(&id_for_task);
        }
    });

    Ok(job_id)
}

#[allow(clippy::too_many_arguments)]
fn run(
    app: &AppHandle,
    inner: &Arc<Inner>,
    job: &Arc<Job>,
    job_id: &str,
    file_name: &str,
    input: &Path,
    ffmpeg: &Path,
    model_path: &Path,
    vad_path: &Path,
    locale: &str,
    title: Option<String>,
    settings: &crate::types::Settings,
) -> JResult<TranscriptDetail> {
    if job.is_canceled() {
        return Err(canceled());
    }

    let ffprobe = audio::resolve_ffprobe(ffmpeg);
    let hinted_duration = ffprobe
        .as_deref()
        .and_then(|probe| audio::probe_duration(probe, input));

    emit_stage(app, job_id, file_name, "decode", Some(0.08));
    let audio_path = inner.paths.audio.join(format!("{job_id}.wav"));
    audio::decode(ffmpeg, job, input, &audio_path).map_err(|e| {
        if e == "__CANCELED__" {
            canceled()
        } else {
            Fatal::new(e)
        }
    })?;

    if job.is_canceled() {
        return Err(canceled());
    }

    emit_stage(app, job_id, file_name, "load", Some(0.14));
    let (pcm, wav_duration) = audio::read_wav(&audio_path)?;
    let duration = hinted_duration.unwrap_or(wav_duration).max(0.01);

    let cache_key = format!(
        "{}|{}|{}|{}",
        model_path.display(),
        vad_path.display(),
        model_path
            .metadata()
            .and_then(|m| m.modified())
            .map(|t| t
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0))
            .unwrap_or(0),
        vad_path
            .metadata()
            .and_then(|m| m.modified())
            .map(|t| t
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0))
            .unwrap_or(0),
    );

    let cached = {
        let mut cache = inner
            .model_cache
            .lock()
            .map_err(|e| Fatal::new(e.to_string()))?;
        if let Some(models) = cache.get(&cache_key) {
            models.clone()
        } else {
            let asr_bytes =
                std::fs::read(model_path).map_err(|e| Fatal::new(format!("خواندن مدل: {e}")))?;
            let vad_bytes =
                std::fs::read(vad_path).map_err(|e| Fatal::new(format!("خواندن VAD: {e}")))?;
            let models = tinyasr::Models::load(tinyasr::Files {
                asr: &asr_bytes,
                vad: &vad_bytes,
            })
            .map_err(|e| Fatal::new(format!("بارگذاری مدل ناموفق بود: {e}")))?;
            let arc = Arc::new(std::sync::Mutex::new(models));
            cache.insert(cache_key, arc.clone());
            arc
        }
    };

    if job.is_canceled() {
        return Err(canceled());
    }

    emit_stage(app, job_id, file_name, "transcribe", Some(0.18));
    let mut models = cached.lock().map_err(|e| Fatal::new(e.to_string()))?;
    let threads = settings.threads.clamp(1, 16) as usize;
    models.set_threads(threads);

    let available: Vec<String> = models.langs().into_iter().map(|s| s.to_string()).collect();
    let chosen = if available.iter().any(|l| l.eq_ignore_ascii_case(locale)) {
        locale.to_string()
    } else if available.iter().any(|l| l.eq_ignore_ascii_case("fa")) {
        "fa".to_string()
    } else {
        available
            .first()
            .cloned()
            .ok_or_else(|| Fatal::new("این بسته هیچ زبانی ندارد."))?
    };

    let beam = settings.beam.clamp(1, 8) as usize;
    let lang_ref = [chosen.as_str()];
    let mut transcription = tinyasr::Transcription::new(&models, &pcm, &lang_ref, beam);

    let mut text = String::new();
    let mut words: Vec<Word> = Vec::new();
    let mut segments: Vec<Segment> = Vec::new();

    let language = transcription.lang().to_string();
    while let Some(piece) = transcription.next() {
        if job.is_canceled() {
            return Err(canceled());
        }

        let mut segment_text = String::new();
        for word in &piece {
            push_word(&mut segment_text, word);
            push_word(&mut text, word);
            words.push(Word {
                text: word.text.clone(),
                start: word.start as f64,
                end: word.end as f64,
                join: word.join,
            });
        }

        if let (Some(first), Some(last)) = (piece.first(), piece.last()) {
            segments.push(Segment {
                start: first.start as f64,
                end: last.end as f64,
                text: segment_text,
            });
        }

        let progress = (transcription.position() as f64 / duration).clamp(0.0, 0.995);
        let _ = app.emit(
            "stt://partial",
            PartialPayload {
                job_id: job_id.into(),
                text: text.clone(),
                segments: segments.clone(),
                words: words.clone(),
                progress,
                language: language.clone(),
            },
        );
    }

    if job.is_canceled() {
        return Err(canceled());
    }
    if text.trim().is_empty() {
        return Err(Fatal::new(
            "در این فایل گفتاری قابل تشخیص پیدا نشد. فایل دیگری را امتحان کنید.",
        ));
    }

    emit_stage(app, job_id, file_name, "save", Some(0.99));

    let created_at = db::now_epoch();
    let keep_audio = settings.keep_audio;
    let stored_audio = if keep_audio {
        audio_path.to_string_lossy().to_string()
    } else {
        String::new()
    };

    let detail = TranscriptDetail {
        id: job_id.to_string(),
        title: title.unwrap_or_else(|| clean_title(input)),
        source_name: file_name.to_string(),
        source_path: Some(input.to_string_lossy().to_string()),
        audio_path: stored_audio,
        media_kind: media_kind(input).to_string(),
        duration,
        locale: chosen,
        model: model_path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "model".into()),
        text: text.trim().to_string(),
        segments: group_words(&words),
        words,
        peaks: compute_peaks(&pcm, 180),
        word_count: 0,
        created_at,
        updated_at: created_at,
    };

    let mut detail = detail;
    detail.word_count = detail.words.len() as u32;
    {
        let conn = inner.db.lock().map_err(|e| Fatal::new(e.to_string()))?;
        db::insert(&conn, &detail).map_err(|e| Fatal::new(format!("ذخیره در کتابخانه: {e}")))?;
    }

    if !keep_audio {
        let _ = std::fs::remove_file(&audio_path);
    }

    Ok(detail)
}
