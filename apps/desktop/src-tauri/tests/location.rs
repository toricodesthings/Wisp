use std::time::{Duration, UNIX_EPOCH};
use wisp_lib::location::{CACHE_TTL, LocationCache, LocationStatus};

fn t0() -> std::time::SystemTime {
    UNIX_EPOCH + Duration::from_secs(1_000_000)
}

fn granted_cache() -> LocationCache {
    let mut cache = LocationCache::default();
    assert_eq!(cache.cached(t0()), None);
    assert!(cache.record(LocationStatus::Granted, Some((43.65, -79.38)), t0()));
    cache
}

#[test]
fn location_cache_reuses_coords_until_ttl() {
    let cache = granted_cache();
    assert_eq!(cache.cached(t0() + Duration::from_secs(3600)), Some((43.65, -79.38)));
    assert_eq!(cache.cached(t0() - Duration::from_secs(1)), None);
    assert_eq!(cache.cached(t0() + CACHE_TTL), None);
}

#[test]
fn location_cache_logs_only_on_status_change() {
    let mut cache = granted_cache();
    let t1 = t0() + CACHE_TTL;
    assert!(!cache.record(LocationStatus::Granted, Some((43.66, -79.39)), t1));
    assert_eq!(cache.cached(t1 + Duration::from_secs(60)), Some((43.66, -79.39)));
    let after = |secs| t1 + Duration::from_secs(secs);
    assert!(cache.record(LocationStatus::Denied, None, after(120)));
    assert_eq!(cache.cached(after(120)), None);
    assert!(!cache.record(LocationStatus::Denied, None, after(180)));
    assert!(cache.record(LocationStatus::Granted, Some((43.66, -79.39)), after(240)));
}
