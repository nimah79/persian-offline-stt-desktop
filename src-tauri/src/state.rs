use std::collections::HashMap;
use std::process::Child;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

use rusqlite::Connection;
use tauri::{AppHandle, Manager};

use crate::db;

pub struct Paths {
    pub data: std::path::PathBuf,
    pub models: std::path::PathBuf,
    pub audio: std::path::PathBuf,
}

pub struct Job {
    pub cancel: AtomicBool,
    pub child: Mutex<Option<Child>>,
}

impl Job {
    pub fn new(_id: String) -> Self {
        Self {
            cancel: AtomicBool::new(false),
            child: Mutex::new(None),
        }
    }

    pub fn is_canceled(&self) -> bool {
        self.cancel.load(std::sync::atomic::Ordering::SeqCst)
    }

    pub fn cancel(&self) {
        self.cancel.store(true, std::sync::atomic::Ordering::SeqCst);
        if let Ok(mut guard) = self.child.lock() {
            if let Some(mut child) = guard.take() {
                let _ = child.kill();
            }
        }
    }
}

pub struct Inner {
    pub paths: Paths,
    pub db: Mutex<Connection>,
    pub model_cache: Mutex<HashMap<String, Arc<Mutex<tinyasr::Models>>>>,
    pub jobs: Mutex<HashMap<String, Arc<Job>>>,
}

#[derive(Clone)]
pub struct AppState {
    pub inner: Arc<Inner>,
}

impl AppState {
    pub fn init(app: &AppHandle) -> Result<Self, Box<dyn std::error::Error>> {
        let data = app.path().app_data_dir()?;
        let models = data.join("models");
        let audio = data.join("audio");
        std::fs::create_dir_all(&models)?;
        std::fs::create_dir_all(&audio)?;
        std::fs::create_dir_all(models.join("shared"))?;
        std::fs::create_dir_all(models.join("telegram"))?;
        std::fs::create_dir_all(models.join("imported"))?;

        let db_path = data.join("ava.db");
        let connection = db::open(&db_path)?;

        Ok(Self {
            inner: Arc::new(Inner {
                paths: Paths {
                    data,
                    models,
                    audio,
                },
                db: Mutex::new(connection),
                model_cache: Mutex::new(HashMap::new()),
                jobs: Mutex::new(HashMap::new()),
            }),
        })
    }
}
