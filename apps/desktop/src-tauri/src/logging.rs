use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, VecDeque};
use std::path::Path;

pub const RING_CAP: usize = 500;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LogLevel {
    Ext,
    Warn,
    Error,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LogKind {
    Http,
    Ws,
    Service,
    Ipc,
    Runtime,
}

impl LogKind {
    pub fn parse(raw: &str) -> Option<Self> {
        match raw {
            "http" => Some(Self::Http),
            "ws" => Some(Self::Ws),
            "service" => Some(Self::Service),
            "ipc" => Some(Self::Ipc),
            "runtime" => Some(Self::Runtime),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    pub id: String,
    pub ts: u64,
    pub level: LogLevel,
    pub side: String,
    pub scope: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub kind: Option<LogKind>,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fields: Option<BTreeMap<String, serde_json::Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub location: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stack: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub count: Option<u32>,
}

const SENSITIVE_KEY_SUBSTRINGS: &[&str] = &[
    "token",
    "secret",
    "authorization",
    "password",
    "verifier",
    "credential",
    "cookie",
    "api_key",
    "apikey",
];

const SENSITIVE_QUERY_PARAMS: &[&str] = &[
    "access_token",
    "refresh_token",
    "token",
    "code",
    "code_verifier",
    "client_secret",
    "key",
    "apikey",
    "api_key",
    "state",
    "latitude",
    "longitude",
];

pub fn is_sensitive_key(key: &str) -> bool {
    let lower = key.to_ascii_lowercase();
    if lower == "code" || lower == "state" {
        return true;
    }
    SENSITIVE_KEY_SUBSTRINGS.iter().any(|needle| lower.contains(needle))
}

fn is_sensitive_query_param(key: &str) -> bool {
    let lower = key.to_ascii_lowercase();
    SENSITIVE_QUERY_PARAMS.iter().any(|&p| lower == p)
}

pub fn sanitize_url(raw: &str) -> String {
    if let Ok(mut url) = reqwest::Url::parse(raw) {
        if !url.username().is_empty() || url.password().is_some() {
            let _ = url.set_username("");
            let _ = url.set_password(None);
        }
        if url.query().is_some() {
            let pairs: Vec<(String, String)> = url
                .query_pairs()
                .map(|(k, v)| {
                    if is_sensitive_query_param(&k) {
                        (k.into_owned(), "[redacted]".to_string())
                    } else {
                        (k.into_owned(), v.into_owned())
                    }
                })
                .collect();
            {
                let mut qp = url.query_pairs_mut();
                qp.clear();
                for (k, v) in &pairs {
                    qp.append_pair(k, v);
                }
            }
            return url.to_string().replace("%5Bredacted%5D", "[redacted]");
        }
        return url.to_string();
    }

    let without_query = raw.split('?').next().unwrap_or(raw);
    redact_text(without_query)
}

pub fn redact_text(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut i = 0;
    while i < len {
        let at_word_boundary = i == 0 || !bytes[i - 1].is_ascii_alphanumeric();
        if at_word_boundary
            && i + 7 <= len
            && bytes[i..i + 6].eq_ignore_ascii_case(b"bearer")
            && bytes[i + 6].is_ascii_whitespace()
        {
            let mut j = i + 6;
            while j < len && bytes[j].is_ascii_whitespace() {
                j += 1;
            }
            let token_start = j;
            while j < len
                && !bytes[j].is_ascii_whitespace()
                && !matches!(bytes[j], b'"' | b'\'' | b',' | b')' | b']' | b'}')
            {
                j += 1;
            }
            if j > token_start {
                out.push_str("Bearer [redacted]");
                i = j;
                continue;
            }
        }
        if let Some(ch) = raw[i..].chars().next() {
            out.push(ch);
            i += ch.len_utf8();
        } else {
            break;
        }
    }
    out
}

pub fn redact_field(key: &str, value: serde_json::Value) -> serde_json::Value {
    if is_sensitive_key(key) {
        return serde_json::Value::String("[redacted]".to_string());
    }
    match value {
        serde_json::Value::String(s) => {
            if key.eq_ignore_ascii_case("url") {
                serde_json::Value::String(sanitize_url(&s))
            } else {
                serde_json::Value::String(redact_text(&s))
            }
        }
        other => other,
    }
}

pub struct RingBuffer {
    entries: VecDeque<LogEntry>,
    cap: usize,
}

impl RingBuffer {
    pub fn new(cap: usize) -> Self {
        Self {
            entries: VecDeque::with_capacity(cap.min(RING_CAP)),
            cap,
        }
    }

    pub fn push(&mut self, entry: LogEntry) {
        if self.cap == 0 {
            return;
        }
        while self.entries.len() >= self.cap {
            self.entries.pop_front();
        }
        self.entries.push_back(entry);
    }

    pub fn snapshot(&self) -> Vec<LogEntry> {
        self.entries.iter().cloned().collect()
    }

    pub fn clear(&mut self) {
        self.entries.clear();
    }
}

pub fn http_done(
    scope: &'static str,
    service: &'static str,
    method: &str,
    url: &str,
    status: Result<u16, &str>,
    ms: u64,
) {
    // Release builds drop info events; skip the URL sanitising for them.
    if status.is_ok_and(|code| (200..300).contains(&code) || code == 404) && !tracing::enabled!(tracing::Level::INFO) {
        return;
    }
    let clean_url = sanitize_url(url);
    match status {
        Ok(code) if (200..300).contains(&code) || code == 404 => {
            tracing::info!(
                scope = scope,
                kind = "http",
                service = service,
                method = method,
                url = %clean_url,
                status = code,
                ms = ms,
                "{method} {service} ({code}, {ms}ms)"
            );
        }
        Ok(code) => {
            tracing::warn!(
                scope = scope,
                kind = "http",
                service = service,
                method = method,
                url = %clean_url,
                status = code,
                ms = ms,
                "{method} {service} failed ({code}, {ms}ms)"
            );
        }
        Err(err) => {
            tracing::error!(
                scope = scope,
                kind = "http",
                service = service,
                method = method,
                url = %clean_url,
                ms = ms,
                err = err,
                "{method} {service} error ({ms}ms)"
            );
        }
    }
}

pub(crate) fn ws_event(
    scope: &'static str,
    service: &'static str,
    state: &'static str,
    detail: Option<&str>,
    attempt: Option<u32>,
    retry_s: Option<u64>,
    warn: bool,
) {
    if warn {
        tracing::warn!(
            scope = scope,
            kind = "ws",
            service = service,
            state = state,
            detail = detail,
            attempt = attempt,
            retry_s = retry_s,
            "{service} ws {state}"
        );
    } else {
        tracing::info!(
            scope = scope,
            kind = "ws",
            service = service,
            state = state,
            detail = detail,
            attempt = attempt,
            retry_s = retry_s,
            "{service} ws {state}"
        );
    }
}

pub(crate) fn service_event(
    scope: &'static str,
    service: &'static str,
    message: &str,
    detail: Option<&str>,
    ms: Option<u64>,
    warn: bool,
) {
    if warn {
        tracing::warn!(
            scope = scope,
            kind = "service",
            service = service,
            detail = detail,
            ms = ms,
            "{message}"
        );
    } else {
        tracing::info!(
            scope = scope,
            kind = "service",
            service = service,
            detail = detail,
            ms = ms,
            "{message}"
        );
    }
}

fn install_panic_hook() {
    let prev = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let payload = info
            .payload()
            .downcast_ref::<&str>()
            .copied()
            .or_else(|| info.payload().downcast_ref::<String>().map(String::as_str))
            .unwrap_or("non-string panic payload");
        let thread = std::thread::current().name().unwrap_or("unnamed").to_string();
        let loc = info
            .location()
            .map(|l| {
                let base = Path::new(l.file())
                    .file_name()
                    .and_then(|s| s.to_str())
                    .unwrap_or(l.file());
                format!("{base}:{}:{}", l.line(), l.column())
            })
            .unwrap_or_else(|| "unknown".to_string());
        tracing::error!(
            scope = "runtime",
            kind = "runtime",
            thread = %thread,
            panic_location = %loc,
            "panic: {payload}"
        );
        prev(info);
    }));
}

