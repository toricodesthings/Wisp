use base64::{Engine, engine::general_purpose::STANDARD};
use wisp_lib::finance::{
    FinanceState, KrakenFrame, MarketKind, backoff_secs, dedupe_headlines, kraken_timeframe, parse_chart,
    parse_coinbase, parse_coinbase_ack, parse_fng, parse_kraken, parse_kraken_ohlc, parse_paprika, parse_rss,
    parse_search, parse_spark, parse_yahoo_frame, rest_backoff_secs, timeframe, valid_chart_symbol, valid_currency,
    yahoo_rss_url,
};

fn spark_quote(now: i64, symbol: &str) -> wisp_lib::finance::Quote {
    let quotes = parse_spark(include_str!("fixtures/finance/spark.json"), now);
    assert_eq!(quotes.len(), 4);
    quotes.into_iter().find(|q| q.symbol == symbol).unwrap()
}

#[test]
fn spark_parses_equity_prices_and_session() {
    let aapl = spark_quote(1_796_014_000, "AAPL");
    assert_eq!(aapl.currency, "USD");
    assert!((aapl.price - 234.18).abs() < 1e-6);
    assert!((aapl.prev_close - 232.23).abs() < 1e-6);
    assert_eq!(aapl.spark.len(), 3);
    assert!(aapl.open);
    assert!(!spark_quote(1_796_030_000, "AAPL").open);
}

#[test]
fn spark_parses_equity_day_range_and_volume() {
    let aapl = spark_quote(1_796_014_000, "AAPL");
    assert_eq!(
        (aapl.day_high, aapl.day_low, aapl.volume),
        (Some(235.0), Some(231.9), Some(41_000_000.0))
    );
}

#[test]
fn spark_parses_crypto_yields_and_minor_currency() {
    let quote = |symbol| spark_quote(1_796_014_000, symbol);
    let btc = quote("BTC-USD");
    assert_eq!((btc.kind, btc.open), (MarketKind::Crypto, true));
    let tnx = quote("^TNX");
    assert_eq!(tnx.kind, MarketKind::Bond);
    assert!((tnx.price - 4.936).abs() < 1e-6);
    let vod = quote("VOD.L");
    assert_eq!(vod.currency, "GBp");
    assert!((vod.price - 103.95).abs() < 1e-6);
}

#[test]
fn chart_drops_nulls_slices_keep_and_computes_market_open() {
    let body = include_str!("fixtures/finance/chart.json");
    let open = parse_chart(body, None, 1500).unwrap();
    assert!(open.open);
    assert_eq!(open.candles.len(), 3);

    let closed = parse_chart(body, Some(2), 2500).unwrap();
    assert!(!closed.open);
    assert_eq!(closed.candles.len(), 2);
    assert!((closed.candles[1].c - 142.84).abs() < 1e-6);

    assert_eq!(timeframe("1H"), ("5d", "1m", Some(60)));
    assert_eq!(timeframe("4H"), ("5d", "5m", Some(48)));
    assert_eq!(timeframe("All"), ("max", "1wk", None));
}

