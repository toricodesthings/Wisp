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
const WS_CONNECT_TIMEOUT: Duration = Duration::from_secs(10);
const WS_STABLE_WINDOW: Duration = Duration::from_secs(30);
const WS_IDLE_TIMEOUT: Duration = Duration::from_secs(60);
const WS_PING_TIMEOUT: Duration = Duration::from_secs(15);
const GRACE_STOP_SECS: u64 = 5;
const LIVE_TICK_WINDOW_MS: u64 = 60_000;
const CHART_CACHE_CAP: usize = 64;
const RSS_CACHE_CAP: usize = 32;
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

use crate::now_ms;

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

#[derive(Default)]
struct YahooFields {
    id: Option<String>,
    price: Option<f64>,
    time_ms: i64,
    currency: Option<String>,
    market_hours: u64,
}

fn read_bytes<'a>(bytes: &'a [u8], pos: &mut usize, len: usize) -> Option<&'a [u8]> {
    let out = bytes.get(*pos..pos.checked_add(len)?)?;
    *pos += len;
    Some(out)
}

enum Wire<'a> {
    Varint(u64),
    Fixed32([u8; 4]),
    Bytes(&'a [u8]),
    Skipped,
}

fn read_wire<'a>(bytes: &'a [u8], pos: &mut usize, wire: u64) -> Option<Wire<'a>> {
    match wire {
        0 => read_varint(bytes, pos).map(Wire::Varint),
        1 => read_bytes(bytes, pos, 8).map(|_| Wire::Skipped),
        2 => {
            let len = read_varint(bytes, pos)? as usize;
            read_bytes(bytes, pos, len).map(Wire::Bytes)
        }
        5 => read_bytes(bytes, pos, 4)?.try_into().ok().map(Wire::Fixed32),
        _ => None,
    }
}

impl YahooFields {
    fn set(&mut self, field: u64, value: Wire<'_>) {
        let text = |b: &[u8]| std::str::from_utf8(b).ok().map(ToOwned::to_owned);
        match (field, value) {
            (1, Wire::Bytes(b)) => self.id = text(b),
            (2, Wire::Fixed32(raw)) => self.price = Some(f64::from(f32::from_le_bytes(raw))),
            (3, Wire::Varint(raw)) => self.time_ms = zigzag_decode(raw),
            (4, Wire::Bytes(b)) => self.currency = text(b),
            (7, Wire::Varint(raw)) => self.market_hours = raw,
            _ => {}
        }
    }

    fn tick(self) -> Option<Tick> {
        let symbol = self.id?;
        // marketHours 1 is the regular session; proto3 omits 0 (pre-market). Crypto never closes.
        let regular = self.market_hours == 1 || symbol.ends_with("-USD");
        Some(Tick {
            symbol,
            price: self.price?,
            time_ms: self.time_ms,
            currency: self.currency,
            regular,
        })
    }
}

