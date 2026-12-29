use wisp_lib::power::{Action, Power, Signals, Step, Tier, family, tier};

const SHOWN: Signals = Signals {
    in_use: false,
    counting: false,
    hidden: false,
    display_on: true,
};

fn resting() -> Power {
    let mut power = Power::new();
    let Step::Later(ticket) = power.change(|_| {}) else {
        panic!("rest should settle first")
    };
    assert!(power.settled(ticket));
    assert_eq!(power.wanted(), Tier::Rest);
    power
}

fn asleep(hide: fn(&mut Signals)) -> Power {
    let mut power = resting();
    let Step::Later(ticket) = power.change(hide) else {
        panic!("suspending should settle first")
    };
    assert!(power.settled(ticket));
    assert_eq!(power.wanted(), Tier::Suspended);
    power
}

#[test]
fn only_an_unseen_idle_island_is_suspended() {
    assert_eq!(tier(SHOWN), Tier::Rest);
    assert_eq!(tier(Signals { hidden: true, ..SHOWN }), Tier::Suspended);
    assert_eq!(
        tier(Signals {
            display_on: false,
            ..SHOWN
        }),
        Tier::Suspended
    );
    for in_use in [true, false] {
        for counting in [true, false] {
            if in_use || counting {
                let s = Signals {
                    in_use,
                    counting,
                    hidden: true,
                    display_on: false,
                };
                assert_ne!(tier(s), Tier::Suspended, "{s:?}");
            }
        }
    }
    assert_eq!(tier(Signals { in_use: true, ..SHOWN }), Tier::InUse);
}

#[test]
fn every_way_back_wakes_at_once() {
    let mut display = asleep(|s| s.display_on = false);
    assert_eq!(display.change(|s| s.display_on = true), Step::Now);
    let mut fullscreen = asleep(|s| s.hidden = true);
    assert_eq!(fullscreen.change(|s| s.hidden = false), Step::Now);
    let mut hotkey = asleep(|s| s.hidden = true);
    assert_eq!(hotkey.change(|s| s.in_use = true), Step::Now);
    assert_eq!(hotkey.wanted(), Tier::InUse);
    let mut timer = asleep(|s| s.display_on = false);
    assert_eq!(timer.change(|s| s.counting = true), Step::Now);
    let mut half = asleep(|s| (s.hidden, s.display_on) = (true, false));
    assert_eq!(
        half.change(|s| s.display_on = true),
        Step::Stay,
        "still behind a fullscreen app"
    );
}

#[test]
fn a_change_while_settling_cancels_the_earlier_ticket() {
    let mut power = resting();
    let Step::Later(stale) = power.change(|s| s.hidden = true) else {
        panic!("suspending should settle first")
    };
    assert_eq!(power.change(|s| s.hidden = false), Step::Stay);
    assert!(!power.settled(stale));
    assert_eq!(power.wanted(), Tier::Rest);

    let Step::Later(first) = power.change(|s| s.hidden = true) else {
        panic!("suspending should settle first")
    };
    let Step::Later(second) = power.change(|s| s.display_on = false) else {
        panic!("a second reason to suspend should settle again")
    };
    assert!(!power.settled(first));
    assert!(power.settled(second));
    assert_eq!(power.wanted(), Tier::Suspended);
}

#[test]
fn trimming_reaches_only_wisps_own_webview() {
    let row = |name: &str, id, parent| (name.to_owned(), id, parent);
    let processes = [
        row("msedgewebview2.exe", 30, 20),
        row("msedgewebview2.exe", 20, 10),
        row("notepad.exe", 40, 10),
        row("msedgewebview2.exe", 50, 40),
        row("msedgewebview2.exe", 60, 99),
    ];
    assert_eq!(family(10, &processes), [10, 20, 30]);
}

#[test]
fn the_webview_hears_each_suspend_and_resume_once() {
    let mut power = asleep(|s| s.hidden = true);
    assert_eq!(power.catch_up(), Some(Action::Suspend));
    assert_eq!(power.catch_up(), None);
    power.change(|s| s.hidden = false);
    assert_eq!(power.catch_up(), Some(Action::Resume));
    power.change(|s| s.in_use = true);
    assert_eq!(power.catch_up(), None, "rest to open needs no resume");

    let mut woken_first = asleep(|s| s.hidden = true);
    woken_first.change(|s| s.hidden = false);
    assert_eq!(
        woken_first.catch_up(),
        None,
        "a wake that overtakes the suspend cancels it"
    );
}
