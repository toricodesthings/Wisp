use std::sync::atomic::{AtomicU32, AtomicU64, Ordering};
use tauri::{App, State};

static MASTER_VOLUME: AtomicU32 = AtomicU32::new(0x3f80_0000); // 1.0f32
static DEVICE_GEN: AtomicU64 = AtomicU64::new(0);

pub fn master_volume() -> f32 {
    f32::from_bits(MASTER_VOLUME.load(Ordering::Relaxed))
}

pub fn device_generation() -> u64 {
    DEVICE_GEN.load(Ordering::Relaxed)
}

#[cfg(windows)]
fn record_audio_state(volume: f32, device_changed: bool) {
    MASTER_VOLUME.store(volume.clamp(0.0, 1.0).to_bits(), Ordering::Relaxed);
    if device_changed {
        DEVICE_GEN.fetch_add(1, Ordering::Relaxed);
    }
}

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDevice {
    pub id: String,
    pub name: String,
    pub detail: String,
    pub kind: String,
}

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SoundState {
    pub devices: Vec<AudioDevice>,
    pub current: String,
    pub volume: f32,
    pub muted: bool,
}

pub fn kind(form_factor: u32) -> &'static str {
    match form_factor {
        3 | 5 => "headphones",
        9 => "monitor",
        _ => "speaker",
    }
}

#[cfg(windows)]
mod imp {
    use super::{AudioDevice, SoundState, kind};
    use std::sync::mpsc::{self, Sender};
    use tauri::{App, AppHandle, Emitter};
    use windows::Win32::Devices::FunctionDiscovery::{PKEY_Device_FriendlyName, PKEY_DeviceInterface_FriendlyName};
    use windows::Win32::Foundation::PROPERTYKEY;
    use windows::Win32::Media::Audio::Endpoints::{
        IAudioEndpointVolume, IAudioEndpointVolumeCallback, IAudioEndpointVolumeCallback_Impl,
    };
    use windows::Win32::Media::Audio::{
        AUDIO_VOLUME_NOTIFICATION_DATA, DEVICE_STATE, DEVICE_STATE_ACTIVE, EDataFlow, ERole, IMMDevice,
        IMMDeviceEnumerator, IMMNotificationClient, IMMNotificationClient_Impl, MMDeviceEnumerator,
        PKEY_AudioEndpoint_FormFactor, eCommunications, eConsole, eMultimedia, eRender,
    };
    use windows::Win32::System::Com::StructuredStorage::PropVariantToStringAlloc;
    use windows::Win32::System::Com::{
        CLSCTX_ALL, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree, STGM_READ,
    };
    use windows::core::{
        GUID, HRESULT, IUnknown, IUnknown_Vtbl, PCWSTR, PWSTR, Result as WinResult, implement, interface,
    };

    const CLSID_POLICY_CONFIG: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

    #[interface("f8679f50-850a-41cf-9c72-430f290290c8")]
    unsafe trait IPolicyConfig: IUnknown {
        fn get_mix_format(&self) -> HRESULT;
        fn get_device_format(&self) -> HRESULT;
        fn reset_device_format(&self) -> HRESULT;
        fn set_device_format(&self) -> HRESULT;
        fn get_processing_period(&self) -> HRESULT;
        fn set_processing_period(&self) -> HRESULT;
        fn get_share_mode(&self) -> HRESULT;
        fn set_share_mode(&self) -> HRESULT;
        fn get_property_value(&self) -> HRESULT;
        fn set_property_value(&self) -> HRESULT;
        fn set_default_endpoint(&self, device_id: PCWSTR, role: ERole) -> HRESULT;
    }

    enum Cmd {
        State(mpsc::Sender<SoundState>),
        SetOutput(String, mpsc::Sender<Result<(), String>>),
        SetVolume(f32, mpsc::Sender<Result<(), String>>),
        SetMute(bool, mpsc::Sender<Result<(), String>>),
        Refresh,
    }

    #[derive(Clone)]
    pub struct AudioHandle(Sender<Cmd>);

    #[implement(IMMNotificationClient)]
    struct DeviceNotify(Sender<Cmd>);

    impl IMMNotificationClient_Impl for DeviceNotify_Impl {
        fn OnDeviceStateChanged(&self, _: &PCWSTR, _: DEVICE_STATE) -> WinResult<()> {
            let _ = self.0.send(Cmd::Refresh);
            Ok(())
        }
        fn OnDeviceAdded(&self, _: &PCWSTR) -> WinResult<()> {
            let _ = self.0.send(Cmd::Refresh);
            Ok(())
        }
        fn OnDeviceRemoved(&self, _: &PCWSTR) -> WinResult<()> {
            let _ = self.0.send(Cmd::Refresh);
            Ok(())
        }
        fn OnDefaultDeviceChanged(&self, _: EDataFlow, _: ERole, _: &PCWSTR) -> WinResult<()> {
            let _ = self.0.send(Cmd::Refresh);
            Ok(())
        }
        fn OnPropertyValueChanged(&self, _: &PCWSTR, _: &PROPERTYKEY) -> WinResult<()> {
            Ok(())
        }
    }

