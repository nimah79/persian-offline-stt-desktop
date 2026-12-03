use std::path::Path;

use crate::types::{Segment, TranscriptDetail};

fn stamp(seconds: f64, comma: bool) -> String {
    let total_ms = (seconds.max(0.0) * 1000.0).round() as u64;
    let ms = total_ms % 1000;
    let total_s = total_ms / 1000;
    let s = total_s % 60;
    let m = (total_s / 60) % 60;
    let h = total_s / 3600;
    let sep = if comma { ',' } else { '.' };
    format!("{h:02}:{m:02}:{s:02}{sep}{ms:03}")
}

fn cues(detail: &TranscriptDetail) -> Vec<Segment> {
    if !detail.segments.is_empty() {
        return detail.segments.clone();
    }
    if detail.words.is_empty() {
        return Vec::new();
    }
    let mut text = String::new();
    for word in &detail.words {
        if !text.is_empty() && !word.join {
            text.push(' ');
        }
        text.push_str(&word.text);
    }
    vec![Segment {
        start: detail.words.first().map(|w| w.start).unwrap_or(0.0),
        end: detail.words.last().map(|w| w.end).unwrap_or(0.0),
        text,
    }]
}

fn render_srt(detail: &TranscriptDetail) -> String {
    let mut out = String::new();
    for (index, cue) in cues(detail).iter().enumerate() {
        out.push_str(&format!(
            "{}\n{} --> {}\n{}\n\n",
            index + 1,
            stamp(cue.start, true),
            stamp(cue.end, true),
            cue.text
        ));
    }
    out
}

fn render_vtt(detail: &TranscriptDetail) -> String {
    let mut out = String::from("WEBVTT\n\n");
    for cue in cues(detail).iter() {
        out.push_str(&format!(
            "{} --> {}\n{}\n\n",
            stamp(cue.start, false),
            stamp(cue.end, false),
            cue.text
        ));
    }
    out
}

fn render_markdown(detail: &TranscriptDetail) -> String {
    let mut out = String::new();
    out.push_str(&format!("# {}\n\n", detail.title));
    out.push_str(&format!(
        "- زبان: `{}`\n- مدل: `{}`\n- مدت: {}\n- تعداد واژه: {}\n- تاریخ: {}\n\n",
        detail.locale,
        detail.model,
        stamp(detail.duration, false),
        detail.word_count,
        detail.created_at
    ));
    out.push_str("## متن\n\n");
    out.push_str(&detail.text);
    out.push_str("\n\n## زمان‌بندی\n\n");
    for cue in cues(detail).iter() {
        out.push_str(&format!(
            "- **{} – {}** — {}\n",
            stamp(cue.start, false),
            stamp(cue.end, false),
            cue.text
        ));
    }
    out
}

pub fn render(detail: &TranscriptDetail, format: &str) -> Result<String, String> {
    match format {
        "txt" | "text" => Ok(format!("{}\n", detail.text)),
        "srt" => Ok(render_srt(detail)),
        "vtt" => Ok(render_vtt(detail)),
        "json" => serde_json::to_string_pretty(detail).map_err(|e| e.to_string()),
        "md" | "markdown" => Ok(render_markdown(detail)),
        other => Err(format!("قالب خروجی ناشناخته: {other}")),
    }
}

pub fn write(dest: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = dest.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    std::fs::write(dest, content).map_err(|e| format!("نوشتن فایل: {e}"))
}
