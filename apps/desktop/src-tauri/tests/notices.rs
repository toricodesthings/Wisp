use wisp_lib::notices::{Access, BLOCK, Notice, Showing, hue, look_ahead, matching, take_over};

fn notice(id: u32) -> Notice {
    Notice {
        id,
        ..Notice::default()
    }
}

#[test]
fn look_ahead_crosses_long_gaps_and_stops_after_enough_empty_ids() {
    let there = [19, 85, 300, 900];
    let mut seen: Vec<u32> = Vec::new();
    look_ahead(18, |from| {
        let here: Vec<u32> = there
            .iter()
            .copied()
            .filter(|id| (from..from + BLOCK).contains(id))
            .collect();
        seen.extend(&here);
        !here.is_empty()
    });
    assert_eq!(seen, [19, 85, 300]);
}

#[test]
fn take_over_needs_the_setting_access_and_a_visible_wisp() {
    let yes = Showing {
        enabled: true,
        access: Access::Allowed,
        hidden: false,
    };
    assert!(take_over(yes));
    assert!(!take_over(Showing { enabled: false, ..yes }));
    assert!(!take_over(Showing { hidden: true, ..yes }));
    for access in [Access::Ask, Access::Denied, Access::Unsupported] {
        assert!(!take_over(Showing { access, ..yes }));
    }
}

#[test]
fn hue_averages_only_saturated_opaque_pixels() {
    // BGRA: two blues, one grey, one transparent red.
    let pixels = [200, 0, 0, 255, 100, 0, 0, 255, 128, 128, 128, 255, 0, 0, 255, 0];
    assert_eq!(hue(&pixels).as_deref(), Some("#000096"));
    assert_eq!(hue(&[128, 128, 128, 255]), None);
}

#[test]
fn matching_never_falls_back_to_the_title_alone() {
    let said = |id, body: &str| Notice {
        title: "Sam".into(),
        body: body.into(),
        ..notice(id)
    };
    let list = [said(3, "ok then"), said(2, "ok")];
    assert_eq!(matching(&list, "Sam", "ok").map(|n| n.id), Some(2));
    assert_eq!(matching(&list, "Sam", "ok th").map(|n| n.id), Some(3));
    assert!(matching(&list, "Sam", "not listed yet").is_none());
}
