use super::{Cpu, Drive, Gpu, Memory, deci_celsius, engine_max, id_for, luid_from_instance, parse_smbios_memory};
use std::ffi::c_void;
use windows::Wdk::Graphics::Direct3D::{
    D3DKMT_ADAPTER_PERFDATA, D3DKMT_CLOSEADAPTER, D3DKMT_NODE_PERFDATA, D3DKMT_OPENADAPTERFROMLUID,
    D3DKMT_QUERYADAPTERINFO, D3DKMTCloseAdapter, D3DKMTOpenAdapterFromLuid, D3DKMTQueryAdapterInfo,
    KMTQAITYPE_ADAPTERPERFDATA, KMTQAITYPE_NODEPERFDATA,
};
use windows::Win32::Foundation::{CloseHandle, HMODULE, LUID};
use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE, IDXGIFactory1};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_SHARE_READ, FILE_SHARE_WRITE, GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDrives,
    GetVolumeInformationW, OPEN_EXISTING,
};
use windows::Win32::System::IO::DeviceIoControl;
use windows::Win32::System::Ioctl::{
    DEVICE_SEEK_PENALTY_DESCRIPTOR, IOCTL_STORAGE_QUERY_PROPERTY, PropertyStandardQuery, STORAGE_PROPERTY_QUERY,
    StorageDeviceSeekPenaltyProperty,
};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows::Win32::System::Performance::{
    PDH_FMT_COUNTERVALUE_ITEM_W, PDH_FMT_DOUBLE, PDH_HCOUNTER, PDH_HQUERY, PDH_MORE_DATA, PdhAddEnglishCounterW,
    PdhCloseQuery, PdhCollectQueryData, PdhGetFormattedCounterArrayW, PdhOpenQueryW,
};
use windows::Win32::System::ProcessStatus::{GetPerformanceInfo, PERFORMANCE_INFORMATION};
use windows::Win32::System::Registry::{HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ, RegGetValueW};
use windows::Win32::System::SystemInformation::{
    FIRMWARE_TABLE_PROVIDER, GetLogicalProcessorInformationEx, GetSystemFirmwareTable, GlobalMemoryStatusEx,
    MEMORYSTATUSEX, RelationProcessorCore, SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX,
};
use windows::core::{GUID, PCWSTR, w};

type Sym = unsafe extern "system" fn() -> isize;
const GB: f64 = 1_073_741_824.0;
const NVIDIA: u32 = 0x10DE;

use crate::wide;

fn from_wide(buf: &[u16]) -> String {
    String::from_utf16_lossy(&buf[..buf.iter().position(|&c| c == 0).unwrap_or(buf.len())])
}

struct Query {
    handle: PDH_HQUERY,
}

impl Query {
    fn open() -> Option<Self> {
        let mut handle = PDH_HQUERY::default();
        (unsafe { PdhOpenQueryW(PCWSTR::null(), 0, &mut handle) } == 0).then_some(Self { handle })
    }

    fn add(&self, path: &str) -> Option<PDH_HCOUNTER> {
        let mut counter = PDH_HCOUNTER::default();
        let wide = wide(path);
        (unsafe { PdhAddEnglishCounterW(self.handle, PCWSTR(wide.as_ptr()), 0, &mut counter) } == 0).then_some(counter)
    }

    fn collect(&self) {
        unsafe { PdhCollectQueryData(self.handle) };
    }

    fn array(counter: PDH_HCOUNTER) -> Vec<(String, f64)> {
        let (mut size, mut count) = (0u32, 0u32);
        let status = unsafe { PdhGetFormattedCounterArrayW(counter, PDH_FMT_DOUBLE, &mut size, &mut count, None) };
        if status != PDH_MORE_DATA || size == 0 {
            return Vec::new();
        }
        let mut buf = vec![0u64; (size as usize + 16).div_ceil(8)];
        let items = buf.as_mut_ptr() as *mut PDH_FMT_COUNTERVALUE_ITEM_W;
        let status =
            unsafe { PdhGetFormattedCounterArrayW(counter, PDH_FMT_DOUBLE, &mut size, &mut count, Some(items)) };
        if status != 0 {
            return Vec::new();
        }
        (0..count as usize)
            .filter_map(|i| {
                let item = unsafe { &*items.add(i) };
                (item.FmtValue.CStatus == 0).then(|| {
                    let name = unsafe { item.szName.to_string() }.unwrap_or_default();
                    (name, unsafe { item.FmtValue.Anonymous.doubleValue })
                })
            })
            .collect()
    }
}

