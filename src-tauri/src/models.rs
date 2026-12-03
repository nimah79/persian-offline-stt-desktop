use std::io::Write;
use std::path::{Path, PathBuf};

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

use crate::types::{ModelPack, ModelProgress, VadFile};

pub const FA_URL: &str =
    "https://github.com/ampl0/persian-offline-stt/releases/download/v1.0.0/fa.tzf";
pub const FA_SHA: &str = "9611cbc97a151a205038d7dbb8062d1ad0c7844084706cd4eed804db2305422b";
pub const EN_URL: &str =
    "https://github.com/ampl0/persian-offline-stt/releases/download/v1.0.0/en.tzf";
pub const EN_SHA: &str = "3316a3f320c1335b88b9e6707e954b1a3ec184cb8b24d55f14cbe6ab2dd467ed";
pub const VAD_URL: &str =
    "https://github.com/ampl0/persian-offline-stt/releases/download/v1.0.0/silero_vad.onnx";
pub const VAD_SHA: &str = "1a153a22f4509e292a94e67d6f9b85e8deb25b4988682b7e174c65279d8788e3";

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
struct Manifest {
    files: Vec<ManifestEntry>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct ManifestEntry {
    path: String,
    locale: String,
    source: String,
    #[serde(default)]
    sha256: Option<String>,
    #[serde(default)]
    langs: Vec<String>,
}

fn manifest_path(dir: &Path) -> PathBuf {
    dir.join("manifest.json")
}

fn read_manifest(dir: &Path) -> Manifest {
    std::fs::read_to_string(manifest_path(dir))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write_manifest(dir: &Path, manifest: &Manifest) -> Result<(), String> {
    let body = serde_json::to_string_pretty(manifest).map_err(|e| e.to_string())?;
    std::fs::write(manifest_path(dir), body).map_err(|e| e.to_string())
}

fn upsert(manifest: &mut Manifest, entry: ManifestEntry) {
    if let Some(existing) = manifest.files.iter_mut().find(|e| e.path == entry.path) {
        *existing = entry;
    } else {
        manifest.files.push(entry);
    }
}

fn rel_string(dir: &Path, path: &Path) -> String {
    path.strip_prefix(dir)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('\\', "/")
}

fn walk(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            walk(&path, out);
        } else {
            out.push(path);
        }
    }
}

pub fn display_name(locale: &str) -> String {
    match locale.to_ascii_lowercase().as_str() {
        "fa" => "فارسی",
        "en" => "انگلیسی",
        "ru" => "روسی",
        "uk" => "اوکراینی",
        "es" => "اسپانیایی",
        "it" => "ایتالیایی",
        "pt" => "پرتغالی",
        "km" => "خمری",
        "uz" => "ازبکی",
        "ar" => "عربی",
        "tr" => "ترکی",
        "de" => "آلمانی",
        "fr" => "فرانسوی",
        "zh" => "چینی",
        "hi" => "هندی",
        "ur" => "اردو",
        "id" => "اندونزیایی",
        "ms" => "مالایی",
        "mr" => "مراتی",
        "az" => "آذری",
        other => other,
    }
    .to_string()
}

fn locale_from_stem(stem: &str) -> String {
    let lower = stem.to_ascii_lowercase();
    let last = lower.split(['-', '_']).last().unwrap_or(&lower);
    if last.len() <= 3 && last.chars().all(|c| c.is_ascii_alphabetic()) {
        last.to_string()
    } else {
        lower
    }
}

pub fn scan(dir: &Path) -> Vec<ModelPack> {
    let manifest = read_manifest(dir);
    let mut files = Vec::new();
    walk(dir, &mut files);

    let mut packs: Vec<ModelPack> = files
        .into_iter()
        .filter(|p| {
            p.extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| e.eq_ignore_ascii_case("tzf"))
        })
        .filter_map(|path| {
            let rel = rel_string(dir, &path);
            let stem = path.file_stem()?.to_string_lossy().to_string();
            let entry = manifest.files.iter().find(|e| e.path == rel);
            let locale = entry
                .map(|e| e.locale.clone())
                .unwrap_or_else(|| locale_from_stem(&stem));
            let source = entry
                .map(|e| e.source.clone())
                .unwrap_or_else(|| "imported".into());
            let langs = entry
                .map(|e| e.langs.clone())
                .filter(|l| !l.is_empty())
                .unwrap_or_else(|| vec![locale.clone()]);
            let size = path.metadata().map(|m| m.len()).unwrap_or(0);
            Some(ModelPack {
                id: rel.clone(),
                path: path.to_string_lossy().to_string(),
                name: display_name(&locale),
                locale,
                langs,
                size,
                is_telegram: source == "telegram",
                source,
            })
        })
        .collect();

    packs.sort_by(|a, b| {
        b.is_telegram
            .cmp(&a.is_telegram)
            .then_with(|| (a.locale != "fa").cmp(&(b.locale != "fa")))
            .then_with(|| a.name.cmp(&b.name))
    });
    packs
}

