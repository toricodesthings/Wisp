use wisp_lib::network::{bars_from, delta_rates, rate_mbps};

#[test]
fn network_rates_read_zero_after_a_counter_reset_or_zero_interval() {
    assert_eq!(rate_mbps(0, 125_000, 1.0), 1.0);
    assert_eq!(rate_mbps(u64::MAX - 124_998, 1, 1.0), 0.0);
    assert_eq!(rate_mbps(0, 1000, 0.0), 0.0);
    assert_eq!(rate_mbps(0, 1000, -1.0), 0.0);
}

#[test]
fn delta_rates_resets_on_missing_or_switched_interface() {
    assert_eq!(delta_rates(None, 5, 1_000_000, 500_000, 1.0), (0.0, 0.0));
    assert_eq!(
        delta_rates(Some((12, 50_000_000_000, 10_000_000_000)), 5, 1_000_000, 500_000, 1.0),
        (0.0, 0.0)
    );
    assert_eq!(
        delta_rates(Some((5, 1_000_000, 500_000)), 5, 1_125_000, 750_000, 1.0),
        (1.0, 2.0)
    );
}

#[test]
fn bars_from_maps_winrt_bars_onto_one_to_four_arcs() {
    assert_eq!((0..=5).map(bars_from).collect::<Vec<_>>(), [1, 1, 2, 3, 4, 4]);
    assert_eq!(bars_from(99), 4);
}
