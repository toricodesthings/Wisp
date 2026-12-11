//! CPU temperature through PawnIO. Wisp never opens the driver: the `wisp-sensors` service (LocalSystem) does,
//! and answers one question on a named pipe. This module holds what both sides share.

#[cfg(windows)]
#[path = "sensors/client.rs"]
pub mod client;
#[cfg(windows)]
#[path = "sensors/service.rs"]
pub mod service;

#[cfg(windows)]
pub(crate) fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

pub const SERVICE: &str = "WispSensors";
/// Fingerprint of the service's sources and PawnIO pins (build.rs); a mismatch means the installed copy is outdated.
pub const BUILD: &str = env!("WISP_SENSORS_BUILD");
pub const PIPE: &str = r"\\.\pipe\wisp-sensors";
pub const ASK: u8 = b'T';
pub const FN_NAME_LEN: usize = 32;
pub const IOCTL_LOAD: u32 = 0xA1B2_2084;
pub const IOCTL_EXECUTE: u32 = 0xA1B2_2104;
pub const OK: i32 = 0;
pub const PAWNIO_FAILED: i32 = 2;
pub const SERVICE_FAILED: i32 = 3;
pub const FILES_MISSING: i32 = 4;
/// The person declined the Windows prompt (ERROR_CANCELLED).
pub const DECLINED: i32 = 1223;

/// Exit code of `wisp-sensors install|uninstall` → the one line the consent sheet shows, or "declined".
pub fn outcome(code: i32) -> Result<(), &'static str> {
    match code {
        OK => Ok(()),
        DECLINED => Err("declined"),
        PAWNIO_FAILED => Err("PawnIO didn't install"),
        SERVICE_FAILED => Err("The sensor service didn't start"),
        FILES_MISSING => Err("Wisp's sensor files are missing; reinstall Wisp"),
        _ => Err("Windows stopped the install"),
    }
}

#[derive(Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct CpuTemp {
    pub temp: f64,
    pub tmax: Option<f64>,
}

#[derive(Debug, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Reply {
    pub cpu: Option<CpuTemp>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
    #[serde(default)]
    pub build: String,
}

/// AMD family 17h–1Ah `THM_TCON_CUR_TMP` (SMN 0x59800) → Tdie where the model has a known offset, else Tctl.
pub fn amd_tdie(raw: u32, model: &str) -> f64 {
    let mut t = ((raw >> 21) * 125) as f64 * 0.001;
    if raw & 0x80000 != 0 || raw & 0x30000 == 0x30000 {
        t -= 49.0;
    }
    let offset = if ["1600X", "1700X", "1800X"].iter().any(|m| model.contains(m)) {
        -20.0
    } else if ["Threadripper 19", "Threadripper 29"].iter().any(|m| model.contains(m)) {
        -27.0
    } else if model.contains("2700X") {
        -10.0
    } else {
        0.0
    };
    t + offset
}

/// `IA32_TEMPERATURE_TARGET` (0x1A2) → TjMax; 100 °C when the field is empty.
pub fn intel_tjmax(target: u64) -> u8 {
    match ((target >> 16) & 0xFF) as u8 {
        0 => 100,
        t => t,
    }
}

/// `IA32_PACKAGE_THERM_STATUS` / `IA32_THERM_STATUS` → °C, or None when the reading-valid bit is clear.
pub fn intel_temp(status: u64, tjmax: u8) -> Option<f64> {
    (status & (1 << 31) != 0).then_some(tjmax as f64 - ((status & 0x007F_0000) >> 16) as f64)
}

/// PawnIO execute input: the function name NUL-padded to 32 bytes, then each argument as a little-endian u64.
pub fn pawn_input(name: &str, args: &[u64]) -> Option<Vec<u8>> {
    if name.len() >= FN_NAME_LEN || !name.is_ascii() {
        return None;
    }
    let mut out = vec![0u8; FN_NAME_LEN];
    out[..name.len()].copy_from_slice(name.as_bytes());
    for a in args {
        out.extend_from_slice(&a.to_le_bytes());
    }
    Some(out)
}
