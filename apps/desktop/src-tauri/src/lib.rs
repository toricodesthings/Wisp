pub mod island;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|_, _, _| {}));
    builder
        .invoke_handler(tauri::generate_handler![island::fit])
        .setup(|app| {
            island::keep_on_top(island::create(app)?);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
