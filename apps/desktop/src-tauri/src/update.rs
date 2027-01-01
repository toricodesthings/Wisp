use std::sync::Mutex;
use std::time::Duration;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct Downloaded(Mutex<Option<(Update, Vec<u8>)>>);

fn failed(error: tauri_plugin_updater::Error) -> String {
    tracing::warn!(scope = "update", err = %error, "update failed");
    error.to_string()
}

fn flush_notes(app: &AppHandle) {
    if let Some(notes) = app.try_state::<crate::notes::NotesState>() {
        notes.wait_idle(Duration::from_secs(1));
    }
}

async fn find(app: &AppHandle) -> Result<Option<Update>, String> {
    let exiting = app.clone();
    app.updater_builder()
        .timeout(Duration::from_secs(30))
        // Replaces the plugin's own hook, so the Tauri cleanup has to run here too.
        .on_before_exit(move || {
            flush_notes(&exiting);
            exiting.cleanup_before_exit();
        })
        .build()
        .map_err(failed)?
        .check()
        .await
        .map_err(failed)
}

#[tauri::command]
pub async fn update_check(app: AppHandle) -> Result<Option<String>, String> {
    Ok(find(&app).await?.map(|update| update.version))
}

#[tauri::command]
pub async fn update_download(
    app: AppHandle,
    downloaded: State<'_, Downloaded>,
    progress: Channel<f64>,
) -> Result<(), String> {
    if cfg!(debug_assertions) {
        return Err("development builds don't update".into());
    }
    let Some(mut update) = find(&app).await? else {
        return Err("no update to install".into());
    };
    // The plugin drops the builder's timeout from the download, so a stalled one would never end.
    update.timeout = Some(Duration::from_secs(600));
    let (mut received, mut percent) = (0u64, 0u64);
    let on_chunk = |chunk: usize, total: Option<u64>| {
        received += chunk as u64;
        let Some(total) = total.filter(|&total| total > 0) else {
            return;
        };
        let now = received * 100 / total;
        if now > percent {
            percent = now;
            // Only the bar misses out if the window has gone.
            let _ = progress.send(now.min(100) as f64 / 100.0);
        }
    };
    let bytes = update.download(on_chunk, || {}).await.map_err(failed)?;
    *downloaded.0.lock().map_err(|e| e.to_string())? = Some((update, bytes));
    Ok(())
}

#[tauri::command]
pub async fn update_apply(app: AppHandle, downloaded: State<'_, Downloaded>) -> Result<(), String> {
    let ready = downloaded.0.lock().map_err(|e| e.to_string())?.take();
    let Some((update, bytes)) = ready else {
        return Err("no update downloaded".into());
    };
    update.install(bytes).map_err(failed)?;
    // Windows exits inside the install above; Linux has to restart itself.
    flush_notes(&app);
    app.restart()
}
