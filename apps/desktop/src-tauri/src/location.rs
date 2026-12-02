#[tauri::command]
pub async fn locate() -> Option<(f64, f64)> {
    tauri::async_runtime::spawn_blocking(locate_blocking)
        .await
        .ok()
        .flatten()
}

fn locate_blocking() -> Option<(f64, f64)> {
    let started = std::time::Instant::now();
    #[cfg(windows)]
    {
        use windows::Devices::Geolocation::{GeolocationAccessStatus, Geolocator, PositionAccuracy};
        let Some(access) = Geolocator::RequestAccessAsync().ok().and_then(|op| op.join().ok()) else {
            crate::logging::service_event(
                "location",
                "windows-geolocation",
                "geolocation unavailable",
                Some("unavailable"),
                Some(started.elapsed().as_millis() as u64),
                true,
            );
            return None;
        };
        if access != GeolocationAccessStatus::Allowed {
            crate::logging::service_event(
                "location",
                "windows-geolocation",
                "geolocation denied",
                Some("denied"),
                Some(started.elapsed().as_millis() as u64),
                true,
            );
            return None;
        }
        let result = (|| {
            let locator = Geolocator::new().ok()?;
            let _ = locator.SetDesiredAccuracy(PositionAccuracy::Default);
            let pos = locator.GetGeopositionAsync().ok()?.join().ok()?;
            let coord = pos.Coordinate().ok()?.Point().ok()?.Position().ok()?;
            Some((coord.Latitude, coord.Longitude))
        })();
        let ms = started.elapsed().as_millis() as u64;
        if result.is_some() {
            crate::logging::service_event(
                "location",
                "windows-geolocation",
                "geolocation granted",
                Some("granted"),
                Some(ms),
                false,
            );
        } else {
            crate::logging::service_event(
                "location",
                "windows-geolocation",
                "geolocation unavailable",
                Some("unavailable"),
                Some(ms),
                true,
            );
        }
        result
    }
    #[cfg(not(windows))]
    {
        crate::logging::service_event(
            "location",
            "windows-geolocation",
            "geolocation unavailable",
            Some("unavailable"),
            Some(started.elapsed().as_millis() as u64),
            false,
        );
        None
    }
}
