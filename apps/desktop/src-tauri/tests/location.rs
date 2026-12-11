use std::time::{Duration, UNIX_EPOCH};
use wisp_lib::location::{CACHE_TTL, LocationCache, LocationStatus};

#[test]
#[expect(clippy::cognitive_complexity)]
fn location_cache_reuses_coords_until_ttl_and_logs_only_on_status_change() {
    let mut cache = LocationCache::default();
    let t0 = UNIX_EPOCH + Duration::from_secs(1_000_000);

    assert_eq!(cache.cached(t0), None);
    assert!(cache.record(LocationStatus::Granted, Some((43.65, -79.38)), t0));

    assert_eq!(cache.cached(t0 + Duration::from_secs(3600)), Some((43.65, -79.38)));
    assert_eq!(cache.cached(t0 - Duration::from_secs(1)), None);
    assert_eq!(cache.cached(t0 + CACHE_TTL), None);

    // Repeating Granted after expiry updates coords without re-logging a transition.
    let t1 = t0 + CACHE_TTL;
    assert!(!cache.record(LocationStatus::Granted, Some((43.66, -79.39)), t1));
    assert_eq!(cache.cached(t1 + Duration::from_secs(60)), Some((43.66, -79.39)));

    // Revoking permission clears cached coordinates and logs once.
    let t2 = t1 + Duration::from_secs(120);
    assert!(cache.record(LocationStatus::Denied, None, t2));
    assert_eq!(cache.cached(t2), None);
    assert!(!cache.record(LocationStatus::Denied, None, t2 + Duration::from_secs(60)));

    // Recovering from Denied logs Granted again.
    assert!(cache.record(
        LocationStatus::Granted,
        Some((43.66, -79.39)),
        t2 + Duration::from_secs(120)
    ));
}
