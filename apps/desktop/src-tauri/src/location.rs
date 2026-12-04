use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime};

pub const CACHE_TTL: Duration = Duration::from_secs(6 * 3600);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LocationStatus {
    Granted,
    Denied,
    Unavailable,
}

#[derive(Default)]
pub struct LocationCache {
    coords: Option<((f64, f64), SystemTime)>,
    last_status: Option<LocationStatus>,
}

impl LocationCache {
    pub fn cached(&self, now: SystemTime) -> Option<(f64, f64)> {
        let (coords, at) = self.coords?;
        let age = now.duration_since(at).ok()?;
        (age < CACHE_TTL).then_some(coords)
    }

    pub fn record(&mut self, status: LocationStatus, coords: Option<(f64, f64)>, now: SystemTime) -> bool {
        if status == LocationStatus::Denied {
            self.coords = None;
        } else if let Some(c) = coords {
            self.coords = Some((c, now));
        }
        let changed = self.last_status != Some(status);
        self.last_status = Some(status);
        changed
    }
}

static CACHE: OnceLock<Mutex<LocationCache>> = OnceLock::new();

fn cache() -> &'static Mutex<LocationCache> {
    CACHE.get_or_init(|| Mutex::new(LocationCache::default()))
}

#[tauri::command]
pub async fn locate() -> Option<(f64, f64)> {
    if let Some(coords) = cache()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .cached(SystemTime::now())
    {
        return Some(coords);
    }
    let (status, coords, ms) = tauri::async_runtime::spawn_blocking(locate_blocking).await.ok()?;
    let changed = cache()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .record(status, coords, SystemTime::now());
    if changed {
        log_status(status, ms);
    }
    coords
}

fn log_status(status: LocationStatus, ms: u64) {
    match status {
        LocationStatus::Granted => crate::logging::service_event(
            "location",
            "windows-geolocation",
            "geolocation granted",
            Some("granted"),
            Some(ms),
            false,
        ),
        LocationStatus::Denied => crate::logging::service_event(
            "location",
            "windows-geolocation",
            "geolocation denied",
            Some("denied"),
            Some(ms),
            true,
        ),
        LocationStatus::Unavailable => crate::logging::service_event(
            "location",
            "windows-geolocation",
            "geolocation unavailable",
            Some("unavailable"),
            Some(ms),
            cfg!(windows),
        ),
    }
}

fn locate_blocking() -> (LocationStatus, Option<(f64, f64)>, u64) {
    let started = std::time::Instant::now();
    #[cfg(windows)]
    {
        use windows::Devices::Geolocation::{GeolocationAccessStatus, Geolocator, PositionAccuracy};
        let Some(access) = Geolocator::RequestAccessAsync().ok().and_then(|op| op.join().ok()) else {
            return (LocationStatus::Unavailable, None, started.elapsed().as_millis() as u64);
        };
        if access != GeolocationAccessStatus::Allowed {
            return (LocationStatus::Denied, None, started.elapsed().as_millis() as u64);
        }
        let result = (|| {
            let locator = Geolocator::new().ok()?;
            let _ = locator.SetDesiredAccuracy(PositionAccuracy::Default);
            let pos = locator.GetGeopositionAsync().ok()?.join().ok()?;
            let coord = pos.Coordinate().ok()?.Point().ok()?.Position().ok()?;
            Some((coord.Latitude, coord.Longitude))
        })();
        let ms = started.elapsed().as_millis() as u64;
        let status = if result.is_some() {
            LocationStatus::Granted
        } else {
            LocationStatus::Unavailable
        };
        (status, result, ms)
    }
    #[cfg(not(windows))]
    {
        (LocationStatus::Unavailable, None, started.elapsed().as_millis() as u64)
    }
}
