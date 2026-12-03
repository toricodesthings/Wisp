use std::collections::HashMap;
use std::future::Future;
use std::hash::Hash;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tokio::sync::OnceCell;

/// One lazy connection pool for every stateless call, so cold boot builds no TLS context.
pub fn client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent(concat!("Wisp/", env!("CARGO_PKG_VERSION")))
            .connect_timeout(Duration::from_secs(5))
            .pool_idle_timeout(Duration::from_secs(60))
            .tcp_keepalive(Duration::from_secs(30))
            .build()
            .expect("shared http client")
    })
}

pub(crate) async fn logged_send(
    scope: &'static str,
    service: &'static str,
    method: &str,
    url: &str,
    req: reqwest::RequestBuilder,
) -> Result<reqwest::Response, reqwest::Error> {
    let started = Instant::now();
    match req.send().await {
        Ok(r) => {
            crate::logging::http_done(
                scope,
                service,
                method,
                url,
                Ok(r.status().as_u16()),
                started.elapsed().as_millis() as u64,
            );
            Ok(r)
        }
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                scope,
                service,
                method,
                url,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            Err(e)
        }
    }
}

/// Concurrent calls with the same key share one run of the work and all get its result.
pub struct Singleflight<K, T> {
    runs: Mutex<HashMap<K, Arc<OnceCell<T>>>>,
}

impl<K, T> Default for Singleflight<K, T> {
    fn default() -> Self {
        Self {
            runs: Mutex::new(HashMap::new()),
        }
    }
}

impl<K: Hash + Eq + Clone, T: Clone> Singleflight<K, T> {
    pub async fn run(&self, key: K, work: impl Future<Output = T>) -> T {
        let cell = {
            let mut runs = self.runs.lock().unwrap_or_else(|e| e.into_inner());
            runs.entry(key.clone()).or_default().clone()
        };
        let out = cell.get_or_init(|| work).await.clone();
        let mut runs = self.runs.lock().unwrap_or_else(|e| e.into_inner());
        if runs.get(&key).is_some_and(|c| Arc::ptr_eq(c, &cell)) {
            runs.remove(&key);
        }
        out
    }
}
