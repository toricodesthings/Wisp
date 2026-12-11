use serde_json::{Value, json};
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use wisp_lib::notes::{MAX_BYTES, NotesState, Store, plain};

fn temp_dir(name: &str) -> PathBuf {
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
    let dir = std::env::temp_dir().join(format!("wisp-notes-test-{name}-{stamp}"));
    fs::create_dir_all(&dir).unwrap();
    dir
}

const ID_A: &str = "11111111-1111-4111-8111-111111111111";
const ID_B: &str = "22222222-2222-4222-8222-222222222222";

fn sample_doc(title: &str, body: &str) -> String {
    json!({
        "type": "doc",
        "content": [
            { "type": "heading", "attrs": { "level": 1 }, "content": [{ "type": "text", "text": title }] },
            { "type": "paragraph", "content": [{ "type": "text", "text": body }] }
        ]
    })
    .to_string()
}

#[test]
fn atomic_save_leaves_no_tmp_and_round_trips() {
    let dir = temp_dir("atomic");
    let store = Store::at(&dir);
    let state = NotesState::default();

    let body = sample_doc("Plan", "Ship notes calmly.");
    store.save(&state, ID_A, &body, true).unwrap();
    assert!(!dir.join(format!("{ID_A}.json.tmp")).exists());
    assert_eq!(store.read(ID_A).unwrap(), body);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn stray_tmp_files_are_removed_on_load() {
    let dir = temp_dir("stray-tmp");
    let store = Store::at(&dir);
    let state = NotesState::default();
    let tmp = dir.join(format!("{ID_A}.json.tmp"));
    fs::write(&tmp, b"partial").unwrap();

    let loaded = store.load(&state).unwrap();
    assert!(!tmp.exists());
    assert!(loaded.contains("\"notes\":[]"));

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn body_newer_than_index_is_reconciled_on_load() {
    let dir = temp_dir("reconcile");
    let store = Store::at(&dir);
    let state = NotesState::default();

    let body = sample_doc("Fresh title", "Updated body line");
    store.save(&state, ID_A, &body, false).unwrap();

    let stale_index = json!({
        "v": 1,
        "inks": {},
        "notes": [{
            "id": ID_A,
            "ink": "blue",
            "pinned": true,
            "created": 1000,
            "updated": 1000,
            "title": "Old title",
            "snippet": "Old snippet"
        }],
        "recent": []
    })
    .to_string();
    store.save_index(&state, &stale_index, false).unwrap();

    let loaded: Value = serde_json::from_str(&store.load(&state).unwrap()).unwrap();
    let note = &loaded["notes"][0];
    assert_eq!(note["title"], "Fresh title");
    assert_eq!(note["snippet"], "Updated body line");
    assert!(note["updated"].as_u64().unwrap() > 1000);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn wait_idle_blocks_until_write_lock_releases() {
    let state = Arc::new(NotesState::default());
    let guard = state.lock();
    let state_clone = state.clone();
    let handle = thread::spawn(move || {
        let start = Instant::now();
        let ok = state_clone.wait_idle(Duration::from_secs(1));
        (ok, start.elapsed())
    });
    thread::sleep(Duration::from_millis(60));
    drop(guard);
    let (ok, elapsed) = handle.join().unwrap();
    assert!(ok);
    assert!(elapsed >= Duration::from_millis(45));
}

#[test]
fn invalid_ids_and_oversize_bodies_are_rejected() {
    let dir = temp_dir("validate");
    let store = Store::at(&dir);
    let state = NotesState::default();

    for bad in ["../secret", "", "11111111-1111-4111-8111-11111111111A", "short"] {
        assert!(store.read(bad).is_err());
        assert!(store.save(&state, bad, "{}", false).is_err());
        assert!(store.purge(&state, bad).is_err());
    }

    assert_eq!(store.read(ID_A).unwrap(), "");
    fs::create_dir(dir.join(format!("{ID_B}.json"))).unwrap();
    assert!(store.read(ID_B).is_err());

    let huge = format!("\"{}\"", "a".repeat(MAX_BYTES + 1));
    assert!(store.save(&state, ID_A, &huge, false).is_err());

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn corrupt_index_is_renamed_and_rebuilt_from_bodies() {
    let dir = temp_dir("corrupt");
    let store = Store::at(&dir);
    let state = NotesState::default();

    store
        .save(&state, ID_A, &sample_doc("Alpha", "First note"), true)
        .unwrap();
    fs::write(dir.join("index.json"), b"{not valid json").unwrap();

    let loaded: Value = serde_json::from_str(&store.load(&state).unwrap()).unwrap();
    assert_eq!(loaded["notes"].as_array().unwrap().len(), 1);
    assert_eq!(loaded["notes"][0]["id"], ID_A);
    assert_eq!(loaded["notes"][0]["title"], "Alpha");

    let has_corrupt = fs::read_dir(&dir)
        .unwrap()
        .flatten()
        .any(|e| e.file_name().to_string_lossy().starts_with("index.corrupt-"));
    assert!(has_corrupt);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn search_finds_body_match_with_snippet_and_purge_missing_succeeds() {
    let dir = temp_dir("search");
    let store = Store::at(&dir);
    let state = NotesState::default();

    let body = sample_doc(
        "Lemon pasta",
        "Zest two lemons, 60 g parmesan, a ladle of pasta water. Toss off the heat and serve.",
    );
    store.save(&state, ID_A, &body, false).unwrap();
    store
        .save(&state, ID_B, &sample_doc("Groceries", "Oat milk and eggs"), false)
        .unwrap();

    let hits = store.search("PARMESAN").unwrap();
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].id, ID_A);
    assert!(hits[0].snippet.contains("parmesan"));
    assert!(hits[0].snippet.chars().count() <= 84);

    assert!(store.search("   ").unwrap().is_empty());
    assert!(store.purge(&state, "33333333-3333-4333-8333-333333333333").is_ok());

    let doc: Value = serde_json::from_str(&body).unwrap();
    assert!(plain(&doc).contains("Lemon pasta\nZest two lemons"));

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn load_recovers_missing_index_and_unindexed_note_files_and_caps_depth() {
    let dir = temp_dir("orphan");
    let store = Store::at(&dir);
    let state = NotesState::default();

    store
        .save(
            &state,
            ID_A,
            &sample_doc("Orphaned A", "Saved before index existed"),
            true,
        )
        .unwrap();
    let rebuilt: Value = serde_json::from_str(&store.load(&state).unwrap()).unwrap();
    assert_eq!(rebuilt["notes"].as_array().unwrap().len(), 1);
    assert_eq!(rebuilt["notes"][0]["id"], ID_A);

    store
        .save(&state, ID_B, &sample_doc("Crash B", "Saved before index flush"), true)
        .unwrap();
    let reconciled: Value = serde_json::from_str(&store.load(&state).unwrap()).unwrap();
    assert_eq!(reconciled["notes"].as_array().unwrap().len(), 2);

    let mut deep = json!({ "type": "text", "text": "leaf" });
    for _ in 0..80 {
        deep = json!({ "type": "blockquote", "content": [deep] });
    }
    assert_eq!(plain(&deep), "");

    let _ = fs::remove_dir_all(&dir);
}
