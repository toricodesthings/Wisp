#[tauri::command]
pub async fn locate() -> Option<(f64, f64)> {
    tauri::async_runtime::spawn_blocking(locate_blocking)
        .await
        .ok()
        .flatten()
}

fn locate_blocking() -> Option<(f64, f64)> {
    #[cfg(windows)]
    {
        use windows::Devices::Geolocation::{GeolocationAccessStatus, Geolocator, PositionAccuracy};
        let access = Geolocator::RequestAccessAsync().ok()?.join().ok()?;
        if access != GeolocationAccessStatus::Allowed {
            return None;
        }
        let locator = Geolocator::new().ok()?;
        let _ = locator.SetDesiredAccuracy(PositionAccuracy::Default);
        let pos = locator.GetGeopositionAsync().ok()?.join().ok()?;
        let coord = pos.Coordinate().ok()?.Point().ok()?.Position().ok()?;
        Some((coord.Latitude, coord.Longitude))
    }
    #[cfg(not(windows))]
    {
        None
    }
}
