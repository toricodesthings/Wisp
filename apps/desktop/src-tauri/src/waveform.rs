use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex, OnceLock};
use tauri::ipc::Channel;
use tauri::{App, Manager, State};

pub const FFT_SIZE: usize = 1024;
pub const BUCKETS: usize = 78;
pub const CACHE_LIMIT: usize = 2000;
pub const SAMPLE_RATE: f32 = 48_000.0;

const CACHE_MAGIC: &[u8; 4] = b"WSPW";
const CACHE_VERSION: u8 = 3;
const RECORD_BYTES: usize = 96;

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VisualizerFrame {
    pub bands5: [u8; 5],
    pub bars16: [u8; 16],
    pub rms: f32,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WaveformSnapshot {
    pub track_hash: u64,
    pub peaks: Vec<u8>,
    pub observed: Vec<bool>,
}

impl WaveformSnapshot {
    pub fn empty(track_hash: u64) -> Self {
        Self {
            track_hash,
            peaks: vec![0; BUCKETS],
            observed: vec![false; BUCKETS],
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct EnvelopeRecord {
    pub hash: u64,
    pub observed: u128,
    pub peaks: [u8; BUCKETS],
}

impl EnvelopeRecord {
    pub fn new(hash: u64) -> Self {
        Self {
            hash,
            observed: 0,
            peaks: [0; BUCKETS],
        }
    }

    pub fn is_sealed(&self) -> bool {
        self.observed == (1u128 << BUCKETS) - 1
    }

    pub fn to_snapshot(&self) -> WaveformSnapshot {
        let mut observed = Vec::with_capacity(BUCKETS);
        for i in 0..BUCKETS {
            observed.push(((self.observed >> i) & 1) == 1);
        }
        WaveformSnapshot {
            track_hash: self.hash,
            peaks: self.peaks.to_vec(),
            observed,
        }
    }
}

#[derive(Clone, Default)]
pub struct SmoothState {
    pub bands5: [f32; 5],
    pub avg5: [f32; 5],
    pub bars16: [f32; 16],
    pub avg16: [f32; 16],
}

fn hann_window() -> &'static [f32; FFT_SIZE] {
    static HANN: OnceLock<[f32; FFT_SIZE]> = OnceLock::new();
    HANN.get_or_init(|| {
        let mut w = [0.0f32; FFT_SIZE];
        let denom = (FFT_SIZE - 1) as f32;
        for (i, slot) in w.iter_mut().enumerate() {
            let phase = (2.0 * std::f32::consts::PI * i as f32) / denom;
            *slot = 0.5 * (1.0 - phase.cos());
        }
        w
    })
}

// Per-bin weights and the 16 bar ranges depend only on the sample rate, so they are built once.
struct SpectrumLut {
    tilt: [f32; FFT_SIZE / 2],
    k_weight: [f32; FFT_SIZE / 2],
    bars16: [(usize, usize); 16],
}

fn spectrum_lut() -> &'static SpectrumLut {
    static LUT: OnceLock<SpectrumLut> = OnceLock::new();
    LUT.get_or_init(|| {
        let bin_hz = SAMPLE_RATE / FFT_SIZE as f32;
        let mut lut = SpectrumLut {
            tilt: [0.0; FFT_SIZE / 2],
            k_weight: [0.0; FFT_SIZE / 2],
            bars16: [(0, 0); 16],
        };
        for k in 1..FFT_SIZE / 2 {
            let freq = k as f32 * bin_hz;
            lut.tilt[k] = (freq / 220.0).max(0.3).sqrt();
            // K-weighting curve (ITU-R BS.1770 approximation, 1.0 at 1 kHz) for human perceived loudness.
            let hp = freq / (freq + 95.0);
            let pres = 1.0 + 0.55 * (freq / (freq + 1_200.0));
            let lp = 1.0 / (1.0 + (freq / 11_000.0).powi(2));
            lut.k_weight[k] = (hp * pres * lp) / 1.13;
        }
        let min_hz = 45.0f32;
        let ratio = (14_000.0f32 / min_hz).powf(1.0 / 16.0);
        for (i, slot) in lut.bars16.iter_mut().enumerate() {
            let f0 = min_hz * ratio.powi(i as i32);
            let f1 = f0 * ratio;
            *slot = ((f0 / bin_hz).floor() as usize, (f1 / bin_hz).ceil() as usize);
        }
        lut
    })
}

/// Mono samples from interleaved little-endian f32 stereo, keeping the newest `FFT_SIZE`.
pub fn push_stereo_f32(raw: &[u8], mono: &mut VecDeque<f32>) {
    for frame in raw.as_chunks::<8>().0 {
        let l = f32::from_le_bytes([frame[0], frame[1], frame[2], frame[3]]);
        let r = f32::from_le_bytes([frame[4], frame[5], frame[6], frame[7]]);
        if mono.len() >= FFT_SIZE {
            mono.pop_front();
        }
        mono.push_back((l + r) * 0.5);
    }
}

/// The newest `FFT_SIZE` samples, zero-padded at the front until that many have arrived.
pub fn latest_window(mono: &VecDeque<f32>) -> [f32; FFT_SIZE] {
    let mut out = [0.0f32; FFT_SIZE];
    let take = mono.len().min(FFT_SIZE);
    for (slot, s) in out[FFT_SIZE - take..]
        .iter_mut()
        .zip(mono.iter().skip(mono.len() - take))
    {
        *slot = *s;
    }
    out
}

fn band_level(mags: &[f32; FFT_SIZE / 2], start: usize, end: usize, peak_weight: f32, gain: f32) -> f32 {
    let lo = start.clamp(1, FFT_SIZE / 2 - 1);
    let hi = end.clamp(lo, FFT_SIZE / 2 - 1);
    let mut sum_sq = 0.0f32;
    let mut peak = 0.0f32;
    for &m in &mags[lo..=hi] {
        sum_sq += m * m;
        if m > peak {
            peak = m;
        }
    }
    let count = (hi - lo + 1) as f32;
    let rms = (sum_sq / count).sqrt();
    let blended = (rms * (1.0 - peak_weight) + peak * peak_weight) * gain;
    if !blended.is_finite() || blended <= 1e-6 {
        return 0.0;
    }
    let db = 20.0 * blended.log10();
    let linear = ((db + 38.0) / 32.0).clamp(0.0, 1.0);
    linear.powf(1.4)
}

fn smooth_ballistic(prev: f32, target: f32, attack: f32, release: f32) -> f32 {
    let safe_prev = if prev.is_finite() { prev } else { 0.0 };
    let safe_target = if target.is_finite() { target } else { 0.0 };
    let coeff = if safe_target > safe_prev { attack } else { release };
    let next = safe_prev + (safe_target - safe_prev) * coeff;
    if next < 0.004 && safe_target == 0.0 {
        0.0
    } else {
        next.clamp(0.0, 1.0)
    }
}

fn smooth_ppm(prev: f32, target: f32) -> f32 {
    smooth_ballistic(prev, target, 0.84, 0.30)
}

pub fn compute_spectrum_frame(samples: &[f32; FFT_SIZE], prev: &mut SmoothState) -> ([u8; 5], [u8; 16], f32) {
    let mut buf = [0.0f32; FFT_SIZE];
    let hann = hann_window();
    for i in 0..FFT_SIZE {
        let s = if samples[i].is_finite() { samples[i] } else { 0.0 };
        buf[i] = s * hann[i];
    }

    let spectrum = microfft::real::rfft_1024(&mut buf);
    let lut = spectrum_lut();
    let mut mags = [0.0f32; FFT_SIZE / 2];
    let norm = 1.0 / (FFT_SIZE as f32 * 0.25);
    let mut k_weighted_sq = 0.0f32;
    for (k, c) in spectrum.iter().enumerate().skip(1) {
        let mag = (c.re * c.re + c.im * c.im).sqrt() * norm;
        mags[k] = mag * lut.tilt[k];
        let wm = mag * lut.k_weight[k];
        k_weighted_sq += wm * wm;
    }
    let perceived_rms = (k_weighted_sq / 3.0).sqrt();

    // 5 perceptually calibrated bands: Kick, Kick/Snare body, Vocals (center), Presence, Air/Hats.
    const BANDS5: [(usize, usize, f32, f32); 5] = [
        (1, 3, 0.78, 1.85),
        (3, 11, 0.55, 1.45),
        (9, 42, 0.60, 1.70),
        (43, 117, 0.68, 1.95),
        (118, 298, 0.82, 2.65),
    ];
    // Heavily mastered tracks sit near their ceiling, so hits are measured against each band's own slow average.
    const BASE: [f32; 5] = [0.52, 0.50, 0.66, 0.60, 0.62];
    const PUNCH: [f32; 5] = [3.2, 3.0, 1.7, 2.0, 1.7];
    let mut level = [0.0f32; 5];
    let mut hit = [0.0f32; 5];
    for (i, &(lo, hi, pw, gain)) in BANDS5.iter().enumerate() {
        level[i] = band_level(&mags, lo, hi, pw, gain);
        hit[i] = (level[i] - prev.avg5[i]).max(0.0);
        prev.avg5[i] += (level[i] - prev.avg5[i]) * 0.06;
    }
    // A snare's crack lives in the presence band but its body lands in the second bar.
    hit[1] += 0.9 * hit[3];
    hit[1] += 0.35 * hit[0];
    let mut bands5 = [0u8; 5];
    for i in 0..5 {
        let target = (level[i] * BASE[i] + hit[i] * PUNCH[i]).clamp(0.0, 1.0);
        let next = smooth_ppm(prev.bands5[i], target);
        prev.bands5[i] = next;
        bands5[i] = (next * 255.0).round() as u8;
    }

    // 16 perceptual bands (ISO 226 / equal-loudness balance + slow-average transient contrast for limited masters).
    const GAIN16: [f32; 16] = [
        1.75, 1.55, 1.35, 1.20, 1.15, 1.25, 1.40, 1.55, 1.70, 1.85, 1.95, 2.05, 2.15, 2.30, 2.45, 2.60,
    ];
    let mut bars16 = [0u8; 16];
    for (i, &(lo, hi)) in lut.bars16.iter().enumerate() {
        let lvl = band_level(&mags, lo, hi, 0.76, GAIN16[i]);
        let avg = prev.avg16[i];
        let punch = (lvl - avg).max(0.0);
        let dip = (avg - lvl).max(0.0);
        prev.avg16[i] += (lvl - avg) * 0.05;
        let target = (lvl * 0.46 + punch * 2.85 - dip * 0.65).clamp(0.0, 1.0);
        let next = smooth_ballistic(prev.bars16[i], target, 0.92, 0.44);
        prev.bars16[i] = next;
        bars16[i] = (next * 255.0).round() as u8;
    }

    (bands5, bars16, perceived_rms)
}

pub fn decay_frame(prev: &mut SmoothState) -> VisualizerFrame {
    let mut bands5 = [0u8; 5];
    for i in 0..5 {
        let next = smooth_ppm(prev.bands5[i], 0.0);
        prev.bands5[i] = next;
        bands5[i] = (next * 255.0).round() as u8;
    }
    let mut bars16 = [0u8; 16];
    for i in 0..16 {
        let next = smooth_ppm(prev.bars16[i], 0.0);
        prev.bars16[i] = next;
        bars16[i] = (next * 255.0).round() as u8;
    }
    VisualizerFrame {
        bands5,
        bars16,
        rms: 0.0,
    }
}

/// Silence is no data: a remote-playing session (phone) captures nothing and must not paint over a real envelope.
/// Set at the stored floor so a player turned down low (night listening) still records.
const SILENCE_RMS: f32 = 1e-4;
const FLOOR_DB: f32 = -80.0;

/// One visit to a track: the bucket being filled, and how this visit's volume compares with the recording.
#[derive(Default)]
pub struct Listen {
    open: Option<usize>,
    shadow: Option<(usize, f32)>,
    offset: Option<f32>,
}

fn level_q(rms: f32) -> f32 {
    let db = 20.0 * rms.max(1e-6).log10();
    1.0 + 254.0 * ((db - FLOOR_DB) / -FLOOR_DB).clamp(0.0, 1.0)
}

fn blend(cur: f32, target: f32) -> f32 {
    let alpha = if target > cur { 0.5 } else { 0.2 };
    cur + (target - cur) * alpha
}

/// Stores K-weighted dBFS (-80..0 dB -> 1..=255). A player's own volume shifts every level by the same dB, so a
/// visit that re-hears recorded buckets measures that shift and writes new buckets on the recording's scale.
/// shortcut: a volume change mid-visit before any recorded bucket is re-heard skews the rest of that visit; good
/// enough while the volume is set once per listen.
pub fn record_bucket(rec: &mut EnvelopeRecord, pos_ms: u64, dur_ms: u64, perceived_rms: f32, listen: &mut Listen) {
    if dur_ms < 5_000 || !perceived_rms.is_finite() || perceived_rms < SILENCE_RMS {
        return;
    }
    let level = level_q(perceived_rms);
    let b = ((u128::from(pos_ms) * BUCKETS as u128) / u128::from(dur_ms)).min((BUCKETS - 1) as u128) as usize;

    if let Some((sb, heard)) = listen.shadow
        && sb != b
    {
        let stored = rec.peaks[sb];
        if stored > 1 && stored < 255 {
            let diff = f32::from(stored) - heard;
            listen.offset = Some(listen.offset.map_or(diff, |o| o + (diff - o) * 0.5));
        }
        listen.shadow = None;
    }

    let bit = 1u128 << b;
    if (rec.observed & bit) != 0 && listen.open != Some(b) {
        listen.shadow = Some((b, listen.shadow.map_or(level, |(_, v)| blend(v, level))));
        return;
    }
    let q = (level + listen.offset.unwrap_or(0.0)).clamp(1.0, 255.0);
    listen.open = Some(b);
    if (rec.observed & bit) == 0 {
        rec.peaks[b] = q.round() as u8;
        rec.observed |= bit;
    } else {
        rec.peaks[b] = blend(f32::from(rec.peaks[b]), q).round().clamp(1.0, 255.0) as u8;
    }
}

pub fn encode_cache(records: &[EnvelopeRecord]) -> Vec<u8> {
    let start = records.len().saturating_sub(CACHE_LIMIT);
    let slice = &records[start..];
    let mut out = Vec::with_capacity(12 + slice.len() * RECORD_BYTES);
    out.extend_from_slice(CACHE_MAGIC);
    out.push(CACHE_VERSION);
    out.extend_from_slice(&[0, 0, 0]);
    out.extend_from_slice(&(slice.len() as u32).to_le_bytes());
    for rec in slice {
        out.extend_from_slice(&rec.hash.to_le_bytes());
        let obs = rec.observed.to_le_bytes();
        out.extend_from_slice(&obs[..10]);
        out.extend_from_slice(&rec.peaks);
    }
    out
}

pub fn decode_cache(bytes: &[u8]) -> Vec<EnvelopeRecord> {
    if bytes.len() < 12 || &bytes[..4] != CACHE_MAGIC || bytes[4] != CACHE_VERSION {
        return Vec::new();
    }
    let count = u32::from_le_bytes([bytes[8], bytes[9], bytes[10], bytes[11]]) as usize;
    let available = (bytes.len() - 12) / RECORD_BYTES;
    let take = count.min(available).min(CACHE_LIMIT);
    let mut out = Vec::with_capacity(take);
    for i in 0..take {
        let base = 12 + i * RECORD_BYTES;
        let hash = u64::from_le_bytes(bytes[base..base + 8].try_into().unwrap_or([0; 8]));
        let mut obs = [0u8; 16];
        obs[..10].copy_from_slice(&bytes[base + 8..base + 18]);
        let observed = u128::from_le_bytes(obs);
        let mut peaks = [0u8; BUCKETS];
        peaks.copy_from_slice(&bytes[base + 18..base + 96]);
        out.push(EnvelopeRecord { hash, observed, peaks });
    }
    out
}

#[derive(Clone, Default)]
pub struct MediaHint {
    pub playing: bool,
    pub base_hash: u64,
    pub track_hash: u64,
    pub position_ms: u64,
    pub duration_ms: u64,
    pub updated_at_ms: u64,
    pub source_app: String,
}

pub fn apply_media_hint(cur: &mut MediaHint, mut next: MediaHint) -> (bool, bool) {
    // Spotify's Windows SMTC often omits timeline bounds; keep a Web API backfill alive across pause/resume.
    if next.duration_ms == 0 && next.base_hash != 0 && cur.base_hash == next.base_hash && cur.duration_ms > 0 {
        let pos = if cur.playing {
            let elapsed = next.updated_at_ms.saturating_sub(cur.updated_at_ms);
            cur.position_ms.saturating_add(elapsed).min(cur.duration_ms)
        } else {
            cur.position_ms
        };
        next.track_hash = cur.track_hash;
        next.duration_ms = cur.duration_ms;
        next.position_ms = pos;
    }
    let track_changed = cur.track_hash != next.track_hash;
    let stopped = cur.playing && !next.playing;
    *cur = next;
    (track_changed, stopped)
}

pub fn apply_timeline_backfill(
    cur: &mut MediaHint,
    base_hash: u64,
    full_hash: u64,
    position_ms: u64,
    duration_ms: u64,
    playing: bool,
    now_ms: u64,
) -> bool {
    if duration_ms < 5_000 || base_hash == 0 || cur.base_hash != base_hash {
        return false;
    }
    let clamped = position_ms.min(duration_ms);
    let cur_pos = if cur.playing && cur.duration_ms > 0 {
        cur.position_ms
            .saturating_add(now_ms.saturating_sub(cur.updated_at_ms))
            .min(cur.duration_ms)
    } else {
        cur.position_ms
    };
    if cur.duration_ms > 0 && cur.track_hash == full_hash && clamped.abs_diff(cur_pos) <= 1_500 {
        return false;
    }
    cur.track_hash = full_hash;
    cur.duration_ms = duration_ms;
    cur.position_ms = clamped;
    cur.updated_at_ms = now_ms;
    cur.playing = cur.playing || playing;
    true
}

struct Shared {
    hint: MediaHint,
    records: VecDeque<EnvelopeRecord>,
    subscribers: HashMap<u64, Channel<VisualizerFrame>>,
    cache_path: Option<PathBuf>,
    dirty: bool,
}

impl Shared {
    #[cfg(windows)]
    fn get_or_insert(&mut self, hash: u64) -> &mut EnvelopeRecord {
        if let Some(pos) = self.records.iter().position(|r| r.hash == hash) {
            if let Some(rec) = self.records.remove(pos) {
                self.records.push_back(rec);
            }
        } else {
            if self.records.len() >= CACHE_LIMIT {
                self.records.pop_front();
            }
            self.records.push_back(EnvelopeRecord::new(hash));
        }
        self.records.back_mut().expect("record inserted")
    }

    #[cfg(windows)]
    fn is_track_sealed(&self, hash: u64) -> bool {
        self.records.iter().rev().any(|r| r.hash == hash && r.is_sealed())
    }

    fn snapshot(&self, hash: u64) -> WaveformSnapshot {
        self.records
            .iter()
            .find(|r| r.hash == hash)
            .map(EnvelopeRecord::to_snapshot)
            .unwrap_or_else(|| WaveformSnapshot::empty(hash))
    }

    fn persist_if_dirty(&mut self) {
        if !self.dirty {
            return;
        }
        let Some(ref path) = self.cache_path else {
            return;
        };
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let slice: Vec<EnvelopeRecord> = self.records.iter().cloned().collect();
        if std::fs::write(path, encode_cache(&slice)).is_ok() {
            self.dirty = false;
        }
    }
}

pub struct WaveformState {
    shared: Arc<(Mutex<Shared>, Condvar)>,
    next_sub_id: AtomicU64,
}

static GLOBAL_WAVEFORM: OnceLock<Arc<(Mutex<Shared>, Condvar)>> = OnceLock::new();

pub fn notify_media(hint: MediaHint) {
    let Some(shared) = GLOBAL_WAVEFORM.get() else {
        return;
    };
    let (lock, cvar) = &**shared;
    if let Ok(mut guard) = lock.lock() {
        let (track_changed, stopped) = apply_media_hint(&mut guard.hint, hint);
        if track_changed || stopped {
            guard.persist_if_dirty();
        }
        cvar.notify_all();
    }
}

pub fn backfill_timeline(title: &str, artist: &str, position_ms: u64, duration_ms: u64, playing: bool) {
    let Some(shared) = GLOBAL_WAVEFORM.get() else {
        return;
    };
    let base_hash = crate::media::track_hash(title, artist, 0);
    let full_hash = crate::media::track_hash(title, artist, duration_ms);
    let now_ms = crate::now_ms();
    let (lock, cvar) = &**shared;
    if let Ok(mut guard) = lock.lock()
        && apply_timeline_backfill(
            &mut guard.hint,
            base_hash,
            full_hash,
            position_ms,
            duration_ms,
            playing,
            now_ms,
        )
    {
        cvar.notify_all();
    }
}

#[cfg(windows)]
mod imp {
    use super::{
        Listen, MediaHint, SAMPLE_RATE, SILENCE_RMS, Shared, SmoothState, VisualizerFrame, compute_spectrum_frame,
        decay_frame, latest_window, push_stereo_f32, record_bucket,
    };
    use std::collections::VecDeque;
    use std::sync::{Arc, Condvar, Mutex};
    use std::time::{Duration, Instant};
    use wasapi::{
        AudioClient, DeviceEnumerator, Direction, SampleType, SessionState, StreamMode, WaveFormat, initialize_mta,
    };

    fn target_exe_for(source_app: &str) -> Option<&'static str> {
        let lower = source_app.to_ascii_lowercase();
        if lower.contains("spotify") {
            Some("spotify.exe")
        } else if lower.contains("brave") {
            Some("brave.exe")
        } else if lower.contains("applemusic") {
            Some("applemusic.exe")
        } else if lower.contains("vlc") {
            Some("vlc.exe")
        } else if lower.contains("foobar2000") {
            Some("foobar2000.exe")
        } else if lower.contains("msedge") {
            Some("msedge.exe")
        } else if lower.contains("chrome") {
            Some("chrome.exe")
        } else if lower.contains("firefox") {
            Some("firefox.exe")
        } else {
            None
        }
    }

    fn matching_pids(exe_name: &str) -> Vec<(u32, u32)> {
        let mut out = Vec::new();
        crate::scan_processes(|name, pid, ppid| {
            if name.eq_ignore_ascii_case(exe_name) {
                out.push((pid, ppid));
            }
            false
        });
        out
    }

    fn find_pid_by_exe(exe_name: &str) -> Option<u32> {
        let pids = matching_pids(exe_name);
        if pids.is_empty() {
            return None;
        }
        if let Ok(enumerator) = DeviceEnumerator::new()
            && let Ok(dev) = enumerator.get_default_device(Direction::Render)
            && let Ok(mgr) = dev.get_iaudiosessionmanager()
            && let Ok(sessions) = mgr.get_audiosessionenumerator()
            && let Ok(count) = sessions.get_count()
        {
            for i in 0..count {
                if let Ok(ctrl) = sessions.get_session(i)
                    && matches!(ctrl.get_state(), Ok(SessionState::Active))
                    && let Ok(pid) = ctrl.get_process_id()
                    && pids.iter().any(|&(p, _)| p == pid)
                {
                    return Some(pid);
                }
            }
        }
        pids.iter()
            .find(|&&(_, ppid)| !pids.iter().any(|&(p, _)| p == ppid))
            .or_else(|| pids.first())
            .map(|&(pid, _)| pid)
    }

    fn endpoint_is_audible() -> bool {
        DeviceEnumerator::new()
            .ok()
            .and_then(|e| e.get_default_device(Direction::Render).ok())
            .and_then(|d| d.get_audiometerinformation().ok())
            .and_then(|m| m.get_peak_value().ok())
            .is_some_and(|peak| peak > 0.01)
    }

    enum CaptureKind {
        Process,
        Endpoint,
    }

    fn open_capture(
        source_app: &str,
        allow_process: bool,
    ) -> Option<(AudioClient, wasapi::AudioCaptureClient, wasapi::Handle, CaptureKind)> {
        let desired = WaveFormat::new(32, 32, SampleType::Float, SAMPLE_RATE as usize, 2, None);
        let mode = || StreamMode::EventsShared {
            autoconvert: true,
            buffer_duration_hns: 200_000,
        };

        if allow_process
            && let Some(exe) = target_exe_for(source_app)
            && let Some(pid) = find_pid_by_exe(exe)
            && let Ok(mut client) = AudioClient::new_application_loopback_client(pid, true)
            && client
                .initialize_client(&desired, Direction::Capture, mode(), None)
                .is_ok()
            && let Ok(ev) = client.set_get_eventhandle()
            && let Ok(cap) = client.get_audiocaptureclient()
            && client.start_stream().is_ok()
        {
            return Some((client, cap, ev, CaptureKind::Process));
        }

        let enumerator = DeviceEnumerator::new().ok()?;
        let dev = enumerator.get_default_device(Direction::Render).ok()?;
        let mut client = dev.get_iaudioclient().ok()?;
        client
            .initialize_client(&desired, Direction::Capture, mode(), None)
            .ok()?;
        let ev = client.set_get_eventhandle().ok()?;
        let cap = client.get_audiocaptureclient().ok()?;
        client.start_stream().ok()?;
        Some((client, cap, ev, CaptureKind::Endpoint))
    }

    // Drains every queued packet into the mono ring; true when at least one non-silent packet arrived.
    fn capture_available(cap: &wasapi::AudioCaptureClient, raw: &mut VecDeque<u8>, mono: &mut VecDeque<f32>) -> bool {
        let mut got_signal = false;
        for _ in 0..64 {
            if cap.get_next_packet_size().ok().flatten().unwrap_or(0) == 0 {
                break;
            }
            raw.clear();
            let Ok(info) = cap.read_from_device_to_deque(raw) else {
                break;
            };
            if raw.len() < 8 {
                continue;
            }
            push_stereo_f32(raw.make_contiguous(), mono);
            if !info.flags.silent {
                got_signal = true;
            }
        }
        got_signal
    }

    pub fn spawn_worker(shared: Arc<(Mutex<Shared>, Condvar)>) {
        std::thread::spawn(move || {
            let _ = initialize_mta();
            let (lock, cvar) = &*shared;
            let mut smooth = SmoothState::default();
            let mut momentary_sq: Option<f32> = None;
            let mut last_track_hash = 0u64;
            let mut last_frame = Instant::now();
            let mut allow_process = true;
            let mut last_source_app = String::new();

            loop {
                let hint: MediaHint = {
                    let mut guard = match lock.lock() {
                        Ok(g) => g,
                        Err(_) => return,
                    };
                    while !guard.hint.playing {
                        guard.persist_if_dirty();
                        guard = match cvar.wait(guard) {
                            Ok(g) => g,
                            Err(_) => return,
                        };
                    }
                    guard.hint.clone()
                };

                if hint.source_app != last_source_app {
                    allow_process = true;
                    last_source_app = hint.source_app.clone();
                }
                if hint.track_hash != last_track_hash {
                    momentary_sq = None;
                    last_track_hash = hint.track_hash;
                }

                let Some((client, cap, ev, kind)) = open_capture(&hint.source_app, allow_process) else {
                    std::thread::sleep(Duration::from_millis(250));
                    continue;
                };

                let mut listen = Listen::default();
                let start_gen = crate::audio::device_generation();
                let mut mono = VecDeque::<f32>::new();
                let mut raw = VecDeque::<u8>::new();
                let mut last_emit = Instant::now();
                let mut last_audible = Instant::now();
                let mut had_audio = false;
                let mut running = true;

                loop {
                    let (playing, cur_hint, has_subs, sealed) = {
                        let Ok(guard) = lock.lock() else {
                            break;
                        };
                        (
                            guard.hint.playing,
                            guard.hint.clone(),
                            !guard.subscribers.is_empty(),
                            guard.hint.duration_ms >= 5_000 && guard.is_track_sealed(guard.hint.track_hash),
                        )
                    };
                    if !playing {
                        break;
                    }
                    if cur_hint.source_app != hint.source_app {
                        break;
                    }
                    if matches!(kind, CaptureKind::Endpoint) && crate::audio::device_generation() != start_gen {
                        break;
                    }
                    if cur_hint.track_hash != last_track_hash {
                        momentary_sq = None;
                        listen = Listen::default();
                        last_track_hash = cur_hint.track_hash;
                    }

                    // A fully recorded track with nothing drawing bars needs no capture at all; wait for a change.
                    if sealed && !has_subs {
                        if running {
                            let _ = client.stop_stream();
                            running = false;
                            mono.clear();
                            momentary_sq = None;
                            had_audio = false;
                        }
                        if let Ok(guard) = lock.lock() {
                            drop(cvar.wait_timeout(guard, Duration::from_millis(250)));
                        }
                        continue;
                    }
                    if !running {
                        if client.start_stream().is_err() {
                            break;
                        }
                        running = true;
                        last_frame = Instant::now();
                        last_audible = Instant::now();
                    }

                    let read_any = ev.wait_for_event(20).is_ok() && capture_available(&cap, &mut raw, &mut mono);
                    had_audio |= read_any;

                    let cadence = if has_subs {
                        Duration::from_millis(20)
                    } else {
                        Duration::from_millis(100)
                    };
                    if last_emit.elapsed() < cadence {
                        continue;
                    }
                    last_emit = Instant::now();
                    let active_audio = std::mem::take(&mut had_audio);

                    let frame = if active_audio {
                        let ordered = latest_window(&mono);
                        let (bands5, bars16, mut rms) = compute_spectrum_frame(&ordered, &mut smooth);
                        if matches!(kind, CaptureKind::Endpoint) {
                            rms /= crate::audio::master_volume().max(0.06);
                        }
                        if rms >= SILENCE_RMS {
                            last_audible = Instant::now();
                        }
                        if cur_hint.track_hash != 0 && cur_hint.duration_ms >= 5_000 {
                            let sq = rms * rms;
                            // ~120 ms time constant whatever the emit cadence, so the bar follows what is playing now.
                            let alpha = 1.0 - (-last_frame.elapsed().as_secs_f32() / 0.12).exp();
                            let mom_sq = match momentary_sq {
                                Some(prev) => prev + (sq - prev) * alpha,
                                None => sq,
                            };
                            momentary_sq = Some(mom_sq);
                            last_frame = Instant::now();
                            let momentary_rms = mom_sq.max(0.0).sqrt();
                            let elapsed = crate::now_ms().saturating_sub(cur_hint.updated_at_ms);
                            let pos_ms = cur_hint.position_ms.saturating_add(elapsed).min(cur_hint.duration_ms);
                            if let Ok(mut guard) = lock.lock() {
                                let rec = guard.get_or_insert(cur_hint.track_hash);
                                record_bucket(rec, pos_ms, cur_hint.duration_ms, momentary_rms, &mut listen);
                                guard.dirty = true;
                            }
                        }
                        VisualizerFrame { bands5, bars16, rms }
                    } else {
                        if matches!(kind, CaptureKind::Process)
                            && last_audible.elapsed() >= Duration::from_secs(2)
                            && endpoint_is_audible()
                        {
                            allow_process = false;
                            break;
                        }
                        decay_frame(&mut smooth)
                    };

                    if has_subs && let Ok(guard) = lock.lock() {
                        for ch in guard.subscribers.values() {
                            let _ = ch.send(frame.clone());
                        }
                    }
                }

                let _ = client.stop_stream();
                if let Ok(mut guard) = lock.lock() {
                    guard.persist_if_dirty();
                    let zero = decay_frame(&mut smooth);
                    for ch in guard.subscribers.values() {
                        let _ = ch.send(zero.clone());
                    }
                }
            }
        });
    }
}

#[cfg(not(windows))]
mod imp {
    use super::Shared;
    use std::sync::{Arc, Condvar, Mutex};

    pub fn spawn_worker(_shared: Arc<(Mutex<Shared>, Condvar)>) {}
}

pub fn init(app: &App) -> WaveformState {
    let cache_path = app.path().app_cache_dir().ok().map(|d| d.join("waveforms.bin"));
    let records = cache_path
        .as_ref()
        .and_then(|p| std::fs::read(p).ok())
        .map(|b| decode_cache(&b))
        .unwrap_or_default()
        .into_iter()
        .collect();

    let shared = Arc::new((
        Mutex::new(Shared {
            hint: MediaHint::default(),
            records,
            subscribers: HashMap::new(),
            cache_path,
            dirty: false,
        }),
        Condvar::new(),
    ));
    let _ = GLOBAL_WAVEFORM.set(shared.clone());
    imp::spawn_worker(shared.clone());

    WaveformState {
        shared,
        next_sub_id: AtomicU64::new(1),
    }
}

#[tauri::command]
pub fn track_waveform(track_hash: u64, state: State<'_, WaveformState>) -> WaveformSnapshot {
    let (lock, _) = &*state.shared;
    lock.lock()
        .map(|g| g.snapshot(track_hash))
        .unwrap_or_else(|_| WaveformSnapshot::empty(track_hash))
}

#[tauri::command]
pub fn watch_audio_levels(on_frame: Channel<VisualizerFrame>, state: State<'_, WaveformState>) -> Result<u64, String> {
    let id = state.next_sub_id.fetch_add(1, Ordering::Relaxed);
    let (lock, cvar) = &*state.shared;
    let mut guard = lock.lock().map_err(|e| e.to_string())?;
    guard.subscribers.insert(id, on_frame);
    cvar.notify_all();
    Ok(id)
}

#[tauri::command]
pub fn unwatch_audio_levels(id: u64, state: State<'_, WaveformState>) {
    let (lock, _) = &*state.shared;
    if let Ok(mut guard) = lock.lock() {
        guard.subscribers.remove(&id);
    }
}
