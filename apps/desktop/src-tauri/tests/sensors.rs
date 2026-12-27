use wisp_lib::sensor_app::{DECLINED, outcome};
use wisp_lib::sensors::{CpuTemp, Reply, amd_tdie, intel_temp, intel_tjmax, pawn_input};

#[test]
fn amd_reading_applies_the_range_flag_and_model_offsets() {
    let raw = |deg: u32| (deg * 8) << 21;
    assert_eq!(amd_tdie(raw(58), "AMD Ryzen 7 7800X3D 8-Core Processor"), 58.0);
    assert_eq!(amd_tdie(raw(107) | 0x80000, "AMD Ryzen 7 7800X3D"), 58.0);
    assert_eq!(amd_tdie(raw(107) | 0x30000, "AMD Ryzen 9 5950X"), 58.0);
    assert_eq!(amd_tdie(raw(80), "AMD Ryzen 7 1800X Eight-Core Processor"), 60.0);
}

#[test]
fn intel_reading_needs_the_valid_bit() {
    assert_eq!(intel_tjmax(100 << 16), 100);
    assert_eq!(intel_tjmax(0), 100);
    let status = (1u64 << 31) | (42 << 16);
    assert_eq!(intel_temp(status, 100), Some(58.0));
    assert_eq!(intel_temp(42 << 16, 100), None);
}

#[test]
fn pawn_input_is_a_padded_name_then_u64_args() {
    let input = pawn_input("ioctl_read_smn", &[0x59800]).unwrap();
    assert_eq!(input.len(), 32 + 8);
    assert_eq!(&input[..14], b"ioctl_read_smn");
    assert_eq!(input[14], 0);
    assert_eq!(u64::from_le_bytes(input[32..].try_into().unwrap()), 0x59800);
    assert_eq!(pawn_input(&"x".repeat(32), &[]), None);
}

#[test]
fn replies_parse_and_exit_codes_map() {
    let ok: Reply = serde_json::from_str(r#"{"cpu":{"temp":58.1,"tmax":null}}"#).unwrap();
    assert_eq!(ok.cpu, Some(CpuTemp { temp: 58.1, tmax: None }));
    let no: Reply = serde_json::from_str(r#"{"cpu":null,"reason":"pawnio-missing"}"#).unwrap();
    assert_eq!(no.reason.as_deref(), Some("pawnio-missing"));
    assert_ne!(
        no.build,
        wisp_lib::sensors::BUILD,
        "a service without a fingerprint counts as outdated"
    );
    assert_eq!(outcome(0), Ok(()));
    assert_eq!(outcome(DECLINED), Err("declined"));
    assert!(outcome(7).is_err());
}
