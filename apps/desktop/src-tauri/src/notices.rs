use tauri::AppHandle;

#[cfg(windows)]
mod banner;
#[cfg(windows)]
mod list;
#[cfg(windows)]
mod win;

#[derive(Clone, Debug, Default, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Notice {
    pub id: u32,
    pub app_id: String,
    pub app: String,
    pub icon: Option<String>,
    pub hue: Option<String>,
    pub title: String,
    pub body: String,
    pub at_ms: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize)]
pub struct Banner {
    pub notice: Notice,
    pub buttons: Vec<String>,
    /// The reply box's placeholder.
    pub reply: Option<String>,
    pub more: u32,
    /// Windows keeps calls and reminders up until they are answered.
    pub hold: bool,
    pub seconds: u32,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Access {
    #[default]
    Unsupported,
    Ask,
    Denied,
    Allowed,
}

#[derive(Clone, Copy, Debug)]
pub struct Showing {
    pub enabled: bool,
    pub access: Access,
    pub hidden: bool,
}

/// Anything short of this leaves the banner to Windows.
pub fn take_over(s: Showing) -> bool {
    s.enabled && s.access == Access::Allowed && !s.hidden
}

/// How many ids one look covers.
pub const BLOCK: u32 = 64;

/// Walks the ids past `after` a block at a time; `look` says whether the block from that id held any. Ids have long
/// gaps (60 and more seen), so only 256 empty ones in a row end the walk.
// shortcut: a longer gap waits for the next full read; widen if new banners stay Windows' own.
pub fn look_ahead(after: u32, mut look: impl FnMut(u32) -> bool) {
    let (mut from, mut empty) = (after.saturating_add(1), 0);
    while empty < 4 * BLOCK {
        empty = if look(from) { 0 } else { empty + BLOCK };
        from = from.saturating_add(BLOCK);
    }
}

/// The notification a toast shows, `list` newest first. A title alone is not enough: an older message from the same
/// sender would lend its text and take the click or reply.
pub fn matching<'a>(list: &'a [Notice], title: &str, body: &str) -> Option<&'a Notice> {
    let titled = || list.iter().filter(|n| n.title == title);
    titled()
        .find(|n| n.body == body)
        .or_else(|| titled().find(|n| n.body.starts_with(body)))
}

/// The average of an icon's saturated, opaque BGRA pixels, as `#rrggbb`.
pub fn hue(bgra: &[u8]) -> Option<String> {
    let mut sum = [0u64; 3];
    let mut count = 0;
    for px in bgra.as_chunks::<4>().0 {
        let (low, high) = (px[..3].iter().min()?, px[..3].iter().max()?);
        if px[3] > 128 && high - low > 40 {
            sum.iter_mut().zip(px).for_each(|(total, &c)| *total += u64::from(c));
            count += 1;
        }
    }
    let [b, g, r] = sum.map(|total| total.checked_div(count));
    Some(format!("#{:02x}{:02x}{:02x}", r?, g?, b?))
}

/// Gives a banner back to Windows and ends the watch; safe to call twice.
pub fn stop() {
    #[cfg(windows)]
    win::stop();
}

#[tauri::command]
pub async fn notices_access() -> Access {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(list::access)
            .await
            .unwrap_or_default()
    }
    #[cfg(not(windows))]
    Access::Unsupported
}

#[tauri::command]
pub async fn notices_request(app: AppHandle) -> Access {
    #[cfg(windows)]
    {
        list::request(&app).await
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Access::Unsupported
    }
}

/// The Windows page where a refusal is taken back.
#[tauri::command]
pub async fn notices_settings() -> Result<(), String> {
    crate::open_url_async("ms-settings:privacy-notifications".into()).await
}

/// A real Windows toast under Wisp's own app id, so a test takes the same path as any other.
#[tauri::command]
pub async fn notices_test(app: AppHandle) -> Result<(), String> {
    #[cfg(windows)]
    {
        let id = app.config().identifier.clone();
        tauri::async_runtime::spawn_blocking(move || list::send_test(&id))
            .await
            .map_err(|e| e.to_string())?
            .map_err(|e| e.to_string())
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Err("unsupported".into())
    }
}

/// Also sends the list again, for a page that may have slept through an event.
#[tauri::command]
pub fn notices_watch(app: AppHandle, on: bool) {
    #[cfg(windows)]
    if on {
        win::start(app);
    } else {
        win::stop();
    }
    #[cfg(not(windows))]
    let _ = (app, on);
}

#[cfg(windows)]
async fn act(act: win::Act) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || win::act(act))
        .await
        .map_err(|e| e.to_string())?
}

macro_rules! banner_command {
    ($name:ident($($arg:ident: $ty:ty),*) => $act:ident) => {
        #[tauri::command]
        pub async fn $name($($arg: $ty),*) -> Result<(), String> {
            #[cfg(windows)]
            {
                act(win::Act::$act { $($arg),* }).await
            }
            #[cfg(not(windows))]
            {
                let _ = ($($arg),*,);
                Err("unsupported".into())
            }
        }
    };
}

banner_command!(notices_press(id: u32, button: u32) => Press);
banner_command!(notices_reply(id: u32, text: String) => Reply);
banner_command!(notices_hold(id: u32) => Hold);
banner_command!(notices_close(id: u32) => Close);
banner_command!(notices_open(id: u32) => Open);
banner_command!(notices_remove(ids: Vec<u32>) => Remove);

#[tauri::command]
pub async fn notices_release() -> Result<(), String> {
    #[cfg(windows)]
    {
        act(win::Act::Release).await
    }
    #[cfg(not(windows))]
    Err("unsupported".into())
}
