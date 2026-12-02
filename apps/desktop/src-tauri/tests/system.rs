use wisp_lib::network::{bars_from, delta_rates, rate_mbps};
use wisp_lib::speedtest::{PLAN_DOWN, PLAN_UP, jitter, median, percentile90};
use wisp_lib::system::{
    deci_celsius, engine_max, guid_for, id_for, luid_from_instance, parse_smbios_memory, valid_drive_letter,
};

fn dimm(size: u16, kind: u8, speed: u16, configured: u16) -> Vec<u8> {
    let mut rec = vec![0u8; 0x22];
    rec[0] = 17;
    rec[1] = 0x22;
    rec[0x0C..0x0E].copy_from_slice(&size.to_le_bytes());
    rec[0x12] = kind;
    rec[0x15..0x17].copy_from_slice(&speed.to_le_bytes());
    rec[0x20..0x22].copy_from_slice(&configured.to_le_bytes());
    rec.extend([0, 0]);
    rec
}

#[test]
fn smbios_counts_populated_slots_and_prefers_configured_speed() {
    let mut table = [
        dimm(16384, 0x22, 6400, 6000),
        dimm(0, 0, 0, 0),
        dimm(16384, 0x22, 6400, 0),
    ]
    .concat();
    table.extend([127, 4, 0, 0, 0, 0]);
    let d = parse_smbios_memory(&table);
    assert_eq!((d.populated, d.slots, d.ddr), (2, 3, Some("DDR5")));
    assert_eq!(d.speed, Some(6400));
    assert_eq!(parse_smbios_memory(&[]).slots, 0);
}

#[test]
fn luid_parses_from_gpu_instances() {
    assert_eq!(
        luid_from_instance("pid_4812_luid_0x00000000_0x0000D1A2_phys_0_eng_0_engtype_3D"),
        Some((0, 0xD1A2))
    );
    assert_eq!(
        luid_from_instance("luid_0x00000000_0x0000D1A2_phys_0"),
        Some((0, 0xD1A2))
    );
    assert_eq!(luid_from_instance("pid_12_phys_0"), None);
}

#[test]
fn engine_max_sums_each_type_then_takes_the_busiest() {
    let e = |n: &str, v: f64| (format!("luid_0x0_0x1_phys_0_eng_0_engtype_{n}"), v);
    assert_eq!(engine_max(&[e("3D", 30.0), e("3D", 25.0), e("Copy", 40.0)]), 55.0);
    assert_eq!(engine_max(&[e("3D", 80.0), e("3D", 80.0)]), 100.0);
    assert_eq!(engine_max(&[]), 0.0);
}

#[test]
fn temperature_zero_means_no_reading() {
    assert_eq!(deci_celsius(0), None);
    assert_eq!(deci_celsius(473), Some(47.3));
}

#[test]
fn power_guids_round_trip_and_drive_letters_are_strict() {
    for id in ["efficiency", "balanced", "performance"] {
        assert_eq!(id_for(guid_for(id).unwrap()), Some(id));
    }
    assert_eq!(guid_for("turbo"), None);
    assert_eq!(valid_drive_letter("C"), Some('C'));
    assert_eq!(valid_drive_letter("C:\\..\\"), None);
    assert_eq!(valid_drive_letter("c"), None);
}

#[test]
fn network_rates_survive_a_counter_wrap_and_a_zero_interval() {
    assert_eq!(rate_mbps(0, 125_000, 1.0), 1.0);
    assert_eq!(rate_mbps(u64::MAX - 124_998, 1, 1.0), 1.0);
    assert_eq!(rate_mbps(0, 1000, 0.0), 0.0);
    assert_eq!(
        delta_rates(Some((12, 50_000_000_000, 10_000_000_000)), 5, 1_000_000, 500_000, 1.0),
        (0.0, 0.0)
    );
    assert_eq!(
        delta_rates(Some((5, 1_000_000, 500_000)), 5, 1_125_000, 750_000, 1.0),
        (1.0, 2.0)
    );
    assert_eq!(
        delta_rates(Some((12, 50_000_000_000, 10_000_000_000)), 5, 1_000_000, 500_000, 1.0),
        (0.0, 0.0)
    );
    assert_eq!(
        delta_rates(Some((5, 1_000_000, 500_000)), 5, 1_125_000, 750_000, 1.0),
        (1.0, 2.0)
    );
    assert_eq!((0..=5).map(bars_from).collect::<Vec<_>>(), [1, 1, 2, 3, 4, 4]);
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
