//! Windows' own notification list, read on demand and never stored.
use super::{Access, BLOCK, Notice, hue, look_ahead};
use std::collections::HashMap;
use std::sync::mpsc::{Receiver, RecvTimeoutError, Sender};
use std::time::{Duration, Instant};
use tauri::AppHandle;
use windows::ApplicationModel::AppInfo;
use windows::Data::Xml::Dom::XmlDocument;
use windows::Foundation::Size;
use windows::Storage::Streams::DataReader;
use windows::UI::Notifications::Management::{UserNotificationListener, UserNotificationListenerAccessStatus};
use windows::UI::Notifications::{
    KnownNotificationBindings, NotificationKinds, NotificationSetting, ToastNotification, ToastNotificationManager,
    UserNotification,
};
use windows::Win32::Foundation::{E_ACCESSDENIED, SIZE};
use windows::Win32::Graphics::Imaging::{
    CLSID_WICImagingFactory, GUID_ContainerFormatPng, GUID_WICPixelFormat32bppBGRA, IWICBitmapSource,
    IWICImagingFactory, WICBitmapDitherTypeNone, WICBitmapEncoderNoCache, WICBitmapPaletteTypeCustom,
    WICBitmapUsePremultipliedAlpha, WICDecodeMetadataCacheOnDemand,
};
use windows::Win32::System::Com::{
    CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoUninitialize, IStream,
    STATFLAG_NONAME, STREAM_SEEK_SET,
};
use windows::Win32::UI::Shell::{
    IShellItemImageFactory, SHCreateItemFromParsingName, SHCreateMemStream, SIIGBF_ICONONLY,
};
use windows::core::{HSTRING, Result, h};

const ICON_PX: u32 = 96;
// FILETIME's 1601 epoch, in 100 ns ticks before 1970.
const EPOCH: i64 = 116_444_736_000_000_000;

fn to_access(status: Result<UserNotificationListenerAccessStatus>) -> Access {
    match status {
        Ok(UserNotificationListenerAccessStatus::Allowed) => Access::Allowed,
        Ok(UserNotificationListenerAccessStatus::Denied) => Access::Denied,
        Ok(_) => Access::Ask,
        Err(_) => Access::Unsupported,
    }
}

pub fn access() -> Access {
    to_access(UserNotificationListener::Current().and_then(|l| l.GetAccessStatus()))
}

/// Windows asks from the UI thread; the answer is awaited off it.
pub async fn request(app: &AppHandle) -> Access {
    let (tx, rx) = std::sync::mpsc::channel();
    let _ = app.run_on_main_thread(move || {
        let _ = tx.send(UserNotificationListener::Current().and_then(|l| l.RequestAccessAsync()));
    });
    tauri::async_runtime::spawn_blocking(move || match rx.recv() {
        Ok(asked) => to_access(asked.and_then(|op| op.join())),
        Err(_) => Access::Unsupported,
    })
    .await
    .unwrap_or_default()
}

/// Fails when Windows would drop it silently.
pub fn send_test(app_id: &str) -> Result<()> {
    let xml = XmlDocument::new()?;
    xml.LoadXml(h!(
        "<toast><visual><binding template='ToastGeneric'><text>Test notification</text>\
         <text>Wisp sent this one to itself.</text></binding></visual></toast>"
    ))?;
    let notifier = ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(app_id))?;
    // An id that has never sent one has no setting to read yet.
    if notifier.Setting().is_ok_and(|s| s != NotificationSetting::Enabled) {
        return Err(windows::core::Error::from_hresult(E_ACCESSDENIED));
    }
    notifier.Show(&ToastNotification::CreateToastNotification(&xml)?)
}

type Art = (Option<String>, Option<String>);

// Windows writes its database several times per notification.
const SETTLE: Duration = Duration::from_millis(120);
// A full read takes about 65 ms a notification, so it is rare and runs on a thread of its own.
const FULL_EVERY: Duration = Duration::from_secs(10);

pub enum Poke {
    Stop,
    Changed,
    Removed(Vec<u32>),
    Full(Result<Vec<UserNotification>>),
}

fn full() -> Result<Vec<UserNotification>> {
    let listener = UserNotificationListener::Current()?;
    let found = listener.GetNotificationsAsync(NotificationKinds::Toast)?.join()?;
    Ok(found.into_iter().collect())
}

#[derive(Default)]
struct Reader {
    art: HashMap<String, Art>,
    /// Newest first.
    list: Vec<Notice>,
    top: u32,
    /// Removed since the last full read came back: one already running still holds them.
    removed: Vec<u32>,
}