impl Drop for Query {
    fn drop(&mut self) {
        unsafe { PdhCloseQuery(self.handle) };
    }
}

struct Gpuinfo {
    name: String,
    luid: LUID,
    vram_total: f64,
    vendor: u32,
}

struct Nvml {
    power: unsafe extern "C" fn(*mut c_void, *mut u32) -> i32,
    device: *mut c_void,
    tmax: Option<f64>,
}

// NVML is read from the Wisp process only, on the sampler thread.
unsafe impl Send for Nvml {}

impl Nvml {
    fn load() -> Option<Self> {
        unsafe {
            let lib = LoadLibraryW(w!("nvml.dll")).ok()?;
            let sym = |name: &[u8]| GetProcAddress(lib, windows::core::PCSTR(name.as_ptr()));
            let init: unsafe extern "C" fn() -> i32 = std::mem::transmute(sym(b"nvmlInit_v2\0")?);
            let by_index: unsafe extern "C" fn(u32, *mut *mut c_void) -> i32 =
                std::mem::transmute(sym(b"nvmlDeviceGetHandleByIndex_v2\0")?);
            let power = std::mem::transmute::<Sym, unsafe extern "C" fn(*mut c_void, *mut u32) -> i32>(sym(
                b"nvmlDeviceGetPowerUsage\0",
            )?);
            let threshold = std::mem::transmute::<Sym, unsafe extern "C" fn(*mut c_void, u32, *mut u32) -> i32>(sym(
                b"nvmlDeviceGetTemperatureThreshold\0",
            )?);
            let mut device = std::ptr::null_mut();
            // shortcut: reads NVIDIA device 0, not matched by PCI bus, upgrade when a hybrid laptop reports the wrong card
            (init() == 0 && by_index(0, &mut device) == 0).then(|| Self {
                power,
                device,
                // The slowdown threshold is fixed for a card, so it is read once.
                tmax: {
                    let mut t = 0u32;
                    (threshold(device, 3, &mut t) == 0 && t > 0).then_some(t as f64)
                },
            })
        }
    }

    fn watts(&self) -> Option<f64> {
        let mut mw = 0u32;
        (unsafe { (self.power)(self.device, &mut mw) } == 0).then(|| mw as f64 / 1000.0)
    }
}

fn pick_gpu() -> Option<Gpuinfo> {
    let factory: IDXGIFactory1 = unsafe { CreateDXGIFactory1() }.ok()?;
    let mut best: Option<Gpuinfo> = None;
    for i in 0.. {
        let Ok(adapter) = (unsafe { factory.EnumAdapters1(i) }) else {
            break;
        };
        let Ok(desc) = (unsafe { adapter.GetDesc1() }) else {
            continue;
        };
        if desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 {
            continue;
        }
        let vram = desc.DedicatedVideoMemory as f64;
        if best.as_ref().is_none_or(|b| vram > b.vram_total) {
            best = Some(Gpuinfo {
                name: from_wide(&desc.Description),
                luid: desc.AdapterLuid,
                vram_total: vram,
                vendor: desc.VendorId,
            });
        }
    }
    best
}

fn kmt_open(luid: LUID) -> Option<u32> {
    let mut open = D3DKMT_OPENADAPTERFROMLUID {
        AdapterLuid: luid,
        ..Default::default()
    };
    (unsafe { D3DKMTOpenAdapterFromLuid(&mut open) }.0 == 0).then_some(open.hAdapter)
}

/// `None` means the handle no longer answers and should be reopened.
fn kmt_perf(adapter: u32) -> Option<(Option<f64>, Option<f64>, f64)> {
    let mut perf = D3DKMT_ADAPTER_PERFDATA::default();
    let mut query = D3DKMT_QUERYADAPTERINFO {
        hAdapter: adapter,
        Type: KMTQAITYPE_ADAPTERPERFDATA,
        pPrivateDriverData: &mut perf as *mut _ as *mut c_void,
        PrivateDriverDataSize: size_of::<D3DKMT_ADAPTER_PERFDATA>() as u32,
    };
    let ok = unsafe { D3DKMTQueryAdapterInfo(&mut query) }.0 == 0;
    let (temp, power) = if ok {
        (deci_celsius(perf.Temperature), deci_celsius(perf.Power))
    } else {
        (None, None)
    };
    let mut node = D3DKMT_NODE_PERFDATA::default();
    let mut query = D3DKMT_QUERYADAPTERINFO {
        hAdapter: adapter,
        Type: KMTQAITYPE_NODEPERFDATA,
        pPrivateDriverData: &mut node as *mut _ as *mut c_void,
        PrivateDriverDataSize: size_of::<D3DKMT_NODE_PERFDATA>() as u32,
    };
    let node_ok = unsafe { D3DKMTQueryAdapterInfo(&mut query) }.0 == 0;
    if !ok && !node_ok {
        return None;
    }
    let ghz = if node_ok { node.Frequency as f64 / 1e9 } else { 0.0 };
    Some((temp, power, ghz))
}

