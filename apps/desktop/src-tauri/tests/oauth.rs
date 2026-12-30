use wisp_lib::oauth::*;

#[test]
fn pkce_challenge_matches_rfc7636_vector() {
    assert_eq!(
        pkce_challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
        "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
    );
    assert_eq!(pkce_pair([7; 32]).0.len(), 43);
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
fn callback_page_escapes_the_spotify_profile() {
    let page = callback_page(true, "Spotify", "<script>x</script>", "javascript:alert(1)");
    assert!(page.contains("&lt;script&gt;x&lt;/script&gt;"));
    assert!(!page.contains("javascript:"));
    assert!(page.contains("Spotify connected"));
    let denied = callback_page(false, "Spotify", "", "");
    assert!(denied.contains("Connection cancelled") && !denied.contains(r#"class="meta""#));
}

#[test]
fn wait_for_code_ignores_preconnect_and_mismatched_state_until_valid_callback() {
    use std::io::Write;
    use std::net::{TcpListener, TcpStream};
    use std::sync::atomic::AtomicBool;

    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let addr = listener.local_addr().unwrap();
    let client = std::thread::spawn(move || {
        drop(TcpStream::connect(addr).unwrap());
        let mut s = TcpStream::connect(addr).unwrap();
        s.write_all(b"GET /favicon.ico HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .unwrap();
        drop(s);
        let mut s = TcpStream::connect(addr).unwrap();
        s.write_all(b"GET /callback?code=bad&state=wrong HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .unwrap();
        drop(s);
        let mut s = TcpStream::connect(addr).unwrap();
        s.write_all(b"GET /callback?code=REAL_CODE&state=expected HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .unwrap();
    });

    let cancel = AtomicBool::new(false);
    let (code, _) = wait_for_code(&listener, "expected", &cancel, std::time::Duration::from_secs(10)).unwrap();
    client.join().unwrap();
    assert_eq!(code, "REAL_CODE");
}
