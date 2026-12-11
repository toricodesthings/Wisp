use std::collections::VecDeque;
use wisp_lib::waveform::{
    BUCKETS, CACHE_LIMIT, EnvelopeRecord, FFT_SIZE, Listen, MediaHint, SAMPLE_RATE, SmoothState, apply_media_hint,
    apply_timeline_backfill, compute_spectrum_frame, decode_cache, encode_cache, latest_window, push_stereo_f32,
    record_bucket,
};

fn sine_wave(freq_hz: f32, amp: f32) -> [f32; FFT_SIZE] {
    let mut out = [0.0f32; FFT_SIZE];
    for (i, slot) in out.iter_mut().enumerate() {
        let t = i as f32 / SAMPLE_RATE;
        *slot = (2.0 * std::f32::consts::PI * freq_hz * t).sin() * amp;
    }
    out
}

#[test]
fn spectrum_separates_bass_vocals_and_air_frequencies() {
    let bass = sine_wave(90.0, 0.5);
    let mut s_bass = SmoothState::default();
    let (b5_bass, _, _) = compute_spectrum_frame(&bass, &mut s_bass);
    assert!(
        b5_bass[0] > b5_bass[2] && b5_bass[0] > b5_bass[4],
        "90 Hz should dominate sub/kick band: {b5_bass:?}"
    );

    let vocal = sine_wave(1_000.0, 0.5);
    let mut s_vocal = SmoothState::default();
    let (b5_vocal, _, _) = compute_spectrum_frame(&vocal, &mut s_vocal);
    assert!(
        b5_vocal[2] > b5_vocal[0] && b5_vocal[2] > b5_vocal[4],
        "1 kHz should dominate middle vocal band: {b5_vocal:?}"
    );

    let air = sine_wave(8_000.0, 0.5);
    let mut s_air = SmoothState::default();
    let (b5_air, _, _) = compute_spectrum_frame(&air, &mut s_air);
    assert!(
        b5_air[4] > b5_air[0] && b5_air[4] > b5_air[2],
        "8 kHz should dominate air band: {b5_air:?}"
    );
}

#[test]
fn silence_decays_smoothly_without_nans() {
    let tone = sine_wave(1_000.0, 0.5);
    let silence = [0.0f32; FFT_SIZE];
    let mut state = SmoothState::default();
    let (peak5, _, rms) = compute_spectrum_frame(&tone, &mut state);
    assert!(rms > 0.2);
    assert!(peak5[2] > 0);

    let mut prev = peak5[2];
    for _ in 0..25 {
        let (cur5, _bars16, z_rms) = compute_spectrum_frame(&silence, &mut state);
        assert!(z_rms.is_finite() && z_rms == 0.0);
        assert!(cur5[2] <= prev);
        prev = cur5[2];
        assert!(state.bars16.iter().all(|v| v.is_finite()));
    }
    assert_eq!(prev, 0);
}

#[test]
fn quiet_intro_before_loud_drop_never_inverts_and_preserves_db_spacing() {
    let dur = 78_000u64;
    let intro_rms = 10.0f32.powf(-30.0 / 20.0);
    let drop_rms = 10.0f32.powf(-5.0 / 20.0);

    let measure = |scale: f32| {
        let mut rec = EnvelopeRecord::new(42);
        let mut open = Listen::default();
        // Play quiet intro FIRST (the exact order that broke causal crest trackers), then the loud drop.
        for b_ms in [0u64, 5_000, 10_000] {
            for _ in 0..10 {
                record_bucket(&mut rec, b_ms, dur, intro_rms * scale, &mut open);
            }
        }
        for b_ms in [45_000u64, 50_000] {
            for _ in 0..10 {
                record_bucket(&mut rec, b_ms, dur, drop_rms * scale, &mut open);
            }
        }
        rec
    };

    let full = measure(1.0);
    let quiet = measure(0.25);

    assert_ne!(full.observed & (1u128 << 0), 0);
    assert_ne!(full.observed & (1u128 << 10), 0);
    assert_ne!(full.observed & (1u128 << 50), 0);
    assert_eq!(full.observed & (1u128 << 30), 0);
    assert!(
        full.peaks[50] > full.peaks[0].saturating_add(70),
        "loud drop must sit far above quiet intro played first: intro={}, drop={}",
        full.peaks[0],
        full.peaks[50]
    );
    let span_full = i16::from(full.peaks[50]) - i16::from(full.peaks[10]);
    let span_quiet = i16::from(quiet.peaks[50]) - i16::from(quiet.peaks[10]);
    assert!(
        (span_full - span_quiet).abs() <= 2,
        "dB span must stay invariant under gain scaling: full={span_full}, quiet={span_quiet}"
    );
}