fn kmt_sample(handle: &mut Option<u32>, luid: LUID) -> (Option<f64>, Option<f64>, f64) {
    let Some(adapter) = handle.or_else(|| kmt_open(luid)) else {
        return (None, None, 0.0);
    };
    *handle = Some(adapter);
    kmt_perf(adapter).unwrap_or_else(|| {
        let _ = unsafe { D3DKMTCloseAdapter(&D3DKMT_CLOSEADAPTER { hAdapter: adapter }) };
        *handle = None;
        (None, None, 0.0)
    })
}

fn registry_string(sub: &str, value: &str) -> Option<String> {
    let (sub, value) = (wide(sub), wide(value));
    let mut buf = [0u16; 256];
    let mut bytes = size_of_val(&buf) as u32;
    let err = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            PCWSTR(sub.as_ptr()),
            PCWSTR(value.as_ptr()),
            RRF_RT_REG_SZ,
            None,
            Some(buf.as_mut_ptr() as *mut c_void),
            Some(&mut bytes),
        )
    };
    (err.0 == 0).then(|| from_wide(&buf).trim().to_string())
}

fn physical_cores() -> u32 {
    let mut len = 0u32;
    let _ = unsafe { GetLogicalProcessorInformationEx(RelationProcessorCore, None, &mut len) };
    let mut buf = vec![0u64; (len as usize).div_ceil(8)];
    let first = buf.as_mut_ptr() as *mut SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX;
    if len == 0 || unsafe { GetLogicalProcessorInformationEx(RelationProcessorCore, Some(first), &mut len) }.is_err() {
        return 0;
    }
    let bytes = buf.as_ptr() as *const u8;
    let (mut at, mut cores) = (0usize, 0);
    while at + size_of::<SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX>() <= len as usize {
        let rec = unsafe { &*(bytes.add(at) as *const SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX) };
        let step = rec.Size as usize;
        if step == 0 || at + step > len as usize {
            break;
        }
        cores += 1;
        at += step;
    }
    cores
}

fn smbios() -> super::Dimms {
    let provider = FIRMWARE_TABLE_PROVIDER(u32::from_be_bytes(*b"RSMB"));
    let len = unsafe { GetSystemFirmwareTable(provider, 0, None) };
    if len <= 8 {
        return super::Dimms::default();
    }
    let mut buf = vec![0u8; len as usize];
    if unsafe { GetSystemFirmwareTable(provider, 0, Some(&mut buf)) } == 0 {
        return super::Dimms::default();
    }
    parse_smbios_memory(&buf[8..])
}

fn seek_penalty(letter: char) -> Option<&'static str> {
    let path = wide(&format!("\\\\.\\{letter}:"));
    let handle = unsafe {
        CreateFileW(
            PCWSTR(path.as_ptr()),
            0,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            None,
            OPEN_EXISTING,
            Default::default(),
            None,
        )
    }
    .ok()?;
    let query = STORAGE_PROPERTY_QUERY {
        PropertyId: StorageDeviceSeekPenaltyProperty,
        QueryType: PropertyStandardQuery,
        ..Default::default()
    };
    let mut out = DEVICE_SEEK_PENALTY_DESCRIPTOR::default();
    let mut returned = 0u32;
    let ok = unsafe {
        DeviceIoControl(
            handle,
            IOCTL_STORAGE_QUERY_PROPERTY,
            Some(&query as *const _ as *const c_void),
            size_of::<STORAGE_PROPERTY_QUERY>() as u32,
            Some(&mut out as *mut _ as *mut c_void),
            size_of::<DEVICE_SEEK_PENALTY_DESCRIPTOR>() as u32,
            Some(&mut returned),
            None,
        )
    }
    .is_ok();
    let _ = unsafe { CloseHandle(handle) };
    ok.then_some(if out.IncursSeekPenalty { "HDD" } else { "SSD" })
}

pub struct Collector {
    cpu_name: String,
    cores: u32,
    mem: Memory,
    gpu: Option<Gpuinfo>,
    nvml: Option<Nvml>,
    kmt: Option<u32>,
    cpu_q: Option<(Query, PDH_HCOUNTER, PDH_HCOUNTER, PDH_HCOUNTER)>,
    gpu_q: Option<(Query, PDH_HCOUNTER, PDH_HCOUNTER)>,
    gpu_age: u32,
    last_gpu_load: f64,
    last_vram_used: f64,
    kinds: std::collections::HashMap<char, Option<&'static str>>,
}

