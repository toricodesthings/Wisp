use wisp_lib::lyrics::*;

#[test]
fn clean_track_query_strips_edition_noise() {
    let c = |t: &str| clean_track_query(t, "LiSA - Topic", "After Hours (Deluxe)").0;
    assert_eq!(c("Blinding Lights (Remastered 2018)"), "Blinding Lights");
    assert_eq!(c("Blinding Lights - Single Version"), "Blinding Lights");
    assert_eq!(c("Song (feat. Sora)"), "Song");
    assert_eq!(c("Song (Official Video)"), "Song");
    assert_eq!(c("Song (Piano)"), "Song (Piano)");
    let (_, artist, album) = clean_track_query("x", "A, B & C", "After Hours (Deluxe)");
    assert_eq!((artist.as_str(), album.as_str()), ("A", "After Hours"));
}

#[test]
fn strip_credits_removes_only_the_leading_block() {
    let netease = "[00:00.000] 作词 : LiSA\n[00:00.100] 作曲 : 草野華余子\n[00:00.200] 编曲 : x\n[00:00.780]強くなれる理由を知った\n[00:05.000]Note: keep this";
    let out = strip_credits(netease, "紅蓮華", "LiSA");
    assert_eq!(out.lines().count(), 2);
    assert!(out.starts_with("[00:00.780]強くなれる"));
    assert!(out.contains("Note: keep this"));
    let kugou = "[00:00.00]紅蓮華 - LiSA\n[00:01.00]词：LiSA\n[00:02.00]曲：x\n[00:03.00]強くなれる";
    assert_eq!(strip_credits(kugou, "紅蓮華", "LiSA"), "[00:03.00]強くなれる");
}

#[test]
fn pick_netease_uses_song_id_and_gates_title_artist_and_duration() {
    let songs: Vec<NeteaseSong> = serde_json::from_str(
        r#"[{"id":1,"name":"Other","artists":[{"name":"The Weeknd"}],"duration":200000},
            {"id":2,"name":"Blinding Lights","artists":[{"name":"Cover Band"}],"duration":200045},
            {"id":3,"name":"Blinding Lights","artists":[{"name":"The Weeknd"}],"duration":200045}]"#,
    )
    .unwrap();
    assert_eq!(
        pick_netease(&songs, "Blinding Lights", "The Weeknd", Some(200_000)),
        Some(3)
    );
    assert_eq!(
        pick_netease(&songs, "Blinding Lights", "Someone Else", Some(200_000)),
        None
    );
    assert_eq!(
        pick_netease(&songs, "Blinding Lights", "The Weeknd", Some(250_000)),
        None
    );
    assert_eq!(pick_netease(&songs, "Other", "The Weeknd", Some(210_000)), None);
}

#[test]
fn lrclib_synced_needs_a_close_duration_and_plain_loses_to_synced() {
    let c: Vec<Lrclib> = serde_json::from_str(
        r#"[{"trackName":"Song","artistName":"A","duration":200,"syncedLyrics":"[00:01.00]x"},
            {"trackName":"Song","artistName":"A","duration":300,"plainLyrics":"x"}]"#,
    )
    .unwrap();
    assert_eq!(pick_lrclib(&c, "Song", "A", Some(300.0)).unwrap().kind, Kind::Plain);
    assert_eq!(pick_lrclib(&c, "Song", "A", Some(203.0)).unwrap().kind, Kind::Synced);
    let held = LyricsPayload {
        kind: Kind::Plain,
        text: "p".into(),
    };
    assert_eq!(
        better(
            held.clone(),
            LyricsPayload {
                kind: Kind::None,
                text: String::new()
            }
        ),
        held
    );
}

#[test]
fn cache_expires_misses_sooner_and_evicts_oldest() {
    let miss = LyricsPayload {
        kind: Kind::None,
        text: String::new(),
    };
    let hit = LyricsPayload {
        kind: Kind::Plain,
        text: "x".into(),
    };
    let mut e = Vec::new();
    cache_put(&mut e, "m".into(), miss, 0);
    cache_put(&mut e, "h".into(), hit.clone(), 0);
    let day = 24 * 3_600_000;
    assert!(cache_get(&e, "m", day + 1).is_none());
    assert_eq!(cache_get(&e, "h", day + 1), Some(hit));
    for i in 0..600 {
        cache_put(
            &mut e,
            format!("k{i}"),
            LyricsPayload {
                kind: Kind::Plain,
                text: String::new(),
            },
            0,
        );
    }
    assert_eq!(e.len(), 500);
    assert!(cache_get(&e, "h", 1).is_none());
}

#[tokio::test]
async fn concurrent_lookups_for_one_track_run_the_loader_once() {
    use std::sync::atomic::{AtomicUsize, Ordering};
    let cache = LyricsCache::new();
    let runs = AtomicUsize::new(0);
    let load = || async {
        runs.fetch_add(1, Ordering::SeqCst);
        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
        Ok(LyricsPayload {
            kind: Kind::Plain,
            text: "la".into(),
        })
    };
    let got = tokio::join!(
        cache.get_or_fetch("k".into(), load()),
        cache.get_or_fetch("k".into(), load()),
        cache.get_or_fetch("k".into(), load()),
        cache.get_or_fetch("k".into(), load()),
    );
    assert_eq!(runs.load(Ordering::SeqCst), 1);
    for r in [&got.0, &got.1, &got.2, &got.3] {
        assert_eq!(r.as_ref().unwrap().text, "la");
    }
    cache.get_or_fetch("k".into(), load()).await.unwrap();
    assert_eq!(runs.load(Ordering::SeqCst), 1, "later calls hit the cache");
}