pub fn parse_yahoo_frame(text: &str) -> Option<Tick> {
    let v: Value = serde_json::from_str(text).ok()?;
    let b64 = v.get("message").and_then(Value::as_str)?;
    let bytes = STANDARD.decode(b64).ok()?;
    let mut pos = 0usize;
    let mut fields = YahooFields::default();
    while pos < bytes.len() {
        let tag = read_varint(&bytes, &mut pos)?;
        let value = read_wire(&bytes, &mut pos, tag & 0x07)?;
        fields.set(tag >> 3, value);
    }
    fields.tick()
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
    let mut rest = input;
    while let Some(lt) = rest.find('<') {
        out.push_str(&rest[..lt]);
        let after = &rest[lt + 1..];
        let looks_like_tag = after
            .as_bytes()
            .first()
            .is_some_and(|&b| b.is_ascii_alphabetic() || b == b'/' || b == b'!');
        if looks_like_tag && let Some(gt) = after.find('>') {
            rest = &after[gt + 1..];
        } else {
            out.push('<');
            rest = after;
        }
    }
    out.push_str(rest);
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

fn has_word(text: &str, needle: &str) -> bool {
    if needle.is_empty() {
        return false;
    }
    let mut start = 0;
    while let Some(pos) = text[start..].find(needle) {
        let abs = start + pos;
        let end = abs + needle.len();
        let left_ok = text[..abs].chars().next_back().is_none_or(|c| !c.is_alphanumeric());
        let right_ok = text[end..].chars().next().is_none_or(|c| !c.is_alphanumeric());
        if left_ok && right_ok {
            return true;
        }
        start = abs + text[abs..].chars().next().map_or(1, char::len_utf8);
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
    let month = month_number(parts.next()?)?;
    let year: i64 = parts.next()?.parse().ok()?;
    let time = seconds_of_day(parts.next()?)?;
    let offset = tz_offset_secs(parts.next())?;
    let secs = days_from_civil(year, month, day) * 86_400 + time - offset;
    u64::try_from(secs).ok().map(|s| s * 1000)
}

fn month_number(name: &str) -> Option<i64> {
    const MONTHS: [&str; 12] = [
        "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec",
    ];
    let name = name.to_ascii_lowercase();
    MONTHS.iter().position(|m| *m == name).map(|i| i as i64 + 1)
}

fn seconds_of_day(hms: &str) -> Option<i64> {
    let mut parts = hms.split(':');
    let hour: i64 = parts.next()?.parse().ok()?;
    let min: i64 = parts.next()?.parse().ok()?;
    let sec: i64 = parts.next().and_then(|v| v.parse().ok()).unwrap_or(0);
    Some(hour * 3600 + min * 60 + sec)
}

fn tz_offset_secs(zone: Option<&str>) -> Option<i64> {
    let hours = match zone {
        Some(tz) if tz.len() == 5 && tz.starts_with(['+', '-']) => return numeric_offset(tz),
        Some("EDT") => -4,
        Some("EST" | "CDT") => -5,
        Some("CST") => -6,
        Some("PDT") => -7,
        Some("PST") => -8,
        _ => 0,
    };
    Some(hours * 3600)
}

fn numeric_offset(tz: &str) -> Option<i64> {
    let sign = if tz.starts_with('-') { -1 } else { 1 };
    let h: i64 = tz.get(1..3)?.parse().ok()?;
    let m: i64 = tz.get(3..5)?.parse().ok()?;
    Some(sign * (h * 3600 + m * 60))
}

/// Days since 1970-01-01 (Howard Hinnant's civil-to-days algorithm).
fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let doy = (153 * (month + if month > 2 { -3 } else { 9 }) + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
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

#[derive(Default)]
struct RssItem {
    tag: String,
    title: String,
    link: String,
    source: String,
    pub_date: String,
}

impl RssItem {
    fn push(&mut self, text: &str) {
        match self.tag.as_str() {
            "title" => self.title.push_str(text),
            "link" => self.link.push_str(text),
            "source" => self.source.push_str(text),
            "pubdate" => self.pub_date.push_str(text),
            _ => {}
        }
    }

    fn headline(&self, feed: &RssFeed<'_>) -> Option<(Headline, String)> {
        let link = self.link.trim().to_string();
        let title = strip_html(&self.title);
        if !link.starts_with("https://") || title.is_empty() {
            return None;
        }
        let (symbol, market) =
            tag_symbol(&title, feed.pins).or_else(|| feed.symbol.map(|s| (s.to_string(), MarketKind::Stock)))?;
        let headline = Headline {
            id: hash_id(&link),
            symbol,
            market,
            source: self.source_or(feed.source),
            published_at: parse_rfc2822_ms(&self.pub_date).unwrap_or(feed.now),
            title,
        };
        Some((headline, link))
    }

    fn source_or(&self, fallback: &str) -> String {
        if self.source.trim().is_empty() {
            fallback.to_string()
        } else {
            strip_html(&self.source)
        }
    }
}

struct RssFeed<'a> {
    symbol: Option<&'a str>,
    pins: &'a [String],
    source: &'a str,
    now: u64,
}

pub fn parse_rss(
    xml: &str,
    feed_symbol: Option<&str>,
    pins: &[String],
    fallback_source: &str,
) -> Vec<(Headline, String)> {
    let feed = RssFeed {
        symbol: feed_symbol,
        pins,
        source: fallback_source,
        now: now_ms(),
    };
    let mut reader = Reader::from_str(xml);
    let mut item: Option<RssItem> = None;
    let mut out = Vec::new();
    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => open_tag(&mut item, e.name().as_ref().to_lowercase()),
            Ok(Event::End(e)) => out.extend(close_tag(&mut item, &e.name().as_ref().to_lowercase(), &feed)),
            Ok(Event::Eof) | Err(_) => break,
            Ok(event) => {
                if let Some(item) = item.as_mut() {
                    push_event(item, event);
                }
            }
        }
    }
    out
}

