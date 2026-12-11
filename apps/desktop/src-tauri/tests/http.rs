use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use tokio::sync::Notify;
use wisp_lib::http::{Singleflight, client};

#[test]
fn shared_client_returns_same_static_instance() {
    assert!(std::ptr::eq(client(), client()));
}

#[tokio::test]
async fn singleflight_coalesces_concurrent_same_key_and_runs_distinct_keys_independently() {
    let sf: Arc<Singleflight<&'static str, usize>> = Arc::new(Singleflight::default());
    let calls = Arc::new(AtomicUsize::new(0));
    let gate = Arc::new(Notify::new());

    let sf1 = Arc::clone(&sf);
    let c1 = Arc::clone(&calls);
    let g1 = Arc::clone(&gate);
    let t1 = tokio::spawn(async move {
        sf1.run("same", async move {
            g1.notified().await;
            c1.fetch_add(1, Ordering::SeqCst) + 1
        })
        .await
    });

    let sf2 = Arc::clone(&sf);
    let c2 = Arc::clone(&calls);
    let t2 = tokio::spawn(async move {
        sf2.run("same", async move { c2.fetch_add(1, Ordering::SeqCst) + 100 })
            .await
    });

    // Different key runs immediately without waiting for "same"
    let other = sf.run("other", async { 42 }).await;
    assert_eq!(other, 42);

    tokio::task::yield_now().await;
    gate.notify_waiters();

    let (r1, r2) = tokio::join!(t1, t2);
    assert_eq!(r1.ok(), Some(1));
    assert_eq!(r2.ok(), Some(1));
    assert_eq!(calls.load(Ordering::SeqCst), 1);

    // After completion, the key is removed so a subsequent call runs fresh work
    let next = sf.run("same", async { 99 }).await;
    assert_eq!(next, 99);
}
