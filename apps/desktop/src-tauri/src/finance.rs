use base64::{Engine, engine::general_purpose::STANDARD};
use futures_util::{SinkExt, StreamExt};
use quick_xml::Reader;
use quick_xml::events::Event;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::{Notify, mpsc, watch};
use tokio_tungstenite::tungstenite::{Message, client::IntoClientRequest};

const USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const YAHOO_SPARK: &str = "https://query1.finance.yahoo.com/v7/finance/spark";
const YAHOO_CHART: &str = "https://query1.finance.yahoo.com/v8/finance/chart";
const YAHOO_SEARCH: &str = "https://query1.finance.yahoo.com/v1/finance/search";
const KRAKEN_OHLC: &str = "https://api.kraken.com/0/public/OHLC";
const YAHOO_WS: &str = "wss://streamer.finance.yahoo.com/?version=2";
const COINBASE_WS: &str = "wss://advanced-trade-ws.coinbase.com";
const KRAKEN_WS: &str = "wss://ws.kraken.com/v2";
const COINPAPRIKA_GLOBAL: &str = "https://api.coinpaprika.com/v1/global";
const ALTERNATIVE_FNG: &str = "https://api.alternative.me/fng/?limit=8";
const CNBC_RSS: &str = "https://www.cnbc.com/id/10000664/device/rss/rss.html";
const COINDESK_RSS: &str = "https://www.coindesk.com/arc/outboundfeeds/rss";
const COINTELEGRAPH_RSS: &str = "https://cointelegraph.com/rss";

