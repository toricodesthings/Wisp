use std::time::Duration;
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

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
        .timeout(Duration::from_secs(600))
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
pub async fn update_install(app: AppHandle) -> Result<(), String> {
    if cfg!(debug_assertions) {
        return Err("development builds don't update".into());
    }
    let Some(update) = find(&app).await? else {
        return Err("no update to install".into());
    };
    update.download_and_install(|_, _| {}, || {}).await.map_err(failed)?;
    // Windows exits inside the install above; Linux has to restart itself.
    flush_notes(&app);
    app.restart()
}
