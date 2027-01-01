//! One thread, alive only while watching: it hears the list's folder change and the banner window appear, move and
//! close. The list is read on another thread, so a banner is moved at once; only while one is up is it reread on a
//! timer, because Windows swaps toasts inside the window without saying so.
use super::{Banner, Notice, Showing, banner, list, take_over};
use std::cell::RefCell;
use std::sync::Mutex;
use std::sync::mpsc::{Receiver, Sender, channel};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use windows::Win32::Foundation::{HANDLE, HWND, LPARAM, RECT, WPARAM};
use windows::Win32::Graphics::Dwm::{DWMWA_CLOAKED, DwmGetWindowAttribute};
use windows::Win32::Storage::FileSystem::{
    FILE_NOTIFY_CHANGE_FILE_NAME, FILE_NOTIFY_CHANGE_LAST_WRITE, FILE_NOTIFY_CHANGE_SIZE, FindCloseChangeNotification,
    FindFirstChangeNotificationW, FindNextChangeNotification,
};
use windows::Win32::System::Com::{COINIT_MULTITHREADED, CoInitializeEx, CoUninitialize};
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Accessibility::{HWINEVENTHOOK, SetWinEventHook, UnhookWinEvent};
use windows::Win32::UI::WindowsAndMessaging::{
    DispatchMessageW, EVENT_OBJECT_CLOAKED, EVENT_OBJECT_LOCATIONCHANGE, EVENT_OBJECT_UNCLOAKED, GetClassNameW,
    GetWindowRect, GetWindowThreadProcessId, IsWindow, MSG, MWMO_INPUTAVAILABLE, MsgWaitForMultipleObjectsEx,
    OBJID_WINDOW, PM_NOREMOVE, PM_REMOVE, PeekMessageW, PostThreadMessageW, QS_ALLINPUT, SPI_GETMESSAGEDURATION,
    SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS, SetWindowPos, SystemParametersInfoW,
    WINEVENT_OUTOFCONTEXT, WM_APP,
};
use windows::core::{HSTRING, PWSTR};

/// Far left of any screen.
const AWAY: i32 = -32000;
const POLL: Duration = Duration::from_millis(100);
/// A window still unreadable after this is left to Windows.
const READ_WITHIN: Duration = Duration::from_millis(1500);

pub enum Act {
    Press { id: u32, button: u32 },
    Reply { id: u32, text: String },
    Hold { id: u32 },
    Close { id: u32 },
    Release { id: u32, text: String },
    Open { id: u32 },
    Remove { ids: Vec<u32> },
}

enum Cmd {
    Act(Act, Sender<Result<(), String>>),
    Resend,
    Listed(Vec<Notice>),
    Stop,
}

struct Worker {
    tx: Sender<Cmd>,
    thread: u32,
    handle: JoinHandle<()>,
}

static WORKER: Mutex<Option<Worker>> = Mutex::new(None);

thread_local! {
    static EVENTS: RefCell<Vec<(u32, isize)>> = const { RefCell::new(Vec::new()) };
}

fn wake(worker: &Worker) {
    let _ = unsafe { PostThreadMessageW(worker.thread, WM_APP, WPARAM(0), LPARAM(0)) };
}

fn send(cmd: Cmd) -> bool {
    let Ok(slot) = WORKER.lock() else {
        return false;
    };
    slot.as_ref().is_some_and(|w| {
        let sent = w.tx.send(cmd).is_ok();
        wake(w);
        sent
    })
}

pub fn start(app: AppHandle) {
    if send(Cmd::Resend) {
        return;
    }
    let (tx, rx) = channel();
    let (ready, started) = channel();
    let own = tx.clone();
    let handle = std::thread::spawn(move || run(app, own, rx, ready));
    if let Ok(thread) = started.recv()
        && let Ok(mut slot) = WORKER.lock()
    {
        *slot = Some(Worker { tx, thread, handle });
    }
}

