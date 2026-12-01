use super::{ASK, DECLINED, FILES_MISSING, Reply};
use std::ffi::c_void;
use std::os::windows::ffi::OsStrExt;
use windows::Win32::Foundation::{CloseHandle, ERROR_CANCELLED};
use windows::Win32::System::Pipes::CallNamedPipeW;
use windows::Win32::System::Threading::{GetExitCodeProcess, INFINITE, WaitForSingleObject};
use windows::Win32::UI::Shell::{SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW, ShellExecuteExW};
use windows::Win32::UI::WindowsAndMessaging::SW_HIDE;
use windows::core::{HRESULT, PCWSTR, w};

pub use super::service::{pawnio_by_wisp, pawnio_installed, service_installed};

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
    ok.as_bool().then_some(())?;
    serde_json::from_slice(&out[..read as usize]).ok()
}

/// Runs `wisp-sensors.exe <verb>` (beside Wisp) through one Windows approval prompt and returns its exit code.
pub fn elevate(verb: &str) -> i32 {
    let Some(exe) = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.join("wisp-sensors.exe")))
        .filter(|p| p.exists())
    else {
        return FILES_MISSING;
    };
    let file: Vec<u16> = exe.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
    let args: Vec<u16> = verb.encode_utf16().chain(std::iter::once(0)).collect();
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
        return if e.code() == HRESULT::from_win32(ERROR_CANCELLED.0) {
            DECLINED
        } else {
            -1
        };
    }
    let mut code = u32::MAX;
    unsafe {
        WaitForSingleObject(info.hProcess, INFINITE);
        let _ = GetExitCodeProcess(info.hProcess, &mut code);
        let _ = CloseHandle(info.hProcess);
    }
    code as i32
}
