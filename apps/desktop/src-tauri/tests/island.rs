use tauri::PhysicalPosition;
use wisp_lib::island::{
    STAGE_W, cursor_poll_ms, is_outside, is_typing_key, should_hide, stage_offset_x, to_local, top_center,
};

#[test]
fn touches_the_top_edge_centred() {
    assert_eq!(top_center(0, 0, 1920, 96), PhysicalPosition::new(912, 0));
}

#[test]
fn follows_a_monitor_left_of_primary() {
    assert_eq!(top_center(-2560, -200, 2560, 288), PhysicalPosition::new(-1424, -200));
}

#[test]
fn hides_for_fullscreen_states_only_when_enabled() {
    assert!(should_hide(2, true));
    assert!(should_hide(3, true));
    assert!(should_hide(4, true));
    assert!(!should_hide(5, true));
    assert!(!should_hide(2, false));
    assert!(!should_hide(3, false));
    assert!(!should_hide(4, false));
}

#[test]
fn clicks_on_the_window_edge_are_inside() {
    let rect = (100, 0, 820, 300);
    assert!(!is_outside(rect, 100, 0));
    assert!(!is_outside(rect, 819, 299));
    assert!(is_outside(rect, 820, 10));
    assert!(is_outside(rect, 50, 10));
    assert!(is_outside(rect, 400, 300));
}

#[test]
fn cursor_maps_to_css_pixels_in_the_window() {
    assert_eq!(to_local((1300, 450), (1000, 0), 1.5), (200.0, 300.0));
    assert_eq!(to_local((-100, 20), (-2560, 0), 1.0), (2460.0, 20.0));
}

#[test]
fn fixed_stage_stays_screen_locked_across_all_island_widths() {
    for &(screen_w, scale) in &[(1920u32, 1.0_f64), (2560, 1.25), (3840, 1.5)] {
        let stage_w = (STAGE_W * scale).round() as u32;
        let expected_stage_x = top_center(0, 0, screen_w, stage_w).x;
        for &logical_w in &[104.0_f64, 200.0, 232.0, 344.0, 380.0, 720.0, 768.0, 880.0] {
            let hwnd_w = (logical_w * scale).round() as u32;
            let hwnd_x = top_center(0, 0, screen_w, hwnd_w).x;
            let stage_screen_x = hwnd_x + stage_offset_x(hwnd_w as i32, stage_w as i32);
            assert!(
                (stage_screen_x - expected_stage_x).abs() <= 1,
                "screen={screen_w}@{scale} w={logical_w}: got {stage_screen_x}, expected {expected_stage_x}"
            );
        }
    }
}

#[test]
fn typing_keys_match_text_entry_and_ignore_modifiers_and_navigation() {
    for &vk in &[0x41u32, 0x5A, 0x30, 0x39, 0x20, 0x08, 0x0D, 0xBA, 0x60] {
        assert!(is_typing_key(vk), "expected 0x{vk:X} to count as typing");
    }
    for &vk in &[0x10u32, 0x11, 0x12, 0x1B, 0x25, 0x28, 0x5B, 0x70, 0xAD, 0xA0] {
        assert!(!is_typing_key(vk), "expected 0x{vk:X} not to count as typing");
    }
}

#[test]
fn cursor_sampler_slows_after_ten_still_seconds_and_snaps_back() {
    assert_eq!(cursor_poll_ms(0), 33);
    assert_eq!(cursor_poll_ms(299), 33);
    assert_eq!(cursor_poll_ms(300), 200);
    assert_eq!(cursor_poll_ms(u32::MAX), 200);
}
