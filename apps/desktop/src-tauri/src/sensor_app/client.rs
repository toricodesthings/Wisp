use super::DECLINED;
use crate::sensors::service::open_service;
use crate::sensors::{ASK, FILES_MISSING, OK, Reply};
use std::ffi::c_void;
use std::os::windows::ffi::OsStrExt;
use std::sync::atomic::{AtomicBool, Ordering};
use windows::Win32::Foundation::{CloseHandle, ERROR_CANCELLED};
use windows::Win32::System::Pipes::CallNamedPipeW;
use windows::Win32::System::Services::{SC_MANAGER_CONNECT, SERVICE_QUERY_STATUS};
use windows::Win32::System::Threading::{GetExitCodeProcess, INFINITE, WaitForSingleObject};
use windows::Win32::UI::Shell::{SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW, ShellExecuteExW};
use windows::Win32::UI::WindowsAndMessaging::SW_HIDE;
use windows::core::{HRESULT, PCWSTR, w};

static PIPE_HEALTHY: AtomicBool = AtomicBool::new(false);
static PIPE_PARSE_WARNED: AtomicBool = AtomicBool::new(false);

/// One question to the service; `None` when it isn't installed, isn't running or didn't answer in time.
pub fn query() -> Option<Reply> {
    let (mut out, mut read) = ([0u8; 256], 0u32);
    let ok = unsafe {
        CallNamedPipeW(
            w!("\\\\.\\pipe\\wisp-sensors"),
            Some([ASK].as_ptr() as *const c_void),
            1,
            Some(out.as_mut_ptr() as *mut c_void),
            out.len() as u32,
            &mut read,
            100,
        )
    };
    if !ok.as_bool() {
        if PIPE_HEALTHY.swap(false, Ordering::Relaxed) {
            tracing::warn!(scope = "sensors", service = "wisp-sensors", "sensor pipe unreachable");
        }
        return None;
    }
    match serde_json::from_slice(&out[..read as usize]) {
        Ok(reply) => {
            if !PIPE_HEALTHY.swap(true, Ordering::Relaxed) {
                PIPE_PARSE_WARNED.store(false, Ordering::Relaxed);
            }
            Some(reply)
        }
        Err(e) => {
            if !PIPE_PARSE_WARNED.swap(true, Ordering::Relaxed) {
                tracing::warn!(scope = "sensors", service = "wisp-sensors", err = %e, "sensor pipe returned invalid json");
            }
            None
        }
    }
}

/// Runs `wisp-sensors.exe <verb>` (beside Wisp) through one Windows approval prompt and returns its exit code.
pub fn elevate(verb: &str) -> i32 {
    let Some(exe) = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.join("wisp-sensors.exe")))
        .filter(|p| p.exists())
    else {
        tracing::warn!(
            scope = "sensors",
            kind = "service",
            service = "wisp-sensors",
            verb = verb,
            "elevate missing binary"
        );
        return FILES_MISSING;
    };
    let file: Vec<u16> = exe.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
    let args = crate::sensors::wide(verb);
    let mut info = SHELLEXECUTEINFOW {
        cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
        fMask: SEE_MASK_NOCLOSEPROCESS,
        lpVerb: w!("runas"),
        lpFile: PCWSTR(file.as_ptr()),
        lpParameters: PCWSTR(args.as_ptr()),
        nShow: SW_HIDE.0,
        ..Default::default()
    };
    if let Err(e) = unsafe { ShellExecuteExW(&mut info) } {
        let code = if e.code() == HRESULT::from_win32(ERROR_CANCELLED.0) {
            DECLINED
        } else {
            -1
        };
        if code != DECLINED {
            tracing::warn!(
                scope = "sensors",
                kind = "service",
                service = "wisp-sensors",
                verb = verb,
                exit = code,
                "elevate failed"
            );
        } else {
            tracing::info!(
                scope = "sensors",
                kind = "service",
                service = "wisp-sensors",
                verb = verb,
                exit = code,
                "elevate declined"
            );
        }
        return code;
    }
    let mut code = u32::MAX;
    unsafe {
        WaitForSingleObject(info.hProcess, INFINITE);
        let _ = GetExitCodeProcess(info.hProcess, &mut code);
        let _ = CloseHandle(info.hProcess);
    }
    let exit = code as i32;
    if exit != OK && exit != DECLINED {
        tracing::warn!(
            scope = "sensors",
            kind = "service",
            service = "wisp-sensors",
            verb = verb,
            exit = exit,
            "elevate exited with error"
        );
    } else {
        tracing::info!(
            scope = "sensors",
            kind = "service",
            service = "wisp-sensors",
            verb = verb,
            exit = exit,
            "elevate completed"
        );
    }
    exit
}

pub fn service_installed() -> bool {
    open_service(SERVICE_QUERY_STATUS, SC_MANAGER_CONNECT).is_some()
}