#[test]
fn cache_round_trips_and_evicts_oldest_past_limit() {
    let mut records = Vec::with_capacity(CACHE_LIMIT + 5);
    for i in 0..(CACHE_LIMIT + 5) {
        let mut r = EnvelopeRecord::new(i as u64 + 1);
        r.observed = (1u128 << (i % BUCKETS)) | (1u128 << (BUCKETS - 1));
        r.peaks[0] = (i % 255) as u8;
        r.peaks[BUCKETS - 1] = 200;
        records.push(r);
    }

    let bytes = encode_cache(&records);
    let decoded = decode_cache(&bytes);
    assert_eq!(decoded.len(), CACHE_LIMIT);
    assert_eq!(decoded[0].hash, 6);
    assert_eq!(decoded[CACHE_LIMIT - 1], records[CACHE_LIMIT + 4]);
}

#[test]
fn bars16_punches_above_sustained_loud_bed_on_transient_hit() {
    let bed = sine_wave(180.0, 0.45);
    let mut hit = bed;
    let kick = sine_wave(80.0, 0.4);
    for i in 0..FFT_SIZE {
        hit[i] = (hit[i] + kick[i]).clamp(-1.0, 1.0);
    }

    let mut state = SmoothState::default();
    let mut steady = [0u8; 16];
    for _ in 0..40 {
        let (_, bars16, _) = compute_spectrum_frame(&bed, &mut state);
        steady = bars16;
    }
    let (_, after_hit, _) = compute_spectrum_frame(&hit, &mut state);
    assert!(
        after_hit[1] > steady[1].saturating_add(40),
        "expected transient kick to punch bars16[1] above steady bed: steady={}, hit={}",
        steady[1],
        after_hit[1]
    );
}

#[test]
fn sealed_buckets_and_silence_never_overwrite_a_recorded_envelope() {
    let dur = 78_000u64;
    let mut rec = EnvelopeRecord::new(7);
    let mut open = Listen::default();
    for _ in 0..10 {
        record_bucket(&mut rec, 1_000, dur, 0.2, &mut open);
    }
    let heard = rec.peaks[1];

    record_bucket(&mut rec, 1_000, dur, 0.0, &mut open);
    assert_eq!(rec.peaks[1], heard, "silence is not data");

    let mut replay = Listen::default();
    for _ in 0..10 {
        record_bucket(&mut rec, 1_000, dur, 0.01, &mut replay);
    }
    assert_eq!(
        rec.peaks[1], heard,
        "an observed bucket from an earlier visit is sealed"
    );
}

#[test]
fn lookup_tables_leave_the_spectrum_frames_unchanged() {
    // Recorded from the per-frame powf/powi implementation the lookup tables replaced.
    type Golden = ([f32; FFT_SIZE], [u8; 5], [u8; 16], f32);
    let cases: [Golden; 3] = [
        (
            sine_wave(90.0, 0.5),
            [214, 214, 0, 0, 0],
            [235, 235, 235, 235, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            0.156_889_51,
        ),
        (
            sine_wave(1_000.0, 0.5),
            [0, 0, 214, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 235, 101, 0, 0, 0, 0, 0, 0],
            0.354_037_55,
        ),
        (
            sine_wave(8_000.0, 0.5),
            [0, 0, 0, 0, 214],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 235, 0],
            0.298_815_3,
        ),
    ];
    for (samples, b5, b16, rms) in cases {
        let (got5, got16, got_rms) = compute_spectrum_frame(&samples, &mut SmoothState::default());
        assert_eq!((got5, got16), (b5, b16));
        assert!((got_rms - rms).abs() < 1e-5, "{got_rms} vs {rms}");
    }
}

#[test]
fn a_track_is_sealed_only_when_all_78_buckets_were_observed() {
    let mut rec = EnvelopeRecord::new(7);
    assert!(!rec.is_sealed());
    rec.observed = (1u128 << BUCKETS) - 1;
    assert!(rec.is_sealed());
    rec.observed &= !(1u128 << 40);
    assert!(!rec.is_sealed());
    rec.observed = u128::MAX;
    assert!(!rec.is_sealed(), "bits beyond the 78 buckets are not a seal");
}