pub fn stop() {
    let Some(worker) = WORKER.lock().ok().and_then(|mut slot| slot.take()) else {
        return;
    };
    let _ = worker.tx.send(Cmd::Stop);
    wake(&worker);
    let _ = worker.handle.join();
}

pub fn act(act: Act) -> Result<(), String> {
    let (done, answer) = channel();
    if !send(Cmd::Act(act, done)) {
        return Err("notifications are off".into());
    }
    answer.recv_timeout(Duration::from_secs(5)).map_err(|e| e.to_string())?
}

struct Folder(HANDLE);

impl Folder {
    fn watch() -> windows::core::Result<Self> {
        let local = std::env::var("LOCALAPPDATA").unwrap_or_default();
        let path = HSTRING::from(format!("{local}\\Microsoft\\Windows\\Notifications"));
        let filter = FILE_NOTIFY_CHANGE_FILE_NAME | FILE_NOTIFY_CHANGE_SIZE | FILE_NOTIFY_CHANGE_LAST_WRITE;
        unsafe { FindFirstChangeNotificationW(&path, false, filter) }.map(Self)
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = unsafe { FindCloseChangeNotification(self.0) };
    }
}

struct Hook(HWINEVENTHOOK);

impl Hook {
    fn new(from: u32, to: u32, process: u32) -> Self {
        Self(unsafe { SetWinEventHook(from, to, None, Some(on_event), process, 0, WINEVENT_OUTOFCONTEXT) })
    }
}

impl Drop for Hook {
    fn drop(&mut self) {
        let _ = unsafe { UnhookWinEvent(self.0) };
    }
}

unsafe extern "system" fn on_event(_: HWINEVENTHOOK, event: u32, hwnd: HWND, object: i32, _: i32, _: u32, _: u32) {
    if object == OBJID_WINDOW.0 {
        EVENTS.with_borrow_mut(|events| events.push((event, hwnd.0 as isize)));
    }
}

fn is_cloaked(hwnd: HWND) -> bool {
    let mut cloaked = 0u32;
    let _ = unsafe { DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, (&raw mut cloaked).cast(), 4) };
    cloaked != 0
}

/// A `ShellExperienceHost` core window: the only kind a banner can be.
fn banner_process(hwnd: HWND) -> Option<u32> {
    let mut class = [0u16; 64];
    let len = unsafe { GetClassNameW(hwnd, &mut class) } as usize;
    if String::from_utf16_lossy(&class[..len]) != "Windows.UI.Core.CoreWindow" {
        return None;
    }
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    image_name(pid)
        .eq_ignore_ascii_case("ShellExperienceHost.exe")
        .then_some(pid)
}

fn image_name(pid: u32) -> String {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW,
    };
    let mut path = [0u16; 512];
    let mut len = path.len() as u32;
    unsafe {
        let Ok(process) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
            return String::new();
        };
        let _ = QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, PWSTR(path.as_mut_ptr()), &mut len);
        let _ = CloseHandle(process);
    }
    let path = String::from_utf16_lossy(&path[..len as usize]);
    path.rsplit('\\').next().unwrap_or_default().to_owned()
}

fn rect(hwnd: HWND) -> Option<RECT> {
    let mut r = RECT::default();
    unsafe { GetWindowRect(hwnd, &mut r) }.ok()?;
    (r.bottom > r.top).then_some(r)
}

fn move_to(hwnd: HWND, x: i32, y: i32) {
    let flags = SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE;
    let _ = unsafe { SetWindowPos(hwnd, None, x, y, 0, 0, flags) };
}

fn banner_seconds() -> u32 {
    let mut seconds = 0u32;
    let _ = unsafe {
        SystemParametersInfoW(
            SPI_GETMESSAGEDURATION,
            0,
            Some((&raw mut seconds).cast()),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        )
    };
    seconds.max(5)
}

/// The banner now up; `told` is empty until it has been read.
struct Up {
    hwnd: isize,
    home: i32,
    seen: Vec<u32>,
    told: Option<Banner>,
    since: Instant,
}

