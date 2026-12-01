#![windows_subsystem = "windows"]

fn main() {
    #[cfg(windows)]
    {
        use wisp_lib::sensors::service;
        std::process::exit(match std::env::args().nth(1).as_deref() {
            Some("install") => service::install(),
            Some("uninstall") => service::uninstall(),
            _ => service::run(),
        });
    }
}
