use wisp_lib::media::{fraction, friendly_source, track_hash};

#[test]
fn clamps_fraction_and_handles_zero_duration() {
    assert_eq!(fraction(0, 0), 0.0);
    assert_eq!(fraction(500, 0), 0.0);
    assert_eq!(fraction(500, 1000), 0.5);
    assert_eq!(fraction(1500, 1000), 1.0);
}

#[test]
#[expect(clippy::cognitive_complexity)]
fn maps_known_source_apps_and_falls_back() {
    assert_eq!(
        friendly_source("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"),
        "Spotify"
    );
    assert_eq!(friendly_source("Spotify.exe"), "Spotify");
    assert_eq!(friendly_source("Brave.Q2QWMSZVYIYG73"), "Brave");
    assert_eq!(friendly_source("MSEdge"), "Edge");
    assert_eq!(friendly_source("Chrome.exe"), "Chrome");
    assert_eq!(friendly_source("Firefox"), "Firefox");
    assert_eq!(
        friendly_source("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App"),
        "Apple Music"
    );
    assert_eq!(friendly_source("vlc.exe"), "VLC");
    assert_eq!(friendly_source("SomeUnknownPlayer.exe"), "Windows Media");
    assert_eq!(friendly_source(""), "Windows Media");
}

#[test]
fn track_hash_is_deterministic_case_insensitive_and_json_safe() {
    let a = track_hash("Paper Lanterns", "Aoi Mori", 250_400);
    let b = track_hash("  paper lanterns ", "AOI MORI", 250_900);
    let c = track_hash("Paper Lanterns", "Aoi Mori", 251_000);
    assert_eq!(a, b);
    assert_ne!(a, c);
    assert!(a <= 0x001f_ffff_ffff_ffff);
}