#[cfg(debug_assertions)]
mod dev {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::sync::{Arc, Mutex, OnceLock};
    use std::time::{SystemTime, UNIX_EPOCH};
    use tauri::Emitter;
    use tracing::field::{Field, Visit};
    use tracing::{Event, Level, Subscriber};
    use tracing_subscriber::layer::{Context, SubscriberExt};
    use tracing_subscriber::util::SubscriberInitExt;
    use tracing_subscriber::{EnvFilter, Layer};

    pub struct DevSink {
        ring: Mutex<RingBuffer>,
        app: Mutex<Option<tauri::AppHandle>>,
        seq: AtomicU64,
    }

    impl Default for DevSink {
        fn default() -> Self {
            Self::new()
        }
    }

    impl DevSink {
        pub fn new() -> Self {
            Self {
                ring: Mutex::new(RingBuffer::new(RING_CAP)),
                app: Mutex::new(None),
                seq: AtomicU64::new(0),
            }
        }

        pub fn attach_app(&self, app: tauri::AppHandle) {
            if let Ok(mut guard) = self.app.lock() {
                *guard = Some(app);
            }
        }

        pub fn push(&self, entry: LogEntry) {
            if let Ok(mut ring) = self.ring.lock() {
                ring.push(entry.clone());
            }
            if let Ok(guard) = self.app.lock()
                && let Some(app) = guard.as_ref()
            {
                let _ = app.emit("log:entry", &entry);
            }
        }

