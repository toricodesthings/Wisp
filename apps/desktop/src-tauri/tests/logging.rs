use std::sync::Arc;
use tracing_subscriber::layer::SubscriberExt;
use wisp_lib::logging::{
    DevSink, LogEntry, LogKind, LogLevel, RING_CAP, RingBuffer, WispLayer, default_filter, is_sensitive_key,
    redact_field, redact_text, sanitize_url,
};

#[test]
#[expect(clippy::cognitive_complexity)]
fn sanitize_url_redacts_secrets_and_coordinates_while_keeping_safe_params() {
    let oauth = sanitize_url(
        "https://user:pass@accounts.spotify.com/authorize?code=abc123&code_verifier=xyz&state=s1&client_id=pub",
    );
    assert!(!oauth.contains("user"));
    assert!(!oauth.contains("pass"));
    assert!(!oauth.contains("abc123"));
    assert!(!oauth.contains("xyz"));
    assert!(!oauth.contains("s1"));
    assert!(oauth.contains("accounts.spotify.com/authorize"));
    assert!(oauth.contains("code=[redacted]"));
    assert!(oauth.contains("code_verifier=[redacted]"));
    assert!(oauth.contains("state=[redacted]"));
    assert!(oauth.contains("client_id=pub"));

    let yahoo = sanitize_url(
        "https://query1.finance.yahoo.com/v8/finance/spark?symbols=AAPL,BTC-USD&range=1d&access_token=secret_tok_99&refresh_token=secret_ref_99",
    );
    assert!(yahoo.contains("query1.finance.yahoo.com/v8/finance/spark"));
    assert!(yahoo.contains("symbols=AAPL"));
    assert!(yahoo.contains("range=1d"));
    assert!(!yahoo.contains("secret_tok_99"));
    assert!(!yahoo.contains("secret_ref_99"));
    assert!(yahoo.contains("access_token=[redacted]"));
    assert!(yahoo.contains("refresh_token=[redacted]"));

    let meteo = sanitize_url(
        "https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current=temperature_2m",
    );
    assert!(meteo.contains("api.open-meteo.com/v1/forecast"));
    assert!(!meteo.contains("40.7128"));
    assert!(!meteo.contains("-74.0060"));
    assert!(meteo.contains("latitude=[redacted]"));
    assert!(meteo.contains("longitude=[redacted]"));
    assert!(meteo.contains("current=temperature_2m"));
}

#[test]
#[expect(clippy::cognitive_complexity)]
fn redact_text_and_fields_scrub_bearer_and_sensitive_keys() {
    let scrubbed = redact_text("Authorization failed: Bearer eyJhbGciOi.secret.sig retrying");
    assert_eq!(scrubbed, "Authorization failed: Bearer [redacted] retrying");
    assert!(!scrubbed.contains("eyJhbGciOi"));

    let lower = redact_text("header bearer tok_12345");
    assert_eq!(lower, "header Bearer [redacted]");

    assert!(is_sensitive_key("access_token"));
    assert!(is_sensitive_key("Authorization"));
    assert!(is_sensitive_key("client_secret"));
    assert!(is_sensitive_key("code"));
    assert!(is_sensitive_key("state"));
    assert!(!is_sensitive_key("status"));
    assert!(!is_sensitive_key("service"));

    assert_eq!(
        redact_field("refresh_token", serde_json::json!("raw-secret")),
        serde_json::json!("[redacted]")
    );
    assert_eq!(
        redact_field("err", serde_json::json!("bad header Bearer secret123")),
        serde_json::json!("bad header Bearer [redacted]")
    );
    assert_eq!(
        redact_field(
            "url",
            serde_json::json!("https://api.spotify.com/v1/me?access_token=abc&market=US")
        ),
        serde_json::json!("https://api.spotify.com/v1/me?access_token=[redacted]&market=US")
    );
}