#[test]
fn stereo_packets_become_a_capped_mono_ring() {
    let mut mono = VecDeque::new();
    let packet: Vec<u8> = [(0.5f32, 0.1f32), (-0.2, 0.4)]
        .iter()
        .flat_map(|(l, r)| l.to_le_bytes().into_iter().chain(r.to_le_bytes()))
        .collect();
    push_stereo_f32(&packet, &mut mono);
    assert_eq!(mono.iter().copied().collect::<Vec<_>>(), vec![0.3, 0.1]);
    let window = latest_window(&mono);
    assert_eq!(&window[FFT_SIZE - 2..], &[0.3, 0.1]);
    assert!(window[..FFT_SIZE - 2].iter().all(|&s| s == 0.0));

    let burst = vec![0u8; (FFT_SIZE + 10) * 8];
    push_stereo_f32(&burst, &mut mono);
    assert_eq!(mono.len(), FFT_SIZE);
}

#[test]
#[expect(clippy::cognitive_complexity)]
fn backfilled_timeline_upgrades_zero_duration_smtc_hint_and_survives_zero_duration_updates() {
    let base = wisp_lib::media::track_hash("Paper Lanterns", "Aoi Mori", 0);
    let full = wisp_lib::media::track_hash("Paper Lanterns", "Aoi Mori", 250_400);
    let mut cur = MediaHint::default();

    apply_media_hint(
        &mut cur,
        MediaHint {
            playing: true,
            base_hash: base,
            track_hash: base,
            position_ms: 0,
            duration_ms: 0,
            updated_at_ms: 1_000,
            source_app: "Spotify.exe".into(),
        },
    );
    assert_eq!(cur.duration_ms, 0);

    assert!(apply_timeline_backfill(
        &mut cur, base, full, 40_000, 250_400, true, 2_000
    ));
    assert_eq!(cur.track_hash, full);
    assert_eq!(cur.duration_ms, 250_400);
    assert_eq!(cur.position_ms, 40_000);

    // A pause event from SMTC still reports duration 0; the backfilled duration and advanced position stay intact.
    let (track_changed, stopped) = apply_media_hint(
        &mut cur,
        MediaHint {
            playing: false,
            base_hash: base,
            track_hash: base,
            position_ms: 0,
            duration_ms: 0,
            updated_at_ms: 7_000,
            source_app: "Spotify.exe".into(),
        },
    );
    assert!(!track_changed);
    assert!(stopped);
    assert_eq!(cur.track_hash, full);
    assert_eq!(cur.duration_ms, 250_400);
    assert_eq!(cur.position_ms, 45_000);
}

#[test]
fn a_listen_at_lower_player_volume_writes_on_the_first_listens_scale() {
    let dur = 78_000u64;
    let verse = 10.0f32.powf(-24.0 / 20.0);
    let chorus = 10.0f32.powf(-10.0 / 20.0);
    let mut rec = EnvelopeRecord::new(9);

    let mut first = Listen::default();
    for b_ms in [0u64, 1_000, 2_000, 3_000] {
        for _ in 0..10 {
            record_bucket(&mut rec, b_ms, dur, verse, &mut first);
        }
    }
    let verse_level = rec.peaks[1];

    // Night volume: everything 30 dB quieter. Re-hearing the verse sets the offset before the chorus is new.
    let night = 10.0f32.powf(-30.0 / 20.0);
    let mut second = Listen::default();
    for b_ms in [0u64, 1_000, 2_000, 3_000, 40_000, 41_000] {
        let rms = if b_ms >= 40_000 { chorus } else { verse };
        for _ in 0..10 {
            record_bucket(&mut rec, b_ms, dur, rms * night, &mut second);
        }
    }
    assert_eq!(rec.peaks[1], verse_level, "recorded buckets stay sealed");

    let mut reference = EnvelopeRecord::new(9);
    let mut full = Listen::default();
    for _ in 0..10 {
        record_bucket(&mut reference, 40_000, dur, chorus, &mut full);
    }
    assert!(
        (i16::from(rec.peaks[40]) - i16::from(reference.peaks[40])).abs() <= 2,
        "chorus heard at night volume must land where full volume puts it: got {}, want {}",
        rec.peaks[40],
        reference.peaks[40]
    );
}
