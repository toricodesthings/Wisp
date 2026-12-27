use serde_json::Value;
use std::fs;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

use crate::notes::MAX_BYTES;

pub mod docx;
pub mod pdf;

#[derive(Default)]
pub struct ExportState(pub AtomicBool);

struct BusyGuard<'a>(&'a AtomicBool);

impl Drop for BusyGuard<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

pub fn sanitize_filename(title: &str) -> String {
    let mut out = String::new();
    let mut last_space = true;
    for ch in title.chars() {
        let code = ch as u32;
        if code < 32 || code == 127 || matches!(ch, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|') {
            continue;
        }
        if ch.is_whitespace() {
            if !last_space {
                out.push(' ');
                last_space = true;
            }
        } else {
            out.push(ch);
            last_space = false;
        }
    }
    let trimmed: String = out.trim().chars().take(80).collect();
    let trimmed = trimmed.trim();
    if trimmed.is_empty() {
        "Untitled".into()
    } else {
        trimmed.into()
    }
}

pub fn validate_request(
    format: &str,
    doc: &str,
    html: &str,
    text: &str,
) -> Result<(&'static str, &'static str), String> {
    if doc.len() > MAX_BYTES || html.len() > MAX_BYTES || text.len() > MAX_BYTES {
        return Err("note payload is too large".into());
    }
    match format {
        "md" => Ok(("Markdown", "md")),
        "txt" => Ok(("Plain text", "txt")),
        "docx" => Ok(("Word document", "docx")),
        "pdf" => Ok(("PDF document", "pdf")),
        _ => Err("unsupported export format".into()),
    }
}

#[derive(serde::Deserialize)]
pub struct ExportRequest {
    format: String,
    name: String,
    doc: String,
    html: String,
    text: String,
    paper: String,
}

#[tauri::command]
pub async fn export_note(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, ExportState>,
    request: ExportRequest,
) -> Result<Option<String>, String> {
    let ExportRequest {
        format,
        name,
        doc,
        html,
        text,
        paper,
    } = request;
    let (filter_name, ext) = validate_request(&format, &doc, &html, &text)?;
    if state
        .0
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("busy".into());
    }
    let _guard = BusyGuard(&state.0);

    let suggested = format!("{}.{ext}", sanitize_filename(&name));
    let app_for_dialog = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_for_dialog
            .dialog()
            .file()
            .set_parent(&window)
            .set_file_name(suggested)
            .add_filter(filter_name, &[ext])
            .blocking_save_file()
    })
    .await
    .map_err(|e| format!("save dialog failed: {e}"))?;

    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path = file_path
        .into_path()
        .map_err(|_| "could not resolve chosen path".to_string())?;

    match format.as_str() {
        "md" | "txt" => {
            let p = path.clone();
            tauri::async_runtime::spawn_blocking(move || fs::write(&p, text.as_bytes()))
                .await
                .map_err(|e| format!("write task failed: {e}"))?
                .map_err(|e| format!("could not write file: {e}"))?;
        }
        "docx" => {
            let p = path.clone();
            tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
                let parsed: Value = serde_json::from_str(&doc).map_err(|_| "invalid note JSON".to_string())?;
                let bytes = docx::build(&parsed)?;
                fs::write(&p, bytes).map_err(|e| format!("could not write Word file: {e}"))
            })
            .await
            .map_err(|e| format!("docx task failed: {e}"))??;
        }
        "pdf" => {
            let temp_pdf = pdf::print(&app, &html, &paper).await?;
            let dst = path.clone();
            let copy_res = tauri::async_runtime::spawn_blocking(move || {
                let res = fs::copy(&temp_pdf, &dst);
                let _ = fs::remove_file(&temp_pdf);
                res
            })
            .await
            .map_err(|e| format!("pdf copy failed: {e}"))?;
            copy_res.map_err(|e| format!("could not save PDF: {e}"))?;
        }
        _ => return Err("unsupported export format".into()),
    }

    let file_name = path
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| format!("{}.{ext}", sanitize_filename(&name)));
    Ok(Some(file_name))
}