struct State {
    app: AppHandle,
    uia: banner::Reader,
    pokes: Sender<list::Poke>,
    list: Vec<Notice>,
    up: Option<Up>,
    /// The window that has held a toast.
    banner: Option<isize>,
    /// A banner left to Windows, not to be asked about again until it closes.
    left: Option<isize>,
    moves: Vec<(u32, Hook)>,
}

impl State {
    fn matching(&self, view: &banner::View) -> Option<&Notice> {
        super::matching(&self.list, &view.title, &view.body)
    }

    fn describe(&self, hwnd: HWND, seen: &mut Vec<u32>) -> Option<Banner> {
        let view = self.uia.views(hwnd).into_iter().next()?;
        let notice = self.matching(&view)?.clone();
        if !seen.contains(&notice.id) {
            seen.push(notice.id);
        }
        Some(Banner {
            notice,
            buttons: view.buttons.iter().map(|(name, _)| name.clone()).collect(),
            reply: view.edit.map(|(placeholder, _)| placeholder),
            more: seen.len() as u32 - 1,
            hold: view.hold,
            seconds: banner_seconds(),
        })
    }

    /// The host's other windows (notification centre, jump lists) must never move, so a window is read before it
    /// moves until it has proved to be the banner; after that it moves first and never shows.
    fn take(&mut self, hwnd: HWND, at: RECT) {
        let showing = Showing {
            enabled: true,
            access: list::access(),
            hidden: crate::island::hidden() || crate::power::suspended(),
        };
        let key = hwnd.0 as isize;
        if !take_over(showing) {
            self.left = Some(key);
            return;
        }
        if self.banner == Some(key) {
            move_to(hwnd, AWAY, at.top);
        }
        self.up = Some(Up {
            hwnd: key,
            home: at.left,
            seen: Vec::new(),
            told: None,
            since: Instant::now(),
        });
        self.refresh();
    }

    /// Whether another window could still be the banner.
    fn may_be_banner(&self, hwnd: HWND) -> bool {
        let another = self
            .banner
            .is_some_and(|b| b != hwnd.0 as isize && unsafe { IsWindow(Some(HWND(b as *mut _))) }.as_bool());
        !another && self.left != Some(hwnd.0 as isize) && banner_process(hwnd).is_some()
    }

    fn refresh(&mut self) {
        let Some(mut up) = self.up.take() else {
            return;
        };
        let hwnd = HWND(up.hwnd as *mut _);
        // Wisp hid after taking this one, for fullscreen or the display.
        if up.told.is_some() && (crate::island::hidden() || crate::power::suspended()) {
            self.up = Some(up);
            self.give_back();
            return;
        }
        if let Some(told) = self.describe(hwnd, &mut up.seen) {
            if up.told.is_none() {
                self.banner = Some(up.hwnd);
                if let Some(at) = rect(hwnd) {
                    move_to(hwnd, AWAY, at.top);
                }
            }
            if up.told.as_ref() != Some(&told) {
                let _ = self.app.emit("banner", &told);
                up.told = Some(told);
            }
        } else if up.told.is_none() && up.since.elapsed() > READ_WITHIN {
            if self.banner == Some(up.hwnd) {
                tracing::warn!(scope = "notices", "banner not readable, left to Windows");
                if let Some(at) = rect(hwnd) {
                    move_to(hwnd, up.home, at.top);
                }
            }
            self.left = Some(up.hwnd);
            return;
        }
        self.up = Some(up);
    }

    fn moved(&mut self, hwnd: HWND) {
        let Some(at) = rect(hwnd).filter(|_| !is_cloaked(hwnd)) else {
            return;
        };
        match &self.up {
            Some(up) if up.hwnd == hwnd.0 as isize => self.hold_away(hwnd, at),
            None if self.may_be_banner(hwnd) => self.take(hwnd, at),
            _ => {}
        }
    }

    /// Windows placed the banner that is up again.
    fn hold_away(&mut self, hwnd: HWND, at: RECT) {
        let Some(up) = &mut self.up else {
            return;
        };
        if at.left != AWAY && self.banner == Some(up.hwnd) {
            up.home = at.left;
            move_to(hwnd, AWAY, at.top);
        }
    }

