# Phase 1 — Capture + Overlay Proof

**Status:** Active validation milestone — implementation is present in code; synthetic fixture and real HoloJan runtime proof are still required  
**Product:** HoloJan Translator (Windows PC)  
**Purpose:** Prove the native window-capture and transparent-overlay foundation before implementing OCR or translation.

## 1. Why this milestone comes first

The product's defining behavior is a translation layer drawn directly over Japanese text inside HoloJan. OCR and translation will be useless if the app cannot reliably capture the selected game window and paint a separate overlay at exactly the same screen position without blocking gameplay.

The current repository has a Tauri desktop shell, local Mahjong glossary, selected-HWND Windows Graphics Capture implementation, separate transparent overlay and a draggable calibration patch. These implementations have not yet been proven in a real Windows session. A built-in synthetic fixture is being added so basic capture/overlay behavior can be checked before requiring the HoloJan client.

## 2. Scope

### Implemented in code; validation still required

1. A Windows target-window picker that enumerates external top-level windows and lets the user select HoloJan explicitly; the built-in fixture is the only same-process test window intentionally exposed.
2. Native Windows Graphics Capture of the selected HWND only. Do not fall back to desktop capture.
3. A live diagnostic preview showing captured frames from the selected target and their source dimensions. The preview must be downscaled and rate-limited.
4. A separate transparent, borderless, always-on-top overlay aligned to the selected window's screen bounds.
5. A draggable manual calibration patch that can be placed over a visible Japanese word. Hovering it must reveal a test tooltip that clearly says OCR/translation is not connected.
6. Selective click-through: track the global pointer position against a patch hitbox in overlay-local physical pixels. Use Tauri's native `set_ignore_cursor_events(true)` while the pointer is outside the patch, then set it to `false` only while the pointer is inside the patch or actively dragging. This keeps the empty overlay click-through without disabling patch hover.
7. Tracking for movement, resize, maximize/restore and DPI changes. The overlay must hide when the game is minimized, hidden, closed or no longer the foreground app, and return when HoloJan is foreground again.
8. A safe stop/target-change path that hides the overlay and stops/releases the capture session.
9. A synthetic fixture window with visible Japanese sample strings and an underlying click-counter button, allowing capture and click-through checks without the game.

### Explicitly out of scope

- Japanese OCR and automatic text detection.
- Automatic Mahjong glossary matching from captured frames.
- General Japanese-to-English translation.
- Automatic translation placement based on OCR bounding boxes.
- Visual tile recognition or beginner tile labels.
- Packaging large OCR or translation models.

The manual calibration patch is a test instrument, not a fake claim of live translation.

## 3. Intended architecture

### Controller window

The existing Tauri main window remains the controller. It should allow the user to:

- Select either the actual HoloJan window or the clearly marked synthetic test fixture.
- Start and stop capture.
- Show capture state and selected-window identity.
- Open the diagnostic frame preview.
- Enable or hide the calibration overlay.
- Adjust the calibration patch position/size for testing.

Do not turn the controller into a large translation dashboard. During actual play it should be safe to minimize.

### Native capture subsystem

Rust owns target tracking, capture lifecycle, frame delivery and coordinate metadata. Capture only the user-selected HoloJan window. Do not silently switch to whole-desktop capture.

Each frame should retain enough metadata to relate its pixels to the target window:

- target window identity and visibility state
- source client-area dimensions
- captured frame dimensions
- display/DPI scale
- capture timestamp
- any crop/downscale transform

Keep the newest frame only. Discard stale work; never build an unbounded frame queue.

### Transparent overlay window

Use a separate native transparent, borderless, always-on-top overlay aligned to the selected game's client area. It should:

- Track the game window's screen position and dimensions.
- Recompute bounds when the game moves, resizes, maximizes or the display scaling changes.
- Hide or pause when the target is minimized, hidden or closed.
- Render no opaque background outside the calibration patch.
- Keep the overlay visually transparent everywhere outside the calibration patch and its tooltip.
- Poll the physical cursor position and compare it against the patch's reported physical-pixel hitbox. Enable pointer input only while the cursor is inside the patch or a drag is in progress; otherwise use Tauri's native ignore-cursor-events API.
- Update the hitbox whenever the patch moves or the overlay resizes/DPI changes. Change the native cursor-ignore state only when the hit-test result changes, not on every poll.

