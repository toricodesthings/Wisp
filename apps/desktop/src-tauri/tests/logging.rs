use std::sync::Arc;
use tracing_subscriber::layer::SubscriberExt;
use wisp_lib::logging::{
    DevSink, LogEntry, LogKind, LogLevel, RING_CAP, RingBuffer, WispLayer, default_filter, is_sensitive_key,
    redact_field, redact_text, sanitize_url,
};

fn assert_scrubbed(url: &str, kept: &[&str], gone: &[&str]) {
    let clean = sanitize_url(url);
    for part in kept {
        assert!(clean.contains(part), "{part} missing from {clean}");
    }
    for part in gone {
        assert!(!clean.contains(part), "{part} leaked in {clean}");
    }
}

#[test]
fn sanitize_url_redacts_oauth_secrets() {
    assert_scrubbed(
        "https://user:pass@accounts.spotify.com/authorize?code=abc123&code_verifier=xyz&state=s1&client_id=pub",
        &[
            "accounts.spotify.com/authorize",
            "code=[redacted]",
            "code_verifier=[redacted]",
            "state=[redacted]",
            "client_id=pub",
        ],
        &["user", "pass", "abc123", "xyz", "s1"],
    );
}

#[test]
fn sanitize_url_redacts_tokens_and_keeps_safe_params() {
    assert_scrubbed(
        "https://query1.finance.yahoo.com/v8/finance/spark?symbols=AAPL,BTC-USD&range=1d&access_token=secret_tok_99&refresh_token=secret_ref_99",
        &[
            "query1.finance.yahoo.com/v8/finance/spark",
            "symbols=AAPL",
            "range=1d",
            "access_token=[redacted]",
            "refresh_token=[redacted]",
        ],
        &["secret_tok_99", "secret_ref_99"],
    );
}

#[test]
fn sanitize_url_redacts_coordinates() {
    assert_scrubbed(
        "https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current=temperature_2m",
        &[
            "api.open-meteo.com/v1/forecast",
            "latitude=[redacted]",
            "longitude=[redacted]",
            "current=temperature_2m",
        ],
        &["40.7128", "-74.0060"],
    );
}

#[test]
fn redact_text_scrubs_bearer_tokens() {
    let scrubbed = redact_text("Authorization failed: Bearer eyJhbGciOi.secret.sig retrying");
    assert_eq!(scrubbed, "Authorization failed: Bearer [redacted] retrying");
    assert_eq!(redact_text("header bearer tok_12345"), "header Bearer [redacted]");
}

#[test]
fn sensitive_keys_are_recognised() {
    for key in ["access_token", "Authorization", "client_secret", "code", "state"] {
        assert!(is_sensitive_key(key), "{key}");
    }
    for key in ["status", "service"] {
        assert!(!is_sensitive_key(key), "{key}");
    }
}

#[test]
fn redact_field_scrubs_keys_messages_and_urls() {
    for (key, value, want) in [
        ("refresh_token", "raw-secret", "[redacted]"),
        ("err", "bad header Bearer secret123", "bad header Bearer [redacted]"),
        (
            "url",
            "https://api.spotify.com/v1/me?access_token=abc&market=US",
            "https://api.spotify.com/v1/me?access_token=[redacted]&market=US",
        ),
    ] {
        assert_eq!(redact_field(key, serde_json::json!(value)), serde_json::json!(want));
    }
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

fn gated_entries() -> Vec<LogEntry> {
    let sink = Arc::new(DevSink::new());
    let subscriber = tracing_subscriber::registry()
        .with(default_filter())
        .with(WispLayer::with_sink(sink.clone()));

    tracing::subscriber::with_default(subscriber, || {
        tracing::info!(target: "wisp_lib::finance", "internal tick");
        tracing::info!(target: "reqwest::connect", kind = "http", "third-party info");
        tracing::info!(
            target: "wisp_lib::spotify",
            kind = "http",
            service = "spotify-api",
            url = "https://api.spotify.com/v1/me?access_token=tok",
            access_token = "secret-val",
            "GET spotify-api (200, 12ms)"
        );
        tracing::warn!(target: "wisp_lib::lyrics", "Bearer abc123 rate limited");
        tracing::error!(target: "wisp_lib::speedtest", kind = "http", "transport failed");
    });

    sink.snapshot()
}

#[test]
fn wisp_layer_drops_noise_and_classifies_entries() {
    let entries = gated_entries();
    let seen: Vec<_> = entries.iter().map(|e| (e.level, e.kind, e.scope.as_str())).collect();
    assert_eq!(
        seen,
        [
            (LogLevel::Ext, Some(LogKind::Http), "spotify"),
            (LogLevel::Warn, None, "lyrics"),
            (LogLevel::Error, Some(LogKind::Http), "speedtest"),
        ]
    );
}

#[test]
fn wisp_layer_records_location_and_redacts() {
    let entries = gated_entries();
    assert!(entries[0].location.as_deref().unwrap().starts_with("logging.rs:"));
    let fields = entries[0].fields.as_ref().unwrap();
    assert_eq!(fields.get("access_token"), Some(&serde_json::json!("[redacted]")));
    assert_eq!(
        fields.get("url"),
        Some(&serde_json::json!(
            "https://api.spotify.com/v1/me?access_token=[redacted]"
        ))
    );
    assert_eq!(entries[1].message, "Bearer [redacted] rate limited");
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
