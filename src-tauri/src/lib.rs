mod cache;
mod models;
mod providers;
mod renamer;
mod settings;

use cache::DiskCache;
use models::{
    AppSettings, FileEntry, ProviderId, RenameExecutionResult, RenamePreviewItem, RenameRequest,
    SeriesDetails, SeriesSummary, UndoBatch, UndoResult,
};
use providers::HttpProviders;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, RwLock};
use tauri::{Manager, State};

struct AppState {
    config_dir: PathBuf,
    settings: RwLock<AppSettings>,
    cache: Arc<DiskCache>,
    providers: Arc<HttpProviders>,
    last_undo: Mutex<Option<UndoBatch>>,
}

#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> AppSettings {
    state.settings.read().unwrap().clone()
}

#[tauri::command]
fn save_settings(state: State<'_, AppState>, settings: AppSettings) -> Result<AppSettings, String> {
    settings::save_settings(&state.config_dir, &settings)?;
    *state.settings.write().unwrap() = settings.clone();
    Ok(settings)
}

#[tauri::command]
fn clear_cache(state: State<'_, AppState>) {
    state.cache.clear();
}

#[tauri::command]
async fn search_series(
    state: State<'_, AppState>,
    provider: ProviderId,
    query: String,
    force_refresh: bool,
) -> Result<Vec<SeriesSummary>, String> {
    let settings = state.settings.read().unwrap().clone();
    let cache_key = format!("search:{provider:?}:{}", query.trim().to_lowercase());
    if !force_refresh {
        if let Some(cached) = state.cache.get::<Vec<SeriesSummary>>(&cache_key) {
            return Ok(cached);
        }
    }
    let results = state.providers.search(provider, &query, &settings).await?;
    if !results.is_empty() {
        state.cache.set(cache_key, &results);
    }
    Ok(results)
}

#[tauri::command]
async fn get_series_details(
    state: State<'_, AppState>,
    provider: ProviderId,
    series_id: String,
    force_refresh: bool,
) -> Result<SeriesDetails, String> {
    let settings = state.settings.read().unwrap().clone();
    let cache_key = format!("details:{provider:?}:{series_id}");
    if !force_refresh {
        if let Some(cached) = state.cache.get::<SeriesDetails>(&cache_key) {
            return Ok(cached);
        }
    }
    let details = state
        .providers
        .get_series_details(provider, &series_id, &settings)
        .await?;
    state.cache.set(cache_key, &details);
    Ok(details)
}

#[tauri::command]
fn scan_media_paths(paths: Vec<String>) -> Vec<FileEntry> {
    renamer::list_media_files(paths)
}

#[tauri::command]
fn preview_renames(requests: Vec<RenameRequest>) -> Vec<RenamePreviewItem> {
    renamer::preview_renames(requests)
}

#[tauri::command]
fn apply_renames(
    state: State<'_, AppState>,
    requests: Vec<RenameRequest>,
) -> RenameExecutionResult {
    let (result, batch) = renamer::apply_renames(requests);
    if let Some(b) = batch {
        *state.last_undo.lock().unwrap() = Some(b);
    }
    let mut final_res = result;
    final_res.can_undo = state.last_undo.lock().unwrap().is_some();
    final_res
}

#[tauri::command]
fn can_undo(state: State<'_, AppState>) -> bool {
    state.last_undo.lock().unwrap().is_some()
}

#[tauri::command]
fn undo_last_rename(state: State<'_, AppState>) -> Result<UndoResult, String> {
    let batch = state
        .last_undo
        .lock()
        .unwrap()
        .take()
        .ok_or_else(|| "Nothing to undo.".to_string())?;
    Ok(renamer::undo_batch(batch))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Keep settings, metadata cache, and WebView2 data together under
            // AppData\Roaming\XaHertz\HertzRename so per-user installs under
            // AppData\Local\XaHertz\HertzRename stay cleanly separated from user data.
            let app_data_dir = app
                .path()
                .config_dir()
                .map(|p| p.join("XaHertz").join("HertzRename"))
                .unwrap_or_else(|_| PathBuf::from("."));
            let _ = std::fs::create_dir_all(&app_data_dir);
            let loaded = settings::load_settings(&app_data_dir);

            app.manage(AppState {
                config_dir: app_data_dir.clone(),
                settings: RwLock::new(loaded),
                cache: Arc::new(DiskCache::new(&app_data_dir)),
                providers: Arc::new(HttpProviders::new()),
                last_undo: Mutex::new(None),
            });

            if let Some(win_cfg) = app.config().app.windows.first() {
                tauri::WebviewWindowBuilder::from_config(app, win_cfg)?
                    .data_directory(app_data_dir)
                    .build()?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            clear_cache,
            search_series,
            get_series_details,
            scan_media_paths,
            preview_renames,
            apply_renames,
            can_undo,
            undo_last_rename,
        ])
        .run(tauri::generate_context!())
        .expect("error while running HertzRename");
}
