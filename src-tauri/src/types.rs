use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct Settings {
    pub theme: String,
    pub model_path: Option<String>,
    pub locale: String,
    pub beam: u32,
    pub threads: u32,
    pub stream_speed: u32,
    pub keep_audio: bool,
    pub auto_copy: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "dark".into(),
            model_path: None,
            locale: "fa".into(),
            beam: 4,
            threads: 4,
            stream_speed: 55,
            keep_audio: true,
            auto_copy: false,
        }
    }
}

#[derive(Serialize, Clone, Debug)]
pub struct ModelPack {
    pub id: String,
    pub path: String,
    pub name: String,
    pub locale: String,
    pub langs: Vec<String>,
    pub size: u64,
    pub source: String,
    pub is_telegram: bool,
}

#[derive(Serialize, Clone, Debug)]
pub struct VadFile {
    pub path: String,
    pub size: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct Bootstrap {
    pub version: String,
    pub data_dir: String,
    pub models_dir: String,
    pub audio_dir: String,
    pub models: Vec<ModelPack>,
    pub vad: Option<VadFile>,
    pub settings: Settings,
    pub ffmpeg: Option<String>,
    pub platform: String,
    pub arch: String,
    pub transcript_count: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Word {
    pub text: String,
    pub start: f64,
    pub end: f64,
    #[serde(default)]
    pub join: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Segment {
    pub start: f64,
    pub end: f64,
    pub text: String,
}

pub fn join_words(words: &[Word]) -> String {
    let mut text = String::new();
    for word in words {
        if !text.is_empty() && !word.join {
            text.push(' ');
        }
        text.push_str(&word.text);
    }
    text
}

/// Reads the flat word stream into subtitle-sized cues: sentence punctuation,
/// a pause of >= 0.55 s, or a cue lasting ~12 s.
pub fn group_words(words: &[Word]) -> Vec<Segment> {
    let mut segments = Vec::new();
    let mut start = 0usize;
    for index in 0..words.len() {
        let word = &words[index];
        let last = index + 1 == words.len();
        let sentence_end = word
            .text
            .trim_end_matches(['"', '»', ')', ']'])
            .chars()
            .last()
            .is_some_and(|c| matches!(c, '.' | '!' | '?' | '؟' | '؛' | '…'));
        let gap = words
            .get(index + 1)
            .map(|next| next.start - word.end)
            .unwrap_or(0.0);
        let duration = word.end - words[start].start;
        if last || sentence_end || gap >= 1.0 || duration >= 11.5 {
            let slice = &words[start..=index];
            segments.push(Segment {
                start: slice[0].start,
                end: slice[slice.len() - 1].end,
                text: join_words(slice),
            });
            start = index + 1;
        }
    }
    segments
}

#[derive(Serialize, Clone, Debug)]
pub struct TranscriptSummary {
    pub id: String,
    pub title: String,
    pub source_name: String,
    pub source_path: Option<String>,
    pub audio_path: String,
    pub media_kind: String,
    pub duration: f64,
    pub locale: String,
    pub model: String,
    pub preview: String,
    pub word_count: u32,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Serialize, Clone, Debug)]
pub struct TranscriptDetail {
    pub id: String,
    pub title: String,
    pub source_name: String,
    pub source_path: Option<String>,
    pub audio_path: String,
    pub media_kind: String,
    pub duration: f64,
    pub locale: String,
    pub model: String,
    pub text: String,
    pub segments: Vec<Segment>,
    pub words: Vec<Word>,
    pub peaks: Vec<f32>,
    pub word_count: u32,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Serialize, Clone, Debug)]
pub struct ModelProgress {
    pub file: String,
    pub label: String,
    pub received: u64,
    pub total: u64,
    pub progress: f64,
}

#[derive(Serialize, Clone, Debug)]
pub struct StagePayload {
    pub job_id: String,
    pub file_name: String,
    pub stage: String,
    pub progress: Option<f64>,
}

#[derive(Serialize, Clone, Debug)]
pub struct PartialPayload {
    pub job_id: String,
    pub text: String,
    pub segments: Vec<Segment>,
    pub words: Vec<Word>,
    pub progress: f64,
    pub language: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct DonePayload {
    pub job_id: String,
    pub transcript: TranscriptDetail,
    pub elapsed_ms: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct ErrorPayload {
    pub job_id: String,
    pub message: String,
    pub canceled: bool,
}

#[derive(Deserialize, Clone, Debug)]
pub struct TranscribeRequest {
    pub path: String,
    pub model_path: Option<String>,
    pub locale: Option<String>,
    pub title: Option<String>,
}