/// The notifications with ids in the block from `from`. One lookup is a 30 ms wait, so they wait together.
fn block(listener: &UserNotificationListener, from: u32) -> Vec<UserNotification> {
    const LOOKERS: u32 = 16;
    std::thread::scope(|scope| {
        let looks: Vec<_> = (0..LOOKERS)
            .map(|k| {
                scope.spawn(move || {
                    let ids = (from.saturating_add(k)..from.saturating_add(BLOCK)).step_by(LOOKERS as usize);
                    let found = ids.filter_map(|id| listener.GetNotification(id).ok());
                    found.filter(|item| item.Id().is_ok()).collect::<Vec<_>>()
                })
            })
            .collect();
        looks
            .into_iter()
            .flat_map(|look| look.join().unwrap_or_default())
            .collect()
    })
}

impl Reader {
    /// Tells as soon as a block holds something, then keeps looking.
    fn add_new(&mut self, tell: &impl Fn(Vec<Notice>)) {
        let Ok(listener) = UserNotificationListener::Current() else {
            return;
        };
        // Before the first full read there is nothing to count from.
        if self.top == 0 {
            return;
        }
        look_ahead(self.top, |from| {
            let items = block(&listener, from);
            let mut found: Vec<Notice> = items.iter().filter_map(|item| self.notice(item).ok()).collect();
            found.sort_by_key(|n| std::cmp::Reverse(n.id));
            let Some(newest) = found.first().map(|n| n.id) else {
                return false;
            };
            self.top = newest;
            self.list.retain(|old| found.iter().all(|new| new.id != old.id));
            self.list.splice(0..0, found);
            tell(self.list.clone());
            true
        });
    }

    fn replace(&mut self, items: &[UserNotification]) {
        self.list = items.iter().filter_map(|item| self.notice(item).ok()).collect();
        let removed = std::mem::take(&mut self.removed);
        self.list.retain(|n| !removed.contains(&n.id));
        self.list.sort_by_key(|n| std::cmp::Reverse((n.at_ms, n.id)));
        // Counted from what this read holds, so the next look refetches what arrived while it ran.
        self.top = self.list.iter().map(|n| n.id).max().unwrap_or(self.top);
    }
}

/// Keeps the list and tells every change, until the poking side drops.
pub fn serve(tx: Sender<Poke>, pokes: Receiver<Poke>, tell: impl Fn(Vec<Notice>)) {
    let com = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
    let mut reader = Reader::default();
    let (mut stale, mut reading, mut read_at) = (true, false, None::<Instant>);
    // Set by the first write of a burst; the rest of it joins the same look.
    let mut settle = None::<Instant>;
    loop {
        let now = Instant::now();
        if settle.is_some_and(|at| at <= now) {
            settle = None;
            reader.add_new(&tell);
            continue;
        }
        let full_at = (stale && !reading).then(|| read_at.map_or(now, |at| at + FULL_EVERY));
        if full_at.is_some_and(|at| at <= now) {
            let tx = tx.clone();
            std::thread::spawn(move || tx.send(Poke::Full(full())));
            (stale, reading) = (false, true);
            continue;
        }
        let poke = match settle.into_iter().chain(full_at).min() {
            Some(at) => match pokes.recv_timeout(at.saturating_duration_since(now)) {
                Err(RecvTimeoutError::Timeout) => continue,
                poke => poke.ok(),
            },
            None => pokes.recv().ok(),
        };
        match poke {
            Some(Poke::Changed) => {
                stale = true;
                settle.get_or_insert(Instant::now() + SETTLE);
            }
            Some(Poke::Removed(ids)) => {
                reader.list.retain(|n| !ids.contains(&n.id));
                reader.removed.extend(ids);
                stale = true;
            }
            Some(Poke::Full(found)) => {
                (reading, read_at) = (false, Some(Instant::now()));
                if let Ok(items) = found {
                    let high = reader.top;
                    reader.replace(&items);
                    // What arrived while the read ran is not in it; tell once, with it.
                    reader.add_new(&|_| {});
                    reader.top = reader.top.max(high);
                    tell(reader.list.clone());
                }
            }
            // Stop: this thread holds a sender of its own, so the watcher says so by name.
            Some(Poke::Stop) | None => break,
        }
    }
    if com.is_ok() {
        unsafe { CoUninitialize() };
    }
}

impl Reader {
    fn notice(&mut self, item: &UserNotification) -> Result<Notice> {
        let info = item.AppInfo()?;
        let app_id = info.AppUserModelId()?.to_string();
        let visual = item.Notification()?.Visual()?;
        let binding = visual.GetBinding(&KnownNotificationBindings::ToastGeneric()?)?;
        let mut texts = binding.GetTextElements()?.into_iter().filter_map(|t| t.Text().ok());
        let title = texts.next().map(|t| t.to_string()).unwrap_or_default();
        let body = texts.map(|t| t.to_string()).collect::<Vec<_>>().join("\n");
        let (icon, hue) = self
            .art
            .entry(app_id.clone())
            .or_insert_with(|| art(&info, &app_id))
            .clone();
        Ok(Notice {
            id: item.Id()?,
            app: info.DisplayInfo()?.DisplayName()?.to_string(),
            app_id,
            icon,
            hue,
            title,
            body,
            at_ms: ((item.CreationTime()?.UniversalTime - EPOCH) / 10_000).max(0) as u64,
        })
    }
}