        pub fn next_id(&self) -> String {
            let n = self.seq.fetch_add(1, Ordering::Relaxed) + 1;
            format!("r-{n}")
        }

        pub fn snapshot(&self) -> Vec<LogEntry> {
            self.ring.lock().map(|r| r.snapshot()).unwrap_or_default()
        }

        pub fn clear(&self) {
            if let Ok(mut ring) = self.ring.lock() {
                ring.clear();
            }
        }
    }

    static SINK: OnceLock<Arc<DevSink>> = OnceLock::new();

    fn global_sink() -> Arc<DevSink> {
        SINK.get_or_init(|| Arc::new(DevSink::new())).clone()
    }

    struct FieldCollector {
        message: Option<String>,
        kind: Option<String>,
        scope: Option<String>,
        stack: Option<String>,
        fields: BTreeMap<String, serde_json::Value>,
    }

    impl FieldCollector {
        fn new() -> Self {
            Self {
                message: None,
                kind: None,
                scope: None,
                stack: None,
                fields: BTreeMap::new(),
            }
        }

        fn insert_string(&mut self, name: &str, value: String) {
            match name {
                "message" => self.message = Some(value),
                "kind" => self.kind = Some(value),
                "scope" => self.scope = Some(value),
                "stack" => self.stack = Some(value),
                _ => {
                    self.fields
                        .insert(name.to_string(), redact_field(name, serde_json::Value::String(value)));
                }
            }
        }
    }

    impl Visit for FieldCollector {
        fn record_str(&mut self, field: &Field, value: &str) {
            self.insert_string(field.name(), value.to_string());
        }

        fn record_debug(&mut self, field: &Field, value: &dyn std::fmt::Debug) {
            self.insert_string(field.name(), format!("{value:?}"));
        }

        fn record_i64(&mut self, field: &Field, value: i64) {
            let name = field.name();
            self.fields
                .insert(name.to_string(), redact_field(name, serde_json::Value::from(value)));
        }

        fn record_u64(&mut self, field: &Field, value: u64) {
            let name = field.name();
            self.fields
                .insert(name.to_string(), redact_field(name, serde_json::Value::from(value)));
        }

        fn record_f64(&mut self, field: &Field, value: f64) {
            let name = field.name();
            if let Some(num) = serde_json::Number::from_f64(value) {
                self.fields
                    .insert(name.to_string(), redact_field(name, serde_json::Value::Number(num)));
            }
        }

