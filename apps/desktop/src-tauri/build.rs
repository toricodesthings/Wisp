use std::hash::{DefaultHasher, Hasher};

// Fingerprints what goes into the sensor service, so Wisp can tell when the installed copy is outdated.
const SENSOR_INPUTS: [&str; 4] = [
    "src/sensors.rs",
    "src/sensors/service.rs",
    "src/bin/wisp-sensors.rs",
    "../scripts/fetch-pawnio.mjs",
];

fn main() {
    let mut hash = DefaultHasher::new();
    for path in SENSOR_INPUTS {
        println!("cargo:rerun-if-changed={path}");
        let text = std::fs::read_to_string(path).unwrap_or_default();
        hash.write(text.replace("\r\n", "\n").as_bytes());
    }
    println!("cargo:rustc-env=WISP_SENSORS_BUILD={:016x}", hash.finish());
    tauri_build::build()
}
