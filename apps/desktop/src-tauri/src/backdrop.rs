use std::sync::{Arc, Mutex};
use tauri::{State, WebviewWindow};

pub const MICA_SRC_W: u32 = 880;
pub const MICA_SRC_H: u32 = 560;
pub const MICA_TEX_W: usize = 96;
pub const MICA_TEX_H: usize = 64;
pub const MICA_BLUR_RADIUS: usize = 10;

pub const UNFOLD_CURVE: [f32; 41] = [
    0.0, 0.1392, 0.2675, 0.3841, 0.4885, 0.5806, 0.6611, 0.7305, 0.7896, 0.8394, 0.8809, 0.915, 0.9426, 0.9646, 0.9818,
    0.995, 1.0049, 1.012, 1.0168, 1.0198, 1.0215, 1.022, 1.0217, 1.0209, 1.0196, 1.0181, 1.0164, 1.0147, 1.0129,
    1.0113, 1.0097, 1.0083, 1.007, 1.0058, 1.0048, 1.0039, 1.0031, 1.0024, 1.0018, 1.0014, 1.0,
];

pub const FOLD_CURVE: [f32; 29] = [
    0.0, 0.1219, 0.2408, 0.3522, 0.4537, 0.5442, 0.6234, 0.6918, 0.75, 0.7989, 0.8397, 0.8734, 0.9009, 0.9231, 0.941,
    0.9553, 0.9665, 0.9753, 0.9821, 0.9873, 0.9912, 0.9941, 0.9963, 0.9979, 0.999, 0.9997, 1.0002, 1.0006, 1.0,
];

// Matches the 45-degree diagonal of CSS corner-shape: superellipse(1.3) to within 0.5 px using a circular arc.
pub fn squircle_clip_radius(css_radius: f64, scale: f64) -> f32 {
    (css_radius.max(0.0) * 0.80 * scale.max(0.5)) as f32
}

pub fn blur_sigma(scale: f64) -> f32 {
    (30.0 * scale.max(0.5)).clamp(24.0, 64.0) as f32
}

pub fn should_show_backdrop(window_shown: bool, active: bool, fullscreen_hidden: bool) -> bool {
    window_shown && active && !fullscreen_hidden
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WallpaperFit {
    Fill,
    Fit,
    Stretch,
    Tile,
    Center,
    Span,
}

#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackdropSnapshot {
    pub live_blur: bool,
    pub dark_url: Option<String>,
    pub light_url: Option<String>,
    pub transparency_enabled: bool,
}

pub struct BackdropState {
    snapshot: Arc<Mutex<BackdropSnapshot>>,
    #[cfg(windows)]
    live_blur: bool,
    #[cfg(windows)]
    live_wallpaper: Arc<std::sync::atomic::AtomicBool>,
}

pub fn crop_rect(
    img_w: u32,
    img_h: u32,
    mon_w: u32,
    mon_h: u32,
    scale: f64,
    fit: WallpaperFit,
) -> (u32, u32, u32, u32) {
    if img_w == 0 || img_h == 0 || mon_w == 0 || mon_h == 0 {
        return (0, 0, img_w, img_h);
    }

    let scale = if scale.is_finite() && scale > 0.0 { scale } else { 1.0 };
    let iw = f64::from(img_w);
    let ih = f64::from(img_h);
    let mw = f64::from(mon_w);
    let mh = f64::from(mon_h);

    let strip_w = (f64::from(MICA_SRC_W) * scale).round().clamp(1.0, mw);
    let strip_h = (f64::from(MICA_SRC_H) * scale).round().clamp(1.0, mh);
    let mon_x0 = (mw - strip_w) * 0.5;
    let mon_x1 = mon_x0 + strip_w;
    let mon_y0 = 0.0;
    let mon_y1 = strip_h;

    let (ix0, iy0, ix1, iy1) = match fit {
        WallpaperFit::Fill | WallpaperFit::Span => {
            let s = (mw / iw).max(mh / ih);
            let ox = (mw - iw * s) * 0.5;
            let oy = (mh - ih * s) * 0.5;
            (
                (mon_x0 - ox) / s,
                (mon_y0 - oy) / s,
                (mon_x1 - ox) / s,
                (mon_y1 - oy) / s,
            )
        }
        WallpaperFit::Fit => {
            let s = (mw / iw).min(mh / ih);
            let ox = (mw - iw * s) * 0.5;
            let oy = (mh - ih * s) * 0.5;
            (
                (mon_x0 - ox) / s,
                (mon_y0 - oy) / s,
                (mon_x1 - ox) / s,
                (mon_y1 - oy) / s,
            )
        }
        WallpaperFit::Stretch => {
            let sx = mw / iw;
            let sy = mh / ih;
            (mon_x0 / sx, mon_y0 / sy, mon_x1 / sx, mon_y1 / sy)
        }
        WallpaperFit::Center => {
            let ox = (mw - iw) * 0.5;
            let oy = (mh - ih) * 0.5;
            (mon_x0 - ox, mon_y0 - oy, mon_x1 - ox, mon_y1 - oy)
        }
        WallpaperFit::Tile => {
            let x0 = if strip_w >= iw {
                0.0
            } else {
                (mon_x0.rem_euclid(iw)).min(iw - strip_w)
            };
            (x0, 0.0, (x0 + strip_w).min(iw), strip_h.min(ih))
        }
    };

    let x0 = ix0.floor().clamp(0.0, (iw - 1.0).max(0.0)) as u32;
    let y0 = iy0.floor().clamp(0.0, (ih - 1.0).max(0.0)) as u32;
    let x1 = ix1.ceil().clamp(f64::from(x0 + 1), iw) as u32;
    let y1 = iy1.ceil().clamp(f64::from(y0 + 1), ih) as u32;
    (
        x0,
        y0,
        (x1 - x0).max(1).min(img_w - x0),
        (y1 - y0).max(1).min(img_h - y0),
    )
}

#[expect(clippy::cognitive_complexity)]
pub fn box_blur_3pass(rgb: &mut [u8], w: usize, h: usize, radius: usize) {
    if w == 0 || h == 0 || radius == 0 || rgb.len() < w * h * 3 {
        return;
    }

    let len = w * h * 3;
    let mut tmp = vec![0u8; len];
    let d = (2 * radius + 1) as u32;
    let half = d / 2;

    for _ in 0..3 {
        for y in 0..h {
            let row = y * w * 3;
            let mut sum = [0u32; 3];
            let r_init = (radius + 1) as u32;
            for c in 0..3 {
                sum[c] = u32::from(rgb[row + c]) * r_init;
            }
            for dx in 1..=radius {
                let idx = row + dx.min(w - 1) * 3;
                for c in 0..3 {
                    sum[c] += u32::from(rgb[idx + c]);
                }
            }
            for x in 0..w {
                let dst = row + x * 3;
                for c in 0..3 {
                    tmp[dst + c] = ((sum[c] + half) / d) as u8;
                }
                let out_idx = row + x.saturating_sub(radius) * 3;
                let in_idx = row + (x + radius + 1).min(w - 1) * 3;
                for c in 0..3 {
                    sum[c] = sum[c] + u32::from(rgb[in_idx + c]) - u32::from(rgb[out_idx + c]);
                }
            }
        }

        for x in 0..w {
            let mut sum = [0u32; 3];
            let r_init = (radius + 1) as u32;
            let top = x * 3;
            for c in 0..3 {
                sum[c] = u32::from(tmp[top + c]) * r_init;
            }
            for dy in 1..=radius {
                let idx = (dy.min(h - 1) * w + x) * 3;
                for c in 0..3 {
                    sum[c] += u32::from(tmp[idx + c]);
                }
            }
            for y in 0..h {
                let dst = (y * w + x) * 3;
                for c in 0..3 {
                    rgb[dst + c] = ((sum[c] + half) / d) as u8;
                }
                let out_idx = (y.saturating_sub(radius) * w + x) * 3;
                let in_idx = ((y + radius + 1).min(h - 1) * w + x) * 3;
                for c in 0..3 {
                    sum[c] = sum[c] + u32::from(tmp[in_idx + c]) - u32::from(tmp[out_idx + c]);
                }
            }
        }
    }
}

