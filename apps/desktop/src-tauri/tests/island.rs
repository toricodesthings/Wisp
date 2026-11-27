use tauri::PhysicalPosition;
use wisp_lib::island::top_center;

#[test]
fn touches_the_top_edge_centred() {
    assert_eq!(top_center(0, 0, 1920, 96), PhysicalPosition::new(912, 0));
}

#[test]
fn follows_a_monitor_left_of_primary() {
    assert_eq!(top_center(-2560, -200, 2560, 288), PhysicalPosition::new(-1424, -200));
}