fn open_tag(item: &mut Option<RssItem>, name: String) {
    if name == "item" {
        *item = Some(RssItem::default());
    } else if let Some(item) = item {
        item.tag = name;
    }
}

fn close_tag(item: &mut Option<RssItem>, name: &str, feed: &RssFeed<'_>) -> Option<(Headline, String)> {
    if name == "item" {
        return item.take()?.headline(feed);
    }
    if let Some(item) = item {
        item.tag.clear();
    }
    None
}

fn push_event(item: &mut RssItem, event: Event<'_>) {
    match event {
        Event::Text(e) => item.push(e.as_ref()),
        Event::CData(e) => item.push(e.as_ref()),
        Event::GeneralRef(e) => {
            if let Some(resolved) = quick_xml::escape::resolve_xml_entity(e.as_ref()) {
                item.push(resolved);
            } else if let Ok(Some(ch)) = e.resolve_char_ref() {
                item.push(ch.encode_utf8(&mut [0u8; 4]));
            }
        }
        _ => {}
    }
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

    fn insert_chart(&self, key: String, tf: &str, payload: ChartPayload) {
        if let Ok(mut cache) = self.charts.lock() {
            if cache.len() >= CHART_CACHE_CAP && !cache.contains_key(&key) {
                cache.retain(|_, (at, ttl, _)| at.elapsed() < *ttl);
                if cache.len() >= CHART_CACHE_CAP {
                    cache.clear();
                }
            }
            cache.insert(key, (Instant::now(), chart_ttl(tf), payload));
        }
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
        let resp = crate::http::logged_send(
            "finance",
            "yahoo-spark",
            "GET",
            YAHOO_SPARK,
            http.get(YAHOO_SPARK)
                .query(&[("symbols", csv.as_str()), ("range", "1d"), ("interval", "5m")]),
        )
        .await
        .map_err(|e| (classify_reqwest_err(&e), None))?;
        let status = resp.status().as_u16();
        if status == 429 {
            let wait = resp
                .headers()
                .get("retry-after")
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.trim().parse::<u64>().ok())
                .unwrap_or(60);
            tracing::warn!(
                scope = "finance",
                service = "yahoo-spark",
                retry_after_s = wait,
                "yahoo spark rate limited"
            );
            return Err(("unavailable", Some(wait)));
        }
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

type WsRequest = tokio_tungstenite::tungstenite::handshake::client::Request;
type Ws = tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>;

async fn connect_ws(req: WsRequest) -> Result<Ws, String> {
    match tokio::time::timeout(WS_CONNECT_TIMEOUT, tokio_tungstenite::connect_async(req)).await {
        Ok(Ok((ws, _))) => Ok(ws),
        Ok(Err(e)) => Err(e.to_string()),
        Err(_) => Err("connect timed out".to_string()),
    }
}

async fn open_ws(req: WsRequest, sub_messages: &[String]) -> Result<Ws, (&'static str, String)> {
    let mut ws = connect_ws(req).await.map_err(|e| ("connect_failed", e))?;
    for msg in sub_messages {
        ws.send(Message::Text(msg.clone().into()))
            .await
            .map_err(|e| ("subscribe_failed", e.to_string()))?;
    }
    Ok(ws)
}

/// Returns false once the stream is told to stop.
async fn pause(wait_s: u64, stop: &mut watch::Receiver<bool>) -> bool {
    tokio::select! {
        _ = tokio::time::sleep(Duration::from_secs(wait_s)) => true,
        _ = stop.changed() => false,
    }
}

/// Handles one frame; `Some` is why the connection ended.
async fn on_frame<FMsg: FnMut(&str)>(
    ws: &mut Ws,
    msg: Option<Result<Message, tokio_tungstenite::tungstenite::Error>>,
    on_text: &mut FMsg,
) -> Option<String> {
    match msg {
        Some(Ok(Message::Text(txt))) => on_text(&txt),
        Some(Ok(Message::Ping(p))) => {
            let _ = ws.send(Message::Pong(p)).await;
        }
        Some(Ok(Message::Close(_))) => return Some("closed by peer".to_string()),
        Some(Err(e)) => return Some(e.to_string()),
        None => return Some("stream ended".to_string()),
        _ => {}
    }
    None
}

async fn ping_if_first(ws: &mut Ws, ping_sent: &mut bool) -> Option<String> {
    if std::mem::replace(ping_sent, true) {
        return Some("idle timeout".to_string());
    }
    ws.send(Message::Ping(Vec::new().into()))
        .await
        .err()
        .map(|e| e.to_string())
}

/// Reads until the connection drops (its reason) or the stream is told to stop (`None`).
async fn pump<FMsg: FnMut(&str)>(ws: &mut Ws, on_text: &mut FMsg, stop: &mut watch::Receiver<bool>) -> Option<String> {
    let mut ping_sent = false;
    loop {
        let limit = if ping_sent { WS_PING_TIMEOUT } else { WS_IDLE_TIMEOUT };
        let ended = tokio::select! {
            _ = stop.changed() => return None,
            _ = tokio::time::sleep(limit) => ping_if_first(ws, &mut ping_sent).await,
            msg = ws.next() => {
                ping_sent = false;
                on_frame(ws, msg, on_text).await
            }
        };
        if ended.is_some() {
            return ended;
        }
    }
}

async fn run_ws_stream<FBuild, FMsg>(
    service: &'static str,
    mut make_req: FBuild,
    sub_messages: Vec<String>,
    mut on_text: FMsg,
    mut stop: watch::Receiver<bool>,
) where
    FBuild: FnMut() -> Option<WsRequest>,
    FMsg: FnMut(&str),
{
    let mut attempt = 0u32;
    let log = |event, detail: Option<&str>, attempt, wait_s, warn| {
        crate::logging::ws_event("finance", service, event, detail, attempt, wait_s, warn);
    };
    while !*stop.borrow() {
        let Some(req) = make_req() else {
            return;
        };
        let wait_s = match open_ws(req, &sub_messages).await {
            Ok(mut ws) => {
                log("connected", None, (attempt > 0).then_some(attempt), None, false);
                let connected_at = Instant::now();
                let Some(detail) = pump(&mut ws, &mut on_text, &mut stop).await else {
                    let _ = ws.close(None).await;
                    log("disconnected", Some("stopped"), None, None, false);
                    return;
                };
                let stable = connected_at.elapsed() >= WS_STABLE_WINDOW;
                if stable {
                    attempt = 0;
                }
                let wait_s = backoff_secs(attempt);
                log(
                    "disconnected",
                    Some(&detail),
                    (!stable).then_some(attempt),
                    Some(wait_s),
                    true,
                );
                attempt = attempt.saturating_add(u32::from(!stable));
                wait_s
            }
            Err((event, detail)) => {
                let wait_s = backoff_secs(attempt);
                log(event, Some(&detail), Some(attempt), Some(wait_s), true);
                attempt = attempt.saturating_add(1);
                wait_s
            }
        };
        if !pause(wait_s, &mut stop).await {
            return;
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

#[derive(Default)]
struct Feed {
    quotes: HashMap<String, Quote>,
    fx: HashMap<String, f64>,
    fetched_at: Option<u64>,
    last_tick_at: Option<u64>,
    tick_at: HashMap<String, u64>,
    failures: u32,
    last_error: Option<String>,
    dirty_quotes: HashMap<String, Quote>,
    dirty_ticks: HashMap<String, f64>,
}

fn major_currency(code: &str) -> &str {
    match code {
        "GBp" | "GBX" => "GBP",
        "ZAc" => "ZAR",
        "ILA" => "ILS",
        other => other,
    }
}

impl Feed {
    fn retain(&mut self, symbols: &[String]) {
        let keep: HashSet<&str> = symbols.iter().map(String::as_str).collect();
        self.quotes.retain(|sym, _| keep.contains(sym.as_str()));
        self.tick_at.retain(|sym, _| keep.contains(sym.as_str()));
        self.dirty_quotes.retain(|sym, _| keep.contains(sym.as_str()));
        self.dirty_ticks.retain(|sym, _| keep.contains(sym.as_str()));
    }

    fn tick(&mut self, tick: Tick) {
        if !tick.regular {
            return;
        }
        let now = now_ms();
        self.tick_at.insert(tick.symbol.clone(), now);
        self.last_tick_at = Some(now);
        self.fetched_at = Some(now);
        self.last_error = None;
        if let Some(q) = self.quotes.get_mut(&tick.symbol) {
            q.price = tick.price;
            self.dirty_ticks.insert(tick.symbol, tick.price);
        }
    }

    /// The watched symbols plus the FX pairs needed to show them in `currency`.
    fn batch(&self, cfg: &WatchConfig) -> Vec<String> {
        let mut batch = cfg.symbols.clone();
        if !cfg.currency.is_empty() && cfg.currency != "USD" {
            batch.push(format!("USD{}=X", cfg.currency));
        }
        for q in self.quotes.values() {
            let base = major_currency(&q.currency);
            if !base.is_empty() && base != cfg.currency {
                let pair = format!("{base}{}=X", cfg.currency);
                if !batch.contains(&pair) {
                    batch.push(pair);
                }
            }
        }
        batch
    }

    fn take_quote(&mut self, mut q: Quote) {
        if q.symbol.ends_with("=X") {
            self.fx.insert(q.symbol, q.price);
            return;
        }
        // The socket's price is newer than REST's, and for crypto it's the exchange's own.
        let streaming = self
            .tick_at
            .get(&q.symbol)
            .is_some_and(|t| now_ms().saturating_sub(*t) <= LIVE_TICK_WINDOW_MS);
        if streaming && let Some(old) = self.quotes.get(&q.symbol) {
            q.price = old.price;
        }
        self.dirty_quotes.insert(q.symbol.clone(), q.clone());
        self.quotes.insert(q.symbol.clone(), q);
    }

    /// Fetches the batch and returns how long to wait before the next one.
    async fn poll(&mut self, http: &reqwest::Client, cfg: &WatchConfig) -> u64 {
        match fetch_spark_batch(http, &self.batch(cfg), now_secs()).await {
            Ok(list) => {
                self.failures = 0;
                self.last_error = None;
                self.fetched_at = Some(now_ms());
                for q in list {
                    self.take_quote(q);
                }
                60
            }
            Err((kind, retry_after)) => {
                self.failures = self.failures.saturating_add(1);
                self.last_error = Some(kind.to_string());
                retry_after.unwrap_or_else(|| rest_backoff_secs(self.failures))
            }
        }
    }

    fn emit_status(&self, app: &AppHandle) {
        let live = self
            .last_tick_at
            .is_some_and(|t| now_ms().saturating_sub(t) <= LIVE_TICK_WINDOW_MS);
        let _ = app.emit(
            "finance:status",
            StatusPayload {
                live,
                fetched_at: self.fetched_at,
                error: self.last_error.clone().filter(|_| self.failures >= 3),
            },
        );
    }

    fn flush(&mut self, app: &AppHandle) {
        if self.dirty_quotes.is_empty() && self.dirty_ticks.is_empty() {
            return;
        }
        if !self.dirty_quotes.is_empty() {
            let payload = QuotesPayload {
                quotes: std::mem::take(&mut self.dirty_quotes),
                fx: self.fx.clone(),
            };
            let _ = app.emit("finance:quotes", payload);
        }
        if !self.dirty_ticks.is_empty() {
            let _ = app.emit("finance:ticks", std::mem::take(&mut self.dirty_ticks));
        }
        self.emit_status(app);
    }
}

struct Streams {
    stop: Option<watch::Sender<bool>>,
    tick_tx: mpsc::UnboundedSender<Tick>,
    cb_rejected: mpsc::UnboundedSender<Vec<String>>,
    kraken_rejected: mpsc::UnboundedSender<String>,
}

impl Streams {
    fn stop(&mut self) {
        if let Some(prev) = self.stop.take() {
            let _ = prev.send(true);
        }
    }

    fn restart(&mut self, symbols: &[String]) {
        self.stop();
        if symbols.is_empty() {
            return;
        }
        let (stop_tx, stop_rx) = watch::channel(false);
        self.stop = Some(stop_tx);
        let (crypto, other): (Vec<String>, Vec<String>) = symbols.iter().cloned().partition(|s| s.ends_with("-USD"));
        if !crypto.is_empty() {
            tauri::async_runtime::spawn(run_coinbase_stream(
                crypto,
                self.tick_tx.clone(),
                self.cb_rejected.clone(),
                stop_rx.clone(),
            ));
        }
        if !other.is_empty() {
            tauri::async_runtime::spawn(run_yahoo_stream(other, self.tick_tx.clone(), stop_rx));
        }
    }

    fn kraken(&self, symbols: Vec<String>) {
        if let Some(stop) = &self.stop {
            tauri::async_runtime::spawn(run_kraken_stream(
                symbols,
                self.tick_tx.clone(),
                self.kraken_rejected.clone(),
                stop.subscribe(),
            ));
        }
    }

    fn yahoo(&self, symbol: String) {
        if let Some(stop) = &self.stop {
            tauri::async_runtime::spawn(run_yahoo_stream(vec![symbol], self.tick_tx.clone(), stop.subscribe()));
        }
    }
}

struct Watch {
    feed: Feed,
    streams: Streams,
    current: WatchConfig,
    next_poll: tokio::time::Instant,
    grace_deadline: Option<tokio::time::Instant>,
}

impl Watch {
    fn poll_in(&mut self, secs: u64) {
        self.next_poll = tokio::time::Instant::now() + Duration::from_secs(secs);
    }

    fn reconfigure(&mut self, next: WatchConfig) {
        if next.symbols.is_empty() {
            self.grace_deadline = Some(tokio::time::Instant::now() + Duration::from_secs(GRACE_STOP_SECS));
            return;
        }
        self.grace_deadline = None;
        let symbols_changed = next.symbols != self.current.symbols;
        let currency_changed = next.currency != self.current.currency;
        self.current = next;
        if symbols_changed {
            self.feed.retain(&self.current.symbols);
            self.streams.restart(&self.current.symbols);
        }
        if symbols_changed || currency_changed || self.feed.fetched_at.is_none() {
            self.poll_in(0);
        }
    }

    fn receive(&mut self, message: Inbound) {
        match message {
            Inbound::Tick(tick) => self.feed.tick(tick),
            Inbound::CoinbaseRejected(symbols) => self.streams.kraken(symbols),
            Inbound::KrakenRejected(symbol) => self.streams.yahoo(symbol),
            Inbound::Retry => self.retry(),
        }
    }

    fn end_grace(&mut self) {
        self.grace_deadline = None;
        self.current.symbols.clear();
        self.streams.stop();
        self.poll_in(3600);
    }

    fn retry(&mut self) {
        self.feed.failures = 0;
        if !self.current.symbols.is_empty() {
            self.streams.restart(&self.current.symbols);
        }
        self.poll_in(0);
    }

    async fn poll(&mut self, app: &AppHandle, http: &reqwest::Client) {
        if self.current.symbols.is_empty() {
            self.poll_in(3600);
            return;
        }
        let wait = self.feed.poll(http, &self.current).await;
        self.poll_in(wait);
        self.feed.emit_status(app);
    }
}

enum Inbound {
    Tick(Tick),
    CoinbaseRejected(Vec<String>),
    KrakenRejected(String),
    Retry,
}

struct Inbox {
    ticks: mpsc::UnboundedReceiver<Tick>,
    coinbase: mpsc::UnboundedReceiver<Vec<String>>,
    kraken: mpsc::UnboundedReceiver<String>,
    retry: Arc<Notify>,
}

impl Inbox {
    async fn next(&mut self) -> Option<Inbound> {
        tokio::select! {
            tick = self.ticks.recv() => tick.map(Inbound::Tick),
            symbols = self.coinbase.recv() => symbols.map(Inbound::CoinbaseRejected),
            symbol = self.kraken.recv() => symbol.map(Inbound::KrakenRejected),
            () = self.retry.notified() => Some(Inbound::Retry),
        }
    }
}

async fn sleep_until_some(deadline: Option<tokio::time::Instant>) {
    match deadline {
        Some(deadline) => tokio::time::sleep_until(deadline).await,
        None => std::future::pending().await,
    }
}

async fn watch_loop(
    app: AppHandle,
    http: reqwest::Client,
    mut cfg_rx: watch::Receiver<WatchConfig>,
    retry: Arc<Notify>,
) {
    let (tick_tx, ticks) = mpsc::unbounded_channel::<Tick>();
    let (cb_rejected, coinbase) = mpsc::unbounded_channel::<Vec<String>>();
    let (kraken_rejected, kraken) = mpsc::unbounded_channel::<String>();
    let mut inbox = Inbox {
        ticks,
        coinbase,
        kraken,
        retry,
    };
    let mut emit_interval = tokio::time::interval(Duration::from_secs(1));
    emit_interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);

    let current = cfg_rx.borrow().clone();
    let mut watch = Watch {
        feed: Feed::default(),
        streams: Streams {
            stop: None,
            tick_tx,
            cb_rejected,
            kraken_rejected,
        },
        current,
        next_poll: tokio::time::Instant::now(),
        grace_deadline: None,
    };
    watch.streams.restart(&watch.current.symbols);

    loop {
        tokio::select! {
            changed = cfg_rx.changed() => if changed.is_ok() {
                watch.reconfigure(cfg_rx.borrow().clone());
            } else {
                return watch.streams.stop();
            },
            () = sleep_until_some(watch.grace_deadline) => watch.end_grace(),
            Some(message) = inbox.next() => watch.receive(message),
            () = tokio::time::sleep_until(watch.next_poll) => watch.poll(&app, &http).await,
            _ = emit_interval.tick() => watch.feed.flush(&app),
        }
    }
}

pub fn valid_currency(code: &str) -> bool {
    code.len() == 3 && code.bytes().all(|b| b.is_ascii_uppercase())
}

#[tauri::command]
pub fn finance_watch(
    app: AppHandle,
    state: State<'_, FinanceState>,
    symbols: Vec<String>,
    currency: Option<String>,
) -> Result<(), String> {
    let symbols: Vec<String> = symbols.into_iter().filter(|s| valid_chart_symbol(s)).collect();
    let currency = currency
        .filter(|c| valid_currency(c))
        .unwrap_or_else(|| "USD".to_string());
    let cfg = WatchConfig { symbols, currency };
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
        let resp = crate::http::logged_send(
            "finance",
            "kraken-ohlc",
            "GET",
            KRAKEN_OHLC,
            stateless_get(KRAKEN_OHLC).query(&[("pair", symbol.replace('-', "/")), ("interval", minutes.to_string())]),
        )
        .await;
        let body = match resp {
            Ok(r) => r.text().await.ok(),
            Err(_) => None,
        };
        if let Some(payload) = body.and_then(|b| parse_kraken_ohlc(&b, keep)) {
            state.insert_chart(key, &tf, payload.clone());
            return Ok(payload);
        }
    }
    let (range, interval, keep) = timeframe(&tf);
    let url = format!("{YAHOO_CHART}/{}", symbol.replace('^', "%5E"));
    let resp = crate::http::logged_send(
        "finance",
        "yahoo-chart",
        "GET",
        &url,
        state
            .yahoo_http()
            .get(&url)
            .query(&[("range", range), ("interval", interval)]),
    )
    .await
    .map_err(|e| e.to_string())?;
    if !resp.status().is_success() {
        return Err(format!("chart status {}", resp.status()));
    }
    let body = resp.text().await.map_err(|e| e.to_string())?;
    let payload = parse_chart(&body, keep, now_secs()).ok_or_else(|| {
        tracing::warn!(scope = "finance", service = "yahoo-chart", symbol = %symbol, tf = %tf, "bad chart body");
        "bad chart body".to_string()
    })?;
    state.insert_chart(key, &tf, payload.clone());
    Ok(payload)
}

#[tauri::command]
pub async fn finance_search(state: State<'_, FinanceState>, q: String) -> Result<Vec<SearchHit>, String> {
    let trimmed = q.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }
    let resp = crate::http::logged_send(
        "finance",
        "yahoo-search",
        "GET",
        YAHOO_SEARCH,
        state
            .yahoo_http()
            .get(YAHOO_SEARCH)
            .query(&[("q", trimmed), ("quotesCount", "8"), ("newsCount", "0")]),
    )
    .await
    .map_err(|e| e.to_string())?;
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
    let resp = crate::http::logged_send(
        "finance",
        "coinpaprika",
        "GET",
        COINPAPRIKA_GLOBAL,
        stateless_get(COINPAPRIKA_GLOBAL),
    )
    .await
    .map_err(|e| e.to_string())?;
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

async fn fetch_close_series(http: &reqwest::Client, symbol: &str, url_sym: &str, range: &str) -> Option<Vec<f64>> {
    let url = format!("{YAHOO_CHART}/{url_sym}");
    let r = crate::http::logged_send(
        "finance",
        "yahoo-chart",
        "GET",
        &url,
        http.get(&url).query(&[("range", range), ("interval", "1d")]),
    )
    .await
    .ok()?;
    if !r.status().is_success() {
        return None;
    }
    let body = match r.text().await {
        Ok(b) => b,
        Err(e) => {
            tracing::warn!(scope = "finance", service = "yahoo-chart", symbol = symbol, err = %e, "sentiment body read failed");
            return None;
        }
    };
    let Some(chart) = parse_chart(&body, None, now_secs()) else {
        tracing::warn!(
            scope = "finance",
            service = "yahoo-chart",
            symbol = symbol,
            "bad sentiment chart body"
        );
        return None;
    };
    Some(chart.candles.into_iter().map(|c| c.c).collect())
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
    let spy_fut = fetch_close_series(&http, "SPY", "SPY", "1y");
    let vix_fut = fetch_close_series(&http, "^VIX", "%5EVIX", "3mo");
    let fng_fut = async {
        let r = crate::http::logged_send(
            "finance",
            "alternative-fng",
            "GET",
            ALTERNATIVE_FNG,
            stateless_get(ALTERNATIVE_FNG),
        )
        .await
        .ok()?;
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
                if cache.len() >= RSS_CACHE_CAP && !cache.contains_key(&url) {
                    cache.clear();
                }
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
pub async fn finance_open(state: State<'_, FinanceState>, id: String) -> Result<(), String> {
    let url = state
        .lookup_headline_url(&id)
        .ok_or_else(|| "unknown headline id".to_string())?;
    crate::open_url_async(url).await
}