pub fn apply_mica_material(blurred_rgb: &[u8], dark: bool) -> Vec<u8> {
    let (y_target, lum_opacity, chroma_scale, tint, tint_opacity) = if dark {
        (
            0.065_f64,
            0.90_f64,
            0.90_f64,
            [32.0 / 255.0, 35.0 / 255.0, 42.0 / 255.0],
            0.55_f64,
        )
    } else {
        (
            0.910_f64,
            0.92_f64,
            0.70_f64,
            [247.0 / 255.0, 245.0 / 255.0, 242.0 / 255.0],
            0.58_f64,
        )
    };

    let mut out = Vec::with_capacity(blurred_rgb.len());
    for px in blurred_rgb.as_chunks::<3>().0 {
        let r = f64::from(px[0]) / 255.0;
        let g = f64::from(px[1]) / 255.0;
        let b = f64::from(px[2]) / 255.0;

        let y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        let y_blended = y * (1.0 - lum_opacity) + y_target * lum_opacity;

        let lr = (y_blended + (r - y) * chroma_scale).clamp(0.0, 1.0);
        let lg = (y_blended + (g - y) * chroma_scale).clamp(0.0, 1.0);
        let lb = (y_blended + (b - y) * chroma_scale).clamp(0.0, 1.0);

        let fr = lr * (1.0 - tint_opacity) + tint[0] * tint_opacity;
        let fg = lg * (1.0 - tint_opacity) + tint[1] * tint_opacity;
        let fb = lb * (1.0 - tint_opacity) + tint[2] * tint_opacity;

        out.push((fr.clamp(0.0, 1.0) * 255.0).round() as u8);
        out.push((fg.clamp(0.0, 1.0) * 255.0).round() as u8);
        out.push((fb.clamp(0.0, 1.0) * 255.0).round() as u8);
    }
    out
}

pub fn solid_mica_rgb(bg_rgb: [u8; 3], dark: bool) -> Vec<u8> {
    apply_mica_material(&bg_rgb, dark)
}

pub fn is_live_wallpaper_exe(name: &str) -> bool {
    name.eq_ignore_ascii_case("wallpaper64.exe") || name.eq_ignore_ascii_case("wallpaper32.exe")
}

fn crc32(parts: &[&[u8]]) -> u32 {
    let mut crc = 0xffff_ffff_u32;
    for part in parts {
        for &byte in *part {
            crc ^= u32::from(byte);
            for _ in 0..8 {
                let mask = (crc & 1).wrapping_neg();
                crc = (crc >> 1) ^ (0xedb8_8320 & mask);
            }
        }
    }
    !crc
}

fn adler32(data: &[u8]) -> u32 {
    let mut s1 = 1_u32;
    let mut s2 = 0_u32;
    for &byte in data {
        s1 = (s1 + u32::from(byte)) % 65_521;
        s2 = (s2 + s1) % 65_521;
    }
    (s2 << 16) | s1
}

fn push_png_chunk(out: &mut Vec<u8>, kind: &[u8; 4], data: &[u8]) {
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(kind);
    out.extend_from_slice(data);
    out.extend_from_slice(&crc32(&[kind, data]).to_be_bytes());
}

pub fn encode_rgb_png(rgb: &[u8], w: u32, h: u32) -> Vec<u8> {
    let row_bytes = (w as usize) * 3;
    let mut raw = Vec::with_capacity((row_bytes + 1) * (h as usize));
    for y in 0..(h as usize) {
        raw.push(0);
        let start = y * row_bytes;
        let end = (start + row_bytes).min(rgb.len());
        if start < end {
            raw.extend_from_slice(&rgb[start..end]);
        }
        if end - start < row_bytes {
            raw.resize(raw.len() + row_bytes - (end - start), 0);
        }
    }

    let mut zlib = Vec::with_capacity(raw.len() + 16);
    zlib.push(0x78);
    zlib.push(0x01);
    if raw.is_empty() {
        zlib.extend_from_slice(&[0x01, 0x00, 0x00, 0xff, 0xff]);
    } else {
        let mut offset = 0;
        while offset < raw.len() {
            let chunk_len = (raw.len() - offset).min(65_535);
            let is_last = offset + chunk_len == raw.len();
            zlib.push(u8::from(is_last));
            let len_u16 = chunk_len as u16;
            zlib.extend_from_slice(&len_u16.to_le_bytes());
            zlib.extend_from_slice(&(!len_u16).to_le_bytes());
            zlib.extend_from_slice(&raw[offset..offset + chunk_len]);
            offset += chunk_len;
        }
    }
    zlib.extend_from_slice(&adler32(&raw).to_be_bytes());

    let mut out = Vec::with_capacity(zlib.len() + 64);
    out.extend_from_slice(&[137, 80, 78, 71, 13, 10, 26, 10]);

    let mut ihdr = [0u8; 13];
    ihdr[0..4].copy_from_slice(&w.to_be_bytes());
    ihdr[4..8].copy_from_slice(&h.to_be_bytes());
    ihdr[8] = 8;
    ihdr[9] = 2;
    push_png_chunk(&mut out, b"IHDR", &ihdr);
    push_png_chunk(&mut out, b"IDAT", &zlib);
    push_png_chunk(&mut out, b"IEND", &[]);
    out
}

pub fn to_data_url(png: &[u8]) -> String {
    use base64::{Engine, engine::general_purpose::STANDARD};
    format!("data:image/png;base64,{}", STANDARD.encode(png))
}