    #[implement(IAudioEndpointVolumeCallback)]
    struct VolumeNotify(Sender<Cmd>);

    impl IAudioEndpointVolumeCallback_Impl for VolumeNotify_Impl {
        fn OnNotify(&self, _: *mut AUDIO_VOLUME_NOTIFICATION_DATA) -> WinResult<()> {
            let _ = self.0.send(Cmd::Refresh);
            Ok(())
        }
    }

    fn read_prop_string(device: &IMMDevice, key: &PROPERTYKEY) -> String {
        unsafe {
            let Ok(store) = device.OpenPropertyStore(STGM_READ) else {
                return String::new();
            };
            let Ok(val) = store.GetValue(key) else {
                return String::new();
            };
            let Ok(pwstr) = PropVariantToStringAlloc(&val) else {
                return String::new();
            };
            let s = pwstr.to_string().unwrap_or_default();
            CoTaskMemFree(Some(pwstr.0 as *const _));
            s
        }
    }

    fn read_form_factor(device: &IMMDevice) -> u32 {
        unsafe {
            let Ok(store) = device.OpenPropertyStore(STGM_READ) else {
                return 0;
            };
            let Ok(val) = store.GetValue(&PKEY_AudioEndpoint_FormFactor) else {
                return 0;
            };
            val.Anonymous.Anonymous.Anonymous.ulVal
        }
    }

    fn device_id(device: &IMMDevice) -> String {
        unsafe {
            let Ok(pwstr): WinResult<PWSTR> = device.GetId() else {
                return String::new();
            };
            let s = pwstr.to_string().unwrap_or_default();
            CoTaskMemFree(Some(pwstr.0 as *const _));
            s
        }
    }