    fn closed(&mut self, key: isize) {
        if self.left == Some(key) {
            self.left = None;
        }
        if self.up.as_ref().is_some_and(|up| up.hwnd == key) {
            self.up = None;
            let _ = self.app.emit("banner", None::<Banner>);
        }
    }

    fn event(&mut self, event: u32, key: isize) {
        let hwnd = HWND(key as *mut _);
        match event {
            EVENT_OBJECT_CLOAKED => self.closed(key),
            EVENT_OBJECT_UNCLOAKED => {
                let Some(pid) = banner_process(hwnd) else {
                    return;
                };
                if !self.moves.iter().any(|(p, _)| *p == pid) {
                    let hook = Hook::new(EVENT_OBJECT_LOCATIONCHANGE, EVENT_OBJECT_LOCATIONCHANGE, pid);
                    self.moves = vec![(pid, hook)];
                }
                self.moved(hwnd);
            }
            EVENT_OBJECT_LOCATIONCHANGE => self.moved(hwnd),
            _ => {}
        }
    }

    /// The view for a notification, while its banner is still up.
    fn view(&self, id: u32) -> Option<banner::View> {
        let up = self.up.as_ref()?;
        let views = self.uia.views(HWND(up.hwnd as *mut _));
        views.into_iter().find(|v| self.matching(v).is_some_and(|n| n.id == id))
    }

    fn on_view(&self, id: u32, f: impl FnOnce(&banner::View) -> windows::core::Result<()>) -> Result<(), String> {
        let view = self.view(id).ok_or("the banner has closed")?;
        f(&view).map_err(|e| e.to_string())
    }

    /// Puts a banner back where Windows had it.
    fn give_back(&mut self) {
        if let Some(up) = self.up.take() {
            let hwnd = HWND(up.hwnd as *mut _);
            if let Some(at) = rect(hwnd) {
                move_to(hwnd, up.home, at.top);
            }
            self.left = Some(up.hwnd);
            let _ = self.app.emit("banner", None::<Banner>);
        }
    }

    /// Wisp stops showing a live banner: Windows shows it again, holding what was typed.
    fn release(&mut self, id: u32, text: &str) -> Result<(), String> {
        let wrote = if text.is_empty() {
            Ok(())
        } else {
            self.on_view(id, |v| v.write(text))
        };
        if self.view(id).is_some() {
            self.give_back();
        }
        wrote
    }

    fn open(&mut self, id: u32) -> Result<(), String> {
        if self.on_view(id, banner::View::open).is_ok() {
            return Ok(());
        }
        let notice = self.list.iter().find(|n| n.id == id).ok_or("no such notification")?;
        crate::open_url(&format!("shell:AppsFolder\\{}", notice.app_id))
    }

    fn remove(&mut self, ids: &[u32]) -> Result<(), String> {
        let listener =
            windows::UI::Notifications::Management::UserNotificationListener::Current().map_err(|e| e.to_string())?;
        for &id in ids {
            // One already cleared elsewhere must not stop the rest.
            let _ = listener.RemoveNotification(id);
        }
        self.list.retain(|n| !ids.contains(&n.id));
        let _ = self.app.emit("notices", &self.list);
        let _ = self.pokes.send(list::Poke::Removed(ids.to_vec()));
        Ok(())
    }

    fn act(&mut self, act: Act) -> Result<(), String> {
        match act {
            Act::Press { id, button } => self.on_view(id, |v| v.press(button as usize)),
            Act::Hold { id } => self.on_view(id, |v| v.write(" ")),
            Act::Close { id } => self.on_view(id, banner::View::dismiss),
            Act::Open { id } => self.open(id),
            Act::Release { id, text } => self.release(id, &text),
            Act::Remove { ids } => self.remove(&ids),
            Act::Reply { id, text } => {
                let sent = self.on_view(id, |v| v.reply(&text));
                if sent.is_err() {
                    // Windows' own banner takes over; the page keeps what was typed.
                    self.give_back();
                }
                sent
            }
        }
    }