pub fn find_vad(dir: &Path) -> Option<VadFile> {
    let preferred = dir.join("shared").join("silero_vad.onnx");
    if preferred.is_file() {
        let size = preferred.metadata().map(|m| m.len()).unwrap_or(0);
        return Some(VadFile {
            path: preferred.to_string_lossy().to_string(),
            size,
        });
    }
    let mut files = Vec::new();
    walk(dir, &mut files);
    let mut candidates: Vec<PathBuf> = files
        .into_iter()
        .filter(|p| {
            p.extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| e.eq_ignore_ascii_case("onnx"))
        })
        .collect();
    candidates.sort_by_key(|p| {
        let name = p
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .to_lowercase();
        if name.contains("vad") {
            0
        } else {
            1
        }
    });
    let path = candidates.into_iter().next()?;
    let size = path.metadata().map(|m| m.len()).unwrap_or(0);
    Some(VadFile {
        path: path.to_string_lossy().to_string(),
        size,
    })
}

fn sha256_file(path: &Path) -> Result<String, String> {
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    Ok(hex::encode(hasher.finalize()))
}

async fn download(
    client: &reqwest::Client,
    app: &AppHandle,
    url: &str,
    dest: &Path,
    expected_sha: &str,
    label: &str,
) -> Result<(), String> {
    if dest.is_file() {
        if sha256_file(dest).ok().as_deref() == Some(expected_sha) {
            let total = dest.metadata().map(|m| m.len()).unwrap_or(0);
            let _ = app.emit(
                "models://progress",
                ModelProgress {
                    file: label.into(),
                    label: label.into(),
                    received: total,
                    total,
                    progress: 1.0,
                },
            );
            return Ok(());
        }
    }

    if let Some(parent) = dest.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let response = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("اتصال به سرور دانلود ممکن نشد: {e}"))?;
    if !response.status().is_success() {
        return Err(format!(
            "دانلود ناموفق بود (کد {}). می‌توانید فایل را دستی وارد کنید.",
            response.status().as_u16()
        ));
    }

    let total = response.content_length().unwrap_or(0);
    let part = dest.with_extension("part");
    let mut file = std::fs::File::create(&part).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    let mut received: u64 = 0;
    let mut last_emit: u64 = 0;
    let mut stream = response.bytes_stream();

    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| format!("دریافت داده قطع شد: {e}"))?;
        file.write_all(&chunk).map_err(|e| e.to_string())?;
        hasher.update(&chunk);
        received += chunk.len() as u64;
        if received - last_emit >= 512 * 1024 || (total > 0 && received >= total) {
            last_emit = received;
            let _ = app.emit(
                "models://progress",
                ModelProgress {
                    file: label.into(),
                    label: label.into(),
                    received,
                    total,
                    progress: if total > 0 {
                        (received as f64 / total as f64).clamp(0.0, 1.0)
                    } else {
                        0.0
                    },
                },
            );
        }
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);

    let digest = hex::encode(hasher.finalize());
    if digest != expected_sha {
        let _ = std::fs::remove_file(&part);
        return Err("فایل دانلودشده با اثر انگشت (SHA-256) مطابقت ندارد.".into());
    }
    std::fs::rename(&part, dest).map_err(|e| e.to_string())?;
    Ok(())
}

pub async fn install(dir: &Path, app: &AppHandle, locale: &str) -> Result<Vec<ModelPack>, String> {
    let (url, sha, label) = match locale {
        "fa" => (FA_URL, FA_SHA, "fa.tzf"),
        "en" => (EN_URL, EN_SHA, "en.tzf"),
        other => {
            return Err(format!(
                "بستهٔ «{other}» در مخزن اصلی منتشر نشده است. فایل .tzf آن را دستی وارد کنید."
            ))
        }
    };

    let client = reqwest::Client::builder()
        .user_agent("Ava-Persian-STT/1.0 (Tauri)")
        .build()
        .map_err(|e| e.to_string())?;

    let vad_dest = dir.join("shared").join("silero_vad.onnx");
    download(&client, app, VAD_URL, &vad_dest, VAD_SHA, "silero_vad.onnx").await?;

    let dest = dir.join("telegram").join(format!("{locale}.tzf"));
    download(&client, app, url, &dest, sha, label).await?;

    let langs = match validate(&dest, &vad_dest) {
        Ok(langs) => langs,
        Err(e) => {
            let _ = std::fs::remove_file(&dest);
            return Err(format!("بستهٔ دانلودشده بارگذاری نشد: {e}"));
        }
    };

    let mut manifest = read_manifest(dir);
    upsert(
        &mut manifest,
        ManifestEntry {
            path: rel_string(dir, &dest),
            locale: locale.into(),
            source: "telegram".into(),
            sha256: Some(sha.into()),
            langs,
        },
    );
    write_manifest(dir, &manifest)?;
    Ok(scan(dir))
}