    fn snapshot(enumerator: &IMMDeviceEnumerator) -> (SoundState, Option<IAudioEndpointVolume>) {
        let mut devices = Vec::new();
        if let Ok(list) = unsafe { enumerator.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE) }
            && let Ok(count) = unsafe { list.GetCount() }
        {
            for i in 0..count {
                if let Ok(dev) = unsafe { list.Item(i) } {
                    let id = device_id(&dev);
                    let name = read_prop_string(&dev, &PKEY_Device_FriendlyName);
                    let detail = read_prop_string(&dev, &PKEY_DeviceInterface_FriendlyName);
                    let ff = read_form_factor(&dev);
                    if !id.is_empty() {
                        devices.push(AudioDevice {
                            id,
                            name,
                            detail,
                            kind: kind(ff).to_string(),
                        });
                    }
                }
            }
        }
        let mut current = String::new();
        let mut volume = 0.0;
        let mut muted = false;
        let mut ep_vol = None;
        if let Ok(def) = unsafe { enumerator.GetDefaultAudioEndpoint(eRender, eConsole) } {
            current = device_id(&def);
            if let Ok(vol) = unsafe { def.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) } {
                volume = unsafe { vol.GetMasterVolumeLevelScalar() }.unwrap_or(0.0);
                muted = unsafe { vol.GetMute() }.map(|b| b.as_bool()).unwrap_or(false);
                ep_vol = Some(vol);
            }
        }
        (
            SoundState {
                devices,
                current,
                volume,
                muted,
            },
            ep_vol,
        )
    }

    fn switch_output(id: &str) -> Result<(), String> {
        let wide = crate::wide(id);
        unsafe {
            let policy: IPolicyConfig =
                CoCreateInstance(&CLSID_POLICY_CONFIG, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
            for role in [eConsole, eMultimedia, eCommunications] {
                let hr = policy.set_default_endpoint(PCWSTR(wide.as_ptr()), role);
                if hr.is_err() {
                    return Err(format!("SetDefaultEndpoint failed: {hr:?}"));
                }
            }
        }
        Ok(())
    }

    pub fn init(app: &App) -> AudioHandle {
        let (tx, rx) = mpsc::channel::<Cmd>();
        let handle_tx = tx.clone();
        let app_handle: AppHandle = app.handle().clone();
        std::thread::spawn(move || {
            let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
            let Ok(enumerator): WinResult<IMMDeviceEnumerator> =
                (unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL) })
            else {
                return;
            };
            let dev_cb: IMMNotificationClient = DeviceNotify(tx.clone()).into();
            let _ = unsafe { enumerator.RegisterEndpointNotificationCallback(&dev_cb) };
            let vol_cb: IAudioEndpointVolumeCallback = VolumeNotify(tx.clone()).into();

            let (mut state, mut active_vol) = snapshot(&enumerator);
            super::record_audio_state(state.volume, false);
            if let Some(ref v) = active_vol {
                let _ = unsafe { v.RegisterControlChangeNotify(&vol_cb) };
            }
            let _ = app_handle.emit("sound", &state);

            while let Ok(cmd) = rx.recv() {
                match cmd {
                    Cmd::State(reply) => {
                        let _ = reply.send(state.clone());
                    }
                    Cmd::SetOutput(id, reply) => {
                        let res = switch_output(&id);
                        let _ = reply.send(res);
                        let _ = tx.send(Cmd::Refresh);
                    }
                    Cmd::SetVolume(v, reply) => {
                        let res = if let Some(ref vol) = active_vol {
                            unsafe { vol.SetMasterVolumeLevelScalar(v.clamp(0.0, 1.0), std::ptr::null()) }
                                .map_err(|e| e.to_string())
                        } else {
                            Err("no active audio endpoint".into())
                        };
                        let _ = reply.send(res);
                    }
                    Cmd::SetMute(on, reply) => {
                        let res = if let Some(ref vol) = active_vol {
                            unsafe { vol.SetMute(on, std::ptr::null()) }.map_err(|e| e.to_string())
                        } else {
                            Err("no active audio endpoint".into())
                        };
                        let _ = reply.send(res);
                    }
                    Cmd::Refresh => {
                        if let Some(ref prev) = active_vol {
                            let _ = unsafe { prev.UnregisterControlChangeNotify(&vol_cb) };
                        }
                        let prev_current = state.current.clone();
                        let (next_state, next_vol) = snapshot(&enumerator);
                        let changed = next_state.current != prev_current;
                        super::record_audio_state(next_state.volume, changed);
                        state = next_state;
                        active_vol = next_vol;
                        if let Some(ref v) = active_vol {
                            let _ = unsafe { v.RegisterControlChangeNotify(&vol_cb) };
                        }
                        let _ = app_handle.emit("sound", &state);
                    }
                }
            }
        });
        AudioHandle(handle_tx)
    }

    pub fn state(handle: &AudioHandle) -> SoundState {
        let (tx, rx) = mpsc::channel();
        let _ = handle.0.send(Cmd::State(tx));
        rx.recv().unwrap_or_default()
    }

    pub fn set_output(handle: &AudioHandle, id: String) -> Result<(), String> {
        let (tx, rx) = mpsc::channel();
        let _ = handle.0.send(Cmd::SetOutput(id, tx));
        rx.recv().unwrap_or_else(|_| Err("audio thread unavailable".into()))
    }

    pub fn set_volume(handle: &AudioHandle, v: f32) -> Result<(), String> {
        let (tx, rx) = mpsc::channel();
        let _ = handle.0.send(Cmd::SetVolume(v, tx));
        rx.recv().unwrap_or_else(|_| Err("audio thread unavailable".into()))
    }

    pub fn set_mute(handle: &AudioHandle, on: bool) -> Result<(), String> {
        let (tx, rx) = mpsc::channel();
        let _ = handle.0.send(Cmd::SetMute(on, tx));
        rx.recv().unwrap_or_else(|_| Err("audio thread unavailable".into()))
    }
}

#[cfg(not(windows))]
mod imp {
    use super::SoundState;
    use tauri::App;

    #[derive(Clone)]
    pub struct AudioHandle;

    pub fn init(_app: &App) -> AudioHandle {
        AudioHandle
    }

    pub fn state(_handle: &AudioHandle) -> SoundState {
        SoundState::default()
    }

    pub fn set_output(_handle: &AudioHandle, _id: String) -> Result<(), String> {
        Ok(())
    }

    pub fn set_volume(_handle: &AudioHandle, _v: f32) -> Result<(), String> {
        Ok(())
    }

    pub fn set_mute(_handle: &AudioHandle, _on: bool) -> Result<(), String> {
        Ok(())
    }
}

pub use imp::AudioHandle;

pub fn init(app: &App) -> AudioHandle {
    imp::init(app)
}

#[tauri::command]
pub async fn sound_state(handle: State<'_, AudioHandle>) -> Result<SoundState, String> {
    let handle = handle.inner().clone();
    Ok(tauri::async_runtime::spawn_blocking(move || imp::state(&handle))
        .await
        .unwrap_or_default())
}

#[tauri::command]
pub async fn set_output(id: String, handle: State<'_, AudioHandle>) -> Result<(), String> {
    let handle = handle.inner().clone();
    tauri::async_runtime::spawn_blocking(move || imp::set_output(&handle, id))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn set_volume(v: f32, handle: State<'_, AudioHandle>) -> Result<(), String> {
    let handle = handle.inner().clone();
    tauri::async_runtime::spawn_blocking(move || imp::set_volume(&handle, v))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn set_mute(on: bool, handle: State<'_, AudioHandle>) -> Result<(), String> {
    let handle = handle.inner().clone();
    tauri::async_runtime::spawn_blocking(move || imp::set_mute(&handle, on))
        .await
        .map_err(|e| e.to_string())?
}
