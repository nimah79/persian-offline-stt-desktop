//! Headless CLI used for smoke tests and automation:
//! `Ava --transcribe voice.ogg --model fa.tzf --vad silero_vad.onnx --out out.srt`

use std::path::PathBuf;

use crate::audio;
use crate::export;
use crate::models;
use crate::state::Job;
use crate::types::{group_words, Segment, TranscriptDetail, Word};

#[derive(serde::Serialize)]
struct JsonResult {
    text: String,
    duration: f64,
    language: String,
    segments: Vec<Segment>,
    words: Vec<Word>,
}

fn home() -> Option<PathBuf> {
    std::env::var_os("HOME")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("USERPROFILE").map(PathBuf::from))
}

fn data_dir() -> Option<PathBuf> {
    #[cfg(target_os = "macos")]
    {
        home().map(|h| h.join("Library/Application Support/ir.ava.persianstt"))
    }
    #[cfg(windows)]
    {
        std::env::var_os("APPDATA")
            .map(PathBuf::from)
            .map(|p| p.join("ir.ava.persianstt"))
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .or_else(|| home().map(|h| h.join(".local/share")))
            .map(|p| p.join("ir.ava.persianstt"))
    }
}

fn defaults() -> (Option<PathBuf>, Option<PathBuf>) {
    let Some(dir) = data_dir() else {
        return (None, None);
    };
    let models_dir = dir.join("models");
    let vad = models::find_vad(&models_dir).map(|v| PathBuf::from(v.path));
    let model = std::env::var_os("AVA_MODEL")
        .map(PathBuf::from)
        .or_else(|| {
            let packs = models::scan(&models_dir);
            packs
                .iter()
                .find(|p| p.locale == "fa")
                .or_else(|| packs.first())
                .map(|p| PathBuf::from(&p.path))
        });
    let vad = std::env::var_os("AVA_VAD").map(PathBuf::from).or(vad);
    (model, vad)
}