Do not assume that a transparent-looking webview automatically provides correct click-through behavior. Verify it with actual clicks on HoloJan controls underneath the overlay.

## 4. Coordinate contract

The capture subsystem and overlay must use explicit coordinate spaces:

1. **Captured-frame coordinates:** pixel positions inside the captured image.
2. **Target-client coordinates:** positions relative to HoloJan's client area.
3. **Desktop screen coordinates:** physical screen pixels used to position the overlay window.
4. **Overlay-local coordinates:** positions inside the overlay surface.

The implementation must account for any downscaling/cropping transform and Windows display DPI. Do not mix CSS logical pixels, physical pixels and captured-frame pixels without an explicit conversion.

For this milestone, the manual calibration patch can be positioned directly in target-client coordinates. The patch should remain over the same visible word when the window moves or resizes. Record the source and overlay rectangles so an alignment error can be measured and reproduced.

## 5. Proof procedure

Run the built-in synthetic fixture first, then repeat the checks using a current HoloJan PC match or another stable HoloJan screen containing visible text.

| Step | Action | Pass condition |
|---|---|---|
| 1 | Open the diagnostic test window and select `[TEST FIXTURE]` | The fixture is listed separately from real game windows |
| 2 | Start capture | The preview contains the synthetic fixture only and reports dimensions |
| 3 | Bring the fixture to the foreground | The overlay appears above the fixture and hides when another app is foreground |
| 4 | Drag the calibration patch over a Japanese sample label | The patch remains aligned over the selected sample text |
| 5 | Hover the patch | Its test tooltip appears and patch input works |
| 6 | Click the fixture's bottom click-test button outside the patch | The click counter increases, proving empty overlay space is click-through |
| 7 | Move and resize the fixture | The overlay tracks it without visible position/scale drift |
| 8 | Minimize and restore the fixture | The overlay hides and returns at the correct bounds |
| 9 | Stop capture and close the fixture | The overlay disappears and capture resources are released |
| 10 | Repeat on HoloJan at the user's active Windows display scaling | Verify the same target, alignment, transparency and click-through behavior on the real client |

The controller must not leave the overlay above another foreground application. Test windowed and borderless modes first. Do not claim exclusive-fullscreen support until it is explicitly tested.

The first build requests a 333 ms minimum capture update interval and separately throttles preview emission. This is a diagnostic preview cap of about 3 updates per second when source frames are available, not a guaranteed frame rate or a measured OCR-processing rate.

## 6. Evidence required

The capture and overlay implementation is present in application code, including selective native cursor hit testing. The synthetic fixture is a repeatable first validation target, but it does not prove HoloJan-specific rendering compatibility. Neither a successful compile nor a passing fixture replaces the final check against the actual HoloJan PC client and Windows display setup. Record:

- A diagnostic screenshot showing the selected HoloJan target and captured dimensions.
- A screenshot or short recording showing the calibration patch over a visible Japanese word.
- A short recorded click-through check showing an underlying game control still works outside the patch, plus a hover/drag check over the patch.
- Target client bounds, overlay bounds, frame dimensions and DPI scale.
- Any known limitations by game display mode.

Diagnostic export must be user-initiated. Do not upload game screenshots or captured frames automatically. The normal runtime should not retain raw frames longer than needed for processing.

## 7. Completion gate

Phase 1 is complete only after all proof-procedure checks pass on the actual HoloJan PC client. A CI build passing is necessary for code quality and packaging, but it does not prove real capture, overlay alignment, transparency or click-through behavior.

The synthetic fixture should pass before Phase 2 begins. The actual HoloJan compatibility check remains an acceptance gate before calling Phase 1 complete; OCR can be developed against the fixture in parallel only after the basic Windows capture path has been exercised.