const REQUEST_TIMEOUT: Duration = Duration::from_secs(5);
const GRACE_STOP_SECS: u64 = 5;
const LIVE_TICK_WINDOW_MS: u64 = 60_000;
const CHART_CACHE_CAP: usize = 64;
const HEADLINE_URL_CAP: usize = 128;
const NEWS_STOCK_CAP: usize = 8;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MarketKind {
    Stock,
    Crypto,
    Metal,
    Bond,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Quote {
    pub symbol: String,
    pub name: Option<String>,
    pub exchange: Option<String>,
    pub instrument_type: Option<String>,
    pub price: f64,
    pub prev_close: f64,
    pub currency: String,
    pub kind: MarketKind,
    pub market_time: i64,
    pub open: bool,
    pub delayed: bool,
    pub spark: Vec<f32>,
    pub day_high: Option<f64>,
    pub day_low: Option<f64>,
    pub volume: Option<f64>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Candle {
    pub t: i64,
    pub o: f64,
    pub h: f64,
    pub l: f64,
    pub c: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChartPayload {
    pub candles: Vec<Candle>,
    pub open: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub symbol: String,
    pub name: String,
    pub kind: MarketKind,
    pub exchange: String,
    pub instrument_type: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Tick {
    pub symbol: String,
    pub price: f64,
    pub time_ms: i64,
    pub currency: Option<String>,
    pub regular: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub enum KrakenFrame {
    Ticks(Vec<Tick>),
    Rejected(String),
    Ignore,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuotesPayload {
    pub quotes: HashMap<String, Quote>,
    pub fx: HashMap<String, f64>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StatusPayload {
    pub live: bool,
    pub fetched_at: Option<u64>,
    pub error: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SentimentPayload {
    pub spy: Vec<f64>,
    pub vix: Vec<f64>,
    pub fng: Vec<u8>,
    pub fetched_at: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Headline {
    pub id: String,
    pub symbol: String,
    pub market: MarketKind,
    pub source: String,
    pub published_at: u64,
    pub title: String,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as u64)
}

fn now_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs() as i64)
}

pub fn timeframe(tf: &str) -> (&'static str, &'static str, Option<usize>) {
    match tf {
        "1H" => ("5d", "1m", Some(60)),
        "4H" => ("5d", "5m", Some(48)),
        "1D" => ("1d", "5m", None),
        "1W" => ("5d", "30m", None),
        "1M" => ("1mo", "60m", None),
        "3M" => ("3mo", "1d", None),
        "1Y" => ("1y", "1d", None),
        "All" => ("max", "1wk", None),
        _ => ("1d", "5m", None),
    }
}

pub fn kraken_timeframe(tf: &str) -> (u32, Option<usize>) {
    match tf {
        "1H" => (1, Some(60)),
        "4H" => (5, Some(48)),
        "1W" => (30, Some(336)),
        "1M" => (60, Some(720)),
        "3M" => (1440, Some(90)),
        "1Y" => (1440, Some(365)),
        "All" => (10080, None),
        _ => (5, Some(288)),
    }
}

pub fn parse_kraken_ohlc(body: &str, keep: Option<usize>) -> Option<ChartPayload> {
    let v: Value = serde_json::from_str(body).ok()?;
    if v.get("error").and_then(Value::as_array).is_some_and(|e| !e.is_empty()) {
        return None;
    }
    let rows = v
        .get("result")?
        .as_object()?
        .iter()
        .find(|(k, _)| *k != "last")?
        .1
        .as_array()?;
    let num = |row: &Value, i: usize| row.get(i)?.as_str()?.parse::<f64>().ok();
    let mut candles: Vec<Candle> = rows
        .iter()
        .filter_map(|r| {
            Some(Candle {
                t: r.get(0)?.as_i64()? * 1000,
                o: num(r, 1)?,
                h: num(r, 2)?,
                l: num(r, 3)?,
                c: num(r, 4)?,
            })
        })
        .collect();
    if candles.is_empty() {
        return None;
    }
    if let Some(n) = keep
        && candles.len() > n
    {
        candles = candles.split_off(candles.len() - n);
    }
    Some(ChartPayload { candles, open: true })
}

fn chart_ttl(tf: &str) -> Duration {
    match tf {
        "1H" | "4H" => Duration::from_secs(30),
        "1D" => Duration::from_secs(60),
        "1W" | "1M" => Duration::from_secs(300),
        _ => Duration::from_secs(1800),
    }
}

pub fn backoff_secs(attempt: u32) -> u64 {
    match attempt {
        0 => 1,
        1 => 2,
        2 => 4,
        3 => 8,
        4 => 16,
        _ => 30,
    }
}

pub fn rest_backoff_secs(failures: u32) -> u64 {
    match failures {
        0 | 1 => 15,
        2 => 30,
        3 => 60,
        _ => 120,
    }
}

fn kind_from_yahoo(symbol: &str, instrument_type: Option<&str>) -> MarketKind {
    if matches!(symbol, "^TNX" | "^FVX" | "^TYX" | "^IRX") {
        return MarketKind::Bond;
    }
    if matches!(symbol, "GC=F" | "SI=F") {
        return MarketKind::Metal;
    }
    match instrument_type.unwrap_or("") {
        "CRYPTOCURRENCY" => MarketKind::Crypto,
        _ => MarketKind::Stock,
    }
}

fn session_open(meta: &Value, now_sec: i64) -> bool {
    if meta.get("instrumentType").and_then(Value::as_str) == Some("CRYPTOCURRENCY") {
        return true;
    }
    let start = meta
        .pointer("/currentTradingPeriod/regular/start")
        .and_then(Value::as_i64);
    let end = meta
        .pointer("/currentTradingPeriod/regular/end")
        .and_then(Value::as_i64);
    matches!((start, end), (Some(s), Some(e)) if s <= now_sec && now_sec < e)
}

pub fn parse_spark(body: &str, now_sec: i64) -> Vec<Quote> {
    let Ok(v) = serde_json::from_str::<Value>(body) else {
        return Vec::new();
    };
    let Some(results) = v.pointer("/spark/result").and_then(Value::as_array) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for item in results {
        let Some(resp) = item.pointer("/response/0") else {
            continue;
        };
        let Some(meta) = resp.get("meta") else {
            continue;
        };
        let Some(symbol) = meta.get("symbol").and_then(Value::as_str) else {
            continue;
        };
        let Some(price) = meta.get("regularMarketPrice").and_then(Value::as_f64) else {
            continue;
        };
        let prev_close = meta
            .get("chartPreviousClose")
            .or_else(|| meta.get("previousClose"))
            .and_then(Value::as_f64)
            .unwrap_or(price);
        let instrument_type = meta.get("instrumentType").and_then(Value::as_str);
        let kind = kind_from_yahoo(symbol, instrument_type);
        let currency = if kind == MarketKind::Bond {
            String::new()
        } else {
            meta.get("currency")
                .and_then(Value::as_str)
                .unwrap_or("USD")
                .to_string()
        };
        let market_time = meta.get("regularMarketTime").and_then(Value::as_i64).unwrap_or(0);
        let spark: Vec<f32> = resp
            .pointer("/indicators/quote/0/close")
            .and_then(Value::as_array)
            .map(|arr| arr.iter().filter_map(Value::as_f64).map(|x| x as f32).collect())
            .unwrap_or_default();
        let delayed = instrument_type == Some("FUTURE");
        let exchange = meta.get("exchangeName").and_then(Value::as_str).map(ToOwned::to_owned);
        let name = meta
            .get("shortName")
            .or_else(|| meta.get("longName"))
            .and_then(Value::as_str)
            .map(ToOwned::to_owned);
        out.push(Quote {
            symbol: symbol.to_string(),
            name,
            exchange,
            instrument_type: instrument_type.map(ToOwned::to_owned),
            price,
            prev_close,
            currency,
            kind,
            market_time,
            open: session_open(meta, now_sec),
            delayed,
            spark,
            day_high: meta.get("regularMarketDayHigh").and_then(Value::as_f64),
            day_low: meta.get("regularMarketDayLow").and_then(Value::as_f64),
            volume: meta.get("regularMarketVolume").and_then(Value::as_f64),
        });
    }
    out
}

pub fn parse_chart(body: &str, keep: Option<usize>, now_sec: i64) -> Option<ChartPayload> {
    let v: Value = serde_json::from_str(body).ok()?;
    let res = v.pointer("/chart/result/0")?;
    let open = session_open(res.get("meta")?, now_sec);

    let timestamps = res.get("timestamp").and_then(Value::as_array)?;
    let quote = res.pointer("/indicators/quote/0")?;
    let opens = quote.get("open").and_then(Value::as_array);
    let highs = quote.get("high").and_then(Value::as_array);
    let lows = quote.get("low").and_then(Value::as_array);
    let closes = quote.get("close").and_then(Value::as_array)?;

    let mut candles = Vec::with_capacity(timestamps.len());
    for (i, ts) in timestamps.iter().enumerate() {
        let Some(t_sec) = ts.as_i64() else { continue };
        let Some(c) = closes.get(i).and_then(Value::as_f64) else {
            continue;
        };
        let o = opens.and_then(|a| a.get(i)).and_then(Value::as_f64).unwrap_or(c);
        let h = highs.and_then(|a| a.get(i)).and_then(Value::as_f64).unwrap_or(o.max(c));
        let l = lows.and_then(|a| a.get(i)).and_then(Value::as_f64).unwrap_or(o.min(c));
        candles.push(Candle {
            t: t_sec * 1000,
            o,
            h,
            l,
            c,
        });
    }
    if let Some(n) = keep
        && candles.len() > n
    {
        candles = candles.split_off(candles.len() - n);
    }
    Some(ChartPayload { candles, open })
}

pub fn parse_search(body: &str) -> Vec<SearchHit> {
    let Ok(v) = serde_json::from_str::<Value>(body) else {
        return Vec::new();
    };
    let Some(quotes) = v.get("quotes").and_then(Value::as_array) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for q in quotes {
        let Some(qt) = q.get("quoteType").and_then(Value::as_str) else {
            continue;
        };
        if !matches!(
            qt,
            "EQUITY" | "ETF" | "MUTUALFUND" | "FUTURE" | "INDEX" | "CRYPTOCURRENCY"
        ) {
            continue;
        }
        let Some(symbol) = q.get("symbol").and_then(Value::as_str) else {
            continue;
        };
        let name = q
            .get("shortname")
            .or_else(|| q.get("longname"))
            .and_then(Value::as_str)
            .unwrap_or(symbol)
            .to_string();
        let exchange = q
            .get("exchDisp")
            .or_else(|| q.get("exchange"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let kind = kind_from_yahoo(symbol, Some(qt));
        out.push(SearchHit {
            symbol: symbol.to_string(),
            name,
            kind,
            exchange,
            instrument_type: Some(qt.to_string()),
        });
    }
    out
}

fn read_varint(buf: &[u8], pos: &mut usize) -> Option<u64> {
    let mut result = 0u64;
    let mut shift = 0u32;
    while *pos < buf.len() && shift < 64 {
        let b = buf[*pos];
        *pos += 1;
        result |= u64::from(b & 0x7f) << shift;
        if b & 0x80 == 0 {
            return Some(result);
        }
        shift += 7;
    }
    None
}

fn zigzag_decode(n: u64) -> i64 {
    ((n >> 1) as i64) ^ (-((n & 1) as i64))
}

pub fn parse_yahoo_frame(text: &str) -> Option<Tick> {
    let v: Value = serde_json::from_str(text).ok()?;
    let b64 = v.get("message").and_then(Value::as_str)?;
    let bytes = STANDARD.decode(b64).ok()?;
    let mut pos = 0usize;
    let mut id: Option<String> = None;
    let mut price: Option<f64> = None;
    let mut time_ms: i64 = 0;
    let mut currency: Option<String> = None;
    let mut market_hours = 0u64;

    while pos < bytes.len() {
        let tag = read_varint(&bytes, &mut pos)?;
        let field = tag >> 3;
        let wire = tag & 0x07;
        match (field, wire) {
            (1, 2) => {
                let len = read_varint(&bytes, &mut pos)? as usize;
                if pos + len > bytes.len() {
                    return None;
                }
                id = std::str::from_utf8(&bytes[pos..pos + len]).ok().map(ToOwned::to_owned);
                pos += len;
            }
            (2, 5) => {
                if pos + 4 > bytes.len() {
                    return None;
                }
                let raw = f32::from_le_bytes(bytes[pos..pos + 4].try_into().ok()?);
                price = Some(f64::from(raw));
                pos += 4;
            }
            (3, 0) => {
                let raw = read_varint(&bytes, &mut pos)?;
                time_ms = zigzag_decode(raw);
            }
            (4, 2) => {
                let len = read_varint(&bytes, &mut pos)? as usize;
                if pos + len > bytes.len() {
                    return None;
                }
                currency = std::str::from_utf8(&bytes[pos..pos + len]).ok().map(ToOwned::to_owned);
                pos += len;
            }
            (7, 0) => {
                market_hours = read_varint(&bytes, &mut pos)?;
            }
            (_, 0) => {
                let _ = read_varint(&bytes, &mut pos)?;
            }
            (_, 1) => {
                if pos + 8 > bytes.len() {
                    return None;
                }
                pos += 8;
            }
            (_, 2) => {
                let len = read_varint(&bytes, &mut pos)? as usize;
                if pos + len > bytes.len() {
                    return None;
                }
                pos += len;
            }
            (_, 5) => {
                if pos + 4 > bytes.len() {
                    return None;
                }
                pos += 4;
            }
            _ => return None,
        }
    }
    let symbol = id?;
    // marketHours 1 is the regular session; proto3 omits 0 (pre-market). Crypto never closes.
    let regular = market_hours == 1 || symbol.ends_with("-USD");
    Some(Tick {
        symbol,
        price: price?,
        time_ms,
        currency,
        regular,
    })
}

#[derive(Deserialize)]
struct CoinbaseEnvelope<'a> {
    channel: Option<&'a str>,
    #[serde(default, borrow)]
    events: Vec<CoinbaseEvent<'a>>,
}

#[derive(Deserialize)]
struct CoinbaseEvent<'a> {
    #[serde(default, borrow)]
    tickers: Vec<CoinbaseTicker<'a>>,
}

#[derive(Deserialize)]
struct CoinbaseTicker<'a> {
    product_id: Option<&'a str>,
    price: Option<&'a str>,
}

pub fn parse_coinbase(text: &str) -> Vec<Tick> {
    // Heartbeats and subscription acks are most of the traffic; they never carry a ticker.
    if !text.contains("\"ticker\"") {
        return Vec::new();
    }
    let Ok(env) = serde_json::from_str::<CoinbaseEnvelope>(text) else {
        return Vec::new();
    };
    if env.channel != Some("ticker") {
        return Vec::new();
    }
    let now = now_ms() as i64;
    env.events
        .iter()
        .flat_map(|ev| &ev.tickers)
        .filter_map(|t| {
            Some(Tick {
                symbol: t.product_id?.to_string(),
                price: t.price?.parse::<f64>().ok()?,
                time_ms: now,
                currency: Some("USD".to_string()),
                regular: true,
            })
        })
        .collect()
}

pub fn parse_coinbase_ack(text: &str) -> Option<Vec<String>> {
    let v: Value = serde_json::from_str(text).ok()?;
    if v.get("channel").and_then(Value::as_str) != Some("subscriptions") {
        return None;
    }
    let list = v.pointer("/events/0/subscriptions/ticker").and_then(Value::as_array)?;
    Some(list.iter().filter_map(Value::as_str).map(ToOwned::to_owned).collect())
}

#[derive(Deserialize)]
struct KrakenEnvelope<'a> {
    success: Option<bool>,
    symbol: Option<&'a str>,
    channel: Option<&'a str>,
    #[serde(default, borrow)]
    data: Vec<KrakenItem<'a>>,
}

#[derive(Deserialize)]
struct KrakenItem<'a> {
    symbol: Option<&'a str>,
    last: Option<f64>,
}

pub fn parse_kraken(text: &str) -> KrakenFrame {
    // Heartbeats and status frames carry neither a ticker nor a subscribe result.
    if !text.contains("\"ticker\"") && !text.contains("\"success\"") {
        return KrakenFrame::Ignore;
    }
    let Ok(env) = serde_json::from_str::<KrakenEnvelope>(text) else {
        return KrakenFrame::Ignore;
    };
    if env.success == Some(false) {
        return env
            .symbol
            .map_or(KrakenFrame::Ignore, |sym| KrakenFrame::Rejected(sym.replace('/', "-")));
    }
    if env.channel != Some("ticker") {
        return KrakenFrame::Ignore;
    }
    let now = now_ms() as i64;
    let ticks: Vec<Tick> = env
        .data
        .iter()
        .filter_map(|item| {
            Some(Tick {
                symbol: item.symbol?.replace('/', "-"),
                price: item.last?,
                time_ms: now,
                currency: Some("USD".to_string()),
                regular: true,
            })
        })
        .collect();
    if ticks.is_empty() {
        KrakenFrame::Ignore
    } else {
        KrakenFrame::Ticks(ticks)
    }
}

pub fn parse_paprika(body: &str) -> Option<f64> {
    let v: Value = serde_json::from_str(body).ok()?;
    v.get("bitcoin_dominance_percentage").and_then(Value::as_f64)
}

pub fn parse_fng(body: &str) -> Vec<u8> {
    let Ok(v) = serde_json::from_str::<Value>(body) else {
        return Vec::new();
    };
    let Some(data) = v.get("data").and_then(Value::as_array) else {
        return Vec::new();
    };
    data.iter()
        .filter_map(|d| {
            d.get("value")
                .and_then(Value::as_str)
                .and_then(|s| s.trim().parse::<u8>().ok())
                .map(|n| n.min(100))
        })
        .collect()
}

fn strip_html(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out.replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn has_word(lower: &str, needle: &str) -> bool {
    let bytes = lower.as_bytes();
    let mut start = 0;
    while let Some(pos) = lower[start..].find(needle) {
        let abs = start + pos;
        let end = abs + needle.len();
        let left_ok = abs == 0 || !bytes[abs - 1].is_ascii_alphanumeric();
        let right_ok = end == bytes.len() || !bytes[end].is_ascii_alphanumeric();
        if left_ok && right_ok {
            return true;
        }
        start = abs + 1;
    }
    false
}

fn tag_symbol(title: &str, pins: &[String]) -> Option<(String, MarketKind)> {
    let lower = title.to_lowercase();
    const ALIASES: [(&str, &str, MarketKind); 10] = [
        ("nvidia", "NVDA", MarketKind::Stock),
        ("bitcoin", "BTC", MarketKind::Crypto),
        ("ethereum", "ETH", MarketKind::Crypto),
        ("ether", "ETH", MarketKind::Crypto),
        ("solana", "SOL", MarketKind::Crypto),
        ("apple", "AAPL", MarketKind::Stock),
        ("microsoft", "MSFT", MarketKind::Stock),
        ("tesla", "TSLA", MarketKind::Stock),
        ("gold", "XAU", MarketKind::Metal),
        ("treasury", "US10Y", MarketKind::Bond),
    ];
    for (needle, sym, kind) in ALIASES {
        if pins.iter().any(|p| p == sym) && has_word(&lower, needle) {
            return Some((sym.to_string(), kind));
        }
    }
    pins.iter()
        .find(|p| p.len() >= 2 && has_word(title, p))
        .map(|p| (p.clone(), MarketKind::Stock))
}

fn parse_rfc2822_ms(raw: &str) -> Option<u64> {
    let s = raw.trim();
    let rest = s.split_once(',').map_or(s, |(_, r)| r).trim();
    let mut parts = rest.split_whitespace();
    let day: i64 = parts.next()?.parse().ok()?;
    let mon: i64 = match parts.next()?.to_ascii_lowercase().as_str() {
        "jan" => 1,
        "feb" => 2,
        "mar" => 3,
        "apr" => 4,
        "may" => 5,
        "jun" => 6,
        "jul" => 7,
        "aug" => 8,
        "sep" => 9,
        "oct" => 10,
        "nov" => 11,
        "dec" => 12,
        _ => return None,
    };
    let year: i64 = parts.next()?.parse().ok()?;
    let mut hms = parts.next()?.split(':');
    let hour: i64 = hms.next()?.parse().ok()?;
    let min: i64 = hms.next()?.parse().ok()?;
    let sec: i64 = hms.next().and_then(|v| v.parse().ok()).unwrap_or(0);
    let tz_offset_secs: i64 = match parts.next() {
        Some(tz) if tz.len() == 5 && (tz.starts_with('+') || tz.starts_with('-')) => {
            let sign = if tz.starts_with('-') { -1 } else { 1 };
            let h: i64 = tz[1..3].parse().ok()?;
            let m: i64 = tz[3..5].parse().ok()?;
            sign * (h * 3600 + m * 60)
        }
        Some("EST") => -5 * 3600,
        Some("EDT") => -4 * 3600,
        Some("CST") => -6 * 3600,
        Some("CDT") => -5 * 3600,
        Some("PST") => -8 * 3600,
        Some("PDT") => -7 * 3600,
        _ => 0,
    };
    // Howard Hinnant's civil-to-days algorithm (days since 1970-01-01).
    let y = if mon <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let doy = (153 * (mon + if mon > 2 { -3 } else { 9 }) + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    let secs = days * 86_400 + hour * 3600 + min * 60 + sec - tz_offset_secs;
    u64::try_from(secs).ok().map(|s| s * 1000)
}

fn hash_id(link: &str) -> String {
    let digest = Sha256::digest(link.as_bytes());
    let mut hex = String::with_capacity(16);
    for b in &digest[..8] {
        use std::fmt::Write;
        let _ = write!(&mut hex, "{b:02x}");
    }
    hex
}

fn normalize_title_key(title: &str) -> String {
    title
        .chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

pub fn parse_rss(
    xml: &str,
    feed_symbol: Option<&str>,
    pins: &[String],
    fallback_source: &str,
) -> Vec<(Headline, String)> {
    let mut reader = Reader::from_str(xml);
    let mut in_item = false;
    let mut current_tag = String::new();
    let mut title = String::new();
    let mut link = String::new();
    let mut source = String::new();
    let mut pub_date = String::new();
    let mut out = Vec::new();
    let now = now_ms();

    let push_field =
        |tag: &str, text: &str, title: &mut String, link: &mut String, source: &mut String, pub_date: &mut String| {
            match tag {
                "title" => title.push_str(text),
                "link" => link.push_str(text),
                "source" => source.push_str(text),
                "pubdate" => pub_date.push_str(text),
                _ => {}
            }
        };

    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => {
                let name = e.name().as_ref().to_lowercase();
                if name == "item" {
                    in_item = true;
                    title.clear();
                    link.clear();
                    source.clear();
                    pub_date.clear();
                } else if in_item {
                    current_tag = name;
                }
            }
            Ok(Event::End(e)) => {
                let name = e.name().as_ref().to_lowercase();
                if name == "item" && in_item {
                    in_item = false;
                    let clean_link = link.trim().to_string();
                    let clean_title = strip_html(&title);
                    let tag = tag_symbol(&clean_title, pins)
                        .or_else(|| feed_symbol.map(|s| (s.to_string(), MarketKind::Stock)));
                    if clean_link.starts_with("https://")
                        && !clean_title.is_empty()
                        && let Some((symbol, market)) = tag
                    {
                        let src = if source.trim().is_empty() {
                            fallback_source.to_string()
                        } else {
                            strip_html(&source)
                        };
                        let published_at = parse_rfc2822_ms(&pub_date).unwrap_or(now);
                        let id = hash_id(&clean_link);
                        out.push((
                            Headline {
                                id,
                                symbol,
                                market,
                                source: src,
                                published_at,
                                title: clean_title,
                            },
                            clean_link,
                        ));
                    }
                } else if in_item {
                    current_tag.clear();
                }
            }
            Ok(Event::Text(e)) if in_item => {
                push_field(
                    &current_tag,
                    e.as_ref(),
                    &mut title,
                    &mut link,
                    &mut source,
                    &mut pub_date,
                );
            }
            Ok(Event::CData(e)) if in_item => {
                push_field(
                    &current_tag,
                    e.as_ref(),
                    &mut title,
                    &mut link,
                    &mut source,
                    &mut pub_date,
                );
            }
            Ok(Event::GeneralRef(e)) if in_item => {
                if let Some(resolved) = quick_xml::escape::resolve_xml_entity(e.as_ref()) {
                    push_field(
                        &current_tag,
                        resolved,
                        &mut title,
                        &mut link,
                        &mut source,
                        &mut pub_date,
                    );
                } else if let Ok(Some(ch)) = e.resolve_char_ref() {
                    let mut buf = [0u8; 4];
                    push_field(
                        &current_tag,
                        ch.encode_utf8(&mut buf),
                        &mut title,
                        &mut link,
                        &mut source,
                        &mut pub_date,
                    );
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    out
}

pub fn dedupe_headlines(items: Vec<(Headline, String)>, limit: usize) -> Vec<(Headline, String)> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for (h, url) in items {
        let key = normalize_title_key(&h.title);
        if key.is_empty() || !seen.insert(key) {
            continue;
        }
        out.push((h, url));
        if out.len() >= limit {
            break;
        }
    }
    out
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct WatchConfig {
    symbols: Vec<String>,
    currency: String,
}

struct WatchHandle {
    tx: watch::Sender<WatchConfig>,
    retry: Arc<Notify>,
}

/// A feed's parsed items with the validators the server gave for them, valid for the pins they were parsed with.
struct RssCacheEntry {
    etag: Option<String>,
    last_modified: Option<String>,
    pins: Vec<String>,
    items: Vec<(Headline, String)>,
}

type ChartCache = HashMap<String, (Instant, Duration, ChartPayload)>;

pub struct FinanceState {
    http: OnceLock<reqwest::Client>,
    charts: Mutex<ChartCache>,
    chart_flight: crate::http::Singleflight<String, Result<ChartPayload, String>>,
    rss: Mutex<HashMap<String, RssCacheEntry>>,
    dominance: Mutex<Option<(Instant, f64)>>,
    sentiment: Mutex<Option<(Instant, SentimentPayload)>>,
    news: Mutex<Option<(Instant, String, Vec<Headline>)>>,
    headline_urls: Mutex<HashMap<String, String>>,
    watch: Mutex<Option<WatchHandle>>,
}

impl Default for FinanceState {
    fn default() -> Self {
        Self {
            http: OnceLock::new(),
            charts: Mutex::new(HashMap::new()),
            chart_flight: Default::default(),
            rss: Mutex::new(HashMap::new()),
            dominance: Mutex::new(None),
            sentiment: Mutex::new(None),
            news: Mutex::new(None),
            headline_urls: Mutex::new(HashMap::new()),
            watch: Mutex::new(None),
        }
    }
}

impl FinanceState {
    /// Yahoo's own pool, built on first use so boot opens no TLS context.
    fn yahoo_http(&self) -> &reqwest::Client {
        self.http.get_or_init(|| {
            reqwest::Client::builder()
                .timeout(REQUEST_TIMEOUT)
                .user_agent(USER_AGENT)
                .build()
                .expect("finance http client")
        })
    }

    pub fn insert_headline_url(&self, id: String, url: String) {
        if let Ok(mut map) = self.headline_urls.lock() {
            if map.len() >= HEADLINE_URL_CAP && !map.contains_key(&id) {
                map.clear();
            }
            map.insert(id, url);
        }
    }

    pub fn lookup_headline_url(&self, id: &str) -> Option<String> {
        let map = self.headline_urls.lock().ok()?;
        let url = map.get(id)?;
        if url.starts_with("https://") {
            Some(url.clone())
        } else {
            None
        }
    }
}

fn stateless_get(url: &str) -> reqwest::RequestBuilder {
    crate::http::client()
        .get(url)
        .header(reqwest::header::USER_AGENT, USER_AGENT)
        .timeout(REQUEST_TIMEOUT)
}

fn classify_reqwest_err(err: &reqwest::Error) -> &'static str {
    if err.is_connect() || err.is_timeout() {
        "offline"
    } else {
        "unavailable"
    }
}

async fn fetch_spark_batch(
    http: &reqwest::Client,
    symbols: &[String],
    now_sec: i64,
) -> Result<Vec<Quote>, (&'static str, Option<u64>)> {
    let mut all = Vec::new();
    for chunk in symbols.chunks(20) {
        let csv = chunk.join(",");
        let started = Instant::now();
        let resp = match http
            .get(YAHOO_SPARK)
            .query(&[("symbols", csv.as_str()), ("range", "1d"), ("interval", "5m")])
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                let err_str = e.to_string();
                crate::logging::http_done(
                    "finance",
                    "yahoo-spark",
                    "GET",
                    YAHOO_SPARK,
                    Err(&err_str),
                    started.elapsed().as_millis() as u64,
                );
                return Err((classify_reqwest_err(&e), None));
            }
        };
        let status = resp.status().as_u16();
        let ms = started.elapsed().as_millis() as u64;
        if status == 429 {
            let wait = resp
                .headers()
                .get("retry-after")
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.trim().parse::<u64>().ok())
                .unwrap_or(60);
            crate::logging::http_done("finance", "yahoo-spark", "GET", YAHOO_SPARK, Ok(status), ms);
            tracing::warn!(
                scope = "finance",
                service = "yahoo-spark",
                retry_after_s = wait,
                "yahoo spark rate limited"
            );
            return Err(("unavailable", Some(wait)));
        }
        crate::logging::http_done("finance", "yahoo-spark", "GET", YAHOO_SPARK, Ok(status), ms);
        if !resp.status().is_success() {
            return Err(("unavailable", None));
        }
        let body = resp.text().await.map_err(|e| {
            tracing::warn!(scope = "finance", service = "yahoo-spark", err = %e, "yahoo spark body read failed");
            ("unavailable", None)
        })?;
        all.extend(parse_spark(&body, now_sec));
    }
    Ok(all)
}

async fn run_ws_stream<FBuild, FMsg>(
    service: &'static str,
    mut make_req: FBuild,
    sub_messages: Vec<String>,
    mut on_text: FMsg,
    mut stop: watch::Receiver<bool>,
) where
    FBuild: FnMut() -> Option<tokio_tungstenite::tungstenite::handshake::client::Request>,
    FMsg: FnMut(&str),
{
    let mut attempt = 0u32;
    loop {
        if *stop.borrow() {
            return;
        }
        let Some(req) = make_req() else {
            return;
        };
        let mut ws = match tokio_tungstenite::connect_async(req).await {
            Ok((ws, _)) => ws,
            Err(e) => {
                let wait_s = backoff_secs(attempt);
                let err_str = e.to_string();
                crate::logging::ws_event(
                    "finance",
                    service,
                    "connect_failed",
                    Some(&err_str),
                    Some(attempt),
                    Some(wait_s),
                    true,
                );
                attempt = attempt.saturating_add(1);
                tokio::select! {
                    _ = tokio::time::sleep(Duration::from_secs(wait_s)) => {}
                    _ = stop.changed() => return,
                }
                continue;
            }
        };
        let mut send_err: Option<String> = None;
        for msg in &sub_messages {
            if let Err(e) = ws.send(Message::Text(msg.clone().into())).await {
                send_err = Some(e.to_string());
                break;
            }
        }
        if let Some(err_str) = send_err {
            let wait_s = backoff_secs(attempt);
            crate::logging::ws_event(
                "finance",
                service,
                "subscribe_failed",
                Some(&err_str),
                Some(attempt),
                Some(wait_s),
                true,
            );
            attempt = attempt.saturating_add(1);
            tokio::select! {
                _ = tokio::time::sleep(Duration::from_secs(wait_s)) => {}
                _ = stop.changed() => return,
            }
            continue;
        }
        crate::logging::ws_event(
            "finance",
            service,
            "connected",
            None,
            (attempt > 0).then_some(attempt),
            None,
            false,
        );
        let mut got_frame = false;
        let disconnect_detail = loop {
            tokio::select! {
                _ = stop.changed() => {
                    let _ = ws.close(None).await;
                    crate::logging::ws_event("finance", service, "disconnected", Some("stopped"), None, None, false);
                    return;
                }
                msg = ws.next() => {
                    match msg {
                        Some(Ok(Message::Text(txt))) => {
                            if !got_frame {
                                got_frame = true;
                                attempt = 0;
                            }
                            on_text(&txt);
                        }
                        Some(Ok(Message::Ping(p))) => {
                            let _ = ws.send(Message::Pong(p)).await;
                        }
                        Some(Ok(Message::Close(_))) => {
                            break Some("closed by peer".to_string());
                        }
                        Some(Err(e)) => {
                            break Some(e.to_string());
                        }
                        None => {
                            break Some("stream ended".to_string());
                        }
                        _ => {}
                    }
                }
            }
        };
        let wait_s = if !got_frame { Some(backoff_secs(attempt)) } else { None };
        crate::logging::ws_event(
            "finance",
            service,
            "disconnected",
            disconnect_detail.as_deref(),
            (!got_frame).then_some(attempt),
            wait_s,
            true,
        );
        if let Some(secs) = wait_s {
            attempt = attempt.saturating_add(1);
            tokio::select! {
                _ = tokio::time::sleep(Duration::from_secs(secs)) => {}
                _ = stop.changed() => return,
            }
        }
    }
}

async fn run_coinbase_stream(
    symbols: Vec<String>,
    tick_tx: mpsc::UnboundedSender<Tick>,
    rejected_tx: mpsc::UnboundedSender<Vec<String>>,
    stop: watch::Receiver<bool>,
) {
    if symbols.is_empty() {
        return;
    }
    let subs = vec![
        json!({ "type": "subscribe", "product_ids": &symbols, "channel": "ticker" }).to_string(),
        json!({ "type": "subscribe", "product_ids": &symbols, "channel": "heartbeats" }).to_string(),
    ];
    let mut acked = false;
    run_ws_stream(
        "coinbase",
        || COINBASE_WS.into_client_request().ok(),
        subs,
        move |txt| {
            if !acked && let Some(accepted) = parse_coinbase_ack(txt) {
                acked = true;
                let set: HashSet<&str> = accepted.iter().map(String::as_str).collect();
                let missing: Vec<String> = symbols.iter().filter(|s| !set.contains(s.as_str())).cloned().collect();
                if !missing.is_empty() {
                    let missing_csv = missing.join(",");
                    crate::logging::ws_event(
                        "finance",
                        "coinbase",
                        "symbols_rejected",
                        Some(&missing_csv),
                        None,
                        None,
                        true,
                    );
                    let _ = rejected_tx.send(missing);
                }
            }
            for tick in parse_coinbase(txt) {
                let _ = tick_tx.send(tick);
            }
        },
        stop,
    )
    .await;
}

async fn run_kraken_stream(
    symbols: Vec<String>,
    tick_tx: mpsc::UnboundedSender<Tick>,
    rejected_tx: mpsc::UnboundedSender<String>,
    stop: watch::Receiver<bool>,
) {
    if symbols.is_empty() {
        return;
    }
    let pairs: Vec<String> = symbols.iter().map(|s| s.replace('-', "/")).collect();
    let subs = vec![
        json!({
            "method": "subscribe",
            "params": { "channel": "ticker", "symbol": pairs, "event_trigger": "trades" },
        })
        .to_string(),
    ];
    let mut reported: HashSet<String> = HashSet::new();
    run_ws_stream(
        "kraken",
        || KRAKEN_WS.into_client_request().ok(),
        subs,
        move |txt| match parse_kraken(txt) {
            KrakenFrame::Ticks(ticks) => {
                for tick in ticks {
                    let _ = tick_tx.send(tick);
                }
            }
            KrakenFrame::Rejected(sym) => {
                if reported.insert(sym.clone()) {
                    crate::logging::ws_event("finance", "kraken", "symbols_rejected", Some(&sym), None, None, true);
                    let _ = rejected_tx.send(sym);
                }
            }
            KrakenFrame::Ignore => {}
        },
        stop,
    )
    .await;
}

async fn run_yahoo_stream(symbols: Vec<String>, tick_tx: mpsc::UnboundedSender<Tick>, stop: watch::Receiver<bool>) {
    if symbols.is_empty() {
        return;
    }
    let subs = vec![json!({ "subscribe": symbols }).to_string()];
    run_ws_stream(
        "yahoo",
        || {
            let mut req = YAHOO_WS.into_client_request().ok()?;
            if let Ok(ua) = USER_AGENT.parse() {
                req.headers_mut().insert("User-Agent", ua);
            }
            if let Ok(origin) = "https://finance.yahoo.com".parse() {
                req.headers_mut().insert("Origin", origin);
            }
            Some(req)
        },
        subs,
        move |txt| {
            if let Some(tick) = parse_yahoo_frame(txt) {
                let _ = tick_tx.send(tick);
            }
        },
        stop,
    )
    .await;
}

async fn watch_loop(
    app: AppHandle,
    http: reqwest::Client,
    mut cfg_rx: watch::Receiver<WatchConfig>,
    retry: Arc<Notify>,
) {
    let mut quotes: HashMap<String, Quote> = HashMap::new();
    let mut fx: HashMap<String, f64> = HashMap::new();
    let mut fetched_at: Option<u64> = None;
    let mut last_tick_at: Option<u64> = None;
    let mut tick_at: HashMap<String, u64> = HashMap::new();
    let mut failures = 0u32;
    let mut last_error: Option<String> = None;
    let mut dirty_quotes: HashMap<String, Quote> = HashMap::new();
    // A trade only moves the price; the rest of the quote changes on REST refreshes.
    let mut dirty_ticks: HashMap<String, f64> = HashMap::new();

    let (tick_tx, mut tick_rx) = mpsc::unbounded_channel::<Tick>();
    let (cb_rej_tx, mut cb_rej_rx) = mpsc::unbounded_channel::<Vec<String>>();
    let (kr_rej_tx, mut kr_rej_rx) = mpsc::unbounded_channel::<String>();

    let mut stream_stop: Option<watch::Sender<bool>> = None;
    let mut emit_interval = tokio::time::interval(Duration::from_secs(1));
    emit_interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);

    let mut next_poll = tokio::time::Instant::now();
    let mut grace_deadline: Option<tokio::time::Instant> = None;

    let spawn_streams = |symbols: &[String],
                         stream_stop: &mut Option<watch::Sender<bool>>,
                         tick_tx: &mpsc::UnboundedSender<Tick>,
                         cb_rej_tx: &mpsc::UnboundedSender<Vec<String>>| {
        if let Some(prev) = stream_stop.take() {
            let _ = prev.send(true);
        }
        if symbols.is_empty() {
            return;
        }
        let (stop_tx, stop_rx) = watch::channel(false);
        *stream_stop = Some(stop_tx);
        let crypto: Vec<String> = symbols.iter().filter(|s| s.ends_with("-USD")).cloned().collect();
        let other: Vec<String> = symbols.iter().filter(|s| !s.ends_with("-USD")).cloned().collect();
        if !crypto.is_empty() {
            tauri::async_runtime::spawn(run_coinbase_stream(
                crypto,
                tick_tx.clone(),
                cb_rej_tx.clone(),
                stop_rx.clone(),
            ));
        }
        if !other.is_empty() {
            tauri::async_runtime::spawn(run_yahoo_stream(other, tick_tx.clone(), stop_rx));
        }
    };

    let mut current = cfg_rx.borrow().clone();
    spawn_streams(&current.symbols, &mut stream_stop, &tick_tx, &cb_rej_tx);

    loop {
        let poll_sleep = tokio::time::sleep_until(next_poll);
        tokio::pin!(poll_sleep);

        let grace_copy = grace_deadline;
        let grace_sleep = async move {
            if let Some(deadline) = grace_copy {
                tokio::time::sleep_until(deadline).await;
            } else {
                std::future::pending::<()>().await;
            }
        };
        tokio::pin!(grace_sleep);

        tokio::select! {
            changed = cfg_rx.changed() => {
                if changed.is_err() {
                    if let Some(stop) = stream_stop.take() {
                        let _ = stop.send(true);
                    }
                    return;
                }
                let next = cfg_rx.borrow().clone();
                if next.symbols.is_empty() {
                    grace_deadline = Some(tokio::time::Instant::now() + Duration::from_secs(GRACE_STOP_SECS));
                } else {
                    grace_deadline = None;
                    let symbols_changed = next.symbols != current.symbols;
                    let currency_changed = next.currency != current.currency;
                    current = next;
                    if symbols_changed {
                        let keep: HashSet<&str> = current.symbols.iter().map(String::as_str).collect();
                        quotes.retain(|sym, _| keep.contains(sym.as_str()));
                        tick_at.retain(|sym, _| keep.contains(sym.as_str()));
                        dirty_quotes.retain(|sym, _| keep.contains(sym.as_str()));
                        dirty_ticks.retain(|sym, _| keep.contains(sym.as_str()));
                        spawn_streams(&current.symbols, &mut stream_stop, &tick_tx, &cb_rej_tx);
                    }
                    if symbols_changed || currency_changed || fetched_at.is_none() {
                        next_poll = tokio::time::Instant::now();
                    }
                }
            }
            _ = &mut grace_sleep => {
                grace_deadline = None;
                current.symbols.clear();
                if let Some(stop) = stream_stop.take() {
                    let _ = stop.send(true);
                }
                next_poll = tokio::time::Instant::now() + Duration::from_secs(3600);
            }
            _ = retry.notified() => {
                failures = 0;
                if !current.symbols.is_empty() {
                    spawn_streams(&current.symbols, &mut stream_stop, &tick_tx, &cb_rej_tx);
                }
                next_poll = tokio::time::Instant::now();
            }
            Some(missing) = cb_rej_rx.recv() => {
                if let Some(stop) = &stream_stop {
                    tauri::async_runtime::spawn(run_kraken_stream(
                        missing,
                        tick_tx.clone(),
                        kr_rej_tx.clone(),
                        stop.subscribe(),
                    ));
                }
            }
            Some(kr_rejected) = kr_rej_rx.recv() => {
                if let Some(stop) = &stream_stop {
                    tauri::async_runtime::spawn(run_yahoo_stream(
                        vec![kr_rejected],
                        tick_tx.clone(),
                        stop.subscribe(),
                    ));
                }
            }
            Some(tick) = tick_rx.recv() => {
                if !tick.regular {
                    continue;
                }
                let now = now_ms();
                tick_at.insert(tick.symbol.clone(), now);
                last_tick_at = Some(now);
                fetched_at = Some(now);
                last_error = None;
                if let Some(q) = quotes.get_mut(&tick.symbol) {
                    q.price = tick.price;
                    dirty_ticks.insert(tick.symbol, tick.price);
                }
            }
            _ = &mut poll_sleep => {
                if current.symbols.is_empty() {
                    next_poll = tokio::time::Instant::now() + Duration::from_secs(3600);
                    continue;
                }
                let mut batch = current.symbols.clone();
                if !current.currency.is_empty() && current.currency != "USD" {
                    batch.push(format!("USD{}=X", current.currency));
                }
                for q in quotes.values() {
                    let base = match q.currency.as_str() {
                        "GBp" | "GBX" => "GBP",
                        "ZAc" => "ZAR",
                        "ILA" => "ILS",
                        other => other,
                    };
                    if !base.is_empty() && base != current.currency {
                        let pair = format!("{base}{}=X", current.currency);
                        if !batch.contains(&pair) {
                            batch.push(pair);
                        }
                    }
                }
                match fetch_spark_batch(&http, &batch, now_secs()).await {
                    Ok(list) => {
                        failures = 0;
                        last_error = None;
                        fetched_at = Some(now_ms());
                        let now = now_ms();
                        for mut q in list {
                            if q.symbol.ends_with("=X") {
                                fx.insert(q.symbol, q.price);
                            } else {
                                // The socket's price is newer than REST's, and for crypto it's the exchange's own.
                                let streaming = tick_at
                                    .get(&q.symbol)
                                    .is_some_and(|t| now.saturating_sub(*t) <= LIVE_TICK_WINDOW_MS);
                                if streaming && let Some(old) = quotes.get(&q.symbol) {
                                    q.price = old.price;
                                }
                                dirty_quotes.insert(q.symbol.clone(), q.clone());
                                quotes.insert(q.symbol.clone(), q);
                            }
                        }
                        next_poll = tokio::time::Instant::now() + Duration::from_secs(60);
                    }
                    Err((kind, retry_after)) => {
                        failures = failures.saturating_add(1);
                        last_error = Some(kind.to_string());
                        let wait = retry_after.unwrap_or_else(|| rest_backoff_secs(failures));
                        next_poll = tokio::time::Instant::now() + Duration::from_secs(wait);
                    }
                }
                let live = last_tick_at.is_some_and(|t| now_ms().saturating_sub(t) <= LIVE_TICK_WINDOW_MS);
                let _ = app.emit(
                    "finance:status",
                    StatusPayload {
                        live,
                        fetched_at,
                        error: if failures >= 3 { last_error.clone() } else { None },
                    },
                );
            }
            _ = emit_interval.tick() => {
                if !dirty_quotes.is_empty() || !dirty_ticks.is_empty() {
                    if !dirty_quotes.is_empty() {
                        let payload = QuotesPayload {
                            quotes: std::mem::take(&mut dirty_quotes),
                            fx: fx.clone(),
                        };
                        let _ = app.emit("finance:quotes", payload);
                    }
                    if !dirty_ticks.is_empty() {
                        let _ = app.emit("finance:ticks", std::mem::take(&mut dirty_ticks));
                    }
                    let live = last_tick_at.is_some_and(|t| now_ms().saturating_sub(t) <= LIVE_TICK_WINDOW_MS);
                    let _ = app.emit(
                        "finance:status",
                        StatusPayload {
                            live,
                            fetched_at,
                            error: if failures >= 3 { last_error.clone() } else { None },
                        },
                    );
                }
            }
        }
    }
}

#[tauri::command]
pub fn finance_watch(
    app: AppHandle,
    state: State<'_, FinanceState>,
    symbols: Vec<String>,
    currency: Option<String>,
) -> Result<(), String> {
    let cfg = WatchConfig {
        symbols,
        currency: currency.unwrap_or_else(|| "USD".to_string()),
    };
    let mut guard = state.watch.lock().map_err(|_| "lock poisoned".to_string())?;
    if let Some(handle) = guard.as_ref() {
        let _ = handle.tx.send(cfg);
    } else if !cfg.symbols.is_empty() {
        let (tx, rx) = watch::channel(cfg);
        let retry = Arc::new(Notify::new());
        let http = state.yahoo_http().clone();
        tauri::async_runtime::spawn(watch_loop(app, http, rx, retry.clone()));
        *guard = Some(WatchHandle { tx, retry });
    }
    Ok(())
}

#[tauri::command]
pub fn finance_retry(state: State<'_, FinanceState>) -> Result<(), String> {
    let guard = state.watch.lock().map_err(|_| "lock poisoned".to_string())?;
    if let Some(handle) = guard.as_ref() {
        handle.retry.notify_one();
    }
    Ok(())
}

pub fn valid_chart_symbol(symbol: &str) -> bool {
    !symbol.is_empty()
        && symbol.len() <= 32
        && symbol
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'^' | b'='))
}

#[tauri::command]
pub async fn finance_chart(state: State<'_, FinanceState>, symbol: String, tf: String) -> Result<ChartPayload, String> {
    if !valid_chart_symbol(&symbol) {
        return Err("invalid symbol".into());
    }
    let key = format!("{symbol}:{tf}");
    state
        .chart_flight
        .run(key.clone(), load_chart(&state, key, symbol, tf))
        .await
}

async fn load_chart(state: &FinanceState, key: String, symbol: String, tf: String) -> Result<ChartPayload, String> {
    if let Ok(cache) = state.charts.lock()
        && let Some((at, ttl, payload)) = cache.get(&key)
        && at.elapsed() < *ttl
    {
        return Ok(payload.clone());
    }
    if symbol.ends_with("-USD") {
        let (minutes, keep) = kraken_timeframe(&tf);
        let started = Instant::now();
        let resp = stateless_get(KRAKEN_OHLC)
            .query(&[("pair", symbol.replace('-', "/")), ("interval", minutes.to_string())])
            .send()
            .await;
        let ms = started.elapsed().as_millis() as u64;
        let body = match resp {
            Ok(r) => {
                let status = r.status().as_u16();
                crate::logging::http_done("finance", "kraken-ohlc", "GET", KRAKEN_OHLC, Ok(status), ms);
                r.text().await.ok()
            }
            Err(e) => {
                crate::logging::http_done("finance", "kraken-ohlc", "GET", KRAKEN_OHLC, Err(&e.to_string()), ms);
                None
            }
        };
        if let Some(payload) = body.and_then(|b| parse_kraken_ohlc(&b, keep)) {
            if let Ok(mut cache) = state.charts.lock() {
                cache.insert(key, (Instant::now(), chart_ttl(&tf), payload.clone()));
            }
            return Ok(payload);
        }
    }
    let (range, interval, keep) = timeframe(&tf);
    let url = format!("{YAHOO_CHART}/{}", symbol.replace('^', "%5E"));
    let started = Instant::now();
    let resp = match state
        .yahoo_http()
        .get(&url)
        .query(&[("range", range), ("interval", interval)])
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                "finance",
                "yahoo-chart",
                "GET",
                &url,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            return Err(err_str);
        }
    };
    let status = resp.status().as_u16();
    crate::logging::http_done(
        "finance",
        "yahoo-chart",
        "GET",
        &url,
        Ok(status),
        started.elapsed().as_millis() as u64,
    );
    if !resp.status().is_success() {
        return Err(format!("chart status {}", resp.status()));
    }
    let body = resp.text().await.map_err(|e| e.to_string())?;
    let payload = parse_chart(&body, keep, now_secs()).ok_or_else(|| {
        tracing::warn!(scope = "finance", service = "yahoo-chart", symbol = %symbol, tf = %tf, "bad chart body");
        "bad chart body".to_string()
    })?;
    if let Ok(mut cache) = state.charts.lock() {
        if cache.len() >= CHART_CACHE_CAP && !cache.contains_key(&key) {
            cache.retain(|_, (at, ttl, _)| at.elapsed() < *ttl);
            if cache.len() >= CHART_CACHE_CAP {
                cache.clear();
            }
        }
        cache.insert(key, (Instant::now(), chart_ttl(&tf), payload.clone()));
    }
    Ok(payload)
}

