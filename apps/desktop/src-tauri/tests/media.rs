use wisp_lib::media::fraction;

#[test]
fn clamps_fraction_and_handles_zero_duration() {
    assert_eq!(fraction(0, 0), 0.0);
    assert_eq!(fraction(500, 0), 0.0);
    assert_eq!(fraction(500, 1000), 0.5);
    assert_eq!(fraction(1500, 1000), 1.0);
}
