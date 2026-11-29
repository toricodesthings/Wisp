use wisp_lib::waveform::{
    BUCKETS, CACHE_LIMIT, EnvelopeRecord, FFT_SIZE, SAMPLE_RATE, SmoothState, compute_spectrum_frame, decode_cache,
    encode_cache, record_bucket,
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
fn record_bucket_sets_bits_and_preserves_dynamic_contrast_under_gain_scaling() {
    let dur = 78_000u64;
    let verse_rms = 10.0f32.powf(-24.0 / 20.0);
    let chorus_rms = 10.0f32.powf(-6.0 / 20.0);

    let measure = |scale: f32| {
        let mut rec = EnvelopeRecord::new(42);
        let mut crest = 0.008f32;
        for _ in 0..15 {
            record_bucket(&mut rec, 50_000, dur, chorus_rms * scale, &mut crest);
        }
        for _ in 0..5 {
            record_bucket(&mut rec, 10_000, dur, verse_rms * scale, &mut crest);
        }
        rec
    };

    let full = measure(1.0);
    let quiet = measure(0.25);

    assert_ne!(full.observed & (1u128 << 10), 0);
    assert_ne!(full.observed & (1u128 << 50), 0);
    assert_eq!(full.observed & (1u128 << 0), 0);
    assert!(full.peaks[50] > full.peaks[10] * 3);
    assert!(quiet.peaks[50] > quiet.peaks[10] * 3);
    let diff = (i16::from(full.peaks[10]) - i16::from(quiet.peaks[10])).abs();
    assert!(diff <= 8, "gain scaling shifted normalized verse peak too much: {diff}");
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