#[test]
fn search_maps_kinds_and_filters_unsupported_quote_types() {
    let hits = parse_search(include_str!("fixtures/finance/search.json"));
    assert_eq!(hits.len(), 3);
    assert_eq!(hits[0].kind, MarketKind::Crypto);
    assert_eq!(hits[1].kind, MarketKind::Stock);
    assert_eq!(hits[2].kind, MarketKind::Metal);

    let oil = parse_search(r#"{"quotes":[{"symbol":"CL=F","quoteType":"FUTURE"}]}"#);
    assert_eq!(oil[0].kind, MarketKind::Stock);
}

fn push_varint(buf: &mut Vec<u8>, mut v: u64) {
    loop {
        let mut b = (v & 0x7f) as u8;
        v >>= 7;
        if v != 0 {
            b |= 0x80;
        }
        buf.push(b);
        if v == 0 {
            break;
        }
    }
}

#[test]
fn yahoo_v2_protobuf_frame_decodes_and_skips_unknown_fields() {
    let mut pb = Vec::new();
    push_varint(&mut pb, (1 << 3) | 2);
    push_varint(&mut pb, 7);
    pb.extend_from_slice(b"BTC-USD");
    push_varint(&mut pb, (2 << 3) | 5);
    pb.extend_from_slice(&60255.01_f32.to_le_bytes());
    let ts: i64 = 1_796_014_177_000;
    let zz = ((ts << 1) ^ (ts >> 63)) as u64;
    push_varint(&mut pb, 3 << 3);
    push_varint(&mut pb, zz);
    push_varint(&mut pb, 99 << 3);
    push_varint(&mut pb, 42);
    push_varint(&mut pb, (4 << 3) | 2);
    push_varint(&mut pb, 3);
    pb.extend_from_slice(b"USD");

    let envelope = format!(r#"{{"type":"pricing","message":"{}"}}"#, STANDARD.encode(pb));
    let tick = parse_yahoo_frame(&envelope).unwrap();
    assert_eq!(tick.symbol, "BTC-USD");
    assert!((tick.price - 60255.01).abs() < 0.05);
    assert_eq!(tick.time_ms, 1_796_014_177_000);
    assert_eq!(tick.currency.as_deref(), Some("USD"));
    assert!(tick.regular);
}

fn yahoo_frame(id: &str, market_hours: Option<u64>) -> String {
    let mut pb = Vec::new();
    push_varint(&mut pb, (1 << 3) | 2);
    push_varint(&mut pb, id.len() as u64);
    pb.extend_from_slice(id.as_bytes());
    push_varint(&mut pb, (2 << 3) | 5);
    pb.extend_from_slice(&180.5_f32.to_le_bytes());
    if let Some(h) = market_hours {
        push_varint(&mut pb, 7 << 3);
        push_varint(&mut pb, h);
    }
    format!(r#"{{"type":"pricing","message":"{}"}}"#, STANDARD.encode(pb))
}

#[test]
fn yahoo_frame_flags_only_regular_session_stock_ticks() {
    assert!(parse_yahoo_frame(&yahoo_frame("AAPL", Some(1))).unwrap().regular);
    assert!(!parse_yahoo_frame(&yahoo_frame("AAPL", Some(2))).unwrap().regular);
    assert!(!parse_yahoo_frame(&yahoo_frame("AAPL", None)).unwrap().regular);
    assert!(parse_yahoo_frame(&yahoo_frame("XMR-USD", None)).unwrap().regular);
}

#[test]
fn coinbase_ticks_and_acks_parse() {
    let ticks = parse_coinbase(include_str!("fixtures/finance/coinbase_ticker.json"));
    assert_eq!(ticks.len(), 2);
    assert_eq!(ticks[0].symbol, "BTC-USD");
    assert!((ticks[0].price - 96428.50).abs() < 1e-6);

    let ack = parse_coinbase_ack(include_str!("fixtures/finance/coinbase_ack.json")).unwrap();
    assert_eq!(ack, vec!["BTC-USD", "ETH-USD"]);
}

#[test]
fn kraken_frames_parse_or_reject() {
    let kr = parse_kraken(include_str!("fixtures/finance/kraken_ticker.json"));
    assert!(matches!(kr, KrakenFrame::Ticks(ref t) if t[0].symbol == "XMR-USD" && (t[0].price - 192.45).abs() < 1e-6));

    let kr_err = parse_kraken(include_str!("fixtures/finance/kraken_error.json"));
    assert_eq!(kr_err, KrakenFrame::Rejected("FOOBAR-USD".to_string()));
    assert_eq!(parse_kraken(r#"{"channel":"heartbeat"}"#), KrakenFrame::Ignore);
}

#[test]
fn paprika_dominance_parses() {
    let dom = parse_paprika(include_str!("fixtures/finance/paprika_global.json")).unwrap();
    assert!((dom - 56.18).abs() < 1e-6);
}

#[test]
fn backoff_matches_spec() {
    assert_eq!(
        (0..7).map(backoff_secs).collect::<Vec<_>>(),
        vec![1, 2, 4, 8, 16, 30, 30]
    );
    assert_eq!(
        (1..=5).map(rest_backoff_secs).collect::<Vec<_>>(),
        vec![15, 30, 60, 120, 120]
    );
}

#[test]
fn symbol_and_currency_validation_rejects_injection() {
    for symbol in ["BTC-USD", "^TNX", "GC=F", "VOD.L"] {
        assert!(valid_chart_symbol(symbol), "{symbol}");
    }
    for symbol in ["../v1/search", "AAPL?x=1"] {
        assert!(!valid_chart_symbol(symbol), "{symbol}");
    }
    assert_eq!(
        ["USD", "GBP", "usd", "USD?x=1"].map(valid_currency),
        [true, true, false, false]
    );
}

#[test]
fn yahoo_rss_url_encodes_the_symbol() {
    assert_eq!(
        yahoo_rss_url("^TNX").as_deref(),
        Some("https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5ETNX&region=US&lang=en-US")
    );
    assert_eq!(yahoo_rss_url("AAPL&region=GB"), None);
}

#[test]
fn fng_parses_today_and_yesterday() {
    assert_eq!(parse_fng(include_str!("fixtures/finance/fng.json")), vec![74, 68]);
}

#[test]
fn rss_dedupes_and_tags_headlines() {
    let deduped = fixture_headlines();
    assert_eq!(deduped.len(), 2);
    assert_eq!(deduped[0].0.symbol, "NVDA");
    assert_eq!(deduped[0].0.title, "AI data-center demand lifts NVIDIA outlook");
    assert_eq!(deduped[1].0.symbol, "BTC");
    assert_eq!(deduped[1].0.market, MarketKind::Crypto);
}

fn fixture_headlines() -> Vec<(wisp_lib::finance::Headline, String)> {
    let pins = ["NVDA".to_string(), "BTC".to_string()];
    let raw = parse_rss(include_str!("fixtures/finance/rss.xml"), Some("NVDA"), &pins, "Feed");
    dedupe_headlines(raw, 12)
}

#[test]
fn headline_lookup_only_returns_known_urls() {
    let (headline, url) = fixture_headlines().remove(0);
    let state = FinanceState::default();
    state.insert_headline_url(headline.id.clone(), url);
    assert_eq!(
        state.lookup_headline_url(&headline.id).as_deref(),
        Some("https://example.com/nvda-outlook")
    );
    assert_eq!(state.lookup_headline_url("unknown-id"), None);
}

#[test]
fn rss_resolves_entities_and_dates() {
    let entities_xml = r#"<?xml version="1.0"?><rss><channel><item>
        <title>Goldman Sachs lifts S&amp;P 500&#39;s target</title>
        <link>https://example.com/gs?a=1&amp;b=2</link>
        <pubDate>Mon, 30 Nov 2026 06:15:00 GMT</pubDate>
    </item></channel></rss>"#;
    let parsed = parse_rss(entities_xml, Some("GS"), &[], "CNBC");
    assert_eq!(parsed.len(), 1);
    assert_eq!(parsed[0].0.title, "Goldman Sachs lifts S&P 500's target");
    assert_eq!(parsed[0].1, "https://example.com/gs?a=1&b=2");
    assert_eq!(parsed[0].0.symbol, "GS");
    assert_eq!(parsed[0].0.published_at, 1_796_019_300_000);
}

#[test]
fn general_feed_keeps_only_stories_about_pins() {
    let xml = r#"<rss><channel>
        <item><title>Bitcoin slides below $60K</title><link>https://example.com/a</link></item>
        <item><title>XRP rallies on ETF news</title><link>https://example.com/b</link></item>
        <item><title>World Liberty owed $100 million</title><link>https://example.com/c</link></item>
        <item><title>Goldman raises targets</title><link>https://example.com/d</link></item>
    </channel></rss>"#;
    let pins = ["BTC".to_string(), "XRP".to_string(), "XAU".to_string()];
    let symbols: Vec<String> = parse_rss(xml, None, &pins, "CoinDesk")
        .into_iter()
        .map(|(h, _)| h.symbol)
        .collect();
    assert_eq!(symbols, vec!["BTC", "XRP"]);
}

#[test]
fn kraken_ohlc_parses_rows_keeps_tail_and_rejects_errors() {
    let body = r#"{"error":[],"result":{"XXBTZUSD":[[100,"1","3","0.5","2","x","y",1],[160,"2","4","1","3","x","y",1],[220,"3","5","2","4","x","y",1]],"last":220}}"#;
    let all = parse_kraken_ohlc(body, None).unwrap();
    assert_eq!(all.candles.len(), 3);
    assert_eq!(all.candles[0].t, 100_000);
    let tail = parse_kraken_ohlc(body, Some(2)).unwrap();
    assert!((tail.candles[1].c - 4.0).abs() < 1e-9 && tail.open);
    assert!(parse_kraken_ohlc(r#"{"error":["EGeneral:Invalid arguments"]}"#, None).is_none());
    assert_eq!(kraken_timeframe("All"), (10080, None));
}

#[test]
fn heartbeat_frames_yield_no_ticks_and_ticker_frames_do() {
    assert!(
        parse_coinbase(r#"{"channel":"heartbeats","events":[{"current_time":"x","heartbeat_counter":1}]}"#).is_empty()
    );
    let ticker = r#"{"channel":"ticker","events":[{"type":"update","tickers":[{"product_id":"BTC-USD","price":"64000.5"},{"product_id":"ETH-USD"}]}]}"#;
    let ticks = parse_coinbase(ticker);
    assert_eq!(
        (ticks.len(), ticks[0].symbol.as_str(), ticks[0].price),
        (1, "BTC-USD", 64000.5)
    );
    assert_eq!(
        parse_kraken(r#"{"channel":"status","data":[{"system":"online"}]}"#),
        KrakenFrame::Ignore
    );
}

#[test]
fn rss_handles_multibyte_pins_and_less_than_signs_without_panicking_or_truncating() {
    let xml = r#"<rss><channel>
        <item>
            <title>100€STR volume spikes before €STR fixing</title>
            <link>https://example.com/estr</link>
        </item>
        <item>
            <title><![CDATA[<b>NVIDIA</b> holds &lt;4.5% spread &amp; &gt;2x demand]]></title>
            <link>https://example.com/nvda</link>
        </item>
    </channel></rss>"#;
    let pins = ["€STR".to_string(), "NVDA".to_string()];
    let items = parse_rss(xml, None, &pins, "Feed");
    assert_eq!(items.len(), 2);
    assert_eq!(items[0].0.symbol, "€STR");
    assert_eq!(items[1].0.title, "NVIDIA holds <4.5% spread & >2x demand");
}
