use wisp_lib::audio::kind;

#[test]
fn maps_audio_form_factors() {
    assert_eq!(kind(3), "headphones");
    assert_eq!(kind(5), "headphones");
    assert_eq!(kind(9), "monitor");
    assert_eq!(kind(1), "speaker");
    assert_eq!(kind(0), "speaker");
}
