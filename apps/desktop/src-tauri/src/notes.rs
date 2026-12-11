use serde::Serialize;
use serde_json::{Value, json};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, State};

pub const MAX_BYTES: usize = 4 * 1024 * 1024;
const MAX_DEPTH: usize = 32;
const MAX_HITS: usize = 200;
const EMPTY_INDEX: &str = r#"{"v":1,"inks":{},"notes":[],"recent":[]}"#;

#[derive(Clone, Default)]
pub struct NotesState {
    busy: Arc<(Mutex<bool>, Condvar)>,
}

impl NotesState {
    pub fn lock(&self) -> WriteGuard {
        let (lock, cvar) = &*self.busy;
        let mut active = lock.lock().unwrap_or_else(|e| e.into_inner());
        while *active {
            active = cvar.wait(active).unwrap_or_else(|e| e.into_inner());
        }
        *active = true;
        WriteGuard(self.busy.clone())
    }

    pub fn wait_idle(&self, timeout: Duration) -> bool {
        let (lock, cvar) = &*self.busy;
        let active = lock.lock().unwrap_or_else(|e| e.into_inner());
        if !*active {
            return true;
        }
        let (guard, _) = cvar
            .wait_timeout_while(active, timeout, |busy| *busy)
            .unwrap_or_else(|e| e.into_inner());
        !*guard
    }
}

pub struct WriteGuard(Arc<(Mutex<bool>, Condvar)>);

impl Drop for WriteGuard {
    fn drop(&mut self) {
        let (lock, cvar) = &*self.0;
        let mut active = lock.lock().unwrap_or_else(|e| e.into_inner());
        *active = false;
        cvar.notify_all();
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Hit {
    pub id: String,
    pub snippet: String,
}

pub fn is_valid_id(id: &str) -> bool {
    id.len() == 36
        && id
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b) || b == b'-')
}

fn validate_json(raw: &str) -> Result<Value, String> {
    if raw.len() > MAX_BYTES {
        return Err("note payload is too large".into());
    }
    serde_json::from_str(raw).map_err(|_| "invalid JSON".into())
}

fn write_atomic(dir: &Path, name: &str, bytes: &[u8], durable: bool) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| format!("could not create notes directory: {e}"))?;
    let tmp = dir.join(format!("{name}.tmp"));
    let dst = dir.join(name);
    let mut file = File::create(&tmp).map_err(|e| format!("could not write temp file: {e}"))?;
    file.write_all(bytes)
        .map_err(|e| format!("could not write note data: {e}"))?;
    if durable {
        file.sync_data().map_err(|e| format!("could not sync note data: {e}"))?;
    }
    drop(file);
    fs::rename(&tmp, &dst).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("could not replace note file: {e}")
    })
}

fn mtime_ms(path: &Path) -> u64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn now_unix() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn plain(doc: &Value) -> String {
    let mut out = String::new();
    collect_plain(doc, &mut out, 0);
    out
}

fn collect_plain(node: &Value, out: &mut String, depth: usize) {
    if depth >= MAX_DEPTH {
        return;
    }
    let Some(obj) = node.as_object() else {
        return;
    };
    let kind = obj.get("type").and_then(Value::as_str).unwrap_or("");
    if kind == "text" {
        if let Some(t) = obj.get("text").and_then(Value::as_str) {
            out.push_str(t);
        }
        return;
    }
    if kind == "hardBreak" {
        out.push('\n');
        return;
    }
    let is_block = matches!(
        kind,
        "paragraph" | "heading" | "codeBlock" | "blockquote" | "listItem" | "taskItem"
    );
    if is_block && !out.is_empty() && !out.ends_with('\n') {
        out.push('\n');
    }
    if let Some(children) = obj.get("content").and_then(Value::as_array) {
        for child in children {
            collect_plain(child, out, depth + 1);
        }
    }
    if is_block && !out.is_empty() && !out.ends_with('\n') {
        out.push('\n');
    }
}

fn derive_meta(doc: &Value) -> (String, String) {
    let text = plain(doc);
    let mut lines = text.lines();
    let first = lines.next().unwrap_or("").trim();
    let title: String = first.chars().take(80).collect();
    let rest: String = lines
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect::<Vec<_>>()
        .join(" ");
    let snippet: String = rest.chars().take(160).collect();
    (title, snippet)
}

fn snippet_around(text: &str, query_lower: &str) -> Option<String> {
    let lower = text.to_lowercase();
    let byte_pos = lower.find(query_lower)?;
    let match_char = lower[..byte_pos].chars().count();
    let chars: Vec<char> = text.chars().collect();
    let start = match_char.saturating_sub(24);
    let end = (start + 80).min(chars.len());
    let mut slice: String = chars[start..end].iter().collect();
    slice = slice.replace('\n', " ");
    let trimmed = slice.trim();
    let mut out = String::new();
    if start > 0 {
        out.push('…');
    }
    out.push_str(trimmed);
    if end < chars.len() {
        out.push('…');
    }
    Some(out)
}

