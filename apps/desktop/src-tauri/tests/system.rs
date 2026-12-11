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