    /// Returns false once told to stop.
    fn drain(&mut self, rx: &Receiver<Cmd>) -> bool {
        while let Ok(cmd) = rx.try_recv() {
            match cmd {
                Cmd::Stop => return false,
                Cmd::Resend => {
                    let _ = self.app.emit("notices", &self.list);
                }
                Cmd::Listed(list) => self.listed(list),
                Cmd::Act(act, done) => {
                    let _ = done.send(self.act(act));
                }
            }
        }
        true
    }

    fn listed(&mut self, list: Vec<Notice>) {
        if list != self.list {
            self.list = list;
            let _ = self.app.emit("notices", &self.list);
        }
    }
}

fn pump() {
    let mut msg = MSG::default();
    while unsafe { PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE) }.as_bool() {
        unsafe { DispatchMessageW(&msg) };
    }
}

/// Sleeps until a message, a folder change or `due`; says whether the folder changed.
fn wait(folder: &Option<Folder>, due: Option<Instant>) -> bool {
    let handles: Vec<HANDLE> = folder.iter().map(|f| f.0).collect();
    let timeout = due.map_or(u32::MAX, |at| {
        at.saturating_duration_since(Instant::now()).as_millis() as u32
    });
    let woke = unsafe { MsgWaitForMultipleObjectsEx(Some(&handles), timeout, QS_ALLINPUT, MWMO_INPUTAVAILABLE) };
    let changed = woke.0 == 0 && !handles.is_empty();
    if changed {
        let _ = unsafe { FindNextChangeNotification(handles[0]) };
    }
    changed
}

fn serve(state: &mut State, rx: &Receiver<Cmd>) {
    let folder = Folder::watch()
        .inspect_err(|e| tracing::warn!(scope = "notices", err = %e, "notification folder not watched"))
        .ok();
    let _appear = Hook::new(EVENT_OBJECT_CLOAKED, EVENT_OBJECT_UNCLOAKED, 0);
    let mut next_read = Instant::now();
    loop {
        if wait(&folder, state.up.is_some().then_some(next_read)) {
            let _ = state.pokes.send(list::Poke::Changed);
        }
        pump();
        for (event, hwnd) in EVENTS.take() {
            state.event(event, hwnd);
        }
        if next_read <= Instant::now() {
            state.refresh();
            next_read = Instant::now() + POLL;
        }
        if !state.drain(rx) {
            break;
        }
    }
    let _ = state.pokes.send(list::Poke::Stop);
    state.give_back();
}

/// The list's own thread; its answers wake the watcher like any other command.
fn read_list(tx: Sender<Cmd>, thread: u32) -> Sender<list::Poke> {
    let (pokes, poked) = channel();
    let own = pokes.clone();
    std::thread::spawn(move || {
        list::serve(own, poked, |list| {
            let _ = tx.send(Cmd::Listed(list));
            let _ = unsafe { PostThreadMessageW(thread, WM_APP, WPARAM(0), LPARAM(0)) };
        });
    });
    pokes
}

fn run(app: AppHandle, tx: Sender<Cmd>, rx: Receiver<Cmd>, ready: Sender<u32>) {
    let com = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
    let mut msg = MSG::default();
    // Creates the message queue before the id is shared, so a wake can't be lost.
    let _ = unsafe { PeekMessageW(&mut msg, None, 0, 0, PM_NOREMOVE) };
    let _ = ready.send(unsafe { GetCurrentThreadId() });
    match banner::Reader::new() {
        Ok(uia) => {
            let mut state = State {
                app,
                uia,
                pokes: read_list(tx, unsafe { GetCurrentThreadId() }),
                list: Vec::new(),
                up: None,
                banner: None,
                left: None,
                moves: Vec::new(),
            };
            serve(&mut state, &rx);
        }
        Err(e) => tracing::warn!(scope = "notices", err = %e, "UI Automation unavailable"),
    }
    if com.is_ok() {
        unsafe { CoUninitialize() };
    }
}
