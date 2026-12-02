#![windows_subsystem = "windows"]

#[cfg(windows)]
#[allow(dead_code)]
#[path = "../sensors.rs"]
mod sensors;

fn main() {
    #[cfg(windows)]
    std::process::exit(match std::env::args().nth(1).as_deref() {
        Some("install") => sensors::service::install(),
        Some("uninstall") => sensors::service::uninstall(),
        _ => sensors::service::run(),
    });
}
