#[tauri::command]
pub fn locate() -> Option<(f64, f64)> {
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
