use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::State;
use tauri::ipc::Channel;

const HOST: &str = "https://speed.cloudflare.com";
const REQUEST_TIMEOUT: Duration = Duration::from_secs(90);
const PING_COUNT: usize = 10;
const MIN_RATED: u64 = 10_000_000;
const STEP: Duration = Duration::from_millis(100);
const WINDOW: Duration = Duration::from_secs(1);
// Cloudflare's own cut-off idea: once a phase has run this long, bigger transfers add time and data, not accuracy.
const ENOUGH: Duration = Duration::from_secs(8);
pub const PLAN_DOWN: [u64; 8] = [
    1_000_000,
    10_000_000,
    25_000_000,
    25_000_000,
    25_000_000,
    25_000_000,
    100_000_000,
    100_000_000,
];
pub const PLAN_UP: [u64; 6] = [1_000_000, 10_000_000, 10_000_000, 10_000_000, 10_000_000, 25_000_000];

#[derive(Clone, serde::Serialize)]
#[serde(tag = "event", rename_all = "camelCase")]
pub enum SpeedEvent {
    Server { city: String },
    Ping { ms: f64, jitter: f64 },
    Live { phase: u8, mbps: f64, progress: f64 },
    Done { down: f64, up: f64, ping: f64, jitter: f64 },
    Stopped { reason: String },
}

fn sorted(values: &[f64]) -> Vec<f64> {
    let mut v = values.to_vec();
    v.sort_by(|a, b| a.total_cmp(b));
    v
}

pub fn median(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let v = sorted(values);
    let mid = v.len() / 2;
    if v.len() % 2 == 1 {
        v[mid]
    } else {
        (v[mid - 1] + v[mid]) / 2.0
    }
}

/// Mean absolute difference of consecutive samples.
pub fn jitter(values: &[f64]) -> f64 {
    if values.len() < 2 {
        return 0.0;
    }
    values.windows(2).map(|w| (w[1] - w[0]).abs()).sum::<f64>() / (values.len() - 1) as f64
}

pub fn percentile90(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let v = sorted(values);
    v[((v.len() as f64 * 0.9).ceil() as usize).clamp(1, v.len()) - 1]
}

fn mbps(bytes: u64, secs: f64) -> f64 {
    if secs <= 0.0 {
        0.0
    } else {
        bytes as f64 * 8.0 / 1e6 / secs
    }
}

/// One rolling window per phase, so request boundaries don't restart the reading.
#[derive(Default)]
pub struct Meter {
    window: VecDeque<(Instant, u64)>,
}

impl Meter {
    /// Bytes moved so far in the phase → Mb/s over the last second, at most once per `STEP`.
    pub fn sample(&mut self, now: Instant, moved: u64) -> Option<f64> {
        if self.window.back().is_some_and(|&(t, _)| now.duration_since(t) < STEP) {
            return None;
        }
        self.window.push_back((now, moved));
        while self.window.len() > 2 && now.duration_since(self.window[0].0) > WINDOW {
            self.window.pop_front();
        }
        let (t0, b0) = self.window[0];
        let dt = now.duration_since(t0);
        (dt >= STEP).then(|| mbps(moved.saturating_sub(b0), dt.as_secs_f64()))
    }
}

#[derive(Default)]
pub struct SpeedState {
    cancel: Arc<AtomicBool>,
    running: AtomicBool,
}

enum Stop {
    Cancelled,
    Failed(String, String),
}

async fn until_cancelled<T>(
    cancel: &AtomicBool,
    work: impl Future<Output = Result<T, reqwest::Error>>,
    mut tick: impl FnMut(),
) -> Result<T, Stop> {
    tokio::pin!(work);
    loop {
        tokio::select! {
            out = &mut work => return out.map_err(|e| Stop::Failed(short(&e), e.to_string())),
            _ = tokio::time::sleep(STEP) => {
                if cancel.load(Ordering::Relaxed) { return Err(Stop::Cancelled); }
                tick();
            }
        }
    }
}

fn short(e: &reqwest::Error) -> String {
    if e.is_timeout() {
        "the connection timed out".into()
    } else if e.is_connect() {
        "could not reach Cloudflare".into()
    } else {
        "the transfer was interrupted".into()
    }
}

