use crate::network::{self, Net};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::State;
use tauri::ipc::Channel;

#[cfg(windows)]
mod win;

#[cfg(windows)]
const DRIVE_EVERY: u64 = 30;
#[cfg(windows)]
const TEMP_EVERY: u64 = 2;

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cpu {
    pub name: String,
    pub load: f64,
    pub temp: Option<f64>,
    pub tmax: Option<f64>,
    pub ghz: f64,
    pub cores: u32,
    pub threads: Vec<f64>,
}

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Gpu {
    pub name: String,
    pub load: f64,
    pub temp: Option<f64>,
    pub tmax: Option<f64>,
    pub ghz: f64,
    pub vram: [f64; 2],
    pub watts: Option<f64>,
    pub limit_pct: Option<f64>,
}

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Memory {
    pub used_gb: f64,
    pub total_gb: f64,
    pub cached_gb: f64,
    pub speed: u32,
    pub slots: String,
    pub ddr: String,
}

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Drive {
    pub letter: String,
    pub name: String,
    pub kind: Option<&'static str>,
    pub used_gb: f64,
    pub total_gb: f64,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemFrame {
    pub cpu: Cpu,
    pub gpu: Gpu,
    pub mem: Memory,
    pub drives: Vec<Drive>,
    pub net: Net,
}

#[derive(Debug, Default, PartialEq)]
pub struct Dimms {
    pub speed: Option<u32>,
    pub populated: u8,
    pub slots: u8,
    pub ddr: Option<&'static str>,
}

/// Reads the SMBIOS structure table (without the 8-byte RSMB header) for type 17 memory devices.
#[expect(clippy::cognitive_complexity)]
pub fn parse_smbios_memory(table: &[u8]) -> Dimms {
    let mut out = Dimms::default();
    let mut at = 0;
    while at + 4 <= table.len() {
        let (kind, len) = (table[at], table[at + 1] as usize);
        if len < 4 || at + len > table.len() {
            break;
        }
        let rec = &table[at..at + len];
        if kind == 17 && len >= 0x15 {
            out.slots += 1;
            let size = u16::from_le_bytes([rec[0x0C], rec[0x0D]]);
            if size != 0 {
                out.populated += 1;
                let ddr = match rec[0x12] {
                    0x18 => Some("DDR3"),
                    0x1A => Some("DDR4"),
                    0x22 => Some("DDR5"),
                    0x1E => Some("LPDDR4"),
                    0x23 => Some("LPDDR5"),
                    _ => None,
                };
                out.ddr = out.ddr.or(ddr);
                let configured = if len >= 0x22 {
                    u16::from_le_bytes([rec[0x20], rec[0x21]])
                } else {
                    0
                };
                let rated = u16::from_le_bytes([rec[0x15], rec[0x16]]);
                let speed = if configured != 0 { configured } else { rated };
                if speed != 0 {
                    out.speed = Some(out.speed.map_or(speed as u32, |s| s.max(speed as u32)));
                }
            }
        }
        if kind == 127 {
            break;
        }
        at += len;
        while at + 1 < table.len() && !(table[at] == 0 && table[at + 1] == 0) {
            at += 1;
        }
        at += 2;
    }
    out
}

/// `pid_1234_luid_0x00000000_0x0000D1A2_phys_0_...` (engines) or `luid_0x…` (adapter memory) → (high, low).
pub fn luid_from_instance(instance: &str) -> Option<(u32, u32)> {
    let (_, rest) = instance.split_once("luid_0x")?;
    let mut parts = rest.split('_');
    let high = u32::from_str_radix(parts.next()?, 16).ok()?;
    let low = u32::from_str_radix(parts.next()?.strip_prefix("0x")?, 16).ok()?;
    Some((high, low))
}

/// Task Manager's rule: sum each engine type, show the busiest type.
pub fn engine_max(engines: &[(String, f64)]) -> f64 {
    let mut sums: HashMap<&str, f64> = HashMap::new();
    for (name, v) in engines {
        let kind = name.rsplit_once("engtype_").map_or("", |(_, k)| k);
        *sums.entry(kind).or_default() += v;
    }
    sums.values().fold(0.0f64, |a, &b| a.max(b)).clamp(0.0, 100.0)
}

pub fn deci_celsius(raw: u32) -> Option<f64> {
    (raw != 0).then(|| raw as f64 / 10.0)
}

const GUID_EFFICIENCY: &str = "961cc777-2547-4f9d-8174-7d86181b8a7a";
const GUID_BALANCED: &str = "00000000-0000-0000-0000-000000000000";
const GUID_PERFORMANCE: &str = "ded574b5-45a0-4f42-8737-46345c09c238";

pub fn guid_for(id: &str) -> Option<&'static str> {
    match id {
        "efficiency" => Some(GUID_EFFICIENCY),
        "balanced" => Some(GUID_BALANCED),
        "performance" => Some(GUID_PERFORMANCE),
        _ => None,
    }
}