#[tauri::command]
pub async fn finance_search(state: State<'_, FinanceState>, q: String) -> Result<Vec<SearchHit>, String> {
    let trimmed = q.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }
    let started = Instant::now();
    let resp = match state
        .yahoo_http()
        .get(YAHOO_SEARCH)
        .query(&[("q", trimmed), ("quotesCount", "8"), ("newsCount", "0")])
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                "finance",
                "yahoo-search",
                "GET",
                YAHOO_SEARCH,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            return Err(err_str);
        }
    };
    let status = resp.status().as_u16();
    crate::logging::http_done(
        "finance",
        "yahoo-search",
        "GET",
        YAHOO_SEARCH,
        Ok(status),
        started.elapsed().as_millis() as u64,
    );
    if !resp.status().is_success() {
        return Err(format!("search status {}", resp.status()));
    }
    let body = resp.text().await.map_err(|e| e.to_string())?;
    Ok(parse_search(&body))
}

#[tauri::command]
pub async fn finance_btc_dominance(state: State<'_, FinanceState>) -> Result<Option<f64>, String> {
    if let Ok(cache) = state.dominance.lock()
        && let Some((at, val)) = *cache
        && at.elapsed() < Duration::from_secs(300)
    {
        return Ok(Some(val));
    }
    let started = Instant::now();
    let resp = match stateless_get(COINPAPRIKA_GLOBAL).send().await {
        Ok(r) => r,
        Err(e) => {
            let err_str = e.to_string();
            crate::logging::http_done(
                "finance",
                "coinpaprika",
                "GET",
                COINPAPRIKA_GLOBAL,
                Err(&err_str),
                started.elapsed().as_millis() as u64,
            );
            return Err(err_str);
        }
    };
    let status = resp.status().as_u16();
    crate::logging::http_done(
        "finance",
        "coinpaprika",
        "GET",
        COINPAPRIKA_GLOBAL,
        Ok(status),
        started.elapsed().as_millis() as u64,
    );
    if !resp.status().is_success() {
        return Ok(None);
    }
    let body = resp.text().await.map_err(|e| e.to_string())?;
    let val = parse_paprika(&body);
    if val.is_none() {
        tracing::warn!(
            scope = "finance",
            service = "coinpaprika",
            "failed to parse btc dominance"
        );
    }
    if let (Some(v), Ok(mut cache)) = (val, state.dominance.lock()) {
        *cache = Some((Instant::now(), v));
    }
    Ok(val)
}