pub struct Store {
    dir: PathBuf,
}

impl Store {
    pub fn at(dir: impl Into<PathBuf>) -> Self {
        Self { dir: dir.into() }
    }

    fn clean_tmps(&self) {
        let Ok(entries) = fs::read_dir(&self.dir) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) == Some("tmp") {
                let _ = fs::remove_file(&path);
            }
        }
    }

    fn rebuild_index(&self) -> Value {
        let mut notes = Vec::new();
        if let Ok(entries) = fs::read_dir(&self.dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().and_then(|e| e.to_str()) != Some("json") {
                    continue;
                }
                let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
                    continue;
                };
                if !is_valid_id(stem) {
                    continue;
                }
                let Ok(raw) = fs::read_to_string(&path) else {
                    continue;
                };
                let Ok(doc) = serde_json::from_str::<Value>(&raw) else {
                    continue;
                };
                let (title, snippet) = derive_meta(&doc);
                let ts = mtime_ms(&path);
                notes.push(json!({
                    "id": stem,
                    "ink": "yellow",
                    "pinned": false,
                    "created": ts,
                    "updated": ts,
                    "title": title,
                    "snippet": snippet,
                }));
            }
        }
        notes.sort_by(|a, b| {
            let ta = a.get("updated").and_then(Value::as_u64).unwrap_or(0);
            let tb = b.get("updated").and_then(Value::as_u64).unwrap_or(0);
            tb.cmp(&ta)
        });
        json!({
            "v": 1,
            "inks": {},
            "notes": notes,
            "recent": [],
        })
    }

    fn reconcile(&self, index: &mut Value) -> bool {
        let Some(notes) = index.get_mut("notes").and_then(Value::as_array_mut) else {
            return false;
        };
        let mut changed = false;
        let mut known = HashSet::new();
        for entry in notes.iter_mut() {
            let Some(obj) = entry.as_object_mut() else {
                continue;
            };
            let Some(id) = obj.get("id").and_then(Value::as_str).map(str::to_owned) else {
                continue;
            };
            if !is_valid_id(&id) {
                continue;
            }
            known.insert(id.clone());
            let path = self.dir.join(format!("{id}.json"));
            let file_ts = mtime_ms(&path);
            let entry_ts = obj.get("updated").and_then(Value::as_u64).unwrap_or(0);
            if file_ts > entry_ts
                && let Ok(raw) = fs::read_to_string(&path)
                && let Ok(doc) = serde_json::from_str::<Value>(&raw)
            {
                let (title, snippet) = derive_meta(&doc);
                obj.insert("title".into(), Value::String(title));
                obj.insert("snippet".into(), Value::String(snippet));
                obj.insert("updated".into(), Value::from(file_ts));
                changed = true;
            }
        }
        if let Ok(entries) = fs::read_dir(&self.dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().and_then(|e| e.to_str()) != Some("json") {
                    continue;
                }
                let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
                    continue;
                };
                if !is_valid_id(stem) || known.contains(stem) {
                    continue;
                }
                let Ok(raw) = fs::read_to_string(&path) else {
                    continue;
                };
                let Ok(doc) = serde_json::from_str::<Value>(&raw) else {
                    continue;
                };
                let (title, snippet) = derive_meta(&doc);
                let ts = mtime_ms(&path);
                notes.insert(
                    0,
                    json!({
                        "id": stem,
                        "ink": "yellow",
                        "pinned": false,
                        "created": ts,
                        "updated": ts,
                        "title": title,
                        "snippet": snippet,
                    }),
                );
                changed = true;
            }
        }
        changed
    }

    pub fn load(&self, state: &NotesState) -> Result<String, String> {
        let _guard = state.lock();
        self.clean_tmps();
        let index_path = self.dir.join("index.json");
        if !index_path.exists() {
            let rebuilt = self.rebuild_index();
            if rebuilt["notes"].as_array().is_none_or(Vec::is_empty) {
                return Ok(EMPTY_INDEX.into());
            }
            let text = serde_json::to_string(&rebuilt).map_err(|e| e.to_string())?;
            let _ = write_atomic(&self.dir, "index.json", text.as_bytes(), true);
            return Ok(text);
        }
        let raw = fs::read_to_string(&index_path).map_err(|e| format!("could not read notes index: {e}"))?;
        let parsed = serde_json::from_str::<Value>(&raw).ok().filter(|v| {
            v.as_object()
                .and_then(|o| o.get("notes"))
                .and_then(Value::as_array)
                .is_some()
        });
        let mut index = match parsed {
            Some(v) => v,
            None => {
                let corrupt = self.dir.join(format!("index.corrupt-{}.json", now_unix()));
                let _ = fs::rename(&index_path, &corrupt);
                let rebuilt = self.rebuild_index();
                let text = serde_json::to_string(&rebuilt).map_err(|e| e.to_string())?;
                let _ = write_atomic(&self.dir, "index.json", text.as_bytes(), true);
                return Ok(text);
            }
        };
        if self.reconcile(&mut index) {
            let text = serde_json::to_string(&index).map_err(|e| e.to_string())?;
            let _ = write_atomic(&self.dir, "index.json", text.as_bytes(), false);
            return Ok(text);
        }
        Ok(raw)
    }

    pub fn read(&self, id: &str) -> Result<String, String> {
        if !is_valid_id(id) {
            return Err("invalid note id".into());
        }
        let path = self.dir.join(format!("{id}.json"));
        match fs::read_to_string(&path) {
            Ok(raw) => Ok(raw),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
            Err(e) => Err(format!("could not read note: {e}")),
        }
    }

    pub fn save(&self, state: &NotesState, id: &str, body: &str, durable: bool) -> Result<(), String> {
        if !is_valid_id(id) {
            return Err("invalid note id".into());
        }
        validate_json(body)?;
        let _guard = state.lock();
        write_atomic(&self.dir, &format!("{id}.json"), body.as_bytes(), durable)
    }

    pub fn save_index(&self, state: &NotesState, index: &str, durable: bool) -> Result<(), String> {
        let parsed = validate_json(index)?;
        if !matches!(parsed, Value::Object(ref o) if o.contains_key("notes")) {
            return Err("invalid index shape".into());
        }
        let _guard = state.lock();
        write_atomic(&self.dir, "index.json", index.as_bytes(), durable)
    }

    pub fn purge(&self, state: &NotesState, id: &str) -> Result<(), String> {
        if !is_valid_id(id) {
            return Err("invalid note id".into());
        }
        let _guard = state.lock();
        let path = self.dir.join(format!("{id}.json"));
        match fs::remove_file(&path) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(format!("could not delete note: {e}")),
        }
    }

    pub fn search(&self, query: &str) -> Result<Vec<Hit>, String> {
        let q = query.trim();
        if q.is_empty() {
            return Ok(Vec::new());
        }
        let q_lower = q.to_lowercase();
        let Ok(entries) = fs::read_dir(&self.dir) else {
            return Ok(Vec::new());
        };
        let mut hits = Vec::new();
        for entry in entries.flatten() {
            if hits.len() >= MAX_HITS {
                break;
            }
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
                continue;
            };
            if !is_valid_id(stem) {
                continue;
            }
            let Ok(raw) = fs::read_to_string(&path) else {
                continue;
            };
            let Ok(doc) = serde_json::from_str::<Value>(&raw) else {
                continue;
            };
            let text = plain(&doc);
            if let Some(snippet) = snippet_around(&text, &q_lower) {
                hits.push(Hit {
                    id: stem.to_owned(),
                    snippet,
                });
            }
        }
        Ok(hits)
    }
}

