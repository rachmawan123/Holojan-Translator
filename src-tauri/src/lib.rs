use tauri::AppHandle;

#[tauri::command]
fn get_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[cfg(target_os = "windows")]
mod windows_capture_backend {
    use std::{
        ffi::c_void,
        io,
        sync::{
            atomic::{AtomicBool, Ordering},
            Arc, Mutex,
        },
        thread,
        time::{Duration, Instant, SystemTime, UNIX_EPOCH},
    };

    use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
    use image::{
        codecs::jpeg::JpegEncoder, imageops::FilterType, DynamicImage, ImageBuffer, Rgba,
        RgbaImage,
    };
    use serde::Serialize;
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State};
    use windows::Win32::{
        Foundation::HWND,
        System::Threading::GetCurrentProcessId,
        UI::{
            HiDpi::GetDpiForWindow,
            WindowsAndMessaging::{
                GetForegroundWindow, GetWindowLongPtrW, IsIconic, IsWindow, IsWindowVisible,
                SetLayeredWindowAttributes, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE,
                LWA_COLORKEY, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
                SWP_NOZORDER, WS_EX_LAYERED, WS_EX_NOACTIVATE,
            },
        },
    };
    use windows_capture::{
        capture::{CaptureControl, Context, GraphicsCaptureApiHandler},
        frame::Frame,
        graphics_capture_api::InternalCaptureControl,
        settings::{
            ColorFormat, CursorCaptureSettings, DirtyRegionSettings, DrawBorderSettings,
            MinimumUpdateIntervalSettings, SecondaryWindowSettings, Settings,
        },
        window::Window,
    };

    type CaptureError = Box<dyn std::error::Error + Send + Sync>;
    type PreviewCaptureControl = CaptureControl<PreviewCapture, CaptureError>;

    #[derive(Clone)]
    struct CaptureTarget {
        hwnd: usize,
        title: String,
    }

    #[derive(Clone)]
    pub struct CaptureState {
        target: Arc<Mutex<Option<CaptureTarget>>>,
        control: Arc<Mutex<Option<PreviewCaptureControl>>>,
        active: Arc<AtomicBool>,
    }

    impl Default for CaptureState {
        fn default() -> Self {
            Self {
                target: Arc::new(Mutex::new(None)),
                control: Arc::new(Mutex::new(None)),
                active: Arc::new(AtomicBool::new(false)),
            }
        }
    }

    #[derive(Clone, Serialize)]
    #[serde(rename_all = "camelCase")]
    pub struct CaptureWindowOption {
        hwnd: String,
        title: String,
        width: i32,
        height: i32,
        process_id: u32,
    }

    #[derive(Clone, Serialize)]
    #[serde(rename_all = "camelCase")]
    struct CaptureStatusEvent {
        status: String,
        message: String,
        target_title: Option<String>,
    }

    #[derive(Clone, Serialize)]
    #[serde(rename_all = "camelCase")]
    struct CaptureFrameEvent {
        jpeg_base64: String,
        width: u32,
        height: u32,
        preview_width: u32,
        preview_height: u32,
        captured_at_ms: u64,
    }

    #[derive(Clone, Serialize)]
    #[serde(rename_all = "camelCase")]
    struct CaptureGeometryEvent {
        x: i32,
        y: i32,
        width: u32,
        height: u32,
        dpi: u32,
        dpi_scale: f64,
    }

    #[derive(Clone)]
    struct CaptureFlags {
        app: AppHandle,
        active: Arc<AtomicBool>,
    }

    struct PreviewCapture {
        app: AppHandle,
        active: Arc<AtomicBool>,
        last_preview: Instant,
    }

    impl GraphicsCaptureApiHandler for PreviewCapture {
        type Flags = CaptureFlags;
        type Error = CaptureError;

        fn new(context: Context<Self::Flags>) -> Result<Self, Self::Error> {
            Ok(Self {
                app: context.flags.app,
                active: context.flags.active,
                last_preview: Instant::now() - Duration::from_secs(1),
            })
        }

        fn on_frame_arrived(
            &mut self,
            frame: &mut Frame<'_>,
            _capture_control: InternalCaptureControl,
        ) -> Result<(), Self::Error> {
            if !self.active.load(Ordering::Relaxed)
                || self.last_preview.elapsed() < Duration::from_millis(333)
            {
                return Ok(());
            }
            self.last_preview = Instant::now();

            let width = frame.width();
            let height = frame.height();
            if width == 0 || height == 0 {
                return Ok(());
            }

            let mut scratch = Vec::new();
            let mut frame_buffer = frame.buffer()?;
            let pixels = frame_buffer.as_nopadding_buffer(&mut scratch).to_vec();
            let rgba: RgbaImage =
                ImageBuffer::<Rgba<u8>, Vec<u8>>::from_raw(width, height, pixels).ok_or_else(
                    || io::Error::new(io::ErrorKind::InvalidData, "Captured frame buffer dimensions were invalid"),
                )?;

            let longest_edge = width.max(height);
            let scale = (960.0_f32 / longest_edge as f32).min(1.0);
            let preview_width = ((width as f32 * scale).round() as u32).max(1);
            let preview_height = ((height as f32 * scale).round() as u32).max(1);
            let preview_rgba = if scale < 1.0 {
                image::imageops::resize(&rgba, preview_width, preview_height, FilterType::Triangle)
            } else {
                rgba
            };
            let preview_rgb = DynamicImage::ImageRgba8(preview_rgba).to_rgb8();
            let mut jpeg = Vec::new();
            JpegEncoder::new_with_quality(&mut jpeg, 72)
                .encode_image(&DynamicImage::ImageRgb8(preview_rgb))?;

            let captured_at_ms = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis() as u64;

            self.app.emit(
                "capture-frame",
                CaptureFrameEvent {
                    jpeg_base64: BASE64.encode(jpeg),
                    width,
                    height,
                    preview_width,
                    preview_height,
                    captured_at_ms,
                },
            )?;
            Ok(())
        }

        fn on_closed(&mut self) -> Result<(), Self::Error> {
            self.active.store(false, Ordering::SeqCst);
            let _ = self.app.emit("capture-session-ended", ());
            Ok(())
        }
    }

    fn emit_status(app: &AppHandle, status: &str, message: String, title: Option<String>) {
        let _ = app.emit(
            "capture-status",
            CaptureStatusEvent {
                status: status.to_string(),
                message,
                target_title: title,
            },
        );
    }

    fn hide_overlay(app: &AppHandle) {
        if let Some(overlay) = app.get_webview_window("overlay") {
            let _ = overlay.hide();
        }
    }

    // Windows decides where mouse messages go for a layered window from its
    // transparency mask. The magenta page background is the color key:
    // those pixels reveal HoloJan and pass clicks through, while the opaque
    // calibration patch remains hit-testable. Intentionally do NOT set
    // WS_EX_TRANSPARENT; that would make the patch itself click-through.
    fn configure_overlay_hit_testing(app: &AppHandle) -> Result<(), String> {
        let overlay = app
            .get_webview_window("overlay")
            .ok_or_else(|| "The calibration overlay window was not created".to_string())?;

        let handle = overlay
            .window_handle()
            .map_err(|error| format!("Could not get overlay HWND: {error}"))?;
        let RawWindowHandle::Win32(win32_handle) = handle.as_raw() else {
            return Err("The calibration overlay requires a Win32 window handle".to_string());
        };
        let hwnd = HWND(win32_handle.hwnd.get() as *mut c_void);

        unsafe {
            let current_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let layered_style =
                current_style | WS_EX_LAYERED.0 as isize | WS_EX_NOACTIVATE.0 as isize;
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, layered_style);

            SetWindowPos(
                hwnd,
                None,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
            )
            .map_err(|error| format!("Could not apply layered overlay style: {error}"))?;

            // COLORREF is 0x00BBGGRR, so this value is RGB magenta (#FF00FF).
            SetLayeredWindowAttributes(
                hwnd,
                windows::Win32::Foundation::COLORREF(0x00FF00FF),
                255,
                LWA_COLORKEY,
            )
            .map_err(|error| format!("Could not enable overlay color-key hit testing: {error}"))?;
        }

        Ok(())
    }

    fn stop_capture_session(state: &CaptureState) {
        state.active.store(false, Ordering::SeqCst);
        let control = state.control.lock().ok().and_then(|mut slot| slot.take());
        if let Some(control) = control {
            let _ = control.stop();
        }
    }

    #[tauri::command]
    pub fn list_capture_windows() -> Result<Vec<CaptureWindowOption>, String> {
        let windows = Window::enumerate().map_err(|error| error.to_string())?;
        let mut results = Vec::new();
        // Never offer this controller or its own overlay as a capture target.
        let own_process_id = unsafe { GetCurrentProcessId() };
        for window in windows {
            let title = match window.title() {
                Ok(title) if !title.trim().is_empty() => title,
                _ => continue,
            };
            let rect = match window.rect() {
                Ok(rect) => rect,
                Err(_) => continue,
            };
            let process_id = match window.process_id() {
                Ok(id) => id,
                Err(_) => continue,
            };
            if process_id == own_process_id {
                continue;
            }
            let hwnd = window.as_raw_hwnd() as usize;
            results.push(CaptureWindowOption {
                hwnd: format!("{hwnd:x}"),
                title,
                width: rect.right - rect.left,
                height: rect.bottom - rect.top,
                process_id,
            });
        }
        results.sort_by(|a, b| a.title.to_lowercase().cmp(&b.title.to_lowercase()));
        Ok(results)
    }

    #[tauri::command]
    pub fn select_capture_window(
        hwnd: String,
        app: AppHandle,
        state: State<'_, CaptureState>,
    ) -> Result<CaptureWindowOption, String> {
        stop_capture_session(&state);
        hide_overlay(&app);

        let raw_handle = usize::from_str_radix(hwnd.trim_start_matches("0x"), 16)
            .map_err(|_| "The selected window handle is invalid".to_string())?;
        let window = Window::from_raw_hwnd(raw_handle as *mut c_void);
        if !window.is_valid() {
            return Err("That window is no longer available. Refresh the list and try again.".to_string());
        }

        let title = window.title().map_err(|error| error.to_string())?;
        let rect = window.rect().map_err(|error| error.to_string())?;
        let process_id = window.process_id().map_err(|error| error.to_string())?;
        *state.target.lock().map_err(|_| "Capture target state is unavailable".to_string())? =
            Some(CaptureTarget { hwnd: raw_handle, title: title.clone() });

        emit_status(&app, "selected", format!("Selected: {title} · press Start Capture"), Some(title.clone()));
        Ok(CaptureWindowOption {
            hwnd: format!("{raw_handle:x}"),
            title,
            width: rect.right - rect.left,
            height: rect.bottom - rect.top,
            process_id,
        })
    }

    #[tauri::command]
    pub fn start_capture(app: AppHandle, state: State<'_, CaptureState>) -> Result<(), String> {
        stop_capture_session(&state);
        let target = state
            .target
            .lock()
            .map_err(|_| "Capture target state is unavailable".to_string())?
            .clone()
            .ok_or_else(|| "Select a game window before starting capture".to_string())?;

        let window = Window::from_raw_hwnd(target.hwnd as *mut c_void);
        if !window.is_valid() {
            return Err("The selected game window is no longer available. Refresh and select it again.".to_string());
        }

        let settings = Settings::new(
            window,
            CursorCaptureSettings::WithoutCursor,
            DrawBorderSettings::WithoutBorder,
            SecondaryWindowSettings::Exclude,
            MinimumUpdateIntervalSettings::Custom(Duration::from_millis(333)),
            DirtyRegionSettings::Default,
            ColorFormat::Rgba8,
            CaptureFlags { app: app.clone(), active: state.active.clone() },
        );
        // Mark the session active before the capture thread starts so its
        // first frame is not discarded if Windows delivers it immediately.
        state.active.store(true, Ordering::SeqCst);
        let control = match PreviewCapture::start_free_threaded(settings) {
            Ok(control) => control,
            Err(error) => {
                state.active.store(false, Ordering::SeqCst);
                return Err(format!("Windows Graphics Capture could not start: {error}"));
            }
        };

        *state.control.lock().map_err(|_| "Capture control state is unavailable".to_string())? =
            Some(control);
        emit_status(
            &app,
            "capturing",
            format!("Capturing {} · switch to the game to show the overlay", target.title),
            Some(target.title),
        );
        Ok(())
    }

    #[tauri::command]
    pub fn stop_capture(app: AppHandle, state: State<'_, CaptureState>) -> Result<(), String> {
        stop_capture_session(&state);
        hide_overlay(&app);
        let title = state.target.lock().ok()
            .and_then(|target| target.as_ref().map(|target| target.title.clone()));
        emit_status(
            &app,
            "stopped",
            title.as_ref()
                .map(|title| format!("Selected: {title} · capture stopped"))
                .unwrap_or_else(|| "No game selected · capture stopped".to_string()),
            title,
        );
        Ok(())
    }

    fn spawn_window_tracker(app: AppHandle, state: CaptureState) {
        thread::spawn(move || {
            let mut overlay_visible = false;
            let mut previous_geometry: Option<(i32, i32, u32, u32, u32)> = None;
            let mut previous_status = String::new();

            loop {
                thread::sleep(Duration::from_millis(90));
                if app.get_webview_window("main").is_none() {
                    stop_capture_session(&state);
                    break;
                }
                if !state.active.load(Ordering::SeqCst) {
                    if overlay_visible {
                        hide_overlay(&app);
                        overlay_visible = false;
                    }
                    previous_geometry = None;
                    previous_status.clear();
                    continue;
                }

                let target = state.target.lock().ok().and_then(|slot| slot.clone());
                let Some(target) = target else {
                    stop_capture_session(&state);
                    hide_overlay(&app);
                    overlay_visible = false;
                    continue;
                };

                let hwnd = HWND(target.hwnd as *mut c_void);
                if !unsafe { IsWindow(hwnd).as_bool() } {
                    stop_capture_session(&state);
                    if let Ok(mut slot) = state.target.lock() {
                        *slot = None;
                    }
                    hide_overlay(&app);
                    overlay_visible = false;
                    previous_geometry = None;
                    emit_status(&app, "closed", "The selected game window was closed".to_string(), None);
                    continue;
                }

                let minimized = unsafe { IsIconic(hwnd).as_bool() };
                let visible = unsafe { IsWindowVisible(hwnd).as_bool() };
                if minimized || !visible {
                    if overlay_visible {
                        hide_overlay(&app);
                    }
                    overlay_visible = false;
                    previous_geometry = None;
                    if previous_status != "minimized" {
                        emit_status(&app, "minimized", "Game minimized or hidden · overlay paused".to_string(), Some(target.title.clone()));
                        previous_status = "minimized".to_string();
                    }
                    continue;
                }

                let foreground = unsafe { GetForegroundWindow() };
                if foreground.0 != hwnd.0 {
                    if overlay_visible {
                        hide_overlay(&app);
                    }
                    overlay_visible = false;
                    previous_geometry = None;
                    if previous_status != "background" {
                        emit_status(&app, "background", "Capture is running · bring the game to the front to show the overlay".to_string(), Some(target.title.clone()));
                        previous_status = "background".to_string();
                    }
                    continue;
                }

                let window = Window::from_raw_hwnd(target.hwnd as *mut c_void);
                let rect = match window.rect() {
                    Ok(rect) => rect,
                    Err(_) => continue,
                };
                let width = (rect.right - rect.left).max(0) as u32;
                let height = (rect.bottom - rect.top).max(0) as u32;
                if width == 0 || height == 0 {
                    continue;
                }
                let dpi = unsafe { GetDpiForWindow(hwnd) };
                let dpi = if dpi == 0 { 96 } else { dpi };
                let geometry_key = (rect.left, rect.top, width, height, dpi);

                if previous_geometry != Some(geometry_key) {
                    if let Some(overlay) = app.get_webview_window("overlay") {
                        let position = PhysicalPosition::new(rect.left, rect.top);
                        let size = PhysicalSize::new(width, height);
                        if overlay.set_position(position).is_ok() && overlay.set_size(size).is_ok() {
                            let _ = app.emit(
                                "capture-target-geometry",
                                CaptureGeometryEvent {
                                    x: rect.left, y: rect.top, width, height, dpi,
                                    dpi_scale: dpi as f64 / 96.0,
                                },
                            );
                            previous_geometry = Some(geometry_key);
                        }
                    }
                }

                if !overlay_visible {
                    if let Some(overlay) = app.get_webview_window("overlay") {
                        if overlay.show().is_ok() {
                            overlay_visible = true;
                        }
                    }
                }
                if previous_status != "capturing" {
                    emit_status(&app, "capturing", format!("Capturing {} · overlay aligned", target.title), Some(target.title.clone()));
                    previous_status = "capturing".to_string();
                }
            }
        });
    }

    pub fn install(app: &mut tauri::App) -> Result<(), String> {
        let state = CaptureState::default();
        app.manage(state.clone());
        configure_overlay_hit_testing(app.handle())?;
        spawn_window_tracker(app.handle().clone(), state);
        Ok(())
    }
}

#[cfg(target_os = "windows")]
use windows_capture_backend::{
    list_capture_windows, select_capture_window, start_capture, stop_capture,
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "windows")]
    {
        tauri::Builder::default()
            .setup(|app| {
                windows_capture_backend::install(app)
                    .map_err(|error| std::io::Error::new(std::io::ErrorKind::Other, error))?;
                Ok(())
            })
            .invoke_handler(tauri::generate_handler![
                get_app_version,
                list_capture_windows,
                select_capture_window,
                start_capture,
                stop_capture
            ])
            .run(tauri::generate_context!())
            .expect("error while running HoloJan Translator");
    }

    #[cfg(not(target_os = "windows"))]
    {
        tauri::Builder::default()
            .invoke_handler(tauri::generate_handler![get_app_version])
            .run(tauri::generate_context!())
            .expect("error while running HoloJan Translator");
    }
}