#[test]
fn ring_buffer_evicts_oldest_and_clears() {
    let mut ring = RingBuffer::new(RING_CAP);
    for i in 0..(RING_CAP + 5) {
        ring.push(LogEntry {
            id: format!("r-{i}"),
            ts: i as u64,
            level: LogLevel::Ext,
            side: "rust".to_string(),
            scope: "test".to_string(),
            kind: Some(LogKind::Http),
            message: format!("msg {i}"),
            fields: None,
            location: None,
            stack: None,
            count: None,
        });
    }
    let snap = ring.snapshot();
    assert_eq!(snap.len(), RING_CAP);
    assert_eq!(snap.first().unwrap().id, "r-5");
    assert_eq!(snap.last().unwrap().id, format!("r-{}", RING_CAP + 4));

    ring.clear();
    assert!(ring.snapshot().is_empty());
}

#[test]
#[expect(clippy::cognitive_complexity)]
fn wisp_layer_noise_gate_location_and_redaction() {
    let sink = Arc::new(DevSink::new());
    let subscriber = tracing_subscriber::registry()
        .with(default_filter())
        .with(WispLayer::with_sink(sink.clone()));

    tracing::subscriber::with_default(subscriber, || {
        // Untagged info in wisp target is dropped by WispLayer noise gate.
        tracing::info!(target: "wisp_lib::finance", "internal tick");
        // Third-party info is dropped by EnvFilter even if tagged.
        tracing::info!(target: "reqwest::connect", kind = "http", "third-party info");
        // Tagged info in wisp target is kept as Ext.
        tracing::info!(
            target: "wisp_lib::spotify",
            kind = "http",
            service = "spotify-api",
            url = "https://api.spotify.com/v1/me?access_token=tok",
            access_token = "secret-val",
            "GET spotify-api (200, 12ms)"
        );
        // Warn and error are always kept.
        tracing::warn!(target: "wisp_lib::lyrics", "Bearer abc123 rate limited");
        tracing::error!(target: "wisp_lib::speedtest", kind = "http", "transport failed");
    });

    let entries = sink.snapshot();
    assert_eq!(entries.len(), 3);

    assert_eq!(entries[0].level, LogLevel::Ext);
    assert_eq!(entries[0].kind, Some(LogKind::Http));
    assert_eq!(entries[0].scope, "spotify");
    assert!(entries[0].location.as_deref().unwrap().starts_with("logging.rs:"));
    let fields = entries[0].fields.as_ref().unwrap();
    assert_eq!(fields.get("access_token"), Some(&serde_json::json!("[redacted]")));
    assert_eq!(
        fields.get("url"),
        Some(&serde_json::json!(
            "https://api.spotify.com/v1/me?access_token=[redacted]"
        ))
    );

    assert_eq!(entries[1].level, LogLevel::Warn);
    assert_eq!(entries[1].scope, "lyrics");
    assert_eq!(entries[1].message, "Bearer [redacted] rate limited");

    assert_eq!(entries[2].level, LogLevel::Error);
    assert_eq!(entries[2].kind, Some(LogKind::Http));
    assert_eq!(entries[2].scope, "speedtest");
}

#[test]
fn http_done_keeps_its_levels_for_every_outcome() {
    let sink = Arc::new(DevSink::new());
    let subscriber = tracing_subscriber::registry()
        .with(default_filter())
        .with(WispLayer::with_sink(sink.clone()));

    tracing::subscriber::with_default(subscriber, || {
        for code in [200, 404, 429, 500] {
            wisp_lib::logging::http_done("lyrics", "lrclib", "GET", "https://lrclib.net/api/get?q=1", Ok(code), 7);
        }
        wisp_lib::logging::http_done(
            "lyrics",
            "lrclib",
            "GET",
            "https://lrclib.net/api/get",
            Err("timed out"),
            7,
        );
    });

    let levels: Vec<_> = sink.snapshot().iter().map(|e| e.level).collect();
    assert_eq!(
        levels,
        [
            LogLevel::Ext,
            LogLevel::Ext,
            LogLevel::Warn,
            LogLevel::Warn,
            LogLevel::Error
        ]
    );
}