pub fn run(args: &[String]) -> Result<(), String> {
    let mut input: Option<PathBuf> = None;
    let mut model: Option<PathBuf> = None;
    let mut vad: Option<PathBuf> = None;
    let mut out: Option<PathBuf> = None;
    let mut lang = "fa".to_string();
    let mut beam: usize = 4;
    let mut threads: usize = 4;
    let mut json = false;
    let mut list_langs = false;

    let mut index = 0;
    while index < args.len() {
        let arg = args[index].as_str();
        let next = |i: usize| -> Result<String, String> {
            args.get(i + 1)
                .cloned()
                .ok_or_else(|| format!("مقدار برای {arg} داده نشد"))
        };
        match arg {
            "--transcribe" | "-t" => {
                input = Some(PathBuf::from(next(index)?));
                index += 2;
            }
            "--model" | "-m" => {
                model = Some(PathBuf::from(next(index)?));
                index += 2;
            }
            "--vad" => {
                vad = Some(PathBuf::from(next(index)?));
                index += 2;
            }
            "--out" | "-o" => {
                out = Some(PathBuf::from(next(index)?));
                index += 2;
            }
            "--lang" => {
                lang = next(index)?;
                index += 2;
            }
            "--beam" => {
                beam = next(index)?.parse().map_err(|_| "--beam نامعتبر")?;
                index += 2;
            }
            "--threads" => {
                threads = next(index)?.parse().map_err(|_| "--threads نامعتبر")?;
                index += 2;
            }
            "--json" => {
                json = true;
                index += 1;
            }
            "--list-langs" => {
                list_langs = true;
                index += 1;
            }
            "--help" | "-h" => {
                println!(
                    "Ava — offline Persian STT\n\n\
                     Usage:\n  Ava --transcribe <audio-or-video> [--model fa.tzf] [--vad silero_vad.onnx]\n\
                     \x20     [--lang fa] [--beam 4] [--threads 4] [--json] [--out transcript.srt]\n\n\
                     Output formats by extension: .txt .srt .vtt .json .md\n\
                     Defaults come from the app data folder or AVA_MODEL / AVA_VAD."
                );
                return Ok(());
            }
            other if other.starts_with('-') => {
                return Err(format!("گزینهٔ ناشناخته: {other}"));
            }
            other => {
                input = Some(PathBuf::from(other));
                index += 1;
            }
        }
    }

    let (default_model, default_vad) = defaults();
    let model = model
        .or(default_model)
        .ok_or_else(|| "مدل .tzf پیدا نشد؛ با --model مسیر بستهٔ تلگرام را بدهید.".to_string())?;
    let vad = vad
        .or(default_vad)
        .ok_or_else(|| "silero_vad.onnx پیدا نشد؛ با --vad مسیر آن را بدهید.".to_string())?;

    let asr_bytes = std::fs::read(&model).map_err(|e| format!("خواندن مدل: {e}"))?;
    let vad_bytes = std::fs::read(&vad).map_err(|e| format!("خواندن VAD: {e}"))?;
    let mut loaded = tinyasr::Models::load(tinyasr::Files {
        asr: &asr_bytes,
        vad: &vad_bytes,
    })
    .map_err(|e| format!("بارگذاری مدل: {e}"))?;

    let available: Vec<String> = loaded.langs().into_iter().map(|s| s.to_string()).collect();
    if list_langs {
        println!("{}", available.join(", "));
        return Ok(());
    }

    let input = input.ok_or_else(|| "فایل ورودی مشخص نشد (--transcribe).".to_string())?;
    if !input.is_file() {
        return Err(format!("فایل ورودی پیدا نشد: {}", input.display()));
    }
    let chosen = if available.iter().any(|l| l.eq_ignore_ascii_case(&lang)) {
        lang.clone()
    } else {
        available
            .first()
            .cloned()
            .ok_or_else(|| "این بسته هیچ زبانی ندارد.".to_string())?
    };

    loaded.set_threads(threads.clamp(1, 16));
    let ffmpeg = audio::resolve_ffmpeg_any()
        .ok_or_else(|| "ffmpeg پیدا نشد (PERSIAN_STT_FFMPEG یا PATH).".to_string())?;
    let ffprobe = audio::resolve_ffprobe(&ffmpeg);
    let hinted = ffprobe
        .as_deref()
        .and_then(|probe| audio::probe_duration(probe, &input));

    let tmp = std::env::temp_dir().join(format!("ava-cli-{}.wav", uuid::Uuid::new_v4()));
    let job = Job::new("cli".into());
    eprintln!("ava: decoding {}", input.display());
    audio::decode(&ffmpeg, &job, &input, &tmp)?;
    let (pcm, wav_duration) = audio::read_wav(&tmp)?;
    let _ = std::fs::remove_file(&tmp);
    let duration = hinted.unwrap_or(wav_duration).max(0.01);

    eprintln!(
        "ava: transcribing {:.1}s with {} ({} threads, beam {})",
        duration, chosen, threads, beam
    );
    let lang_ref = [chosen.as_str()];
    let mut transcription = tinyasr::Transcription::new(&loaded, &pcm, &lang_ref, beam.max(1));

    let mut text = String::new();
    let mut segments = Vec::new();
    let mut words = Vec::new();
    while let Some(piece) = transcription.next() {
        let mut segment_text = String::new();
        for word in &piece {
            if !segment_text.is_empty() && !word.join {
                segment_text.push(' ');
            }
            segment_text.push_str(&word.text);
            if !text.is_empty() && !word.join {
                text.push(' ');
            }
            text.push_str(&word.text);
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
        eprint!(
            "\rava: {:.0}%",
            transcription.position() as f64 / duration * 100.0
        );
    }
    eprintln!();

    let text = text.trim().to_string();
    if text.is_empty() {
        return Err("گفتاری تشخیص داده نشد.".into());
    }

    let grouped = group_words(&words);
    let detail = TranscriptDetail {
        id: "cli".into(),
        title: input
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "transcript".into()),
        source_name: input
            .file_name()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_default(),
        source_path: Some(input.to_string_lossy().to_string()),
        audio_path: input.to_string_lossy().to_string(),
        media_kind: "audio".into(),
        duration,
        locale: chosen.clone(),
        model: model
            .file_name()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_default(),
        text: text.clone(),
        segments: grouped.clone(),
        words: words.clone(),
        peaks: Vec::new(),
        word_count: words.len() as u32,
        created_at: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs() as i64)
            .unwrap_or(0),
        updated_at: 0,
    };

    if let Some(dest) = out {
        let format = dest
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("txt")
            .to_ascii_lowercase();
        let content = export::render(&detail, &format)?;
        export::write(&dest, &content)?;
        eprintln!("ava: wrote {}", dest.display());
    } else if json {
        let result = JsonResult {
            text,
            duration,
            language: chosen,
            segments: grouped,
            words,
        };
        println!(
            "{}",
            serde_json::to_string_pretty(&result).map_err(|e| e.to_string())?
        );
    } else {
        println!("{text}");
    }

    Ok(())
}
