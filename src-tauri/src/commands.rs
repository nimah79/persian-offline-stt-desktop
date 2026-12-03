use std::path::PathBuf;

use tauri::{AppHandle, State};

use crate::audio;
use crate::db;
use crate::export;
use crate::models;
use crate::state::AppState;
use crate::transcribe;
use crate::types::{
    Bootstrap, ModelPack, Settings, TranscribeRequest, TranscriptDetail, TranscriptSummary,
};

fn repair_settings(settings: &mut Settings, packs: &[ModelPack]) {
    settings.threads = settings.threads.clamp(1, 16);
    settings.beam = settings.beam.clamp(1, 8);
    settings.stream_speed = settings.stream_speed.clamp(10, 200);

    let valid_model = settings
        .model_path
        .as_ref()
        .map(|p| std::path::Path::new(p).is_file())
        .unwrap_or(false);

    if !valid_model {
        settings.model_path = packs.first().map(|p| p.path.clone());
    }

    if let Some(pack) = packs
        .iter()
        .find(|p| Some(&p.path) == settings.model_path.as_ref())
        .or_else(|| packs.first())
    {
        let known = pack
            .langs
            .iter()
            .any(|l| l.eq_ignore_ascii_case(&settings.locale))
            || pack.locale.eq_ignore_ascii_case(&settings.locale);
        if settings.locale.trim().is_empty() || !known {
            settings.locale = if pack.langs.iter().any(|l| l.eq_ignore_ascii_case("fa")) {
                "fa".into()
            } else {
                pack.locale.clone()
            };
        }
    }
}

#[tauri::command]
pub fn get_bootstrap(app: AppHandle, state: State<'_, AppState>) -> Result<Bootstrap, String> {
    let inner = &state.inner;
    let packs = models::scan(&inner.paths.models);
    let vad = models::find_vad(&inner.paths.models);

    let mut settings = {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        db::load_settings(&conn)
    };
    repair_settings(&mut settings, &packs);
    {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        let _ = db::save_settings(&conn, &settings);
    }

    let count = {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        db::count(&conn).unwrap_or(0)
    };

    Ok(Bootstrap {
        version: env!("CARGO_PKG_VERSION").into(),
        data_dir: inner.paths.data.to_string_lossy().to_string(),
        models_dir: inner.paths.models.to_string_lossy().to_string(),
        audio_dir: inner.paths.audio.to_string_lossy().to_string(),
        models: packs,
        vad,
        settings,
        ffmpeg: audio::resolve_ffmpeg(&app).map(|p| p.to_string_lossy().to_string()),
        platform: std::env::consts::OS.into(),
        arch: std::env::consts::ARCH.into(),
        transcript_count: count,
    })
}

#[tauri::command]
pub fn save_settings(state: State<'_, AppState>, settings: Settings) -> Result<Settings, String> {
    let packs = models::scan(&state.inner.paths.models);
    let mut settings = settings;
    repair_settings(&mut settings, &packs);
    let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
    db::save_settings(&conn, &settings).map_err(|e| e.to_string())?;
    Ok(settings)
}