async fn twice<T, F, Fut>(phase: &'static str, mut attempt: F) -> Result<T, Stop>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<T, Stop>>,
{
    match attempt().await {
        Err(Stop::Failed(_, detail)) => {
            tracing::warn!(scope = "speedtest", service = "cloudflare", phase = phase, err = %detail, "speedtest phase retrying");
            attempt().await
        }
        other => other,
    }
}

async fn download(client: &reqwest::Client, bytes: u64, cancel: &AtomicBool, moved: impl Fn(u64)) -> Result<f64, Stop> {
    let mut resp = until_cancelled(
        cancel,
        async {
            client
                .get(format!("{HOST}/__down?bytes={bytes}"))
                .header(reqwest::header::ACCEPT_ENCODING, "identity")
                .timeout(REQUEST_TIMEOUT)
                .send()
                .await?
                .error_for_status()
        },
        || {},
    )
    .await?;
    let start = Instant::now();
    let mut got = 0u64;
    while let Some(chunk) = until_cancelled(cancel, resp.chunk(), || {}).await? {
        got += chunk.len() as u64;
        moved(got);
    }
    Ok(mbps(got, start.elapsed().as_secs_f64()))
}

static ZEROS: [u8; 64 * 1024] = [0; 64 * 1024];

// The body is streamed in 64 KiB chunks so progress can be read while the request is in flight.
async fn upload(client: &reqwest::Client, bytes: u64, cancel: &AtomicBool, moved: impl Fn(u64)) -> Result<f64, Stop> {
    let sent = Arc::new(AtomicU64::new(0));
    let counter = sent.clone();
    let body = futures_util::stream::unfold(0u64, move |done| {
        let counter = counter.clone();
        async move {
            (done < bytes).then(|| {
                let n = (bytes - done).min(ZEROS.len() as u64);
                counter.store(done + n, Ordering::Relaxed);
                (Ok::<_, std::io::Error>(&ZEROS[..n as usize]), done + n)
            })
        }
    });
    let start = Instant::now();
    until_cancelled(
        cancel,
        async {
            client
                .post(format!("{HOST}/__up"))
                .timeout(REQUEST_TIMEOUT)
                .header(reqwest::header::CONTENT_LENGTH, bytes)
                .body(reqwest::Body::wrap_stream(body))
                .send()
                .await?
                .error_for_status()?
                .bytes()
                .await
        },
        || moved(sent.load(Ordering::Relaxed)),
    )
    .await?;
    Ok(mbps(bytes, start.elapsed().as_secs_f64()))
}

fn live(meter: &Mutex<Meter>, emit: &impl Fn(SpeedEvent), phase: u8, moved: u64, total: u64) {
    if let Some(mbps) = meter
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
        .sample(Instant::now(), moved)
    {
        emit(SpeedEvent::Live {
            phase,
            mbps,
            progress: (moved as f64 / total as f64).min(1.0),
        });
    }
}

/// Requests ≥ `MIN_RATED` set the result; a slow link that never got that far falls back to what it did move.
fn phase_rate(rates: &[(u64, f64)]) -> f64 {
    let rated: Vec<f64> = rates.iter().filter(|(b, _)| *b >= MIN_RATED).map(|(_, r)| *r).collect();
    if rated.is_empty() {
        percentile90(&rates.iter().map(|(_, r)| *r).collect::<Vec<_>>())
    } else {
        percentile90(&rated)
    }
}

async fn run(client: &reqwest::Client, cancel: &AtomicBool, emit: &impl Fn(SpeedEvent)) -> Result<(), Stop> {
    let total_start = Instant::now();
    let meta_url = format!("{HOST}/meta");
    let meta_start = Instant::now();
    let meta_resp = match until_cancelled(cancel, client.get(&meta_url).timeout(REQUEST_TIMEOUT).send(), || {}).await {
        Ok(r) => r,
        Err(Stop::Failed(reason, detail)) => {
            crate::logging::http_done(
                "speedtest",
                "cloudflare",
                "GET",
                &meta_url,
                Err(&detail),
                meta_start.elapsed().as_millis() as u64,
            );
            return Err(Stop::Failed(reason, detail));
        }
        Err(Stop::Cancelled) => return Err(Stop::Cancelled),
    };
    let meta_status = meta_resp.status().as_u16();
    crate::logging::http_done(
        "speedtest",
        "cloudflare",
        "GET",
        &meta_url,
        Ok(meta_status),
        meta_start.elapsed().as_millis() as u64,
    );
    let meta_resp = meta_resp
        .error_for_status()
        .map_err(|e| Stop::Failed(short(&e), e.to_string()))?;
    let meta: serde_json::Value = until_cancelled(cancel, meta_resp.json(), || {}).await?;
    let city = meta["city"]
        .as_str()
        .or(meta["colo"].as_str())
        .unwrap_or("nearest")
        .to_string();
    emit(SpeedEvent::Server { city });

    let mut pings = Vec::with_capacity(PING_COUNT);
    for _ in 0..PING_COUNT {
        let ms = twice("ping", || async {
            let t = Instant::now();
            until_cancelled(
                cancel,
                async {
                    client
                        .get(format!("{HOST}/__down?bytes=0"))
                        .timeout(REQUEST_TIMEOUT)
                        .send()
                        .await?
                        .error_for_status()
                },
                || {},
            )
            .await?;
            Ok(t.elapsed().as_secs_f64() * 1000.0)
        })
        .await?;
        pings.push(ms);
    }
    let (ping, jit) = (median(&pings), jitter(&pings));
    emit(SpeedEvent::Ping { ms: ping, jitter: jit });

    let total: u64 = PLAN_DOWN.iter().sum();
    let (meter, started) = (Mutex::new(Meter::default()), Instant::now());
    let (mut finished, mut rates) = (0u64, Vec::new());
    for &bytes in &PLAN_DOWN {
        let moved = |got: u64| live(&meter, emit, 1, finished + got, total);
        rates.push((
            bytes,
            twice("download", || download(client, bytes, cancel, moved)).await?,
        ));
        finished += bytes;
        if started.elapsed() >= ENOUGH {
            break;
        }
    }
    let down = phase_rate(&rates);

    let total: u64 = PLAN_UP.iter().sum();
    let (meter, started) = (Mutex::new(Meter::default()), Instant::now());
    let (mut finished, mut rates) = (0u64, Vec::new());
    for &bytes in &PLAN_UP {
        let moved = |sent: u64| live(&meter, emit, 2, finished + sent, total);
        rates.push((bytes, twice("upload", || upload(client, bytes, cancel, moved)).await?));
        finished += bytes;
        if started.elapsed() >= ENOUGH {
            break;
        }
    }
    let up = phase_rate(&rates);
    let total_ms = total_start.elapsed().as_millis() as u64;
    let summary = format!("down {down:.1} Mbps · up {up:.1} Mbps · ping {ping:.1} ms · jitter {jit:.1} ms");
    crate::logging::service_event(
        "speedtest",
        "cloudflare",
        "speed test done",
        Some(&summary),
        Some(total_ms),
        false,
    );
    emit(SpeedEvent::Done {
        down,
        up,
        ping,
        jitter: jit,
    });
    Ok(())
}

struct RunningGuard<'a>(&'a AtomicBool);

impl Drop for RunningGuard<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

#[tauri::command]
pub async fn speed_test(on_event: Channel<SpeedEvent>, state: State<'_, SpeedState>) -> Result<(), String> {
    if state.running.swap(true, Ordering::SeqCst) {
        return Ok(());
    }
    let _guard = RunningGuard(&state.running);
    state.cancel.store(false, Ordering::SeqCst);
    let emit = |e: SpeedEvent| {
        let _ = on_event.send(e);
    };
    let out = run(crate::http::client(), &state.cancel, &emit).await;
    if let Err(Stop::Failed(reason, detail)) = out {
        tracing::error!(scope = "speedtest", kind = "http", service = "cloudflare", reason = %reason, err = %detail, "speed test failed");
        emit(SpeedEvent::Stopped { reason });
    }
    Ok(())
}

#[tauri::command]
pub fn cancel_speed_test(state: State<'_, SpeedState>) {
    state.cancel.store(true, Ordering::SeqCst);
}
