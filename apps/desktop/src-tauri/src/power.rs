//! Memory tiers of the one webview: full in use, trimmed at Rest, suspended while nobody can see Wisp.

use std::cmp::Ordering;
use std::sync::Mutex;
use std::time::Duration;
use tauri::WebviewWindow;

/// Every webview on Wisp's profile must pass the same arguments, or WebView2 refuses to open it.
/// Setting any replaces wry's own, so the first two repeat wry's defaults. Wisp is small and mostly still:
/// drawing it on the CPU spares the GPU process, which kept up to 1.2 GB of textures after the island animated.
pub const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required --disable-gpu";

/// Past the fold animation, so trimming never lands on a moving frame.
const SETTLE: Duration = Duration::from_secs(3);

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Tier {
    InUse,
    Rest,
    Suspended,
}

#[derive(Clone, Copy, Debug)]
pub struct Signals {
    /// The island is in Glance, Peek or Open.
    pub in_use: bool,
    /// A timer or pomodoro runs in the page, and a suspended page has no timers.
    pub counting: bool,
    pub hidden: bool,
    pub display_on: bool,
}

pub fn tier(s: Signals) -> Tier {
    if s.in_use {
        Tier::InUse
    } else if s.counting || (s.display_on && !s.hidden) {
        Tier::Rest
    } else {
        Tier::Suspended
    }
}

/// Wisp's own process and the WebView2 processes under it, never another program it launched.
pub fn family(own: u32, processes: &[(String, u32, u32)]) -> Vec<u32> {
    let mut ids = vec![own];
    let mut at = 0;
    while let Some(&parent) = ids.get(at) {
        for (name, id, from) in processes {
            if *from == parent && name.eq_ignore_ascii_case("msedgewebview2.exe") && !ids.contains(id) {
                ids.push(*id);
            }
        }
        at += 1;
    }
    ids
}

#[derive(Debug, PartialEq, Eq)]
pub enum Step {
    Stay,
    /// Tell the webview now.
    Now,
    /// Tell it after `SETTLE`, if `settled` still agrees with this ticket.
    Later(u64),
}

pub struct Power {
    signals: Signals,
    wanted: Tier,
    /// What the webview was last told; only the main thread moves it.
    applied: Tier,
    changes: u64,
}

impl Power {
    pub const fn new() -> Self {
        Self {
            signals: Signals {
                in_use: false,
                counting: false,
                hidden: false,
                display_on: true,
            },
            wanted: Tier::InUse,
            applied: Tier::InUse,
            changes: 0,
        }
    }

    pub fn wanted(&self) -> Tier {
        self.wanted
    }

    pub fn change(&mut self, change: impl FnOnce(&mut Signals)) -> Step {
        change(&mut self.signals);
        self.changes += 1;
        let want = tier(self.signals);
        match want.cmp(&self.wanted) {
            Ordering::Less => {
                self.wanted = want;
                Step::Now
            }
            Ordering::Equal => Step::Stay,
            Ordering::Greater => Step::Later(self.changes),
        }
    }

    /// Whether nothing changed since `ticket`; if so the lower tier is now the wanted one.
    pub fn settled(&mut self, ticket: u64) -> bool {
        let current = self.changes == ticket;
        if current {
            self.wanted = tier(self.signals);
        }
        current
    }

    /// What the webview must do to reach the wanted tier: suspend, resume, or nothing.
    pub fn catch_up(&mut self) -> Option<bool> {
        let from = std::mem::replace(&mut self.applied, self.wanted);
        let suspend = self.wanted == Tier::Suspended;
        (suspend != (from == Tier::Suspended)).then_some(suspend)
    }
}

impl Default for Power {
    fn default() -> Self {
        Self::new()
    }
}

static POWER: Mutex<Power> = Mutex::new(Power::new());

pub fn suspended() -> bool {
    POWER.lock().is_ok_and(|p| p.wanted == Tier::Suspended)
}

/// Waking is sent before this returns, so a message sent next reaches a running page; saving memory waits to settle.
pub fn update(window: &WebviewWindow, change: impl FnOnce(&mut Signals)) {
    let Ok(step) = POWER.lock().map(|mut p| p.change(change)) else {
        return;
    };
    match step {
        Step::Stay => {}
        Step::Now => apply(window),
        Step::Later(ticket) => {
            tauri::async_runtime::spawn(settle(window.clone(), ticket));
        }
    }
}

async fn settle(window: WebviewWindow, ticket: u64) {
    let settled = || POWER.lock().is_ok_and(|mut p| p.settled(ticket));
    tokio::time::sleep(SETTLE).await;
    if !settled() {
        return;
    }
    apply(&window);
    // The page and its engine free memory of their own first; trimming what is left comes after.
    tokio::time::sleep(SETTLE).await;
    if settled() {
        let _ = tauri::async_runtime::spawn_blocking(trim).await;
    }
}

#[tauri::command]
pub fn report_use(window: WebviewWindow, in_use: bool, counting: bool) {
    update(&window, |s| {
        s.in_use = in_use;
        s.counting = counting;
    });
}

/// Hands idle pages back to Windows; the few still needed return on first touch.
#[cfg(windows)]
fn trim() {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::ProcessStatus::EmptyWorkingSet;
    use windows::Win32::System::Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_SET_QUOTA};
    let mut processes = Vec::new();
    crate::scan_processes(|name, id, parent| {
        processes.push((name.to_owned(), id, parent));
        false
    });
    for id in family(std::process::id(), &processes) {
        unsafe {
            if let Ok(process) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_SET_QUOTA, false, id) {
                let _ = EmptyWorkingSet(process);
                let _ = CloseHandle(process);
            }
        }
    }
}

#[cfg(not(windows))]
fn trim() {}

/// Brings the webview to the latest tier, whatever order the requests arrive in.
#[cfg(windows)]
fn apply(window: &WebviewWindow) {
    let _ = window.with_webview(move |webview| {
        let Some(suspends) = POWER.lock().ok().and_then(|mut p| p.catch_up()) else {
            return;
        };
        let controller = webview.controller();
        let result = unsafe {
            if suspends {
                suspend(&controller)
            } else {
                resume(&controller)
            }
        };
        if let Err(err) = result {
            tracing::warn!(scope = "power", err = %err, "webview not suspended or resumed");
        }
    });
}

#[cfg(not(windows))]
fn apply(_window: &WebviewWindow) {}

#[cfg(windows)]
use webview2_com::Microsoft::Web::WebView2::Win32::{ICoreWebView2_3, ICoreWebView2Controller};

#[cfg(windows)]
unsafe fn suspend(controller: &ICoreWebView2Controller) -> windows_core::Result<()> {
    use windows_core::Interface;
    let handler = webview2_com::TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())));
    unsafe {
        // WebView2 only suspends an invisible view.
        controller.SetIsVisible(false)?;
        controller
            .CoreWebView2()?
            .cast::<ICoreWebView2_3>()?
            .TrySuspend(&handler)
    }
}

#[cfg(windows)]
unsafe fn resume(controller: &ICoreWebView2Controller) -> windows_core::Result<()> {
    // Showing a suspended view resumes it.
    unsafe { controller.SetIsVisible(true) }
}