#[cfg(windows)]
mod win {
    use super::{
        BackdropSnapshot, FOLD_CURVE, MICA_BLUR_RADIUS, MICA_TEX_H, MICA_TEX_W, UNFOLD_CURVE, WallpaperFit,
        apply_mica_material, blur_sigma, box_blur_3pass, crop_rect, encode_rgb_png, is_live_wallpaper_exe,
        should_show_backdrop, solid_mica_rgb, squircle_clip_radius, to_data_url,
    };
    use std::cell::RefCell;
    use std::sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicIsize, Ordering},
    };
    use std::thread;
    use tauri::{Emitter, WebviewWindow};
    use windows::Foundation::{IPropertyValue, PropertyValue, TimeSpan};
    use windows::Graphics::Effects::{
        IGraphicsEffect, IGraphicsEffect_Impl, IGraphicsEffectSource, IGraphicsEffectSource_Impl,
    };
    use windows::System::DispatcherQueueController;
    use windows::UI::Composition::Desktop::DesktopWindowTarget;
    use windows::UI::Composition::{
        CompositionBackdropBrush, CompositionBrush, CompositionEffectBrush, CompositionEffectSourceParameter,
        CompositionRoundedRectangleGeometry, Compositor, ContainerVisual, LinearEasingFunction,
        ScalarKeyFrameAnimation, SpriteVisual, Vector2KeyFrameAnimation,
    };
    use windows::UI::ViewManagement::UISettings;
    use windows::Win32::Foundation::{E_INVALIDARG, E_NOTIMPL, GENERIC_READ, HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::Graphics::Direct2D::Common::D2D1_BORDER_MODE_HARD;
    use windows::Win32::Graphics::Direct2D::{
        CLSID_D2D1GaussianBlur, CLSID_D2D1Saturation, D2D1_GAUSSIANBLUR_OPTIMIZATION_BALANCED,
    };
    use windows::Win32::Graphics::Dwm::{
        DWM_WINDOW_CORNER_PREFERENCE, DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE, DWMWA_TRANSITIONS_FORCEDISABLED,
        DWMWA_USE_HOSTBACKDROPBRUSH, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND, DwmSetWindowAttribute,
    };
    use windows::Win32::Graphics::Gdi::{MONITOR_DEFAULTTONEAREST, MonitorFromWindow};
    use windows::Win32::Graphics::Imaging::{
        CLSID_WICImagingFactory, GUID_WICPixelFormat24bppRGB, IWICImagingFactory, WICBitmapDitherTypeNone,
        WICBitmapInterpolationModeFant, WICBitmapPaletteTypeCustom, WICDecodeMetadataCacheOnDemand, WICRect,
    };
    use windows::Win32::System::Com::{
        CLSCTX_ALL, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree,
        CoUninitialize,
    };
    use windows::Win32::System::WinRT::Composition::ICompositorDesktopInterop;
    use windows::Win32::System::WinRT::Graphics::Direct2D::{
        GRAPHICS_EFFECT_PROPERTY_MAPPING, IGraphicsEffectD2D1Interop, IGraphicsEffectD2D1Interop_Impl,
    };
    use windows::Win32::System::WinRT::{
        CreateDispatcherQueueController, DQTAT_COM_STA, DQTYPE_THREAD_CURRENT, DispatcherQueueOptions,
    };
    use windows::Win32::UI::Shell::{
        DESKTOP_WALLPAPER_POSITION, DWPOS_CENTER, DWPOS_FILL, DWPOS_FIT, DWPOS_SPAN, DWPOS_STRETCH, DWPOS_TILE,
        DesktopWallpaper, IDesktopWallpaper,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, EnumWindows, FindWindowExW, GetMessageW,
        HTTRANSPARENT, IsWindowVisible, KillTimer, MA_NOACTIVATE, MSG, PostMessageW, RegisterClassW,
        SPI_GETDESKWALLPAPER, SWP_ASYNCWINDOWPOS, SWP_HIDEWINDOW, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        SWP_SHOWWINDOW, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS, SetTimer, SetWindowPos, SystemParametersInfoW,
        TranslateMessage, WINDOW_EX_STYLE, WINDOW_STYLE, WM_APP, WM_DISPLAYCHANGE, WM_DPICHANGED, WM_ERASEBKGND,
        WM_MOUSEACTIVATE, WM_NCHITTEST, WM_SETTINGCHANGE, WM_TIMER, WNDCLASSW, WS_EX_NOACTIVATE,
        WS_EX_NOREDIRECTIONBITMAP, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP,
    };
    use windows_core::{BOOL, GUID, HSTRING, Interface, PCWSTR, h, implement, w};
    use windows_numerics::{Vector2, Vector3};

    const DEBOUNCE_TIMER_ID: usize = 1;
    const DEBOUNCE_MS: u32 = 250;
    const BLUR_SATURATION: f32 = 1.38;

    static BACKDROP_HWND: AtomicIsize = AtomicIsize::new(0);
    static WATCHER_HWND: AtomicIsize = AtomicIsize::new(0);
    static CURRENT_HMONITOR: AtomicIsize = AtomicIsize::new(0);
    static WINDOW_SHOWN: AtomicBool = AtomicBool::new(false);
    static BACKDROP_ACTIVE: AtomicBool = AtomicBool::new(false);
    static FULLSCREEN_HIDDEN: AtomicBool = AtomicBool::new(false);
    static LAST_MONITOR: Mutex<(i32, i32, u32, u32, u64)> = Mutex::new((0, 0, 0, 0, 0));

    #[implement(IGraphicsEffect, IGraphicsEffectSource, IGraphicsEffectD2D1Interop)]
    struct D2DEffect {
        effect_id: GUID,
        name: Mutex<HSTRING>,
        props: Vec<IPropertyValue>,
        source: IGraphicsEffectSource,
    }

    impl IGraphicsEffectSource_Impl for D2DEffect_Impl {}

    impl IGraphicsEffect_Impl for D2DEffect_Impl {
        fn Name(&self) -> windows_core::Result<HSTRING> {
            Ok(self.name.lock().map(|g| g.clone()).unwrap_or_default())
        }

        fn SetName(&self, name: &HSTRING) -> windows_core::Result<()> {
            if let Ok(mut g) = self.name.lock() {
                *g = name.clone();
            }
            Ok(())
        }
    }

    impl IGraphicsEffectD2D1Interop_Impl for D2DEffect_Impl {
        fn GetEffectId(&self) -> windows_core::Result<GUID> {
            Ok(self.effect_id)
        }

        fn GetNamedPropertyMapping(
            &self,
            _name: &PCWSTR,
            _index: *mut u32,
            _mapping: *mut GRAPHICS_EFFECT_PROPERTY_MAPPING,
        ) -> windows_core::Result<()> {
            Err(windows_core::Error::from(E_NOTIMPL))
        }

        fn GetPropertyCount(&self) -> windows_core::Result<u32> {
            Ok(self.props.len() as u32)
        }

        fn GetProperty(&self, index: u32) -> windows_core::Result<IPropertyValue> {
            self.props
                .get(index as usize)
                .cloned()
                .ok_or_else(|| windows_core::Error::from(E_INVALIDARG))
        }

        fn GetSource(&self, index: u32) -> windows_core::Result<IGraphicsEffectSource> {
            if index == 0 {
                Ok(self.source.clone())
            } else {
                Err(windows_core::Error::from(E_INVALIDARG))
            }
        }

        fn GetSourceCount(&self) -> windows_core::Result<u32> {
            Ok(1)
        }
    }

    // Built once: StartAnimation snapshots a template, so each unfold only sets its `t` parameter.
    struct Templates {
        x_unfold: ScalarKeyFrameAnimation,
        x_fold: ScalarKeyFrameAnimation,
        y_unfold: ScalarKeyFrameAnimation,
        y_fold: ScalarKeyFrameAnimation,
        r_unfold: Vector2KeyFrameAnimation,
        r_fold: Vector2KeyFrameAnimation,
    }

    const EASE_EXPR: &str = "this.StartingValue + (t - this.StartingValue) * ";

    fn scalar_template(
        c: &Compositor,
        linear: &LinearEasingFunction,
        ms: i64,
        curve: &[f32],
    ) -> windows_core::Result<ScalarKeyFrameAnimation> {
        let anim = c.CreateScalarKeyFrameAnimation()?;
        anim.SetDuration(TimeSpan { Duration: ms * 10_000 })?;
        anim.SetScalarParameter(h!("t"), 0.0)?;
        let last = (curve.len() - 1) as f32;
        for (i, &s) in curve.iter().enumerate() {
            let expr = HSTRING::from(format!("{EASE_EXPR}{s}"));
            anim.InsertExpressionKeyFrameWithEasingFunction(i as f32 / last, &expr, linear)?;
        }
        Ok(anim)
    }

    fn vector_template(
        c: &Compositor,
        linear: &LinearEasingFunction,
        ms: i64,
        curve: &[f32],
    ) -> windows_core::Result<Vector2KeyFrameAnimation> {
        let anim = c.CreateVector2KeyFrameAnimation()?;
        anim.SetDuration(TimeSpan { Duration: ms * 10_000 })?;
        anim.SetVector2Parameter(h!("t"), Vector2::new(0.0, 0.0))?;
        let last = (curve.len() - 1) as f32;
        for (i, &s) in curve.iter().enumerate() {
            let expr = HSTRING::from(format!("{EASE_EXPR}{s}"));
            anim.InsertExpressionKeyFrameWithEasingFunction(i as f32 / last, &expr, linear)?;
        }
        Ok(anim)
    }

    impl Templates {
        fn new(c: &Compositor, linear: &LinearEasingFunction) -> windows_core::Result<Self> {
            Ok(Self {
                x_unfold: scalar_template(c, linear, UNFOLD_W_MS, &UNFOLD_CURVE)?,
                x_fold: scalar_template(c, linear, FOLD_W_MS, &FOLD_CURVE)?,
                y_unfold: scalar_template(c, linear, UNFOLD_H_MS, &UNFOLD_CURVE)?,
                y_fold: scalar_template(c, linear, FOLD_H_MS, &FOLD_CURVE)?,
                r_unfold: vector_template(c, linear, UNFOLD_H_MS, &UNFOLD_CURVE)?,
                r_fold: vector_template(c, linear, FOLD_H_MS, &FOLD_CURVE)?,
            })
        }
    }

    const UNFOLD_W_MS: i64 = 480;
    const UNFOLD_H_MS: i64 = 580;
    const FOLD_W_MS: i64 = 400;
    const FOLD_H_MS: i64 = 320;

    struct LiveBackdrop {
        _dispatcher: Option<DispatcherQueueController>,
        _target: DesktopWindowTarget,
        compositor: Compositor,
        host_backdrop: CompositionBackdropBrush,
        anims: Templates,
        root: ContainerVisual,
        visual: SpriteVisual,
        geom: CompositionRoundedRectangleGeometry,
        last_w: f32,
        last_h: f32,
        last_r: f32,
        last_scale: f64,
        initialized: bool,
    }

    thread_local! {
        static LIVE: RefCell<Option<LiveBackdrop>> = const { RefCell::new(None) };
    }

    unsafe extern "system" fn backdrop_surface_proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        match msg {
            WM_NCHITTEST => LRESULT(HTTRANSPARENT as isize),
            WM_ERASEBKGND => LRESULT(1),
            WM_MOUSEACTIVATE => LRESULT(MA_NOACTIVATE as isize),
            _ => unsafe { DefWindowProcW(hwnd, msg, wparam, lparam) },
        }
    }

    fn create_surface_hwnd(width: i32, height: i32) -> windows_core::Result<HWND> {
        let class_name = w!("WispBackdropSurface");
        let wc = WNDCLASSW {
            lpfnWndProc: Some(backdrop_surface_proc),
            lpszClassName: class_name,
            ..Default::default()
        };
        unsafe { RegisterClassW(&wc) };

        let hwnd = unsafe {
            CreateWindowExW(
                WS_EX_NOREDIRECTIONBITMAP | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TOPMOST,
                class_name,
                w!(""),
                WS_POPUP,
                0,
                0,
                width,
                height,
                None,
                None,
                None,
                None,
            )
        }?;

        let enable = BOOL(1);
        let _ = unsafe {
            DwmSetWindowAttribute(
                hwnd,
                DWMWA_USE_HOSTBACKDROPBRUSH,
                (&raw const enable).cast(),
                std::mem::size_of::<BOOL>() as u32,
            )
        };
        let _ = unsafe {
            DwmSetWindowAttribute(
                hwnd,
                DWMWA_TRANSITIONS_FORCEDISABLED,
                (&raw const enable).cast(),
                std::mem::size_of::<BOOL>() as u32,
            )
        };
        let corner = DWMWCP_DONOTROUND;
        let _ = unsafe {
            DwmSetWindowAttribute(
                hwnd,
                DWMWA_WINDOW_CORNER_PREFERENCE,
                (&raw const corner).cast(),
                std::mem::size_of::<DWM_WINDOW_CORNER_PREFERENCE>() as u32,
            )
        };
        let no_border = DWMWA_COLOR_NONE;
        let _ = unsafe {
            DwmSetWindowAttribute(
                hwnd,
                DWMWA_BORDER_COLOR,
                (&raw const no_border).cast(),
                std::mem::size_of::<u32>() as u32,
            )
        };
        Ok(hwnd)
    }

    fn create_refraction_brush(
        compositor: &Compositor,
        host_backdrop: &CompositionBackdropBrush,
        scale: f64,
    ) -> windows_core::Result<CompositionEffectBrush> {
        let source_param: IGraphicsEffectSource = CompositionEffectSourceParameter::Create(h!("backdrop"))?.cast()?;
        let blur: IGraphicsEffectSource = D2DEffect {
            effect_id: CLSID_D2D1GaussianBlur,
            name: Mutex::new(HSTRING::from("blur")),
            props: vec![
                PropertyValue::CreateSingle(blur_sigma(scale))?.cast()?,
                PropertyValue::CreateUInt32(D2D1_GAUSSIANBLUR_OPTIMIZATION_BALANCED.0 as u32)?.cast()?,
                PropertyValue::CreateUInt32(D2D1_BORDER_MODE_HARD.0 as u32)?.cast()?,
            ],
            source: source_param,
        }
        .into();
        let sat: IGraphicsEffect = D2DEffect {
            effect_id: CLSID_D2D1Saturation,
            name: Mutex::new(HSTRING::from("sat")),
            props: vec![PropertyValue::CreateSingle(BLUR_SATURATION)?.cast()?],
            source: blur,
        }
        .into();

        let factory = compositor.CreateEffectFactory(&sat)?;
        let effect_brush = factory.CreateBrush()?;
        effect_brush.SetSourceParameter(h!("backdrop"), host_backdrop)?;
        Ok(effect_brush)
    }

    fn try_create_live_backdrop(window: &WebviewWindow) -> windows_core::Result<LiveBackdrop> {
        let dispatcher = unsafe {
            CreateDispatcherQueueController(DispatcherQueueOptions {
                dwSize: std::mem::size_of::<DispatcherQueueOptions>() as u32,
                threadType: DQTYPE_THREAD_CURRENT,
                apartmentType: DQTAT_COM_STA,
            })
        }
        .ok();

        let scale = window.scale_factor().unwrap_or(1.0);
        let init_w = (128.0 * scale).round() as f32;
        let init_h = (48.0 * scale).round() as f32;
        let init_r = squircle_clip_radius(18.0, scale);

        let surface_hwnd = create_surface_hwnd(init_w as i32, init_h as i32)?;
        let compositor = match Compositor::new() {
            Ok(c) => c,
            Err(e) => {
                let _ = unsafe { DestroyWindow(surface_hwnd) };
                return Err(e);
            }
        };
        let interop: ICompositorDesktopInterop = match compositor.cast() {
            Ok(i) => i,
            Err(e) => {
                let _ = unsafe { DestroyWindow(surface_hwnd) };
                return Err(e);
            }
        };
        let target = match unsafe { interop.CreateDesktopWindowTarget(surface_hwnd, true) } {
            Ok(t) => t,
            Err(e) => {
                let _ = unsafe { DestroyWindow(surface_hwnd) };
                return Err(e);
            }
        };

        let build = (|| -> windows_core::Result<LiveBackdrop> {
            let root = compositor.CreateContainerVisual()?;
            root.SetSize(Vector2::new(init_w, init_h))?;
            root.SetOffset(Vector3::new(0.0, 0.0, 0.0))?;

            let host_backdrop = compositor.CreateHostBackdropBrush()?;
            let brush: CompositionBrush = match create_refraction_brush(&compositor, &host_backdrop, scale) {
                Ok(effect_brush) => effect_brush.cast()?,
                Err(err) => {
                    tracing::warn!(scope = "backdrop", err = %err, "D2D refraction fallback");
                    host_backdrop.cast()?
                }
            };

            let visual = compositor.CreateSpriteVisual()?;
            visual.SetBrush(&brush)?;
            visual.SetSize(Vector2::new(init_w, init_h))?;
            visual.SetOffset(Vector3::new(0.0, 0.0, 0.0))?;
            visual.SetIsVisible(false)?;

            let geom = compositor.CreateRoundedRectangleGeometry()?;
            geom.SetCornerRadius(Vector2::new(init_r, init_r))?;
            geom.SetOffset(Vector2::new(0.0, -init_r))?;
            geom.SetSize(Vector2::new(init_w, init_h + init_r))?;

            let clip = compositor.CreateGeometricClipWithGeometry(&geom)?;
            visual.SetClip(&clip)?;

            let offset_expr =
                compositor.CreateExpressionAnimationWithExpression(h!("(root.Size.X - this.Target.Size.X) * 0.5"))?;
            offset_expr.SetReferenceParameter(h!("root"), &root)?;
            visual.StartAnimation(h!("Offset.X"), &offset_expr)?;

            let geom_size_expr = compositor.CreateExpressionAnimationWithExpression(h!(
                "Vector2(v.Size.X, v.Size.Y + this.Target.CornerRadius.Y)"
            ))?;
            geom_size_expr.SetReferenceParameter(h!("v"), &visual)?;
            geom.StartAnimation(h!("Size"), &geom_size_expr)?;

            let geom_off_expr =
                compositor.CreateExpressionAnimationWithExpression(h!("Vector2(0.0, -this.Target.CornerRadius.Y)"))?;
            geom.StartAnimation(h!("Offset"), &geom_off_expr)?;

            root.Children()?.InsertAtTop(&visual)?;
            target.SetRoot(&root)?;

            let linear = compositor.CreateLinearEasingFunction()?;
            let anims = Templates::new(&compositor, &linear)?;
            Ok(LiveBackdrop {
                _dispatcher: dispatcher,
                _target: target,
                compositor,
                host_backdrop,
                anims,
                root,
                visual,
                geom,
                last_w: init_w,
                last_h: init_h,
                last_r: init_r,
                last_scale: scale,
                initialized: false,
            })
        })();

        match build {
            Ok(live) => {
                BACKDROP_HWND.store(surface_hwnd.0 as isize, Ordering::Relaxed);
                Ok(live)
            }
            Err(e) => {
                let _ = unsafe { DestroyWindow(surface_hwnd) };
                Err(e)
            }
        }
    }

    pub(super) fn init_live(window: &WebviewWindow) -> bool {
        match try_create_live_backdrop(window) {
            Ok(live) => {
                LIVE.with(|cell| *cell.borrow_mut() = Some(live));
                true
            }
            Err(err) => {
                tracing::warn!(scope = "backdrop", err = %err, "live backdrop unavailable");
                false
            }
        }
    }

    fn backdrop_hwnd() -> Option<HWND> {
        let raw = BACKDROP_HWND.load(Ordering::Relaxed);
        (raw != 0).then_some(HWND(raw as *mut _))
    }

    fn sync_visibility(wisp_hwnd: HWND) {
        let Some(bg_hwnd) = backdrop_hwnd() else { return };
        let want = should_show_backdrop(
            WINDOW_SHOWN.load(Ordering::Relaxed),
            BACKDROP_ACTIVE.load(Ordering::Relaxed),
            FULLSCREEN_HIDDEN.load(Ordering::Relaxed),
        );
        let visible = unsafe { IsWindowVisible(bg_hwnd) }.as_bool();
        if want {
            let show_flag = if visible { SET_WINDOW_POS_NONE } else { SWP_SHOWWINDOW };
            let _ = unsafe {
                SetWindowPos(
                    bg_hwnd,
                    Some(wisp_hwnd),
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | show_flag,
                )
            };
        } else if visible {
            let _ = unsafe {
                SetWindowPos(
                    bg_hwnd,
                    None,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_HIDEWINDOW,
                )
            };
        }
    }

    const SET_WINDOW_POS_NONE: windows::Win32::UI::WindowsAndMessaging::SET_WINDOW_POS_FLAGS =
        windows::Win32::UI::WindowsAndMessaging::SET_WINDOW_POS_FLAGS(0);

    pub(super) fn sync_bounds(wisp_hwnd: HWND, x: i32, y: i32, width: i32, height: i32) {
        LIVE.with(|cell| {
            if let Some(live) = cell.borrow().as_ref() {
                let _ = live.root.SetSize(Vector2::new(width as f32, height as f32));
            }
        });
        if let Some(bg_hwnd) = backdrop_hwnd() {
            let _ = unsafe { SetWindowPos(bg_hwnd, Some(wisp_hwnd), x, y, width, height, SWP_NOACTIVATE) };
        }
    }

    pub(super) fn restack(wisp_hwnd: HWND) {
        if let Some(bg_hwnd) = backdrop_hwnd() {
            let _ = unsafe {
                SetWindowPos(
                    bg_hwnd,
                    Some(wisp_hwnd),
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS,
                )
            };
        }
    }

    pub(super) fn mark_shown(wisp_hwnd: HWND) {
        if !WINDOW_SHOWN.swap(true, Ordering::Relaxed) {
            sync_visibility(wisp_hwnd);
        }
    }

    pub(super) fn set_fullscreen_hidden(wisp_hwnd: HWND, hidden: bool) {
        if FULLSCREEN_HIDDEN.swap(hidden, Ordering::Relaxed) != hidden {
            sync_visibility(wisp_hwnd);
        }
    }

    pub(super) fn destroy() {
        LIVE.with(|cell| *cell.borrow_mut() = None);
        let raw = BACKDROP_HWND.swap(0, Ordering::Relaxed);
        if raw != 0 {
            let _ = unsafe { DestroyWindow(HWND(raw as *mut _)) };
        }
    }

    fn animate_scalar(live: &LiveBackdrop, prop: &HSTRING, anim: &ScalarKeyFrameAnimation, target: f32) {
        let _ = anim.SetScalarParameter(h!("t"), target);
        let _ = live.visual.StartAnimation(prop, anim);
    }

    fn animate_radius(live: &LiveBackdrop, anim: &Vector2KeyFrameAnimation, target: f32) {
        let _ = anim.SetVector2Parameter(h!("t"), Vector2::new(target, target));
        let _ = live.geom.StartAnimation(h!("CornerRadius"), anim);
    }

    pub(super) fn update_live(
        wisp_hwnd: HWND,
        w: f32,
        h: f32,
        r: f32,
        scale: f64,
        unfold: bool,
        instant: bool,
        active: bool,
    ) {
        BACKDROP_ACTIVE.store(active, Ordering::Relaxed);
        LIVE.with(|cell| {
            let mut guard = cell.borrow_mut();
            let Some(live) = guard.as_mut() else { return };
            let _ = live.visual.SetIsVisible(active);
            if !active {
                live.initialized = false;
                return;
            }
            if (scale - live.last_scale).abs() > 0.01 {
                live.last_scale = scale;
                if let Ok(effect_brush) = create_refraction_brush(&live.compositor, &live.host_backdrop, scale)
                    && let Ok(brush) = effect_brush.cast::<CompositionBrush>()
                {
                    let _ = live.visual.SetBrush(&brush);
                }
            }
            if instant || !live.initialized {
                let _ = live.visual.StopAnimation(h!("Size.X"));
                let _ = live.visual.StopAnimation(h!("Size.Y"));
                let _ = live.geom.StopAnimation(h!("CornerRadius"));
                let _ = live.visual.SetSize(Vector2::new(w, h));
                let _ = live.geom.SetCornerRadius(Vector2::new(r, r));
                live.last_w = w;
                live.last_h = h;
                live.last_r = r;
                live.initialized = true;
                return;
            }
            let t = &live.anims;
            let (ax, ay, ar) = if unfold {
                (&t.x_unfold, &t.y_unfold, &t.r_unfold)
            } else {
                (&t.x_fold, &t.y_fold, &t.r_fold)
            };
            if (w - live.last_w).abs() > 0.25 {
                animate_scalar(live, h!("Size.X"), ax, w);
                live.last_w = w;
            }
            if (h - live.last_h).abs() > 0.25 {
                animate_scalar(live, h!("Size.Y"), ay, h);
                live.last_h = h;
            }
            if (r - live.last_r).abs() > 0.25 {
                animate_radius(live, ar, r);
                live.last_r = r;
            }
        });
        sync_visibility(wisp_hwnd);
    }

    struct WatcherCtx {
        window: WebviewWindow,
        state: Arc<Mutex<BackdropSnapshot>>,
        live_blur: bool,
        live_wallpaper: Arc<AtomicBool>,
    }

    static WATCHER: Mutex<Option<WatcherCtx>> = Mutex::new(None);

    struct ComGuard(bool);
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.0 {
                unsafe { CoUninitialize() };
            }
        }
    }

    pub(super) fn query_transparency() -> bool {
        UISettings::new()
            .and_then(|s| s.AdvancedEffectsEnabled())
            .unwrap_or(true)
    }

    fn has_live_wallpaper_process() -> bool {
        crate::find_process(is_live_wallpaper_exe).is_some()
    }

    unsafe extern "system" fn enum_workerw_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let found = unsafe { &mut *(lparam.0 as *mut bool) };
        if unsafe { FindWindowExW(Some(hwnd), None, w!("SHELLDLL_DefView"), None) }.is_ok()
            && let Ok(worker) = unsafe { FindWindowExW(None, Some(hwnd), w!("WorkerW"), None) }
            && let Ok(child) = unsafe { FindWindowExW(Some(worker), None, None, None) }
            && unsafe { IsWindowVisible(child) }.as_bool()
        {
            *found = true;
            return BOOL(0);
        }
        BOOL(1)
    }

    pub(super) fn has_live_wallpaper() -> bool {
        if has_live_wallpaper_process() {
            return true;
        }
        let mut found = false;
        let _ = unsafe { EnumWindows(Some(enum_workerw_proc), LPARAM((&mut found as *mut bool) as isize)) };
        found
    }

    fn solid_urls(bg_dark: [u8; 3], bg_light: [u8; 3]) -> (String, String) {
        let dark = to_data_url(&encode_rgb_png(&solid_mica_rgb(bg_dark, true), 1, 1));
        let light = to_data_url(&encode_rgb_png(&solid_mica_rgb(bg_light, false), 1, 1));
        (dark, light)
    }

    fn map_position(pos: DESKTOP_WALLPAPER_POSITION) -> WallpaperFit {
        if pos == DWPOS_FILL {
            WallpaperFit::Fill
        } else if pos == DWPOS_FIT {
            WallpaperFit::Fit
        } else if pos == DWPOS_STRETCH {
            WallpaperFit::Stretch
        } else if pos == DWPOS_TILE {
            WallpaperFit::Tile
        } else if pos == DWPOS_CENTER {
            WallpaperFit::Center
        } else if pos == DWPOS_SPAN {
            WallpaperFit::Span
        } else {
            WallpaperFit::Fill
        }
    }

    fn query_wallpaper_info(target_rect: (i32, i32, i32, i32)) -> (String, WallpaperFit, [u8; 3]) {
        if let Ok(desktop) = unsafe { CoCreateInstance::<_, IDesktopWallpaper>(&DesktopWallpaper, None, CLSCTX_ALL) } {
            let fit = unsafe { desktop.GetPosition() }
                .map(map_position)
                .unwrap_or(WallpaperFit::Fill);
            let bg = unsafe { desktop.GetBackgroundColor() }
                .map(|c| {
                    [
                        (c.0 & 0xff) as u8,
                        ((c.0 >> 8) & 0xff) as u8,
                        ((c.0 >> 16) & 0xff) as u8,
                    ]
                })
                .unwrap_or([0, 0, 0]);
            let count = unsafe { desktop.GetMonitorDevicePathCount() }.unwrap_or(0);
            let mut fallback: Option<String> = None;
            for i in 0..count {
                let Ok(device) = (unsafe { desktop.GetMonitorDevicePathAt(i) }) else {
                    continue;
                };
                let rect_matches = unsafe { desktop.GetMonitorRECT(PCWSTR(device.0)) }
                    .is_ok_and(|r| (r.left, r.top, r.right, r.bottom) == target_rect);
                let path = if rect_matches || fallback.is_none() {
                    unsafe { desktop.GetWallpaper(PCWSTR(device.0)) }.ok().map(|p| {
                        let s = unsafe { p.to_string() }.unwrap_or_default();
                        unsafe { CoTaskMemFree(Some(p.0.cast())) };
                        s
                    })
                } else {
                    None
                };
                unsafe { CoTaskMemFree(Some(device.0.cast())) };
                if rect_matches && let Some(p) = path {
                    return (p, fit, bg);
                }
                if fallback.is_none() {
                    fallback = path;
                }
            }
            if let Some(p) = fallback {
                return (p, fit, bg);
            }
            return (String::new(), fit, bg);
        }

        let mut buf = [0u16; 512];
        let ok = unsafe {
            SystemParametersInfoW(
                SPI_GETDESKWALLPAPER,
                buf.len() as u32,
                Some(buf.as_mut_ptr().cast()),
                SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
            )
        }
        .is_ok();
        let path = if ok {
            let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
            String::from_utf16_lossy(&buf[..len])
        } else {
            String::new()
        };
        (path, WallpaperFit::Fill, [0, 0, 0])
    }

    fn decode_wallpaper_rgb(path: &str, mon_w: u32, mon_h: u32, scale: f64, fit: WallpaperFit) -> Option<Vec<u8>> {
        let wide = crate::wide(path);
        let factory: IWICImagingFactory =
            unsafe { CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER) }.ok()?;
        let decoder = unsafe {
            factory.CreateDecoderFromFilename(
                PCWSTR(wide.as_ptr()),
                None,
                GENERIC_READ,
                WICDecodeMetadataCacheOnDemand,
            )
        }
        .ok()?;
        let frame = unsafe { decoder.GetFrame(0) }.ok()?;
        let (mut img_w, mut img_h) = (0u32, 0u32);
        unsafe { frame.GetSize(&mut img_w, &mut img_h) }.ok()?;
        let (cx, cy, cw, ch) = crop_rect(img_w, img_h, mon_w, mon_h, scale, fit);

        let clipper = unsafe { factory.CreateBitmapClipper() }.ok()?;
        let rect = WICRect {
            X: cx as i32,
            Y: cy as i32,
            Width: cw as i32,
            Height: ch as i32,
        };
        unsafe { clipper.Initialize(&frame, &rect) }.ok()?;

        let scaler = unsafe { factory.CreateBitmapScaler() }.ok()?;
        unsafe {
            scaler.Initialize(
                &clipper,
                MICA_TEX_W as u32,
                MICA_TEX_H as u32,
                WICBitmapInterpolationModeFant,
            )
        }
        .ok()?;

        let converter = unsafe { factory.CreateFormatConverter() }.ok()?;
        unsafe {
            converter.Initialize(
                &scaler,
                &GUID_WICPixelFormat24bppRGB,
                WICBitmapDitherTypeNone,
                None,
                0.0,
                WICBitmapPaletteTypeCustom,
            )
        }
        .ok()?;

        let mut rgb = vec![0u8; MICA_TEX_W * MICA_TEX_H * 3];
        unsafe { converter.CopyPixels(std::ptr::null(), (MICA_TEX_W * 3) as u32, &mut rgb) }.ok()?;
        Some(rgb)
    }

    fn monitor_geometry(window: &WebviewWindow) -> (i32, i32, u32, u32, f64) {
        window
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| window.primary_monitor().ok().flatten())
            .map(|m| {
                (
                    m.position().x,
                    m.position().y,
                    m.size().width,
                    m.size().height,
                    m.scale_factor(),
                )
            })
            .unwrap_or((0, 0, 1920, 1080, 1.0))
    }

    fn record_monitor(geom: (i32, i32, u32, u32, f64)) -> bool {
        let key = (geom.0, geom.1, geom.2, geom.3, geom.4.to_bits());
        if let Ok(mut guard) = LAST_MONITOR.lock() {
            let changed = *guard != key;
            *guard = key;
            changed
        } else {
            false
        }
    }

    pub(super) fn sample_primary_wallpaper(window: &WebviewWindow, live_wp: bool) -> Option<(String, String)> {
        let geom = monitor_geometry(window);
        let _ = record_monitor(geom);
        if live_wp {
            return Some(solid_urls([0, 0, 0], [255, 255, 255]));
        }

        let hr = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        let _com = ComGuard(hr.is_ok());

        let (mon_x, mon_y, mon_w, mon_h, scale) = geom;
        let target_rect = (mon_x, mon_y, mon_x + mon_w as i32, mon_y + mon_h as i32);
        let (path, fit, bg_rgb) = query_wallpaper_info(target_rect);
        if path.is_empty() {
            return Some(solid_urls(bg_rgb, bg_rgb));
        }

        let Some(mut rgb) = decode_wallpaper_rgb(&path, mon_w, mon_h, scale, fit) else {
            return Some(solid_urls(bg_rgb, bg_rgb));
        };

        box_blur_3pass(&mut rgb, MICA_TEX_W, MICA_TEX_H, MICA_BLUR_RADIUS);
        let dark = to_data_url(&encode_rgb_png(
            &apply_mica_material(&rgb, true),
            MICA_TEX_W as u32,
            MICA_TEX_H as u32,
        ));
        let light = to_data_url(&encode_rgb_png(
            &apply_mica_material(&rgb, false),
            MICA_TEX_W as u32,
            MICA_TEX_H as u32,
        ));
        Some((dark, light))
    }

    pub(super) fn build_snapshot(window: &WebviewWindow, live_blur: bool, live_wp: bool) -> BackdropSnapshot {
        let transparency_enabled = query_transparency();
        if live_blur {
            return BackdropSnapshot {
                live_blur: true,
                dark_url: None,
                light_url: None,
                transparency_enabled,
            };
        }
        let (dark_url, light_url) = match sample_primary_wallpaper(window, live_wp) {
            Some((d, l)) => (Some(d), Some(l)),
            None => (None, None),
        };
        BackdropSnapshot {
            live_blur: false,
            dark_url,
            light_url,
            transparency_enabled,
        }
    }

    pub(super) fn refresh_if_live_changed(
        window: &WebviewWindow,
        state: &Arc<Mutex<BackdropSnapshot>>,
        live_blur: bool,
        live_flag: &Arc<AtomicBool>,
    ) -> BackdropSnapshot {
        if !live_blur {
            let live_wp = has_live_wallpaper();
            let mon_changed = record_monitor(monitor_geometry(window));
            if live_wp != live_flag.swap(live_wp, Ordering::Relaxed) || mon_changed {
                let next = build_snapshot(window, false, live_wp);
                if let Ok(mut guard) = state.lock()
                    && *guard != next
                {
                    *guard = next.clone();
                    let _ = window.emit("backdrop", &next);
                }
                return next;
            }
        }
        state.lock().map(|g| g.clone()).unwrap_or(BackdropSnapshot {
            live_blur,
            dark_url: None,
            light_url: None,
            transparency_enabled: false,
        })
    }

    pub(super) fn notify_monitor_check(wisp_hwnd: HWND) {
        let mon = unsafe { MonitorFromWindow(wisp_hwnd, MONITOR_DEFAULTTONEAREST) }.0 as isize;
        if mon == 0 || CURRENT_HMONITOR.swap(mon, Ordering::Relaxed) == mon {
            return;
        }
        let raw = WATCHER_HWND.load(Ordering::Relaxed);
        if raw != 0 {
            let _ = unsafe { PostMessageW(Some(HWND(raw as *mut _)), WM_APP, WPARAM(0), LPARAM(0)) };
        }
    }

    unsafe extern "system" fn watcher_proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        match msg {
            WM_SETTINGCHANGE | WM_DISPLAYCHANGE | WM_DPICHANGED | WM_APP => {
                let _ = unsafe { SetTimer(Some(hwnd), DEBOUNCE_TIMER_ID, DEBOUNCE_MS, None) };
                LRESULT(0)
            }
            WM_TIMER if wparam.0 == DEBOUNCE_TIMER_ID => {
                let _ = unsafe { KillTimer(Some(hwnd), DEBOUNCE_TIMER_ID) };
                let ctx = WATCHER.lock().ok().and_then(|g| {
                    g.as_ref()
                        .map(|c| (c.window.clone(), c.state.clone(), c.live_blur, c.live_wallpaper.clone()))
                });
                if let Some((window, state, live_blur, live_flag)) = ctx {
                    let live_wp = if live_blur { false } else { has_live_wallpaper() };
                    live_flag.store(live_wp, Ordering::Relaxed);
                    let next = build_snapshot(&window, live_blur, live_wp);
                    let changed = state.lock().map(|mut g| {
                        if *g != next {
                            *g = next.clone();
                            true
                        } else {
                            false
                        }
                    });
                    if matches!(changed, Ok(true)) {
                        let _ = window.emit("backdrop", &next);
                    }
                }
                LRESULT(0)
            }
            _ => unsafe { DefWindowProcW(hwnd, msg, wparam, lparam) },
        }
    }

    pub(super) fn watch_changes(
        window: WebviewWindow,
        state: Arc<Mutex<BackdropSnapshot>>,
        live_blur: bool,
        live_wallpaper: Arc<AtomicBool>,
    ) {
        if let Ok(mut guard) = WATCHER.lock() {
            *guard = Some(WatcherCtx {
                window,
                state,
                live_blur,
                live_wallpaper,
            });
        }
        thread::spawn(move || {
            let class_name = w!("WispBackdropWatcher");
            let wc = WNDCLASSW {
                lpfnWndProc: Some(watcher_proc),
                lpszClassName: class_name,
                ..Default::default()
            };
            unsafe { RegisterClassW(&wc) };
            // A hidden top-level window (not HWND_MESSAGE) is required to receive WM_SETTINGCHANGE / WM_DISPLAYCHANGE broadcasts.
            let Ok(hwnd) = (unsafe {
                CreateWindowExW(
                    WINDOW_EX_STYLE(0),
                    class_name,
                    w!(""),
                    WINDOW_STYLE(0),
                    0,
                    0,
                    0,
                    0,
                    None,
                    None,
                    None,
                    None,
                )
            }) else {
                return;
            };
            WATCHER_HWND.store(hwnd.0 as isize, Ordering::Relaxed);
            let mut msg = MSG::default();
            while unsafe { GetMessageW(&mut msg, None, 0, 0) }.as_bool() {
                let _ = unsafe { TranslateMessage(&msg) };
                unsafe { DispatchMessageW(&msg) };
            }
        });
    }
}