pub fn import_files(dir: &Path, paths: &[String]) -> Result<Vec<ModelPack>, String> {
    std::fs::create_dir_all(dir.join("shared")).map_err(|e| e.to_string())?;
    std::fs::create_dir_all(dir.join("imported")).map_err(|e| e.to_string())?;
    let mut manifest = read_manifest(dir);
    let mut imported_packs = 0usize;

    for raw in paths {
        let source = PathBuf::from(raw);
        if !source.is_file() {
            return Err(format!("فایل پیدا نشد: {raw}"));
        }
        let ext = source
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        let file_name = source
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "model".into());

        let (folder, kind) = match ext.as_str() {
            "onnx" => ("shared", "vad"),
            "tzf" => ("imported", "pack"),
            _ => return Err(format!("پسوند پشتیبانی‌نشده برای مدل: {file_name}")),
        };

        let mut dest = if kind == "vad" && file_name.to_ascii_lowercase().contains("vad") {
            dir.join(folder).join("silero_vad.onnx")
        } else {
            dir.join(folder).join(&file_name)
        };
        if kind != "vad" {
            let mut counter = 2;
            while dest.exists() {
                let stem = Path::new(&file_name)
                    .file_stem()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_else(|| "model".into());
                let extension = Path::new(&file_name)
                    .extension()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_default();
                dest = dir
                    .join(folder)
                    .join(format!("{stem}-{counter}.{extension}"));
                counter += 1;
            }
        }
        let same_file = dest.is_file() && source.canonicalize().ok() == dest.canonicalize().ok();
        if !same_file {
            std::fs::copy(&source, &dest).map_err(|e| e.to_string())?;
        }

        if kind == "pack" {
            imported_packs += 1;
            let stem = Path::new(&file_name)
                .file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();
            let locale = locale_from_stem(&stem);
            let langs = match find_vad(dir) {
                Some(vad) => match validate(&dest, Path::new(&vad.path)) {
                    Ok(langs) => langs,
                    Err(e) => {
                        let _ = std::fs::remove_file(&dest);
                        return Err(format!("بستهٔ «{file_name}» بارگذاری نشد: {e}"));
                    }
                },
                None => vec![locale.clone()],
            };
            upsert(
                &mut manifest,
                ManifestEntry {
                    path: rel_string(dir, &dest),
                    locale,
                    source: "imported".into(),
                    sha256: sha256_file(&dest).ok(),
                    langs,
                },
            );
        }
    }

    if imported_packs == 0 && find_vad(dir).is_none() {
        return Err("هیچ فایل مدلی (.tzf) وارد نشد.".into());
    }
    write_manifest(dir, &manifest)?;
    Ok(scan(dir))
}

pub fn delete(dir: &Path, path: &str) -> Result<Vec<ModelPack>, String> {
    let target = PathBuf::from(path);
    let canonical_dir = dir.canonicalize().map_err(|e| e.to_string())?;
    let canonical_target = target.canonicalize().map_err(|e| e.to_string())?;
    if !canonical_target.starts_with(&canonical_dir) {
        return Err("این فایل خارج از پوشهٔ مدل‌هاست.".into());
    }
    std::fs::remove_file(&canonical_target).map_err(|e| e.to_string())?;
    let rel = rel_string(dir, &target);
    let mut manifest = read_manifest(dir);
    manifest.files.retain(|e| e.path != rel);
    write_manifest(dir, &manifest)?;
    Ok(scan(dir))
}

fn validate(pack: &Path, vad: &Path) -> Result<Vec<String>, String> {
    let asr_bytes = std::fs::read(pack).map_err(|e| e.to_string())?;
    let vad_bytes = std::fs::read(vad).map_err(|e| e.to_string())?;
    let models = tinyasr::Models::load(tinyasr::Files {
        asr: &asr_bytes,
        vad: &vad_bytes,
    })
    .map_err(|e| e.to_string())?;
    Ok(models.langs().into_iter().map(|s| s.to_string()).collect())
}

pub fn inspect(pack: &Path, vad: &Path) -> Result<Vec<String>, String> {
    validate(pack, vad)
}

pub fn record_langs(dir: &Path, pack: &Path, langs: Vec<String>) -> Result<(), String> {
    if langs.is_empty() {
        return Ok(());
    }
    let rel = rel_string(dir, pack);
    let stem = pack
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let locale = locale_from_stem(&stem);
    let mut manifest = read_manifest(dir);
    let source = manifest
        .files
        .iter()
        .find(|e| e.path == rel)
        .map(|e| e.source.clone())
        .unwrap_or_else(|| "imported".into());
    upsert(
        &mut manifest,
        ManifestEntry {
            path: rel,
            locale,
            source,
            sha256: sha256_file(pack).ok(),
            langs,
        },
    );
    write_manifest(dir, &manifest)
}