#[tauri::command]
pub async fn finance_sentiment(state: State<'_, FinanceState>) -> Result<Option<SentimentPayload>, String> {
    if let Ok(cache) = state.sentiment.lock()
        && let Some((at, payload)) = cache.as_ref()
        && at.elapsed() < Duration::from_secs(900)
    {
        return Ok(Some(payload.clone()));
    }
    let http = state.yahoo_http().clone();
    let spy_fut = async {
        let url = format!("{YAHOO_CHART}/SPY");
        let started = Instant::now();
        let r = match http
            .get(&url)
            .query(&[("range", "1y"), ("interval", "1d")])
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                let err_str = e.to_string();
                crate::logging::http_done(
                    "finance",
                    "yahoo-chart",
                    "GET",
                    &url,
                    Err(&err_str),
                    started.elapsed().as_millis() as u64,
                );
                return None;
            }
        };
        let status = r.status().as_u16();
        crate::logging::http_done(
            "finance",
            "yahoo-chart",
            "GET",
            &url,
            Ok(status),
            started.elapsed().as_millis() as u64,
        );
        if !r.status().is_success() {
            return None;
        }
        let body = match r.text().await {
            Ok(b) => b,
            Err(e) => {
                tracing::warn!(scope = "finance", service = "yahoo-chart", symbol = "SPY", err = %e, "sentiment body read failed");
                return None;
            }
        };
        let Some(chart) = parse_chart(&body, None, now_secs()) else {
            tracing::warn!(
                scope = "finance",
                service = "yahoo-chart",
                symbol = "SPY",
                "bad sentiment chart body"
            );
            return None;
        };
        Some(chart.candles.into_iter().map(|c| c.c).collect::<Vec<_>>())
    };
    let vix_fut = async {
        let url = format!("{YAHOO_CHART}/%5EVIX");
        let started = Instant::now();
        let r = match http
            .get(&url)
            .query(&[("range", "3mo"), ("interval", "1d")])
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                let err_str = e.to_string();
                crate::logging::http_done(
                    "finance",
                    "yahoo-chart",
                    "GET",
                    &url,
                    Err(&err_str),
                    started.elapsed().as_millis() as u64,
                );
                return None;
            }
        };
        let status = r.status().as_u16();
        crate::logging::http_done(
            "finance",
            "yahoo-chart",
            "GET",
            &url,
            Ok(status),
            started.elapsed().as_millis() as u64,
        );
        if !r.status().is_success() {
            return None;
        }
        let body = match r.text().await {
            Ok(b) => b,
            Err(e) => {
                tracing::warn!(scope = "finance", service = "yahoo-chart", symbol = "^VIX", err = %e, "sentiment body read failed");
                return None;
            }
        };
        let Some(chart) = parse_chart(&body, None, now_secs()) else {
            tracing::warn!(
                scope = "finance",
                service = "yahoo-chart",
                symbol = "^VIX",
                "bad sentiment chart body"
            );
            return None;
        };
        Some(chart.candles.into_iter().map(|c| c.c).collect::<Vec<_>>())
    };
    let fng_fut = async {
        let started = Instant::now();
        let r = match stateless_get(ALTERNATIVE_FNG).send().await {
            Ok(r) => r,
            Err(e) => {
                let err_str = e.to_string();
                crate::logging::http_done(
                    "finance",
                    "alternative-fng",
                    "GET",
                    ALTERNATIVE_FNG,
                    Err(&err_str),
                    started.elapsed().as_millis() as u64,
                );
                return None;
            }
        };
        let status = r.status().as_u16();
        crate::logging::http_done(
            "finance",
            "alternative-fng",
            "GET",
            ALTERNATIVE_FNG,
            Ok(status),
            started.elapsed().as_millis() as u64,
        );
        if !r.status().is_success() {
            return None;
        }
        let body = match r.text().await {
            Ok(b) => b,
            Err(e) => {
                tracing::warn!(scope = "finance", service = "alternative-fng", err = %e, "fng body read failed");
                return None;
            }
        };
        Some(parse_fng(&body))
    };
    let (spy, vix, fng) = tokio::join!(spy_fut, vix_fut, fng_fut);
    let payload = SentimentPayload {
        spy: spy.unwrap_or_default(),
        vix: vix.unwrap_or_default(),
        fng: fng.unwrap_or_default(),
        fetched_at: now_ms(),
    };
    if (!payload.spy.is_empty() || !payload.vix.is_empty() || !payload.fng.is_empty())
        && let Ok(mut cache) = state.sentiment.lock()
    {
        *cache = Some((Instant::now(), payload.clone()));
    }
    Ok(Some(payload))
}