#[cfg(windows)]
pub fn sync_bounds(wisp_hwnd: windows::Win32::Foundation::HWND, x: i32, y: i32, width: i32, height: i32) {
    win::sync_bounds(wisp_hwnd, x, y, width, height);
}

#[cfg(windows)]
pub fn restack(wisp_hwnd: windows::Win32::Foundation::HWND) {
    win::restack(wisp_hwnd);
}

#[cfg(windows)]
pub fn mark_shown(wisp_hwnd: windows::Win32::Foundation::HWND) {
    win::mark_shown(wisp_hwnd);
}

#[cfg(windows)]
pub fn set_fullscreen_hidden(wisp_hwnd: windows::Win32::Foundation::HWND, hidden: bool) {
    win::set_fullscreen_hidden(wisp_hwnd, hidden);
}

#[cfg(windows)]
pub fn destroy() {
    win::destroy();
}

#[cfg(windows)]
pub fn notify_monitor_check(wisp_hwnd: windows::Win32::Foundation::HWND) {
    win::notify_monitor_check(wisp_hwnd);
}

pub fn init(window: WebviewWindow) -> BackdropState {
    #[cfg(windows)]
    {
        let live_blur = win::init_live(&window);
        let live_wp = if live_blur { false } else { win::has_live_wallpaper() };
        let initial = win::build_snapshot(&window, live_blur, live_wp);
        let snapshot = Arc::new(Mutex::new(initial));
        let live_wallpaper = Arc::new(std::sync::atomic::AtomicBool::new(live_wp));
        win::watch_changes(window, snapshot.clone(), live_blur, live_wallpaper.clone());
        BackdropState {
            snapshot,
            live_blur,
            live_wallpaper,
        }
    }
    #[cfg(not(windows))]
    {
        let _ = window;
        BackdropState {
            snapshot: Arc::new(Mutex::new(BackdropSnapshot {
                live_blur: false,
                dark_url: None,
                light_url: None,
                transparency_enabled: false,
            })),
        }
    }
}

