use super::{
    ASK, BUILD, CpuTemp, FILES_MISSING, IOCTL_EXECUTE, IOCTL_LOAD, OK, PAWNIO_FAILED, PIPE, Reply, SERVICE,
    SERVICE_FAILED, amd_tdie, intel_temp, intel_tjmax, pawn_input,
};
use std::ffi::c_void;
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::time::Duration;
use windows::Win32::Foundation::{
    CloseHandle, ERROR_IO_PENDING, ERROR_PIPE_CONNECTED, GENERIC_READ, GENERIC_WRITE, GetLastError, HANDLE, HLOCAL,
    LocalFree, WAIT_OBJECT_0,
};
use windows::Win32::Security::Authorization::{ConvertStringSecurityDescriptorToSecurityDescriptorW, SDDL_REVISION_1};
use windows::Win32::Security::{PSECURITY_DESCRIPTOR, SECURITY_ATTRIBUTES};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_ATTRIBUTE_NORMAL, FILE_FLAG_FIRST_PIPE_INSTANCE, FILE_FLAG_OVERLAPPED, FILE_SHARE_READ,
    FILE_SHARE_WRITE, FlushFileBuffers, OPEN_EXISTING, PIPE_ACCESS_DUPLEX, ReadFile, WriteFile,
};
use windows::Win32::System::IO::{CancelIoEx, DeviceIoControl, GetOverlappedResult, OVERLAPPED};
use windows::Win32::System::Pipes::{
    ConnectNamedPipe, CreateNamedPipeW, DisconnectNamedPipe, PIPE_READMODE_MESSAGE, PIPE_REJECT_REMOTE_CLIENTS,
    PIPE_TYPE_MESSAGE, PIPE_WAIT,
};
use windows::Win32::System::Registry::{
    HKEY_LOCAL_MACHINE, REG_DWORD, RRF_RT_REG_DWORD, RRF_RT_REG_SZ, RRF_SUBKEY_WOW6464KEY, RegDeleteKeyValueW,
    RegGetValueW, RegSetKeyValueW,
};
use windows::Win32::System::Services::*;
use windows::Win32::System::Threading::{
    CreateEventW, CreateMutexW, INFINITE, ReleaseMutex, ResetEvent, SetEvent, WaitForMultipleObjects,
    WaitForSingleObject,
};
use windows::core::{PCWSTR, PWSTR, w};

const PAWNIO_KEY: PCWSTR = w!("SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\PawnIO");
const WISP_KEY: PCWSTR = w!("SOFTWARE\\Wisp\\Sensors");
const BY_WISP: PCWSTR = w!("PawnIOByWisp");
const MODULES: [&str; 2] = ["AMDFamily17.bin", "IntelMSR.bin"];

struct SecDesc(PSECURITY_DESCRIPTOR);

impl SecDesc {
    fn from_sddl(sddl: PCWSTR) -> Option<Self> {
        let mut sd = PSECURITY_DESCRIPTOR::default();
        unsafe { ConvertStringSecurityDescriptorToSecurityDescriptorW(sddl, SDDL_REVISION_1, &mut sd, None) }.ok()?;
        Some(Self(sd))
    }

    fn attrs(&self) -> SECURITY_ATTRIBUTES {
        SECURITY_ATTRIBUTES {
            nLength: size_of::<SECURITY_ATTRIBUTES>() as u32,
            lpSecurityDescriptor: self.0.0,
            bInheritHandle: false.into(),
        }
    }
}

impl Drop for SecDesc {
    fn drop(&mut self) {
        let _ = unsafe { LocalFree(Some(HLOCAL(self.0.0))) };
    }
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn exe_dir() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(PathBuf::from))
        .unwrap_or_default()
}

/// The service runs from here: Program Files is writable by administrators only, unlike a per-user Wisp install.
fn home() -> PathBuf {
    PathBuf::from(std::env::var("ProgramFiles").unwrap_or_else(|_| "C:\\Program Files".into())).join("Wisp Sensors")
}

pub fn pawnio_installed() -> bool {
    let mut buf = [0u16; 64];
    let mut bytes = size_of_val(&buf) as u32;
    let err = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            PAWNIO_KEY,
            w!("DisplayVersion"),
            RRF_RT_REG_SZ | RRF_SUBKEY_WOW6464KEY,
            None,
            Some(buf.as_mut_ptr() as *mut c_void),
            Some(&mut bytes),
        )
    };
    err.0 == 0 && buf[0] != 0
}

