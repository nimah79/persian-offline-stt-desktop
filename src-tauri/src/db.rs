use std::path::Path;

use rusqlite::{params, Connection, OptionalExtension};

use crate::types::{Segment, Settings, TranscriptDetail, TranscriptSummary, Word};

pub fn open(path: &Path) -> Result<Connection, rusqlite::Error> {
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    migrate(&conn)?;
    Ok(conn)
}

fn migrate(conn: &Connection) -> Result<(), rusqlite::Error> {
    let version: i64 = conn.pragma_query_value(None, "user_version", |r| r.get(0))?;
    if version < 1 {
        conn.execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS transcripts (
                id            TEXT PRIMARY KEY,
                title         TEXT NOT NULL,
                source_name   TEXT NOT NULL,
                source_path   TEXT,
                audio_path    TEXT NOT NULL,
                media_kind    TEXT NOT NULL,
                duration      REAL NOT NULL,
                locale        TEXT NOT NULL,
                model         TEXT NOT NULL,
                text          TEXT NOT NULL,
                segments_json TEXT NOT NULL,
                words_json    TEXT NOT NULL,
                peaks_json    TEXT NOT NULL DEFAULT '[]',
                word_count    INTEGER NOT NULL DEFAULT 0,
                created_at    INTEGER NOT NULL,
                updated_at    INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_transcripts_created
                ON transcripts(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_transcripts_locale
                ON transcripts(locale);
            CREATE TABLE IF NOT EXISTS settings (
                key   TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            PRAGMA user_version = 2;
            "#,
        )?;
    }
    if version == 1 {
        conn.execute_batch(
            r#"
            ALTER TABLE transcripts ADD COLUMN peaks_json TEXT NOT NULL DEFAULT '[]';
            PRAGMA user_version = 2;
            "#,
        )?;
    }
    Ok(())
}

pub fn load_settings(conn: &Connection) -> Settings {
    let raw: Option<String> = conn
        .query_row("SELECT value FROM settings WHERE key = 'app'", [], |row| {
            row.get(0)
        })
        .optional()
        .ok()
        .flatten();
    raw.and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

pub fn save_settings(conn: &Connection, settings: &Settings) -> Result<(), rusqlite::Error> {
    let value = serde_json::to_string(settings).unwrap_or_else(|_| "{}".into());
    conn.execute(
        "INSERT INTO settings(key, value) VALUES('app', ?1)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![value],
    )?;
    Ok(())
}

pub fn count(conn: &Connection) -> Result<u32, rusqlite::Error> {
    let n: i64 = conn.query_row("SELECT COUNT(*) FROM transcripts", [], |row| row.get(0))?;
    Ok(n as u32)
}

pub fn list(
    conn: &Connection,
    query: Option<&str>,
    locale: Option<&str>,
) -> Result<Vec<TranscriptSummary>, rusqlite::Error> {
    let q = query.unwrap_or("").trim();
    let pattern = format!("%{q}%");
    let locale = locale.unwrap_or("");
    let mut stmt = conn.prepare(
        r#"
        SELECT id, title, source_name, source_path, audio_path, media_kind,
               duration, locale, model, text, word_count, created_at, updated_at
        FROM transcripts
        WHERE (?1 = '' OR title LIKE ?2 OR text LIKE ?2 OR source_name LIKE ?2)
          AND (?3 = '' OR locale = ?3)
        ORDER BY created_at DESC
        LIMIT 500
        "#,
    )?;
    let rows = stmt.query_map(params![q, pattern, locale], |row| {
        let text: String = row.get(9)?;
        let preview: String = text.chars().take(220).collect();
        Ok(TranscriptSummary {
            id: row.get(0)?,
            title: row.get(1)?,
            source_name: row.get(2)?,
            source_path: row.get(3)?,
            audio_path: row.get(4)?,
            media_kind: row.get(5)?,
            duration: row.get(6)?,
            locale: row.get(7)?,
            model: row.get(8)?,
            preview,
            word_count: row.get::<_, i64>(10)? as u32,
            created_at: row.get(11)?,
            updated_at: row.get(12)?,
        })
    })?;
    rows.collect()
}

pub fn get(conn: &Connection, id: &str) -> Result<Option<TranscriptDetail>, rusqlite::Error> {
    conn.query_row(
        r#"
        SELECT id, title, source_name, source_path, audio_path, media_kind,
               duration, locale, model, text, segments_json, words_json, peaks_json,
               word_count, created_at, updated_at
        FROM transcripts WHERE id = ?1
        "#,
        params![id],
        |row| {
            let segments_json: String = row.get(10)?;
            let words_json: String = row.get(11)?;
            let segments: Vec<Segment> = serde_json::from_str(&segments_json).unwrap_or_default();
            let words: Vec<Word> = serde_json::from_str(&words_json).unwrap_or_default();
            let peaks_json: String = row.get(12)?;
            let peaks: Vec<f32> = serde_json::from_str(&peaks_json).unwrap_or_default();
            Ok(TranscriptDetail {
                id: row.get(0)?,
                title: row.get(1)?,
                source_name: row.get(2)?,
                source_path: row.get(3)?,
                audio_path: row.get(4)?,
                media_kind: row.get(5)?,
                duration: row.get(6)?,
                locale: row.get(7)?,
                model: row.get(8)?,
                text: row.get(9)?,
                segments,
                words,
                peaks,
                word_count: row.get::<_, i64>(13)? as u32,
                created_at: row.get(14)?,
                updated_at: row.get(15)?,
            })
        },
    )
    .optional()
}

pub fn insert(conn: &Connection, t: &TranscriptDetail) -> Result<(), rusqlite::Error> {
    let segments = serde_json::to_string(&t.segments).unwrap_or_else(|_| "[]".into());
    let words = serde_json::to_string(&t.words).unwrap_or_else(|_| "[]".into());
    let peaks = serde_json::to_string(&t.peaks).unwrap_or_else(|_| "[]".into());
    conn.execute(
        r#"
        INSERT INTO transcripts (
            id, title, source_name, source_path, audio_path, media_kind,
            duration, locale, model, text, segments_json, words_json, peaks_json,
            word_count, created_at, updated_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
        "#,
        params![
            t.id,
            t.title,
            t.source_name,
            t.source_path,
            t.audio_path,
            t.media_kind,
            t.duration,
            t.locale,
            t.model,
            t.text,
            segments,
            words,
            peaks,
            t.word_count as i64,
            t.created_at,
            t.updated_at
        ],
    )?;
    Ok(())
}

pub fn delete(conn: &Connection, id: &str) -> Result<Option<String>, rusqlite::Error> {
    let audio: Option<String> = conn
        .query_row(
            "SELECT audio_path FROM transcripts WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )
        .optional()?;
    conn.execute("DELETE FROM transcripts WHERE id = ?1", params![id])?;
    Ok(audio)
}

pub fn rename(conn: &Connection, id: &str, title: &str) -> Result<(), rusqlite::Error> {
    let now = now_epoch();
    conn.execute(
        "UPDATE transcripts SET title = ?1, updated_at = ?2 WHERE id = ?3",
        params![title, now, id],
    )?;
    Ok(())
}

pub fn now_epoch() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}
