use std::sync::Arc;
#[cfg(windows)]
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};

#[derive(Clone, Copy, Default, PartialEq, Debug, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Reach {
    Ms(u32),
    Reachable,
    #[default]
    None,
}

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Net {
    pub kind: &'static str,
    pub name: String,
    pub band: Option<String>,
    pub signal: Option<u8>,
    pub link_mbps: f64,
    pub router_ms: Option<u32>,
    pub internet: Reach,
    pub down_mbps: f64,
    pub up_mbps: f64,
}

/// Megabits per second between two byte counters; a counter that went backwards wraps.
pub fn rate_mbps(prev: u64, now: u64, secs: f64) -> f64 {
    if secs <= 0.0 {
        return 0.0;
    }
    now.wrapping_sub(prev) as f64 * 8.0 / 1e6 / secs
}

/// Rates for an interface sample; resets to zero when the active interface changes so counters never cross-subtract.
pub fn delta_rates(prev: Option<(u32, u64, u64)>, index: u32, rx: u64, tx: u64, secs: f64) -> (f64, f64) {
    match prev {
        Some((prev_index, prx, ptx)) if prev_index == index => (rate_mbps(prx, rx, secs), rate_mbps(ptx, tx, secs)),
        _ => (0.0, 0.0),
    }
}

/// WinRT signal bars (0-5) onto the four arcs Wisp draws; connected is never zero arcs.
pub fn bars_from(bars: u8) -> u8 {
    ((bars.min(5) as u32 * 4).div_ceil(5) as u8).max(1)
}

#[cfg(windows)]
struct Cache {
    router: Option<u32>,
    internet: Reach,
}

// Until the first ping answers, the internet is assumed up so the tab never flashes offline.
#[cfg(windows)]
impl Default for Cache {
    fn default() -> Self {
        Self {
            router: None,
            internet: Reach::Reachable,
        }
    }
}

#[derive(Default)]
pub struct Sampler {
    #[cfg(windows)]
    cache: Arc<Mutex<Cache>>,
    stop: Option<Arc<AtomicBool>>,
    #[cfg(windows)]
    prev: Option<(u32, std::time::Instant, u64, u64)>,
}

impl Drop for Sampler {
    fn drop(&mut self) {
        if let Some(stop) = self.stop.take() {
            stop.store(true, Ordering::Relaxed);
        }
    }
}

impl Sampler {
    /// Pings and Wi-Fi lookups run only while the Network tab is visible.
    pub fn detail(&mut self, on: bool) {
        if !on {
            if let Some(stop) = self.stop.take() {
                stop.store(true, Ordering::Relaxed);
            }
        } else if self.stop.is_none() {
            let stop = Arc::new(AtomicBool::new(false));
            self.stop = Some(stop.clone());
            #[cfg(windows)]
            {
                let cache = self.cache.clone();
                std::thread::spawn(move || {
                    win::init_thread();
                    let mut prev_up: Option<bool> = None;
                    while !stop.load(Ordering::Relaxed) {
                        let (router, internet) = win::reach();
                        let up = !matches!(internet, Reach::None);
                        if prev_up != Some(up) {
                            if prev_up.is_some() {
                                if up {
                                    crate::logging::service_event(
                                        "network",
                                        "icmp",
                                        "internet reachable",
                                        None,
                                        None,
                                        false,
                                    );
                                } else {
                                    tracing::warn!(scope = "network", service = "icmp", "internet unreachable");
                                }
                            }
                            prev_up = Some(up);
                        }
                        *cache.lock().unwrap_or_else(std::sync::PoisonError::into_inner) = Cache { router, internet };
                        for _ in 0..5 {
                            if stop.load(Ordering::Relaxed) {
                                return;
                            }
                            std::thread::sleep(std::time::Duration::from_secs(1));
                        }
                    }
                });
            }
        }
    }

    pub fn sample(&mut self) -> Net {
        #[cfg(windows)]
        {
            let mut net = win::interface(&mut self.prev);
            if self.stop.is_some() {
                win::profile(&mut net);
                let cache = self.cache.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
                net.router_ms = cache.router;
                net.internet = cache.internet;
            }
            net
        }
        #[cfg(not(windows))]
        Net {
            kind: "ethernet",
            name: "Not connected".into(),
            ..Net::default()
        }
    }
}

#[cfg(windows)]
mod win {
    use super::{Net, Reach, bars_from, delta_rates};
    use std::ffi::c_void;
    use std::time::Instant;
    use windows::Networking::Connectivity::{NetworkConnectivityLevel, NetworkInformation};
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::NetworkManagement::IpHelper::{
        GetBestInterfaceEx, GetBestRoute2, GetIfEntry2, ICMP_ECHO_REPLY, IcmpCloseHandle, IcmpCreateFile, IcmpSendEcho,
        MIB_IF_ROW2, MIB_IPFORWARD_ROW2,
    };
    use windows::Win32::Networking::WinSock::{AF_INET, IN_ADDR, IN_ADDR_0, SOCKADDR, SOCKADDR_IN, SOCKADDR_INET};
    use windows::Win32::System::WinRT::{RO_INIT_MULTITHREADED, RoInitialize};

