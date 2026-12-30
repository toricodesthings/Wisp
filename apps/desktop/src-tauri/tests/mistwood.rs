use wisp_lib::mistwood::*;

#[test]
fn authorize_url_returns_through_mistwood_with_resource_and_s256() {
    let url = authorize_url(&PRODUCTION, "chal", &sign_in_state(47831, "n"));
    assert!(url.starts_with(&format!("{}/oauth2/authorize?", PRODUCTION.issuer)));
    assert!(url.contains("redirect_uri=https%3A%2F%2Faccounts.mistwood.link%2Fapi%2Freturn%2Fwisp"));
    assert!(url.contains("resource=https%3A%2F%2Fwisp.mistwood.link"));
    assert!(url.contains("code_challenge_method=S256"));
    assert!(url.contains("state=47831.n"));
    assert!(url.contains("offline_access"));
}

#[test]
fn dev_and_production_never_share_an_issuer_or_credential() {
    assert_ne!(PRODUCTION.issuer, DEV.issuer);
    assert_ne!(PRODUCTION.suffix, DEV.suffix);
    assert_ne!(PRODUCTION.client_id, DEV.client_id);
    assert!([PRODUCTION.client_id, DEV.client_id].iter().all(|id| id.len() == 32));
}

#[test]
fn profile_uses_the_email_without_a_name_and_drops_unsafe_pictures() {
    let p = parse_profile(r#"{"name":" ","email":"a@b.c","picture":"javascript:alert(1)"}"#).unwrap();
    assert_eq!(
        (p.name.as_str(), p.email.as_str(), p.picture.as_str()),
        ("a@b.c", "a@b.c", "")
    );
    let p = parse_profile(r#"{"name":"Ann","email":"a@b.c","picture":"data:image/png;base64,AA"}"#).unwrap();
    assert_eq!(
        (p.name.as_str(), p.picture.as_str()),
        ("Ann", "data:image/png;base64,AA")
    );
    assert!(parse_profile("{}").is_err());
}

#[test]
fn only_short_https_pictures_are_stored() {
    assert_eq!(stored_picture("https://x/p.png"), "https://x/p.png");
    assert_eq!(stored_picture("data:image/png;base64,AA"), "");
    assert_eq!(stored_picture(&format!("https://x/{}", "a".repeat(1024))), "");
}

#[test]
fn only_invalid_grant_ends_the_sign_in() {
    assert!(is_invalid_grant(r#"{"error":"invalid_grant"}"#));
    for other in [
        r#"{"error":"server_error","error_description":"invalid_grant"}"#,
        "Bad Gateway",
        "",
    ] {
        assert!(!is_invalid_grant(other), "{other}");
    }
}