impl Drop for Collector {
    fn drop(&mut self) {
        if let Some(adapter) = self.kmt.take() {
            let _ = unsafe { D3DKMTCloseAdapter(&D3DKMT_CLOSEADAPTER { hAdapter: adapter }) };
        }
    }
}

impl Collector {
    pub fn new() -> Self {
        let gpu = pick_gpu();
        let nvml = gpu.as_ref().filter(|g| g.vendor == NVIDIA).and_then(|_| Nvml::load());
        let dimms = smbios();
        let cpu_q = Query::open().and_then(|q| {
            let util = q.add("\\Processor Information(*)\\% Processor Utility")?;
            let freq = q.add("\\Processor Information(_Total)\\Processor Frequency")?;
            let perf = q.add("\\Processor Information(_Total)\\% Processor Performance")?;
            q.collect();
            Some((q, util, freq, perf))
        });
        Self {
            cpu_name: registry_string(
                "HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0",
                "ProcessorNameString",
            )
            .unwrap_or_else(|| "Processor".into()),
            cores: physical_cores(),
            mem: Memory {
                speed: dimms.speed.unwrap_or(0),
                slots: if dimms.slots > 0 {
                    format!("{} of {}", dimms.populated, dimms.slots)
                } else {
                    String::new()
                },
                ddr: dimms.ddr.unwrap_or("Memory").into(),
                ..Memory::default()
            },
            gpu,
            nvml,
            kmt: None,
            cpu_q,
            gpu_q: None,
            gpu_age: 0,
            last_gpu_load: 0.0,
            last_vram_used: 0.0,
            kinds: Default::default(),
        }
    }

    // GPU engine instances come and go, so the wildcard is re-expanded every 15 s.
    fn gpu_load(&mut self) -> (f64, f64) {
        let Some(info) = &self.gpu else { return (0.0, 0.0) };
        if self.gpu_q.is_none() || self.gpu_age >= 15 {
            self.gpu_age = 0;
            self.gpu_q = Query::open().and_then(|q| {
                let engines = q.add("\\GPU Engine(*)\\Utilization Percentage")?;
                let vram = q.add("\\GPU Adapter Memory(*)\\Dedicated Usage")?;
                q.collect();
                Some((q, engines, vram))
            });
            return (self.last_gpu_load, self.last_vram_used);
        }
        self.gpu_age += 1;
        let Some((q, engines, vram)) = &self.gpu_q else {
            return (0.0, 0.0);
        };
        q.collect();
        let mine = |name: &str| luid_from_instance(name) == Some((info.luid.HighPart as u32, info.luid.LowPart));
        let load: Vec<_> = Query::array(*engines).into_iter().filter(|(n, _)| mine(n)).collect();
        let used: f64 = Query::array(*vram)
            .into_iter()
            .filter(|(n, _)| mine(n))
            .map(|(_, v)| v)
            .sum();
        self.last_gpu_load = engine_max(&load);
        self.last_vram_used = used / GB;
        (self.last_gpu_load, self.last_vram_used)
    }