pub fn pawnio_by_wisp() -> bool {
    let mut value = 0u32;
    let mut bytes = 4u32;
    let err = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            WISP_KEY,
            BY_WISP,
            RRF_RT_REG_DWORD | RRF_SUBKEY_WOW6464KEY,
            None,
            Some(&mut value as *mut u32 as *mut c_void),
            Some(&mut bytes),
        )
    };
    err.0 == 0 && value == 1
}

struct Scm(SC_HANDLE);

impl Drop for Scm {
    fn drop(&mut self) {
        let _ = unsafe { CloseServiceHandle(self.0) };
    }
}

fn open_service(access: u32, manager_access: u32) -> Option<(Scm, Scm)> {
    let manager = Scm(unsafe { OpenSCManagerW(PCWSTR::null(), PCWSTR::null(), manager_access) }.ok()?);
    let name = wide(SERVICE);
    let service = Scm(unsafe { OpenServiceW(manager.0, PCWSTR(name.as_ptr()), access) }.ok()?);
    Some((manager, service))
}

pub fn service_installed() -> bool {
    open_service(SERVICE_QUERY_STATUS, SC_MANAGER_CONNECT).is_some()
}

fn remove_service() {
    let Some((_m, service)) = open_service(SERVICE_STOP | SERVICE_QUERY_STATUS | 0x0001_0000, SC_MANAGER_ALL_ACCESS)
    else {
        return;
    };
    let mut status = SERVICE_STATUS::default();
    let _ = unsafe { ControlService(service.0, SERVICE_CONTROL_STOP, &mut status) };
    for _ in 0..50 {
        if unsafe { QueryServiceStatus(service.0, &mut status) }.is_err() || status.dwCurrentState == SERVICE_STOPPED {
            break;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    let _ = unsafe { DeleteService(service.0) };
}

fn create_service(exe: &std::path::Path) -> Option<()> {
    let manager = Scm(unsafe { OpenSCManagerW(PCWSTR::null(), PCWSTR::null(), SC_MANAGER_ALL_ACCESS) }.ok()?);
    let (name, display) = (wide(SERVICE), wide("Wisp sensor service"));
    let path = wide(&format!("\"{}\"", exe.display()));
    let service = Scm(unsafe {
        CreateServiceW(
            manager.0,
            PCWSTR(name.as_ptr()),
            PCWSTR(display.as_ptr()),
            SERVICE_ALL_ACCESS,
            SERVICE_WIN32_OWN_PROCESS,
            SERVICE_AUTO_START,
            SERVICE_ERROR_NORMAL,
            PCWSTR(path.as_ptr()),
            PCWSTR::null(),
            None,
            PCWSTR::null(),
            PCWSTR::null(),
            PCWSTR::null(),
        )
    }
    .ok()?);
    let mut about = wide("Reads the CPU temperature through PawnIO for Wisp. Reads temperature sensors only.");
    let description = SERVICE_DESCRIPTIONW {
        lpDescription: PWSTR(about.as_mut_ptr()),
    };
    unsafe {
        let _ = ChangeServiceConfig2W(
            service.0,
            SERVICE_CONFIG_DESCRIPTION,
            Some(&description as *const _ as *const c_void),
        );
        StartServiceW(service.0, None).ok()
    }
}

fn pawnio_setup(arg: &str) -> bool {
    Command::new(exe_dir().join("pawnio").join("PawnIO_setup.exe"))
        .args([arg, "-silent"])
        .status()
        .is_ok_and(|s| s.success())
}

/// Runs elevated: installs PawnIO if absent, copies the service into Program Files, then registers and starts it.
pub fn install() -> i32 {
    if !pawnio_installed() {
        if !pawnio_setup("-install") || !pawnio_installed() {
            return PAWNIO_FAILED;
        }
        let one = 1u32;
        let _ = unsafe {
            RegSetKeyValueW(
                HKEY_LOCAL_MACHINE,
                WISP_KEY,
                BY_WISP,
                REG_DWORD.0,
                Some(&one as *const u32 as *const c_void),
                4,
            )
        };
    }
    remove_service();
    let (from, to) = (exe_dir(), home());
    let copied = std::fs::create_dir_all(&to).is_ok()
        && std::env::current_exe().is_ok_and(|exe| std::fs::copy(exe, to.join("wisp-sensors.exe")).is_ok())
        && MODULES
            .iter()
            .all(|m| std::fs::copy(from.join("pawnio").join(m), to.join(m)).is_ok());
    if !copied {
        return FILES_MISSING;
    }
    match create_service(&to.join("wisp-sensors.exe")) {
        Some(()) => OK,
        None => SERVICE_FAILED,
    }
}

/// Runs elevated: removes the service and its files, and PawnIO only if Wisp installed it.
pub fn uninstall() -> i32 {
    remove_service();
    let _ = std::fs::remove_dir_all(home());
    if pawnio_by_wisp() && pawnio_setup("-uninstall") {
        let _ = unsafe { RegDeleteKeyValueW(HKEY_LOCAL_MACHINE, WISP_KEY, BY_WISP) };
    }
    OK
}

#[derive(Clone, Copy)]
enum Chip {
    Amd,
    Intel { package: bool },
    Other,
}

#[cfg(target_arch = "x86_64")]
fn identify() -> (Chip, String) {
    use std::arch::x86_64::__cpuid;
    let leaf0 = __cpuid(0);
    let vendor: Vec<u8> = [leaf0.ebx, leaf0.edx, leaf0.ecx]
        .iter()
        .flat_map(|r| r.to_le_bytes())
        .collect();
    let eax = __cpuid(1).eax;
    let base = (eax >> 8) & 0xF;
    let family = if base == 0xF { base + ((eax >> 20) & 0xFF) } else { base };
    let brand: Vec<u8> = (0x8000_0002u32..=0x8000_0004)
        .flat_map(|leaf| {
            let r = __cpuid(leaf);
            [r.eax, r.ebx, r.ecx, r.edx].into_iter().flat_map(u32::to_le_bytes)
        })
        .collect();
    let model = String::from_utf8_lossy(&brand)
        .trim_matches(char::from(0))
        .trim()
        .to_string();
    let chip = match &vendor[..] {
        b"AuthenticAMD" if (0x17..=0x1A).contains(&family) => Chip::Amd,
        b"GenuineIntel" => Chip::Intel {
            package: __cpuid(6).eax & (1 << 6) != 0,
        },
        _ => Chip::Other,
    };
    (chip, model)
}

#[cfg(not(target_arch = "x86_64"))]
fn identify() -> (Chip, String) {
    (Chip::Other, String::new())
}

struct Sensor {
    chip: Chip,
    model: String,
    device: Option<HANDLE>,
    pci: Option<HANDLE>,
}

impl Sensor {
    fn new() -> Self {
        let (chip, model) = identify();
        Self {
            chip,
            model,
            device: None,
            pci: None,
        }
    }

    fn open(module: &str) -> Option<HANDLE> {
        let bin = std::fs::read(exe_dir().join(module)).ok()?;
        let device = unsafe {
            CreateFileW(
                w!("\\\\?\\GLOBALROOT\\Device\\PawnIO"),
                (GENERIC_READ | GENERIC_WRITE).0,
                FILE_SHARE_READ | FILE_SHARE_WRITE,
                None,
                OPEN_EXISTING,
                FILE_ATTRIBUTE_NORMAL,
                None,
            )
        }
        .ok()?;
        let loaded = unsafe {
            DeviceIoControl(
                device,
                IOCTL_LOAD,
                Some(bin.as_ptr() as *const c_void),
                bin.len() as u32,
                None,
                0,
                None,
                None,
            )
        };
        if loaded.is_err() {
            let _ = unsafe { CloseHandle(device) };
            return None;
        }
        Some(device)
    }

    fn exec(&self, name: &str, arg: u64) -> Option<u64> {
        let input = pawn_input(name, &[arg])?;
        let (mut out, mut read) = (0u64, 0u32);
        unsafe {
            DeviceIoControl(
                self.device?,
                IOCTL_EXECUTE,
                Some(input.as_ptr() as *const c_void),
                input.len() as u32,
                Some(&mut out as *mut u64 as *mut c_void),
                8,
                Some(&mut read),
                None,
            )
        }
        .ok()?;
        (read >= 8).then_some(out)
    }

    // Other monitoring tools share the PCI config space; this global mutex is how they take turns.
    fn smn(&mut self, address: u64) -> Option<u64> {
        let pci = match self.pci {
            Some(h) => h,
            None => {
                // Grant SYNCHRONIZE | MUTANT_QUERY_STATE to Everyone so non-elevated monitoring tools can also wait on it.
                let sd = SecDesc::from_sddl(w!("D:(A;;GA;;;SY)(A;;GA;;;BA)(A;;0x00100001;;;WD)"));
                let attrs = sd.as_ref().map(SecDesc::attrs);
                let h =
                    unsafe { CreateMutexW(attrs.as_ref().map(std::ptr::from_ref), false, w!("Global\\Access_PCI")) }
                        .ok()?;
                *self.pci.insert(h)
            }
        };
        let wait = unsafe { WaitForSingleObject(pci, 10) }.0;
        if wait != 0 && wait != 0x80 {
            return None;
        }
        let raw = self.exec("ioctl_read_smn", address);
        let _ = unsafe { ReleaseMutex(pci) };
        raw
    }

    fn read(&mut self) -> Reply {
        let failed = |reason: &str| Reply {
            cpu: None,
            reason: Some(reason.into()),
            build: BUILD.into(),
        };
        let module = match self.chip {
            Chip::Amd => MODULES[0],
            Chip::Intel { .. } => MODULES[1],
            Chip::Other => return failed("unsupported"),
        };
        if self.device.is_none() {
            self.device = Self::open(module);
        }
        if self.device.is_none() {
            return failed("pawnio-missing");
        }
        let cpu = match self.chip {
            Chip::Amd => self.smn(0x0005_9800).map(|raw| CpuTemp {
                temp: amd_tdie(raw as u32, &self.model),
                tmax: None,
            }),
            // shortcut: without a package sensor this reads whichever core the service thread is on, upgrade if pre-2011 Intel chips matter
            Chip::Intel { package } => {
                let tjmax = intel_tjmax(self.exec("ioctl_read_msr", 0x1A2).unwrap_or(0));
                let status = self.exec("ioctl_read_msr", if package { 0x1B1 } else { 0x19C });
                status.and_then(|s| intel_temp(s, tjmax)).map(|temp| CpuTemp {
                    temp,
                    tmax: Some(tjmax as f64),
                })
            }
            Chip::Other => None,
        };
        match cpu {
            Some(cpu) => Reply {
                cpu: Some(cpu),
                reason: None,
                build: BUILD.into(),
            },
            None => failed("busy"),
        }
    }
}

static STATUS: AtomicUsize = AtomicUsize::new(0);
static STOP: AtomicBool = AtomicBool::new(false);
static STOP_EVENT: AtomicUsize = AtomicUsize::new(0);

fn report(state: SERVICE_STATUS_CURRENT_STATE) {
    let status = SERVICE_STATUS {
        dwServiceType: SERVICE_WIN32_OWN_PROCESS,
        dwCurrentState: state,
        dwControlsAccepted: if state == SERVICE_RUNNING {
            SERVICE_ACCEPT_STOP | SERVICE_ACCEPT_SHUTDOWN
        } else {
            0
        },
        dwWaitHint: 3000,
        ..Default::default()
    };
    let handle = SERVICE_STATUS_HANDLE(STATUS.load(Ordering::SeqCst) as *mut c_void);
    let _ = unsafe { SetServiceStatus(handle, &status) };
}

unsafe extern "system" fn control(code: u32, _: u32, _: *mut c_void, _: *mut c_void) -> u32 {
    if code == SERVICE_CONTROL_STOP || code == SERVICE_CONTROL_SHUTDOWN {
        STOP.store(true, Ordering::SeqCst);
        report(SERVICE_STOP_PENDING);
        let ev = STOP_EVENT.load(Ordering::SeqCst);
        if ev != 0 {
            let _ = unsafe { SetEvent(HANDLE(ev as *mut c_void)) };
        }
    }
    0
}

fn wait_overlapped(
    pipe: HANDLE,
    io_event: HANDLE,
    stop_event: HANDLE,
    timeout_ms: u32,
    ov: &mut OVERLAPPED,
) -> Option<u32> {
    let handles = [io_event, stop_event];
    let res = unsafe { WaitForMultipleObjects(&handles, false, timeout_ms) };
    let mut transferred = 0u32;
    if res == WAIT_OBJECT_0 {
        unsafe { GetOverlappedResult(pipe, ov, &mut transferred, false) }
            .ok()
            .map(|()| transferred)
    } else {
        let _ = unsafe { CancelIoEx(pipe, Some(std::ptr::from_ref(ov))) };
        let _ = unsafe { GetOverlappedResult(pipe, ov, &mut transferred, true) };
        None
    }
}

fn serve(stop_event: HANDLE) {
    // Interactive users may read and write the pipe; SYSTEM owns it. Nobody else, and never over the network.
    let Some(sd) = SecDesc::from_sddl(w!("D:(A;;GRGW;;;IU)(A;;GA;;;SY)")) else {
        return;
    };
    let Ok(io_event) = (unsafe { CreateEventW(None, true, false, PCWSTR::null()) }) else {
        return;
    };
    let attrs = sd.attrs();
    let name = wide(PIPE);
    let mut sensor = Sensor::new();
    const IO_TIMEOUT_MS: u32 = 200;

    while !STOP.load(Ordering::SeqCst) {
        let pipe = unsafe {
            CreateNamedPipeW(
                PCWSTR(name.as_ptr()),
                PIPE_ACCESS_DUPLEX | FILE_FLAG_FIRST_PIPE_INSTANCE | FILE_FLAG_OVERLAPPED,
                PIPE_TYPE_MESSAGE | PIPE_READMODE_MESSAGE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS,
                1,
                512,
                512,
                0,
                Some(&attrs),
            )
        };
        if pipe.is_invalid() {
            std::thread::sleep(Duration::from_secs(1));
            continue;
        }
        let _ = unsafe { ResetEvent(io_event) };
        let mut ov = OVERLAPPED {
            hEvent: io_event,
            ..Default::default()
        };
        let connected = match unsafe { ConnectNamedPipe(pipe, Some(&mut ov)) } {
            Ok(()) => true,
            Err(_) => match unsafe { GetLastError() } {
                ERROR_PIPE_CONNECTED => true,
                ERROR_IO_PENDING => wait_overlapped(pipe, io_event, stop_event, INFINITE, &mut ov).is_some(),
                _ => false,
            },
        };
        if connected && !STOP.load(Ordering::SeqCst) {
            let _ = unsafe { ResetEvent(io_event) };
            let mut ov = OVERLAPPED {
                hEvent: io_event,
                ..Default::default()
            };
            let mut req = [0u8; 1];
            let got = match unsafe { ReadFile(pipe, Some(&mut req), None, Some(&mut ov)) } {
                Ok(()) => {
                    let mut n = 0u32;
                    unsafe { GetOverlappedResult(pipe, &ov, &mut n, false) }
                        .ok()
                        .map(|()| n)
                }
                Err(_) if unsafe { GetLastError() } == ERROR_IO_PENDING => {
                    wait_overlapped(pipe, io_event, stop_event, IO_TIMEOUT_MS, &mut ov)
                }
                Err(_) => None,
            };
            if got == Some(1) && req[0] == ASK && !STOP.load(Ordering::SeqCst) {
                let reply = serde_json::to_vec(&sensor.read()).unwrap_or_default();
                let _ = unsafe { ResetEvent(io_event) };
                let mut ov = OVERLAPPED {
                    hEvent: io_event,
                    ..Default::default()
                };
                let wrote = match unsafe { WriteFile(pipe, Some(&reply), None, Some(&mut ov)) } {
                    Ok(()) => true,
                    Err(_) if unsafe { GetLastError() } == ERROR_IO_PENDING => {
                        wait_overlapped(pipe, io_event, stop_event, IO_TIMEOUT_MS, &mut ov).is_some()
                    }
                    Err(_) => false,
                };
                if wrote {
                    let _ = unsafe { FlushFileBuffers(pipe) };
                }
            }
        }
        let _ = unsafe { DisconnectNamedPipe(pipe) };
        let _ = unsafe { CloseHandle(pipe) };
    }
    let _ = unsafe { CloseHandle(io_event) };
}

unsafe extern "system" fn service_main(_: u32, _: *mut PWSTR) {
    let name = wide(SERVICE);
    let Ok(handle) = (unsafe { RegisterServiceCtrlHandlerExW(PCWSTR(name.as_ptr()), Some(control), None) }) else {
        return;
    };
    STATUS.store(handle.0 as usize, Ordering::SeqCst);
    let Ok(stop_event) = (unsafe { CreateEventW(None, true, false, PCWSTR::null()) }) else {
        report(SERVICE_STOPPED);
        return;
    };
    STOP_EVENT.store(stop_event.0 as usize, Ordering::SeqCst);
    report(SERVICE_RUNNING);
    serve(stop_event);
    STOP_EVENT.store(0, Ordering::SeqCst);
    let _ = unsafe { CloseHandle(stop_event) };
    report(SERVICE_STOPPED);
}

/// Entry point when the service control manager starts the binary.
pub fn run() -> i32 {
    let mut name = wide(SERVICE);
    let table = [
        SERVICE_TABLE_ENTRYW {
            lpServiceName: PWSTR(name.as_mut_ptr()),
            lpServiceProc: Some(service_main),
        },
        SERVICE_TABLE_ENTRYW::default(),
    ];
    match unsafe { StartServiceCtrlDispatcherW(table.as_ptr()) } {
        Ok(()) => OK,
        Err(_) => SERVICE_FAILED,
    }
}
