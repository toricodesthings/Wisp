use wisp_lib::notices::{Access, Notice, Showing, hue, matching, newer, take_over};

fn notice(id: u32) -> Notice {
    Notice {
        id,
        ..Notice::default()
    }
}

#[test]
fn newer_reads_past_short_gaps_newest_first() {
    let there = [11, 13, 18, 30];
    let found = newer(10, |id| there.contains(&id).then(|| notice(id)));
    assert_eq!(found.iter().map(|n| n.id).collect::<Vec<_>>(), [18, 13, 11]);
    assert!(newer(30, |id| there.contains(&id).then(|| notice(id))).is_empty());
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