#[tauri::command]
pub fn list_transcripts(
    state: State<'_, AppState>,
    query: Option<String>,
    locale: Option<String>,
) -> Result<Vec<TranscriptSummary>, String> {
    let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
    db::list(&conn, query.as_deref(), locale.as_deref()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_transcript(state: State<'_, AppState>, id: String) -> Result<TranscriptDetail, String> {
    let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
    db::get(&conn, &id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "رونویسی پیدا نشد.".to_string())
}

#[tauri::command]
pub fn delete_transcript(state: State<'_, AppState>, id: String) -> Result<(), String> {
    let path = {
        let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
        db::delete(&conn, &id).map_err(|e| e.to_string())?
    };
    if let Some(path) = path {
        let path = PathBuf::from(path);
        if path.starts_with(&state.inner.paths.audio) {
            let _ = std::fs::remove_file(path);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn rename_transcript(
    state: State<'_, AppState>,
    id: String,
    title: String,
) -> Result<(), String> {
    let title = title.trim();
    if title.is_empty() {
        return Err("عنوان نمی‌تواند خالی باشد.".into());
    }
    let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
    db::rename(&conn, &id, title).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn export_transcript(
    state: State<'_, AppState>,
    id: String,
    format: String,
    dest: String,
) -> Result<String, String> {
    let detail = {
        let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
        db::get(&conn, &id)
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "رونویسی پیدا نشد.".to_string())?
    };
    let content = export::render(&detail, &format)?;
    export::write(std::path::Path::new(&dest), &content)?;
    Ok(dest)
}

#[tauri::command]
pub async fn install_models(
    app: AppHandle,
    state: State<'_, AppState>,
    locale: String,
) -> Result<Vec<ModelPack>, String> {
    let inner = state.inner.clone();
    let packs = models::install(&inner.paths.models, &app, &locale).await?;

    let mut settings = {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        db::load_settings(&conn)
    };
    settings.locale = locale.clone();
    repair_settings(&mut settings, &packs);
    {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        let _ = db::save_settings(&conn, &settings);
    }
    Ok(packs)
}

#[tauri::command]
pub async fn import_models(
    state: State<'_, AppState>,
    paths: Vec<String>,
) -> Result<Vec<ModelPack>, String> {
    if paths.is_empty() {
        return Err("فایلی انتخاب نشد.".into());
    }
    let inner = state.inner.clone();
    let models_dir = inner.paths.models.clone();
    let packs =
        tauri::async_runtime::spawn_blocking(move || models::import_files(&models_dir, &paths))
            .await
            .map_err(|e| e.to_string())??;

    let mut settings = {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        db::load_settings(&conn)
    };
    repair_settings(&mut settings, &packs);
    {
        let conn = inner.db.lock().map_err(|e| e.to_string())?;
        let _ = db::save_settings(&conn, &settings);
    }
    Ok(packs)
}

#[tauri::command]
pub fn delete_model(state: State<'_, AppState>, path: String) -> Result<Vec<ModelPack>, String> {
    let packs = models::delete(&state.inner.paths.models, &path)?;
    let mut settings = {
        let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
        db::load_settings(&conn)
    };
    if settings.model_path.as_deref() == Some(path.as_str()) {
        settings.model_path = packs.first().map(|p| p.path.clone());
    }
    repair_settings(&mut settings, &packs);
    {
        let conn = state.inner.db.lock().map_err(|e| e.to_string())?;
        let _ = db::save_settings(&conn, &settings);
    }
    Ok(packs)
}

#[tauri::command]
pub async fn inspect_model(
    state: State<'_, AppState>,
    path: String,
) -> Result<Vec<String>, String> {
    let pack = PathBuf::from(&path);
    if !pack.is_file() {
        return Err("فایل مدل پیدا نشد.".into());
    }
    let models_dir = state.inner.paths.models.clone();
    let pack_for_recording = pack.clone();
    let langs = tauri::async_runtime::spawn_blocking(move || {
        let vad = models::find_vad(&models_dir)
            .ok_or_else(|| "فایل silero_vad.onnx پیدا نشد.".to_string())?;
        models::inspect(&pack, std::path::Path::new(&vad.path))
    })
    .await
    .map_err(|e| e.to_string())??;
    models::record_langs(
        &state.inner.paths.models,
        &pack_for_recording,
        langs.clone(),
    )?;
    Ok(langs)
}

#[tauri::command]
pub fn transcribe_file(
    app: AppHandle,
    state: State<'_, AppState>,
    request: TranscribeRequest,
) -> Result<String, String> {
    transcribe::start(app, state.inner.clone(), request)
}

#[tauri::command]
pub fn cancel_transcription(state: State<'_, AppState>, job_id: String) -> Result<(), String> {
    let jobs = state.inner.jobs.lock().map_err(|e| e.to_string())?;
    if let Some(job) = jobs.get(&job_id) {
        job.cancel();
    }
    Ok(())
}