/// Packaged apps hand over a logo; the rest only have the icon their Start entry shows.
fn art(info: &AppInfo, app_id: &str) -> Art {
    let made = (|| {
        let factory: IWICImagingFactory =
            unsafe { CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER) }?;
        let source = logo(&factory, info).or_else(|_| shell_icon(&factory, app_id))?;
        encode(&factory, &source)
    })();
    match made {
        Ok((png, pixels)) => (Some(format!("data:image/png;base64,{}", base64(&png))), hue(&pixels)),
        Err(_) => (None, None),
    }
}

fn base64(bytes: &[u8]) -> String {
    use ::base64::{Engine, engine::general_purpose::STANDARD};
    STANDARD.encode(bytes)
}

fn logo(factory: &IWICImagingFactory, info: &AppInfo) -> Result<IWICBitmapSource> {
    let size = Size {
        Width: ICON_PX as f32,
        Height: ICON_PX as f32,
    };
    let stream = info.DisplayInfo()?.GetLogo(size)?.OpenReadAsync()?.join()?;
    let len = stream.Size()? as u32;
    let reader = DataReader::CreateDataReader(&stream)?;
    reader.LoadAsync(len)?.join()?;
    let mut bytes = vec![0; len as usize];
    reader.ReadBytes(&mut bytes)?;
    unsafe {
        let stream = factory.CreateStream()?;
        stream.InitializeFromMemory(&bytes)?;
        let decoder = factory.CreateDecoderFromStream(&stream, std::ptr::null(), WICDecodeMetadataCacheOnDemand)?;
        // The stream borrows `bytes`, so the frame is copied out before they drop.
        let frame = decoder.GetFrame(0)?;
        let owned = factory.CreateBitmapFromSource(&frame, windows::Win32::Graphics::Imaging::WICBitmapCacheOnLoad)?;
        windows::core::Interface::cast(&owned)
    }
}

fn shell_icon(factory: &IWICImagingFactory, app_id: &str) -> Result<IWICBitmapSource> {
    let name = HSTRING::from(format!("shell:AppsFolder\\{app_id}"));
    let side = ICON_PX as i32;
    unsafe {
        let item: IShellItemImageFactory = SHCreateItemFromParsingName(&name, None)?;
        let bitmap = item.GetImage(SIZE { cx: side, cy: side }, SIIGBF_ICONONLY)?;
        let copied = factory.CreateBitmapFromHBITMAP(bitmap, Default::default(), WICBitmapUsePremultipliedAlpha);
        let _ = windows::Win32::Graphics::Gdi::DeleteObject(bitmap.into());
        windows::core::Interface::cast(&copied?)
    }
}

fn encode(factory: &IWICImagingFactory, source: &IWICBitmapSource) -> Result<(Vec<u8>, Vec<u8>)> {
    unsafe {
        let converter = factory.CreateFormatConverter()?;
        converter.Initialize(
            source,
            &GUID_WICPixelFormat32bppBGRA,
            WICBitmapDitherTypeNone,
            None,
            0.0,
            WICBitmapPaletteTypeCustom,
        )?;
        let (mut width, mut height) = (0, 0);
        converter.GetSize(&mut width, &mut height)?;
        let mut pixels = vec![0; (width * height * 4) as usize];
        converter.CopyPixels(std::ptr::null(), width * 4, &mut pixels)?;

        let stream = SHCreateMemStream(None).ok_or_else(windows::core::Error::from_thread)?;
        let encoder = factory.CreateEncoder(&GUID_ContainerFormatPng, std::ptr::null())?;
        encoder.Initialize(&stream, WICBitmapEncoderNoCache)?;
        let mut frame = None;
        encoder.CreateNewFrame(&mut frame, std::ptr::null_mut())?;
        let frame = frame.ok_or_else(windows::core::Error::from_thread)?;
        frame.Initialize(None)?;
        frame.WriteSource(&converter, std::ptr::null())?;
        frame.Commit()?;
        encoder.Commit()?;
        Ok((drain(&stream)?, pixels))
    }
}

unsafe fn drain(stream: &IStream) -> Result<Vec<u8>> {
    unsafe {
        let mut stat = Default::default();
        stream.Stat(&mut stat, STATFLAG_NONAME)?;
        stream.Seek(0, STREAM_SEEK_SET, None)?;
        let mut out = vec![0; stat.cbSize as usize];
        let mut read = 0;
        stream
            .Read(out.as_mut_ptr().cast(), out.len() as u32, Some(&mut read))
            .ok()?;
        out.truncate(read as usize);
        Ok(out)
    }
}