pub fn yahoo_rss_url(symbol: &str) -> Option<String> {
    if !valid_chart_symbol(symbol) {
        return None;
    }
    reqwest::Url::parse_with_params(
        "https://feeds.finance.yahoo.com/rss/2.0/headline",
        [("s", symbol), ("region", "US"), ("lang", "en-US")],
    )
    .ok()
    .map(String::from)
}

#[tauri::command]
pub async fn finance_news(
    app: AppHandle,
    state: State<'_, FinanceState>,
    stocks: Vec<String>,
    pins: Vec<String>,
) -> Result<Vec<Headline>, String> {
    let key = format!("{}|{}", stocks.join(","), pins.join(","));
    if let Ok(cache) = state.news.lock()
        && let Some((at, prev_key, items)) = cache.as_ref()
        && *prev_key == key
        && at.elapsed() < Duration::from_secs(180)
    {
        return Ok(items.clone());
    }
    let started = Instant::now();
    let pins = Arc::new(pins);
    let fetch_feed = |url: String, feed_symbol: Option<String>, src: &'static str| {
        let pins = pins.clone();
        let validators = state.rss.lock().ok().and_then(|m| {
            m.get(&url)
                .filter(|e| e.pins == *pins)
                .map(|e| (e.etag.clone(), e.last_modified.clone()))
        });
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            let mut req = stateless_get(&url);
            if let Some((etag, modified)) = validators {
                if let Some(etag) = etag {
                    req = req.header(reqwest::header::IF_NONE_MATCH, etag);
                }
                if let Some(modified) = modified {
                    req = req.header(reqwest::header::IF_MODIFIED_SINCE, modified);
                }
            }
            let resp = match req.send().await {
                Ok(r) => r,
                Err(e) => {
                    tracing::warn!(scope = "finance", service = "rss", source = src, url = %url, err = %e, "rss feed request failed");
                    return (false, Vec::new());
                }
            };
            let finance = app.state::<FinanceState>();
            if resp.status() == reqwest::StatusCode::NOT_MODIFIED {
                let kept = finance
                    .rss
                    .lock()
                    .ok()
                    .and_then(|m| m.get(&url).filter(|e| e.pins == *pins).map(|e| e.items.clone()));
                if let Some(items) = kept {
                    return (true, items);
                }
            }
            if !resp.status().is_success() {
                tracing::warn!(scope = "finance", service = "rss", source = src, url = %url, status = resp.status().as_u16(), "rss feed non-2xx");
                return (false, Vec::new());
            }
            let header = |name| resp.headers().get(name).and_then(|v| v.to_str().ok()).map(String::from);
            let etag = header(reqwest::header::ETAG);
            let last_modified = header(reqwest::header::LAST_MODIFIED);
            let xml = match resp.text().await {
                Ok(x) => x,
                Err(e) => {
                    tracing::warn!(scope = "finance", service = "rss", source = src, url = %url, err = %e, "rss feed body read failed");
                    return (false, Vec::new());
                }
            };
            let items = parse_rss(&xml, feed_symbol.as_deref(), &pins, src);
            if (etag.is_some() || last_modified.is_some())
                && let Ok(mut cache) = finance.rss.lock()
            {
                cache.insert(
                    url,
                    RssCacheEntry {
                        etag,
                        last_modified,
                        pins: pins.to_vec(),
                        items: items.clone(),
                    },
                );
            }
            (true, items)
        })
    };
    // One Yahoo feed per stock: a combined feed doesn't say which ticker each story is about.
    let mut tasks: Vec<_> = stocks
        .iter()
        .filter_map(|sym| yahoo_rss_url(sym).map(|url| (sym, url)))
        .take(NEWS_STOCK_CAP)
        .map(|(sym, url)| fetch_feed(url, Some(sym.clone()), "Yahoo Finance"))
        .collect();
    tasks.push(fetch_feed(CNBC_RSS.to_string(), None, "CNBC"));
    tasks.push(fetch_feed(COINDESK_RSS.to_string(), None, "CoinDesk"));
    tasks.push(fetch_feed(COINTELEGRAPH_RSS.to_string(), None, "Cointelegraph"));
    let total = tasks.len();
    let mut ok = 0usize;
    let mut combined = Vec::new();
    for task in tasks {
        if let Ok((succeeded, items)) = task.await {
            if succeeded {
                ok += 1;
            }
            combined.extend(items);
        }
    }
    combined.sort_by_key(|a| std::cmp::Reverse(a.0.published_at));
    let deduped = dedupe_headlines(combined, 12);
    let mut headlines = Vec::with_capacity(deduped.len());
    for (h, url) in deduped {
        state.insert_headline_url(h.id.clone(), url);
        headlines.push(h);
    }
    let summary = format!("{ok}/{total} feeds · {} items", headlines.len());
    crate::logging::service_event(
        "finance",
        "rss",
        "fetched headlines",
        Some(&summary),
        Some(started.elapsed().as_millis() as u64),
        false,
    );
    if !headlines.is_empty()
        && let Ok(mut cache) = state.news.lock()
    {
        *cache = Some((Instant::now(), key, headlines.clone()));
    }
    Ok(headlines)
}

#[tauri::command]
pub fn finance_open(state: State<'_, FinanceState>, id: String) -> Result<(), String> {
    let url = state
        .lookup_headline_url(&id)
        .ok_or_else(|| "unknown headline id".to_string())?;
    crate::open_url(&url)
}
