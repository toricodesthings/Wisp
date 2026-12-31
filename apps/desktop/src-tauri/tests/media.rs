use wisp_lib::media::{fraction, friendly_source, track_hash};

#[test]
fn clamps_fraction_and_handles_zero_duration() {
    assert_eq!(fraction(0, 0), 0.0);
    assert_eq!(fraction(500, 0), 0.0);
    assert_eq!(fraction(500, 1000), 0.5);
    assert_eq!(fraction(1500, 1000), 1.0);
}

#[test]
fn maps_known_source_apps_and_falls_back() {
    for (app, name) in [
        ("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify", "Spotify"),
        ("Spotify.exe", "Spotify"),
        ("Brave.Q2QWMSZVYIYG73", "Brave"),
        ("MSEdge", "Edge"),
        ("Chrome.exe", "Chrome"),
        ("Firefox", "Firefox"),
        ("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App", "Apple Music"),
        ("vlc.exe", "VLC"),
        ("SomeUnknownPlayer.exe", "Windows Media"),
        ("", "Windows Media"),
    ] {
        assert_eq!(friendly_source(app), name, "{app}");
    }
}

#[test]
fn track_hash_is_deterministic_case_insensitive_and_json_safe() {
    let a = track_hash("Paper Lanterns", "Aoi Mori", 250_400);
    let b = track_hash("  paper lanterns ", "AOI MORI", 250_900);
    let c = track_hash("Paper Lanterns", "Aoi Mori", 251_000);
    assert_eq!(a, b);
    assert_ne!(a, c);
    assert_eq!(a, 4_334_973_913_366_800, "pinned to the same value in media.test.ts");
    assert_eq!(track_hash("Café ÉTÉ", " 紅蓮華", 0), 2_778_682_566_813_302);
}
