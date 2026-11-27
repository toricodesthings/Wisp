use tauri::PhysicalPosition;
use wisp_lib::island::{is_outside, should_hide, to_local, top_center};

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
