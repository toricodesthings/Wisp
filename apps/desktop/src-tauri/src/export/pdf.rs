use std::path::PathBuf;
use tauri::AppHandle;

pub fn render_html(body_html: &str) -> String {
    let body = body_html
        .replace(
            r#"<input type="checkbox" checked="checked">"#,
            r#"<span class="cb">☑</span>"#,
        )
        .replace(r#"<input type="checkbox" checked>"#, r#"<span class="cb">☑</span>"#)
        .replace(r#"<input type="checkbox">"#, r#"<span class="cb">☐</span>"#);
    format!(
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'" />
<style>
@page {{ margin: 0.8in; }}
body {{
    margin: 0;
    font: 400 11pt/1.6 "Segoe UI", system-ui, sans-serif;
    color: #1c1c1c;
    background: #ffffff;
}}
h1 {{ font: 600 22pt/1.2 "Segoe UI", system-ui, sans-serif; margin: 0 0 10pt; }}
h2 {{ font: 600 15pt/1.3 "Segoe UI", system-ui, sans-serif; margin: 14pt 0 6pt; }}
p {{ margin: 0 0 8pt; }}
mark {{ background: #fff0a6; color: inherit; padding: 0 2pt; border-radius: 2pt; }}
a {{ color: #1f5fbf; text-decoration: underline; }}
blockquote {{
    margin: 8pt 0;
    padding-left: 10pt;
    border-left: 2pt solid #bdbdbd;
    color: #4a4a4a;
    font-style: italic;
}}
code {{ font: 400 9.5pt/1.4 Consolas, monospace; background: #f3f3f3; padding: 1pt 3pt; border-radius: 3pt; }}
pre {{ background: #f3f3f3; padding: 8pt 10pt; border-radius: 6pt; overflow-x: auto; }}
pre code {{ background: none; padding: 0; }}
hr {{ border: 0; height: 1pt; background: #d4d4d4; margin: 12pt 0; }}
ul, ol {{ margin: 4pt 0 8pt; padding-left: 18pt; }}
ul[data-type="taskList"] {{ list-style: none; padding-left: 0; }}
li[data-type="taskItem"] {{ display: flex; align-items: baseline; gap: 6pt; margin: 2pt 0; }}
li[data-type="taskItem"] > label {{ flex: none; }}
li[data-type="taskItem"][data-checked="true"] > div {{ color: #6e6e6e; text-decoration: line-through; }}
.cb {{ font-family: "Segoe UI Symbol", "Segoe UI", sans-serif; }}
</style>
</head>
<body>{body}</body>
</html>"#
    )
}

#[cfg(windows)]
pub async fn print(app: &AppHandle, body_html: &str, paper: &str) -> Result<PathBuf, String> {
    use std::fs;
    use std::sync::{Arc, Mutex};
    use std::time::{Duration, SystemTime, UNIX_EPOCH};
    use tauri::{Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, webview::PageLoadEvent};
    use tokio::sync::oneshot;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT, ICoreWebView2_7, ICoreWebView2Environment6,
    };
    use webview2_com::PrintToPdfCompletedHandler;
    use windows_core::{HSTRING, Interface};

    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let cache_dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| format!("could not resolve cache dir: {e}"))?;
    fs::create_dir_all(&cache_dir).map_err(|e| format!("could not create cache dir: {e}"))?;

    let html_path = cache_dir.join(format!("export-{stamp}.html"));
    let pdf_path = cache_dir.join(format!("export-{stamp}.pdf"));
    fs::write(&html_path, render_html(body_html).as_bytes())
        .map_err(|e| format!("could not write export HTML: {e}"))?;

    struct Cleanup {
        html: PathBuf,
        pdf: PathBuf,
        keep_pdf: bool,
        win: Option<WebviewWindow>,
    }
    impl Drop for Cleanup {
        fn drop(&mut self) {
            if let Some(w) = self.win.take() {
                let _ = w.destroy();
            }
            let _ = fs::remove_file(&self.html);
            if !self.keep_pdf {
                let _ = fs::remove_file(&self.pdf);
            }
        }
    }

    let mut cleanup = Cleanup {
        html: html_path.clone(),
        pdf: pdf_path.clone(),
        keep_pdf: false,
        win: None,
    };

    let file_url = format!("file:///{}", html_path.to_string_lossy().replace('\\', "/"));
    let parsed_url = tauri::Url::parse(&file_url).map_err(|_| "invalid export file URL".to_string())?;

    let (load_tx, load_rx) = oneshot::channel::<()>();
    let load_tx = Arc::new(Mutex::new(Some(load_tx)));
    let label = format!("export-{stamp}");

    let win = WebviewWindowBuilder::new(app, &label, WebviewUrl::External(parsed_url))
        .visible(true)
        .focused(false)
        .focusable(false)
        .skip_taskbar(true)
        .decorations(false)
        .shadow(false)
        .position(-32000.0, -32000.0)
        .inner_size(816.0, 1056.0)
        .on_page_load(move |_w, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished)
                && let Ok(mut guard) = load_tx.lock()
                && let Some(tx) = guard.take()
            {
                let _ = tx.send(());
            }
        })
        .build()
        .map_err(|e| format!("could not open export window: {e}"))?;

    cleanup.win = Some(win.clone());

    tokio::time::timeout(Duration::from_secs(20), load_rx)
        .await
        .map_err(|_| "couldn't make the PDF".to_string())?
        .map_err(|_| "couldn't make the PDF".to_string())?;

    let (pdf_tx, pdf_rx) = oneshot::channel::<bool>();
    let pdf_tx = Arc::new(Mutex::new(Some(pdf_tx)));
    let out_path = pdf_path.clone();
    let is_letter = paper == "letter";

    win.with_webview(move |wv| {
        let res = (|| -> Result<(), ()> {
            unsafe {
                let core = wv.controller().CoreWebView2().map_err(|_| ())?;
                let core7: ICoreWebView2_7 = core.cast().map_err(|_| ())?;
                let env6: ICoreWebView2Environment6 = wv.environment().cast().map_err(|_| ())?;
                let settings = env6.CreatePrintSettings().map_err(|_| ())?;
                let _ = settings.SetOrientation(COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT);
                let (w, h) = if is_letter { (8.5, 11.0) } else { (8.27, 11.69) };
                let _ = settings.SetPageWidth(w);
                let _ = settings.SetPageHeight(h);
                let _ = settings.SetMarginTop(0.0);
                let _ = settings.SetMarginBottom(0.0);
                let _ = settings.SetMarginLeft(0.0);
                let _ = settings.SetMarginRight(0.0);
                let _ = settings.SetShouldPrintHeaderAndFooter(false);
                let _ = settings.SetShouldPrintBackgrounds(true);

                let tx_done = pdf_tx.clone();
                let handler = PrintToPdfCompletedHandler::create(Box::new(move |hr, ok| {
                    if let Ok(mut guard) = tx_done.lock()
                        && let Some(tx) = guard.take()
                    {
                        let _ = tx.send(hr.is_ok() && ok);
                    }
                    Ok(())
                }));
                let target = HSTRING::from(out_path.as_os_str());
                core7.PrintToPdf(&target, &settings, &handler).map_err(|_| ())?;
            }
            Ok(())
        })();
        if res.is_err()
            && let Ok(mut guard) = pdf_tx.lock()
            && let Some(tx) = guard.take()
        {
            let _ = tx.send(false);
        }
    })
    .map_err(|_| "couldn't make the PDF".to_string())?;

    let ok = tokio::time::timeout(Duration::from_secs(20), pdf_rx)
        .await
        .map_err(|_| "couldn't make the PDF".to_string())?
        .unwrap_or(false);

    if !ok {
        return Err("couldn't make the PDF".into());
    }
    cleanup.keep_pdf = true;
    Ok(pdf_path)
}

#[cfg(not(windows))]
pub async fn print(_app: &AppHandle, _body_html: &str, _paper: &str) -> Result<PathBuf, String> {
    Err("PDF export is Windows only".into())
}
