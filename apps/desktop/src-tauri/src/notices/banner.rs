//! What the banner holds, read and pressed through UI Automation. Found by class and id, never by translated text.
use windows::Win32::Foundation::HWND;
use windows::Win32::System::Com::{CLSCTX_INPROC_SERVER, CoCreateInstance};
use windows::Win32::System::Variant::VARIANT;
use windows::Win32::UI::Accessibility::{
    CUIAutomation, IUIAutomation, IUIAutomationElement, IUIAutomationElementArray, IUIAutomationInvokePattern,
    IUIAutomationValuePattern, TreeScope_Descendants, UIA_ClassNamePropertyId, UIA_InvokePatternId, UIA_PATTERN_ID,
    UIA_ValuePatternId,
};
use windows::core::{BSTR, Interface, Result};

/// One toast inside the banner window.
pub struct View {
    el: IUIAutomationElement,
    pub title: String,
    pub body: String,
    pub hold: bool,
    pub buttons: Vec<(String, IUIAutomationElement)>,
    /// The reply box and its placeholder.
    pub edit: Option<(String, IUIAutomationElement)>,
    send: Option<IUIAutomationElement>,
    dismiss: Option<IUIAutomationElement>,
}

fn pattern<T: Interface>(el: &IUIAutomationElement, id: UIA_PATTERN_ID) -> Result<T> {
    unsafe { el.GetCurrentPatternAs(id) }
}

fn invoke(el: &IUIAutomationElement) -> Result<()> {
    unsafe { pattern::<IUIAutomationInvokePattern>(el, UIA_InvokePatternId)?.Invoke() }
}

impl View {
    pub fn open(&self) -> Result<()> {
        invoke(&self.el)
    }

    pub fn press(&self, button: usize) -> Result<()> {
        self.buttons
            .get(button)
            .map_or_else(|| Err(windows::core::Error::from_thread()), |(_, el)| invoke(el))
    }

    /// Windows keeps a banner up for as long as its reply box holds text.
    pub fn write(&self, text: &str) -> Result<()> {
        let Some((_, edit)) = &self.edit else {
            return Err(windows::core::Error::from_thread());
        };
        unsafe { pattern::<IUIAutomationValuePattern>(edit, UIA_ValuePatternId)?.SetValue(&BSTR::from(text)) }
    }

    pub fn reply(&self, text: &str) -> Result<()> {
        self.write(text)?;
        self.send
            .as_ref()
            .map_or_else(|| Err(windows::core::Error::from_thread()), invoke)
    }

    /// Moves it to the notification centre.
    pub fn dismiss(&self) -> Result<()> {
        self.dismiss
            .as_ref()
            .map_or_else(|| Err(windows::core::Error::from_thread()), invoke)
    }
}

pub struct Reader(IUIAutomation);

fn each(found: &IUIAutomationElementArray) -> impl Iterator<Item = IUIAutomationElement> {
    let len = unsafe { found.Length() }.unwrap_or(0);
    (0..len).filter_map(move |i| unsafe { found.GetElement(i) }.ok())
}

impl Reader {
    pub fn new() -> Result<Self> {
        Ok(Self(unsafe {
            CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER)
        }?))
    }

    /// Newest first; empty when the window holds no toast.
    pub fn views(&self, hwnd: HWND) -> Vec<View> {
        let found = (|| unsafe {
            let class = VARIANT::from(BSTR::from("FlexibleToastView"));
            let is_view = self.0.CreatePropertyCondition(UIA_ClassNamePropertyId, &class)?;
            self.0.ElementFromHandle(hwnd)?.FindAll(TreeScope_Descendants, &is_view)
        })();
        found.map_or_else(
            |_| Vec::new(),
            |all| each(&all).filter_map(|el| self.view(el).ok()).collect(),
        )
    }

    fn view(&self, el: IUIAutomationElement) -> Result<View> {
        let parts = unsafe { el.FindAll(TreeScope_Descendants, &self.0.CreateTrueCondition()?) }?;
        let hold = unsafe { el.CurrentAutomationId() }? == "PriorityToastView";
        let mut view = View {
            el,
            title: String::new(),
            body: String::new(),
            hold,
            buttons: Vec::new(),
            edit: None,
            send: None,
            dismiss: None,
        };
        each(&parts).for_each(|part| view.take(part));
        Ok(view)
    }
}

impl View {
    fn take(&mut self, part: IUIAutomationElement) {
        let id = unsafe { part.CurrentAutomationId() }.unwrap_or_default().to_string();
        let name = unsafe { part.CurrentName() }.unwrap_or_default().to_string();
        match id.as_str() {
            "Title" => self.title = name,
            "MessageText" if self.body.is_empty() => self.body = name,
            "VerbButton" => self.buttons.push((name, part)),
            "Edit" => self.edit = Some((name, part)),
            "BuddyButton" => self.send = Some(part),
            "DismissButton" => self.dismiss = Some(part),
            _ => {}
        }
    }
}