fn notes_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|d| d.join("notes"))
        .map_err(|e| format!("could not resolve app data dir: {e}"))
}

#[tauri::command]
pub async fn notes_load(app: AppHandle, state: State<'_, NotesState>) -> Result<String, String> {
    let dir = notes_dir(&app)?;
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || Store::at(dir).load(&state))
        .await
        .map_err(|e| format!("load task failed: {e}"))?
}

#[tauri::command]
pub async fn note_read(app: AppHandle, id: String) -> Result<String, String> {
    let dir = notes_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || Store::at(dir).read(&id))
        .await
        .map_err(|e| format!("read task failed: {e}"))?
}

#[tauri::command]
pub async fn note_save(
    app: AppHandle,
    state: State<'_, NotesState>,
    id: String,
    body: String,
    durable: bool,
) -> Result<(), String> {
    let dir = notes_dir(&app)?;
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || Store::at(dir).save(&state, &id, &body, durable))
        .await
        .map_err(|e| format!("save task failed: {e}"))?
}

#[tauri::command]
pub async fn notes_index_save(
    app: AppHandle,
    state: State<'_, NotesState>,
    index: String,
    durable: bool,
) -> Result<(), String> {
    let dir = notes_dir(&app)?;
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || Store::at(dir).save_index(&state, &index, durable))
        .await
        .map_err(|e| format!("index save task failed: {e}"))?
}

#[tauri::command]
pub async fn note_purge(app: AppHandle, state: State<'_, NotesState>, id: String) -> Result<(), String> {
    let dir = notes_dir(&app)?;
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || Store::at(dir).purge(&state, &id))
        .await
        .map_err(|e| format!("purge task failed: {e}"))?
}

#[tauri::command]
pub async fn notes_search(app: AppHandle, query: String) -> Result<Vec<Hit>, String> {
    let dir = notes_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || Store::at(dir).search(&query))
        .await
        .map_err(|e| format!("search task failed: {e}"))?
}