pub fn id_for(guid: &str) -> Option<&'static str> {
    match guid.to_ascii_lowercase().as_str() {
        GUID_EFFICIENCY => Some("efficiency"),
        GUID_BALANCED => Some("balanced"),
        GUID_PERFORMANCE => Some("performance"),
        _ => None,
    }
}

pub fn valid_drive_letter(letter: &str) -> Option<char> {
    let mut chars = letter.chars();
    match (chars.next(), chars.next()) {
        (Some(c), None) if c.is_ascii_uppercase() => Some(c),
        _ => None,
    }
}

#[derive(Default)]
pub struct Shared {
    subs: Mutex<HashMap<u64, Channel<SystemFrame>>>,
    running: AtomicBool,
    pub detail: AtomicBool,
    temps: AtomicBool,
}

#[derive(Default)]
pub struct SystemState {
    shared: Arc<Shared>,
    next: AtomicU64,
}

fn sampler(shared: Arc<Shared>) {
    #[cfg(windows)]
    let mut hw = win::Collector::new();
    #[cfg(windows)]
    let mut drives = Vec::new();
    let mut net = network::Sampler::default();
    #[cfg(windows)]
    let mut tick = 0u64;
    #[cfg(windows)]
    let mut cpu_temp: Option<crate::sensors::CpuTemp> = None;
    loop {
        std::thread::sleep(Duration::from_secs(1));
        {
            let guard = shared.subs.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
            if guard.is_empty() {
                shared.running.store(false, Ordering::SeqCst);
                return;
            }
        }
        net.detail(shared.detail.load(Ordering::Relaxed));
        #[cfg(windows)]
        let frame = {
            if tick.is_multiple_of(DRIVE_EVERY) {
                drives = hw.drives();
            }
            if !shared.temps.load(Ordering::Relaxed) {
                cpu_temp = None;
            } else if tick.is_multiple_of(TEMP_EVERY) {
                match crate::sensors::client::query() {
                    Some(reply) if reply.cpu.is_some() => cpu_temp = reply.cpu,
                    // Another tool held the PCI lock this time; keep the last reading.
                    Some(reply) if reply.reason.as_deref() == Some("busy") => {}
                    _ => cpu_temp = None,
                }
            }
            let (mut cpu, gpu, mem) = hw.sample();
            if let Some(t) = &cpu_temp {
                cpu.temp = Some(t.temp.round());
                cpu.tmax = t.tmax;
            }
            SystemFrame {
                cpu,
                gpu,
                mem,
                drives: drives.clone(),
                net: net.sample(),
            }
        };
        #[cfg(not(windows))]
        let frame = SystemFrame {
            cpu: Cpu::default(),
            gpu: Gpu::default(),
            mem: Memory::default(),
            drives: Vec::new(),
            net: net.sample(),
        };
        #[cfg(windows)]
        {
            tick += 1;
        }
        for channel in shared
            .subs
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .values()
        {
            let _ = channel.send(frame.clone());
        }
    }
}

