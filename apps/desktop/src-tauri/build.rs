use std::hash::{DefaultHasher, Hasher};

const SENSOR_INPUTS: [&str; 4] = [
    "src/sensors.rs",
    "src/sensors/service.rs",
    "src/bin/wisp-sensors.rs",
    "../scripts/fetch-pawnio.mjs",
];

// Tauri's dialogs import from Common Controls 6, which Windows loads only for a program whose manifest asks for it.
const TEST_MANIFEST: &str = "/MANIFESTDEPENDENCY:type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'";

fn main() {
    let mut hash = DefaultHasher::new();
    for path in SENSOR_INPUTS {
        println!("cargo:rerun-if-changed={path}");
        let text = std::fs::read_to_string(path).unwrap_or_default();
        hash.write(text.replace("\r\n", "\n").as_bytes());
    }
    println!("cargo:rustc-env=WISP_SENSORS_BUILD={:016x}", hash.finish());
    if std::env::var("CARGO_CFG_TARGET_ENV").is_ok_and(|env| env == "msvc") {
        println!("cargo:rustc-link-arg-tests=/MANIFEST:EMBED");
        println!("cargo:rustc-link-arg-tests={TEST_MANIFEST}");
    }
    tauri_build::build()
}
