use wisp_lib::spotify::*;

#[test]
fn pkce_challenge_matches_rfc7636_vector() {
    assert_eq!(
        pkce_challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
        "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
    );
    assert_eq!(pkce_pair([7; 32]).0.len(), 43);
}

#[test]
fn authorize_url_uses_loopback_ip_s256_and_the_eight_scopes() {
    let url = build_authorize_url("abc", 51234, "chal", "st");
    assert!(url.contains("redirect_uri=http%3A%2F%2F127.0.0.1%3A51234%2Fcallback"));
    assert!(!url.contains("localhost"));
    assert!(url.contains("code_challenge_method=S256"));
    assert!(!url.contains("user-read-private"));
    assert_eq!(SCOPES.len(), 8);
    assert!(SCOPES.iter().all(|s| url.contains(&s.replace(' ', "%20"))));
}

#[test]
fn refresh_keeps_the_previous_token_when_omitted() {
    let t = parse_token_response(r#"{"access_token":"a","expires_in":3600}"#, "old").unwrap();
    assert_eq!((t.access.as_str(), t.refresh.as_str()), ("a", "old"));
    let t = parse_token_response(r#"{"access_token":"a","refresh_token":"new"}"#, "old").unwrap();
    assert_eq!(t.refresh, "new");
    assert!(parse_token_response("{}", "old").is_err());
}

#[test]
fn callback_parser_extracts_code_and_checks_state() {
    let req = "GET /callback?code=XYZ&state=s1 HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n";
    assert_eq!(parse_callback_request(req, "s1").unwrap(), "XYZ");
    assert!(parse_callback_request(req, "other").is_err());
    assert!(parse_callback_request("GET /callback?error=access_denied&state=s1 HTTP/1.1", "s1").is_err());
    assert_eq!(
        parse_callback_request("GET /favicon.ico HTTP/1.1", "s1").unwrap_err(),
        "bad path"
    );
}

#[test]
fn urls_encode_uris_and_clamp_search_to_four() {
    assert!(library_url(&["spotify:track:1"]).ends_with("/me/library?uris=spotify%3Atrack%3A1"));
    assert!(search_url("a b").contains("limit=4"));
}

#[test]
fn rate_limit_reads_retry_after_and_reason() {
    assert_eq!(
        parse_rate_limit(Some("12"), r#"{"error":{"reason":"QUOTA_EXCEEDED"}}"#),
        (12, Some("QUOTA_EXCEEDED".into()))
    );
    assert_eq!(parse_rate_limit(None, "").0, 30);
    assert_eq!(parse_rate_limit(Some("99999"), "").0, 3600);
}

#[test]
fn playlist_card_falls_back_to_owner_when_items_are_absent() {
    let with = serde_json::json!({"uri":"spotify:playlist:1","name":"P","items":{"total":34}});
    assert_eq!(playlist_card(&with).unwrap().subline, "Playlist · 34 tracks");
    assert_eq!(playlist_card(&with).unwrap().tracks, 34);
    let without = serde_json::json!({"uri":"spotify:playlist:2","name":"Q","owner":{"display_name":"Ann"}});
    assert_eq!(playlist_card(&without).unwrap().subline, "Playlist · Ann");
}

#[test]
fn only_well_formed_spotify_uris_are_accepted() {
    assert!(valid_spotify_uri("spotify:playlist:37i9dQZF1DX"));
    assert!(valid_spotify_uri("spotify:collection:tracks"));
    for bad in [
        "calc.exe",
        "https://evil",
        "spotify:track:a b",
        "spotify:x:1",
        "spotify:track:1&cmd",
    ] {
        assert!(!valid_spotify_uri(bad), "{bad}");
    }
}

#[test]
fn callback_page_escapes_the_spotify_profile() {
    let page = callback_page(true, "<script>x</script>", "javascript:alert(1)");
    assert!(page.contains("&lt;script&gt;x&lt;/script&gt;"));
    assert!(!page.contains("javascript:"));
    assert!(page.contains("Spotify connected"));
    let denied = callback_page(false, "", "");
    assert!(denied.contains("Connection cancelled") && !denied.contains(r#"class="meta""#));
}

#[test]
fn playlist_pages_read_renamed_items_and_liked_songs() {
    let page = serde_json::json!({"items":[
        {"item":{"uri":"spotify:track:a","name":"A","artists":[{"name":"X"}],"album":{"name":"Al"},"duration_ms":1000}},
        {"track":{"uri":"spotify:track:b","name":"B","artists":[],"duration_ms":2000}},
        {"item":null,"track":null}
    ]});
    let cards = page_tracks(&page);
    assert_eq!(cards.iter().map(|c| c.name.as_str()).collect::<Vec<_>>(), ["A", "B"]);
    assert_eq!(cards[0].album, "Al");
    assert_eq!(
        tracks_page_path("spotify:playlist:xyz", 100).unwrap(),
        format!("/playlists/xyz/items?limit=100&offset=100&additional_types=track&fields={PLAYLIST_ITEMS_FIELDS}")
    );
    assert_eq!(
        tracks_page_path("spotify:collection:tracks", 0).unwrap(),
        "/me/tracks?limit=50&offset=0"
    );
    assert!(tracks_page_path("spotify:album:1", 0).is_none());
}

#[test]
fn field_filtered_playlist_page_still_reads_into_cards() {
    let page = serde_json::json!({"next":null,"items":[
        {"item":{"type":"track","id":"a","uri":"spotify:track:a","name":"A","duration_ms":1000,
                 "artists":[{"name":"X"}],"album":{"name":"Al","images":[{"url":"u"}]}}}
    ]});
    let cards = page_tracks(&page);
    assert_eq!((cards[0].name.as_str(), cards[0].image_url.as_str()), ("A", "u"));
    assert!(PLAYLIST_ITEMS_FIELDS.contains("item(") && !PLAYLIST_ITEMS_FIELDS.contains("available_markets"));
}

#[test]
fn playlist_card_keeps_snapshot_id() {
    let v = serde_json::json!({"uri":"spotify:playlist:p","name":"P","snapshot_id":"snap1"});
    assert_eq!(playlist_card(&v).unwrap().snapshot_id, "snap1");
}

#[test]
fn player_extras_follow_the_track_and_expire() {
    use std::time::{Duration, Instant};
    let t0 = Instant::now();
    let mut extras = PlayerExtras::default();
    assert!(extras.fresh("spotify:track:a", t0).is_none());
    extras.store("spotify:track:a", false, vec![SpotifyCard::default()], t0);
    extras.set_liked("spotify:track:a", true);
    extras.set_liked("spotify:track:other", false);
    let (liked, queue) = extras.fresh("spotify:track:a", t0).unwrap();
    assert!(liked && queue.len() == 1);
    assert!(extras.fresh("spotify:track:b", t0).is_none());
    assert!(extras.fresh("spotify:track:a", t0 + Duration::from_secs(46)).is_none());
}

#[test]
fn wait_for_code_ignores_preconnect_and_mismatched_state_until_valid_callback() {
    use std::io::Write;
    use std::net::{TcpListener, TcpStream};
    use std::sync::atomic::AtomicBool;

    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let addr = listener.local_addr().unwrap();
    let client = std::thread::spawn(move || {
        // 1. Empty speculative browser preconnect socket.
        drop(TcpStream::connect(addr).unwrap());
        // 2. Favicon request -> 404, keeps listening.
        let mut s = TcpStream::connect(addr).unwrap();
        s.write_all(b"GET /favicon.ico HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .unwrap();
        drop(s);
        // 3. Stray local request with wrong state -> 400, keeps listening.
        let mut s = TcpStream::connect(addr).unwrap();
        s.write_all(b"GET /callback?code=bad&state=wrong HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .unwrap();
        drop(s);
        // 4. Authentic browser redirect.
        let mut s = TcpStream::connect(addr).unwrap();
        s.write_all(b"GET /callback?code=REAL_CODE&state=expected HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .unwrap();
    });

    let cancel = AtomicBool::new(false);
    let (code, _) = wait_for_code(&listener, "expected", &cancel).unwrap();
    client.join().unwrap();
    assert_eq!(code, "REAL_CODE");
}
