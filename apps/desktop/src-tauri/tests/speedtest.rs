use std::time::{Duration, Instant};
use wisp_lib::speedtest::Meter;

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