    const IF_TYPE_IEEE80211: u32 = 71;
    const CLOUDFLARE: [u8; 4] = [1, 1, 1, 1];

    fn v4(octets: [u8; 4]) -> SOCKADDR_IN {
        SOCKADDR_IN {
            sin_family: AF_INET,
            sin_port: 0,
            sin_addr: IN_ADDR {
                S_un: IN_ADDR_0 {
                    S_addr: u32::from_ne_bytes(octets),
                },
            },
            sin_zero: [0; 8],
        }
    }

    fn best_interface() -> Option<u32> {
        let dest = v4(CLOUDFLARE);
        let mut index = 0u32;
        let err = unsafe { GetBestInterfaceEx(&dest as *const SOCKADDR_IN as *const SOCKADDR, &mut index) };
        (err == 0 && index != 0).then_some(index)
    }

    pub fn init_thread() {
        let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
    }

    pub fn interface(prev: &mut Option<(u32, Instant, u64, u64)>) -> Net {
        let offline = Net {
            kind: "ethernet",
            name: "Not connected".into(),
            ..Net::default()
        };
        let Some(index) = best_interface() else {
            *prev = None;
            return offline;
        };
        let mut row = MIB_IF_ROW2 {
            InterfaceIndex: index,
            ..Default::default()
        };
        if unsafe { GetIfEntry2(&mut row) }.is_err() {
            *prev = None;
            return offline;
        }
        let now = Instant::now();
        let (rx, tx) = (row.InOctets, row.OutOctets);
        let (down, up) = match *prev {
            Some((prev_index, at, prx, ptx)) => {
                let secs = now.duration_since(at).as_secs_f64();
                delta_rates(Some((prev_index, prx, ptx)), index, rx, tx, secs)
            }
            None => (0.0, 0.0),
        };
        *prev = Some((index, now, rx, tx));
        let wifi = row.Type == IF_TYPE_IEEE80211;
        Net {
            kind: if wifi { "wifi" } else { "ethernet" },
            name: if wifi { String::new() } else { "Ethernet".into() },
            link_mbps: row.ReceiveLinkSpeed as f64 / 1e6,
            down_mbps: down,
            up_mbps: up,
            ..Net::default()
        }
    }

    /// Wi-Fi profile name and signal; the profile name needs no location permission.
    pub fn profile(net: &mut Net) {
        let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
        let Ok(profile) = NetworkInformation::GetInternetConnectionProfile() else {
            return;
        };
        if net.kind == "wifi" {
            if let Ok(name) = profile.ProfileName() {
                net.name = name.to_string();
            }
            net.signal = profile.GetSignalBars().ok().and_then(|b| b.Value().ok()).map(bars_from);
        }
        if net.name.is_empty() {
            net.name = "Wi-Fi".into();
        }
    }

    fn ping(addr: [u8; 4]) -> Option<u32> {
        static ICMP_WARNED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
        let handle = match unsafe { IcmpCreateFile() } {
            Ok(h) => {
                ICMP_WARNED.store(false, std::sync::atomic::Ordering::Relaxed);
                h
            }
            Err(e) => {
                if !ICMP_WARNED.swap(true, std::sync::atomic::Ordering::Relaxed) {
                    tracing::warn!(scope = "network", service = "icmp", err = %e, "IcmpCreateFile failed");
                }
                return None;
            }
        };
        let mut reply = [0u8; 128];
        let found = unsafe {
            IcmpSendEcho(
                handle,
                u32::from_ne_bytes(addr),
                b"wisp".as_ptr() as *const c_void,
                4,
                None,
                reply.as_mut_ptr() as *mut c_void,
                reply.len() as u32,
                1000,
            )
        };
        let out = (found > 0).then(|| {
            let echo = unsafe { std::ptr::read_unaligned(reply.as_ptr() as *const ICMP_ECHO_REPLY) };
            (echo.Status == 0).then_some(echo.RoundTripTime.max(1))
        });
        let _ = unsafe { IcmpCloseHandle(HANDLE(handle.0)) };
        out.flatten()
    }

    fn gateway() -> Option<[u8; 4]> {
        let dest = SOCKADDR_INET { Ipv4: v4(CLOUDFLARE) };
        let mut route = MIB_IPFORWARD_ROW2::default();
        let mut source = SOCKADDR_INET::default();
        unsafe { GetBestRoute2(None, 0, None, &dest, 0, &mut route, &mut source) }
            .ok()
            .ok()?;
        let hop = unsafe { route.NextHop.Ipv4.sin_addr.S_un.S_addr }.to_ne_bytes();
        (hop != [0; 4]).then_some(hop)
    }

    pub fn reach() -> (Option<u32>, Reach) {
        let router = gateway().and_then(ping);
        let internet = match ping(CLOUDFLARE) {
            Some(ms) => Reach::Ms(ms),
            None => {
                let up = NetworkInformation::GetInternetConnectionProfile()
                    .and_then(|p| p.GetNetworkConnectivityLevel())
                    .is_ok_and(|l| l == NetworkConnectivityLevel::InternetAccess);
                if up { Reach::Reachable } else { Reach::None }
            }
        };
        (router, internet)
    }
}
