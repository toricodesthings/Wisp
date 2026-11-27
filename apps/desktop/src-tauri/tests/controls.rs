use std::str::FromStr;
use tauri_plugin_global_shortcut::Shortcut;
use wisp_lib::controls::HOTKEY;

#[test]
fn the_default_hotkey_parses_as_a_global_shortcut() {
    assert!(Shortcut::from_str(HOTKEY).is_ok());
}