#[tauri::command]
pub async fn backdrop_state(
    window: WebviewWindow,
    state: State<'_, BackdropState>,
) -> Result<BackdropSnapshot, String> {
    #[cfg(windows)]
    {
        let snapshot = state.snapshot.clone();
        let live_blur = state.live_blur;
        let live_wallpaper = state.live_wallpaper.clone();
        Ok(tauri::async_runtime::spawn_blocking(move || {
            win::refresh_if_live_changed(&window, &snapshot, live_blur, &live_wallpaper)
        })
        .await
        .unwrap_or(BackdropSnapshot {
            live_blur,
            dark_url: None,
            light_url: None,
            transparency_enabled: false,
        }))
    }
    #[cfg(not(windows))]
    {
        let _ = window;
        Ok(state.snapshot.lock().map(|g| g.clone()).unwrap_or(BackdropSnapshot {
            live_blur: false,
            dark_url: None,
            light_url: None,
            transparency_enabled: false,
        }))
    }
}

#[tauri::command]
pub fn backdrop_update(
    window: WebviewWindow,
    width: f64,
    height: f64,
    radius: f64,
    unfold: bool,
    instant: bool,
    active: bool,
) {
    #[cfg(windows)]
    {
        let win = window.clone();
        let _ = window.run_on_main_thread(move || {
            let Ok(hwnd) = win.hwnd() else { return };
            let scale = win.scale_factor().unwrap_or(1.0);
            let w = (width * scale).round() as f32;
            let h = (height * scale).round() as f32;
            let r = squircle_clip_radius(radius, scale);
            win::update_live(hwnd, w, h, r, scale, unfold, instant, active);
        });
    }
    #[cfg(not(windows))]
    let _ = (window, width, height, radius, unfold, instant, active);
}