        fn record_bool(&mut self, field: &Field, value: bool) {
            let name = field.name();
            self.fields
                .insert(name.to_string(), redact_field(name, serde_json::Value::Bool(value)));
        }
    }

    pub struct WispLayer {
        sink: Arc<DevSink>,
    }

    impl WispLayer {
        pub fn with_sink(sink: Arc<DevSink>) -> Self {
            Self { sink }
        }
    }

    impl<S: Subscriber> Layer<S> for WispLayer {
        fn on_event(&self, event: &Event<'_>, _ctx: Context<'_, S>) {
            let meta = event.metadata();
            let mut collector = FieldCollector::new();
            event.record(&mut collector);

            let kind = collector.kind.as_deref().and_then(LogKind::parse);
            let level = match *meta.level() {
                Level::ERROR => LogLevel::Error,
                Level::WARN => LogLevel::Warn,
                Level::INFO => {
                    if kind.is_none() {
                        return;
                    }
                    LogLevel::Ext
                }
                _ => return,
            };

            let scope = collector.scope.unwrap_or_else(|| {
                let target = meta.target();
                target
                    .strip_prefix("wisp_lib::")
                    .or_else(|| target.strip_prefix("wisp::"))
                    .unwrap_or(target)
                    .to_string()
            });

            let message = redact_text(&collector.message.unwrap_or_else(|| meta.name().to_string()));

            let location = match (meta.file(), meta.line()) {
                (Some(file), Some(line)) => {
                    let base = Path::new(file).file_name().and_then(|s| s.to_str()).unwrap_or(file);
                    Some(format!("{base}:{line}"))
                }
                _ => None,
            };

            let ts = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);

            let entry = LogEntry {
                id: self.sink.next_id(),
                ts,
                level,
                side: "rust".to_string(),
                scope,
                kind,
                message,
                fields: if collector.fields.is_empty() {
                    None
                } else {
                    Some(collector.fields)
                },
                location,
                stack: collector.stack.map(|s| redact_text(&s)),
                count: None,
            };

            self.sink.push(entry);
        }
    }

    pub fn default_filter() -> EnvFilter {
        EnvFilter::try_from_env("WISP_LOG").unwrap_or_else(|_| EnvFilter::new("wisp_lib=info,wisp=info,warn"))
    }

    pub fn init() {
        let sink = global_sink();
        let _ = tracing_subscriber::registry()
            .with(default_filter())
            .with(
                tracing_subscriber::fmt::layer()
                    .compact()
                    .with_file(true)
                    .with_line_number(true)
                    .with_target(true)
                    .with_writer(std::io::stderr),
            )
            .with(WispLayer::with_sink(sink))
            .try_init();
        install_panic_hook();
    }

    pub fn attach_app(app: tauri::AppHandle) {
        global_sink().attach_app(app);
    }

    pub fn history() -> Vec<LogEntry> {
        global_sink().snapshot()
    }

    pub fn clear() {
        global_sink().clear();
    }
}

#[cfg(debug_assertions)]
pub use dev::{DevSink, WispLayer, attach_app, default_filter, init};

#[cfg(not(debug_assertions))]
pub fn init() {
    use tracing_subscriber::EnvFilter;
    use tracing_subscriber::layer::SubscriberExt;
    use tracing_subscriber::util::SubscriberInitExt;

    let _ = tracing_subscriber::registry()
        .with(EnvFilter::new("warn"))
        .with(tracing_subscriber::fmt::layer().compact().with_writer(std::io::stderr))
        .try_init();
    install_panic_hook();
}

#[cfg(not(debug_assertions))]
pub fn attach_app(_app: tauri::AppHandle) {}

#[tauri::command]
pub fn log_history() -> Vec<LogEntry> {
    #[cfg(debug_assertions)]
    {
        dev::history()
    }
    #[cfg(not(debug_assertions))]
    {
        Vec::new()
    }
}

#[tauri::command]
pub fn log_clear() {
    #[cfg(debug_assertions)]
    {
        dev::clear();
    }
}