    pub fn sample(&mut self) -> (Cpu, Gpu, Memory) {
        let (mut load, mut threads, mut ghz) = (0.0, Vec::new(), 0.0);
        if let Some((q, util, freq, perf)) = &self.cpu_q {
            q.collect();
            for (name, v) in Query::array(*util) {
                let v = v.clamp(0.0, 100.0);
                if name == "_Total" {
                    load = v;
                } else if !name.ends_with("_Total") {
                    threads.push((name, v));
                }
            }
            threads.sort_by_key(|(n, _)| {
                let mut p = n.split(',').map(|x| x.parse::<u32>().unwrap_or(0));
                (p.next(), p.next())
            });
            let first = |c: PDH_HCOUNTER| Query::array(c).first().map_or(0.0, |(_, v)| *v);
            ghz = first(*freq) * first(*perf) / 100.0 / 1000.0;
        }
        let cpu = Cpu {
            name: self.cpu_name.clone(),
            load: load.round(),
            temp: None,
            tmax: None,
            ghz,
            cores: self.cores,
            threads: threads.into_iter().map(|(_, v)| v.round()).collect(),
        };

        let (gpu_load, vram_used) = self.gpu_load();
        let gpu = self.gpu.as_ref().map(|info| {
            let (temp, limit_pct, ghz) = kmt_sample(&mut self.kmt, info.luid);
            Gpu {
                name: info.name.clone(),
                load: gpu_load.round(),
                temp,
                tmax: self.nvml.as_ref().and_then(|n| n.tmax),
                ghz,
                vram: [
                    (vram_used * 10.0).round() / 10.0,
                    (info.vram_total / GB * 10.0).round() / 10.0,
                ],
                watts: self.nvml.as_ref().and_then(Nvml::watts).map(f64::round),
                limit_pct: limit_pct.map(f64::round),
            }
        });

        let mut mem = self.mem.clone();
        let mut status = MEMORYSTATUSEX {
            dwLength: size_of::<MEMORYSTATUSEX>() as u32,
            ..Default::default()
        };
        if unsafe { GlobalMemoryStatusEx(&mut status) }.is_ok() {
            let total = status.ullTotalPhys as f64 / GB;
            let used = total - status.ullAvailPhys as f64 / GB;
            let mut info = PERFORMANCE_INFORMATION::default();
            let cached =
                if unsafe { GetPerformanceInfo(&mut info, size_of::<PERFORMANCE_INFORMATION>() as u32) }.is_ok() {
                    info.SystemCache as f64 * info.PageSize as f64 / GB
                } else {
                    0.0
                };
            mem.total_gb = (total * 10.0).round() / 10.0;
            mem.used_gb = (used * 10.0).round() / 10.0;
            mem.cached_gb = (cached.min(total - used).max(0.0) * 10.0).round() / 10.0;
        }
        (cpu, gpu.unwrap_or_default(), mem)
    }

    pub fn drives(&mut self) -> Vec<Drive> {
        let mask = unsafe { GetLogicalDrives() };
        let mut out = Vec::new();
        for i in 0..26u32 {
            if mask & (1 << i) == 0 {
                continue;
            }
            let letter = (b'A' + i as u8) as char;
            let root = wide(&format!("{letter}:\\"));
            // DRIVE_FIXED
            if unsafe { GetDriveTypeW(PCWSTR(root.as_ptr())) } != 3 {
                continue;
            }
            let (mut free, mut total) = (0u64, 0u64);
            if unsafe { GetDiskFreeSpaceExW(PCWSTR(root.as_ptr()), Some(&mut free), Some(&mut total), None) }.is_err() {
                continue;
            }
            let mut label = [0u16; 261];
            let _ = unsafe { GetVolumeInformationW(PCWSTR(root.as_ptr()), Some(&mut label), None, None, None, None) };
            let name = from_wide(&label);
            let kind = *self.kinds.entry(letter).or_insert_with(|| seek_penalty(letter));
            out.push(Drive {
                letter: letter.to_string(),
                name: if name.is_empty() { "Local Disk".into() } else { name },
                kind,
                used_gb: ((total - free) as f64 / GB).round(),
                total_gb: (total as f64 / GB).round(),
            });
        }
        out
    }
}

type PowerGet = unsafe extern "system" fn(*mut GUID) -> u32;
type PowerSet = unsafe extern "system" fn(GUID) -> u32;

struct PowrProf {
    get: PowerGet,
    set: PowerSet,
}

fn powrprof() -> Option<&'static PowrProf> {
    static LIB: std::sync::OnceLock<Option<PowrProf>> = std::sync::OnceLock::new();
    LIB.get_or_init(|| unsafe {
        let lib: HMODULE = LoadLibraryW(w!("powrprof.dll")).ok()?;
        let sym = |name: &[u8]| GetProcAddress(lib, windows::core::PCSTR(name.as_ptr()));
        Some(PowrProf {
            get: std::mem::transmute::<Sym, PowerGet>(sym(b"PowerGetEffectiveOverlayScheme\0")?),
            set: std::mem::transmute::<Sym, PowerSet>(sym(b"PowerSetActiveOverlayScheme\0")?),
        })
    })
    .as_ref()
}

pub fn power_mode() -> Option<&'static str> {
    let get = powrprof()?.get;
    let mut guid = GUID::zeroed();
    (unsafe { get(&mut guid) } == 0).then_some(())?;
    id_for(&format!("{guid:?}"))
}

pub fn set_power_mode(guid: &str) -> Result<(), String> {
    let set = powrprof().ok_or("power settings are unavailable")?.set;
    let parsed = GUID::try_from(guid).map_err(|e| e.to_string())?;
    match unsafe { set(parsed) } {
        0 => Ok(()),
        _ => Err("Windows would not change the power mode".into()),
    }
}
