use tauri::Manager;

pub mod audio;
mod commands;
mod db;
pub mod export;
pub mod headless;
pub mod models;
pub mod state;
mod transcribe;
pub mod types;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            let state = state::AppState::init(app.handle())?;
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_bootstrap,
            commands::save_settings,
            commands::list_transcripts,
            commands::get_transcript,
            commands::delete_transcript,
            commands::rename_transcript,
            commands::export_transcript,
            commands::install_models,
            commands::import_models,
            commands::delete_model,
            commands::inspect_model,
            commands::transcribe_file,
            commands::cancel_transcription,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Ava");
}