#[tauri::command]
pub fn watch_system(on_frame: Channel<SystemFrame>, state: State<'_, SystemState>) -> u64 {
    let id = state.next.fetch_add(1, Ordering::Relaxed);
    let mut subs = state
        .shared
        .subs
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    subs.insert(id, on_frame);
    if !state.shared.running.swap(true, Ordering::SeqCst) {
        let shared = state.shared.clone();
        std::thread::spawn(move || sampler(shared));
    }
    id
}

#[tauri::command]
pub fn watch_network_detail(on: bool, state: State<'_, SystemState>) {
    state.shared.detail.store(on, Ordering::Relaxed);
}

/// Whether the sampler asks the sensor service; the page sets it from `settings.cpuTemperature`.
#[tauri::command]
pub fn cpu_temperature(on: bool, state: State<'_, SystemState>) {
    state.shared.temps.store(on, Ordering::Relaxed);
}

#[derive(Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SensorStatus {
    pub service: bool,
    pub pawnio: bool,
    pub pawnio_by_wisp: bool,
    pub outdated: bool,
}

#[tauri::command]
pub async fn sensors_status() -> SensorStatus {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(|| {
            use crate::sensors::{BUILD, client, service};
            let service = service::service_installed();
            SensorStatus {
                service,
                pawnio: service::pawnio_installed(),
                pawnio_by_wisp: service::pawnio_by_wisp(),
                outdated: service && client::query().is_some_and(|r| r.build != BUILD),
            }
        })
        .await
        .unwrap_or_default()
    }
    #[cfg(not(windows))]
    SensorStatus::default()
}

async fn elevated(verb: &'static str) -> Result<(), String> {
    #[cfg(windows)]
    {
        let code = tauri::async_runtime::spawn_blocking(move || crate::sensors::client::elevate(verb))
            .await
            .map_err(|e| e.to_string())?;
        crate::sensors::outcome(code).map_err(String::from)
    }
    #[cfg(not(windows))]
    {
        let _ = verb;
        Err("CPU temperature needs Windows".into())
    }
}

#[tauri::command]
pub async fn sensors_allow() -> Result<(), String> {
    elevated("install").await
}

#[tauri::command]
pub async fn sensors_remove() -> Result<(), String> {
    elevated("uninstall").await
}

#[tauri::command]
pub fn unwatch_system(id: u64, state: State<'_, SystemState>) {
    state
        .shared
        .subs
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
        .remove(&id);
}

#[tauri::command]
pub async fn power_mode() -> Option<&'static str> {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(win::power_mode)
            .await
            .ok()
            .flatten()
    }
    #[cfg(not(windows))]
    None
}

#[tauri::command]
pub async fn set_power_mode(id: String) -> Result<(), String> {
    let guid = guid_for(&id).ok_or("unknown power mode")?;
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || win::set_power_mode(guid))
            .await
            .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = guid;
        Err("power modes need Windows".into())
    }
}

#[tauri::command]
pub async fn open_task_manager() -> Result<(), String> {
    #[cfg(windows)]
    {
        crate::open_url_async("taskmgr.exe".into()).await
    }
    #[cfg(not(windows))]
    Err("Task Manager needs Windows".into())
}

#[tauri::command]
pub async fn open_network_settings() -> Result<(), String> {
    #[cfg(windows)]
    {
        crate::open_url_async("ms-settings:network-status".into()).await
    }
    #[cfg(not(windows))]
    Err("network settings need Windows".into())
}

#[tauri::command]
pub async fn open_drive(letter: String) -> Result<(), String> {
    let letter = valid_drive_letter(&letter).ok_or("not a drive letter")?;
    #[cfg(windows)]
    {
        crate::open_url_async(format!("{letter}:\\")).await
    }
    #[cfg(not(windows))]
    {
        let _ = letter;
        Err("drives need Windows".into())
    }
}
