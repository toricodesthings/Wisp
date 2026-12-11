use std::time::{Duration, Instant};
use wisp_lib::speedtest::{Meter, PLAN_DOWN, PLAN_UP, jitter, median, percentile90};

#[test]
fn meter_reads_the_last_second_at_most_every_100ms() {
    let t = Instant::now();
    let ms = |n: u64| t + Duration::from_millis(n);
    let mut m = Meter::default();
    assert_eq!(m.sample(ms(0), 0), None);
    assert_eq!(m.sample(ms(50), 1_000_000), None);
    // 1.25 MB in 100 ms = 100 Mb/s
    assert_eq!(m.sample(ms(100), 1_250_000).map(f64::round), Some(100.0));
    // A retried request restarts its byte count; the reading never underflows.
    assert_eq!(m.sample(ms(200), 0), Some(0.0));
}

#[test]
fn speed_stats_and_plan() {
    assert_eq!(median(&[3.0, 1.0, 2.0]), 2.0);
    assert_eq!(median(&[1.0, 2.0, 3.0, 4.0]), 2.5);
    assert_eq!(jitter(&[10.0, 12.0, 11.0]), 1.5);
    assert_eq!(percentile90(&[1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0]), 9.0);
    let total: u64 = PLAN_DOWN.iter().chain(&PLAN_UP).sum();
    assert!((370_000_000..=420_000_000).contains(&total), "{total}");
}
