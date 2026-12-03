# HoloJan Translator

A Windows companion for **HoloJan (ホロじゃん)** that watches the selected game window and draws English translations **directly over the original Japanese words**, in their original screen positions, using a transparent Lens-style overlay.

The game remains visible and playable underneath. Mahjong vocabulary keeps its established Riichi Mahjong wording; other Japanese game text can use an optional online fallback. Capture and OCR remain local, and the app sends recognized text only when the player explicitly enables online translation.

> **Project status:** Early prototype. The repository has a Tauri desktop shell, a starter Mahjong glossary, a manual translation preview, Windows selected-window capture, a separate transparent overlay, and a diagnostic capture fixture in code. The fixture and real HoloJan runtime behavior still need Windows validation. Japanese OCR and automatic in-place translation are not implemented yet.

## Product target — source of truth

**The finished app is a live, in-place game translator. It is not a translation-list app.** All implementation decisions should support this target.

### What the player should see

1. The player launches HoloJan and then opens HoloJan Translator.
2. The player selects the HoloJan window once.
3. A small control window provides start/pause, target-window status and a few settings.
4. A separate transparent, always-on-top overlay follows the HoloJan window's position and size.
5. When Japanese text appears in HoloJan, the app recognizes it and paints a readable English label over that exact text area. The English should occupy the source word's position, not appear in a panel beside the game.
6. Hovering a translated label (or focusing it where keyboard access is supported) reveals the original Japanese and a concise explanation.
7. When the source text changes or disappears, the overlay updates or clears without leaving stale translations behind.

The overlay must not obscure unrelated parts of the game. Empty overlay areas should pass mouse input through to HoloJan; only small translated labels may accept hover/focus for explanations.

### Translation rules

- **Mahjong terms first:** use the local domain glossary for established terms. For example, カン becomes **KAN**, ロン becomes **RON**, and 立直 becomes **RIICHI**. Do not replace accepted table terms with literal phrases such as "Quad Call".
- **General Japanese text second:** when a string is not a protected Mahjong term, use the optional translation fallback. Hybrid mode may send only the recognized text string to a configured online provider; Local-only mode will use a packaged local model when implemented. The glossary must not be mistaken for a complete translator.
- **Names and game-specific words:** preserve identifiable player names, Hololive talent names and other proper nouns rather than translating them as ordinary prose.
- **Confidence matters:** do not cover the source when OCR or translation confidence is too low. Keep unknown text unchanged instead of inventing an answer.
- **Source remains available:** retain the exact Japanese string, OCR confidence, translation source and screen bounding box so the explanation and diagnostics can refer to the original.

### Non-negotiable product rules

- Translate **on top of the word at its original position**; do not make a separate reading list the primary experience.
- Keep the game playable: no clicks, key presses, gameplay automation, game-memory inspection, file modification or injection.
- Keep capture and OCR local. Never send screenshots or captured frames to a translation provider. Online text translation is opt-in and sends only the recognized text that needs general translation; Local-only mode sends nothing.
- Avoid flicker, jumping labels, stale results and unbounded processing queues.
- Keep the original game artwork visible except for the small background patch needed behind a translated word.
- Beginner tile labels are an optional extra: compact corner markers for tile identity, separate from text translation.

## Translation philosophy

Every glossary entry separates three things:

1. **Japanese source** — the text detected on screen.
2. **Mahjong display term** — the term shown prominently to the player.
3. **Explanation** — an optional plain-English explanation of the rule or action.

For example:

| Japanese | Display term | Explanation |
|---|---|---|
| カン | **KAN** | Declare four identical tiles |
| ロン | **RON** | Win on another player's discard |
| チー | **CHI** | Call a sequence |
| ポン | **PON** | Call a triplet |
| ツモ | **TSUMO** | Win by self-draw |
| 立直 | **RIICHI** | Declare a ready hand |
| 聴牌 | **TENPAI** | One tile away from a winning hand |
| ドラ | **DORA** | Bonus tile |

The app must display **KAN**, not replace it with "Quad Call". "Quad" may appear in the explanation, but it is not the player's primary translation.

Some Japanese interface text should be translated into ordinary English when there is no established mahjong term. Character names, player names, and HoloLive names should normally remain unchanged.

## Intended experience

The player should be able to play normally while the translator works in the background:

1. Start HoloJan.
2. Start HoloJan Translator and select the HoloJan game window.
3. Press **Start translation**. The controller window can then be minimized.
4. The transparent overlay follows the selected game's window.
5. Japanese text is detected only when needed, glossary terms are resolved locally, and ordinary text follows the selected Local-only or optional Hybrid mode before being drawn at its source bounding box.
6. Hover a translated word to see the original Japanese and an explanation.
7. Pause or hide the overlay at any time. If HoloJan is closed or minimized, the overlay hides or pauses safely.

The app is read-only. It must not click buttons, play the game, change game files, inspect game memory or automate gameplay. The separate controller is for setup and settings; it is not where the player should have to read translations.

## Technology

| Area | Choice / direction | Responsibility |
|---|---|---|
| Desktop foundation | Tauri 2 | Windows app shell, installer and native integration |
| Controller UI | HTML, CSS, TypeScript | Select target, start/pause, status and settings |
| Game overlay | Native transparent Tauri/Windows overlay window | Follow HoloJan bounds; draw translated labels above the game |
| Native processing | Rust | Window discovery/capture, scheduling, frame comparison, coordinate mapping and overlay control |
| Window capture | Windows Graphics Capture | Capture only the user-selected HoloJan window |
| Text recognition | Local Japanese OCR (engine/model to be benchmarked) | Recognize text, confidence and source bounding boxes |
| Translation | Local Mahjong glossary + provider adapter | Preserve Riichi terms; optional online fallback translates ordinary UI/dialogue text |
| Tile helper | Visual tile recognition (later milestone) | Optional rank/wind/dragon corner labels |
| Distribution | GitHub Actions | Build Windows x64 installers and attach tagged releases |

HTML/CSS/TypeScript remains suitable for the controller and overlay presentation. Rust owns native Windows capture, overlay-window positioning, scheduling and the CPU-sensitive pipeline. OCR should be benchmarked locally against real HoloJan screenshots. General translation should use a provider-neutral adapter; DeepL API is the first candidate for optional Hybrid mode, while a local model remains a separate Local-only option.

A normal browser page cannot freely inspect another Windows application. The native desktop layer must request capture permission and receive frames. The live overlay is a separate transparent window aligned to the selected game window; it is not just a visual preview inside the controller.

## Performance and responsiveness design

**The app should react quickly when text changes and become quiet when the game is stable.** Do not OCR every game frame.

Initial implementation starting points (to be tuned with real measurements):

- Capture only the selected HoloJan window.
- Use a lightweight, downscaled change detector at about **3 samples per second** during stable play.
- When a meaningful screen/text change is detected, temporarily increase sampling to about **8 samples per second** for a short bounded burst.
- Run OCR only on changed text regions, not on every captured frame and not on the whole screen when a small region changed.
- Keep only the newest pending frame/region. Drop stale work instead of letting an OCR queue build up.
- Cache previously translated strings and avoid re-translating unchanged text.
- Keep a label steady while its source remains stable. Use confidence thresholds and short temporal confirmation for ambiguous results to prevent flicker.
- Clear or replace a label when its source disappears or changes; never leave old words floating on screen.
- Map OCR coordinates back to the actual game-window coordinates, accounting for downscaling, DPI and window movement/resizing.
- Prefer CPU-efficient local processing; use GPU acceleration only when it improves real-world performance without creating compatibility problems.

These are **starting values, not measured guarantees**. We should benchmark on a real HoloJan match before fixing a final sample rate or model. The goal is a responsive translation without making HoloJan stutter, increasing input latency or using excessive CPU/GPU/RAM.

## Privacy and compatibility

- Capture starts only after the user selects a window and grants Windows capture permission.
- Captured frames are processed locally by default.
- The application does not need HoloJan account credentials.
- The app does not inject input or interact with the game.
- Some windows may not be capturable in every display mode. Compatibility must be tested with HoloJan's actual rendering mode.
- Windows Graphics Capture may show the system's capture border while a window is being captured.
- Online translation must be an explicit setting. The app must show which text would be sent and never upload full frames or screenshots.

## Current application — what exists today

| Feature | Status |
|---|---|
| Tauri 2 desktop shell and Windows installer workflow | Implemented; Windows CI build verified |
| Starter Mahjong glossary and matching | Implemented |
| Manual Lens-style text preview with hover explanation | Implemented; preview only |
| Product target and overlay-first architecture | Documented |
| Select external game window | Implemented in the Windows app; user selects HoloJan explicitly |
| Native selected-window capture | Implemented in code; built-in fixture and real-client validation pending |
| Transparent overlay window that follows target | Implemented in code; fixture and real-client alignment/click-through proof pending |
| Built-in synthetic capture fixture | Added on the diagnostic branch; CI and runtime validation pending |
| Japanese OCR with confidence and bounding boxes | Not implemented |
| Optional online Japanese-to-English fallback | Planned; provider adapter and secure key storage not implemented |
| Live in-place translation over HoloJan | Not implemented |
| Flicker/latency/resource tuning on a real match | Not implemented |
| Optional tile identity corner labels | Specified; visual recognition not implemented |

### What works in the current build

- The Windows desktop shell opens as a Tauri application.
- The local glossary can search and match the starter Riichi Mahjong terms.
- The manual preview can demonstrate an in-place text patch and a hover/focus explanation.
- The Windows controller can enumerate external windows, select one HWND and start/stop capture of that window only.
- A downscaled, rate-limited live diagnostic preview receives captured frames locally and reports frame dimensions.
- A separate transparent overlay follows the selected window while it is foreground; a small draggable calibration patch receives pointer input for its test tooltip.
- A built-in synthetic window with Japanese sample text and a click counter is being added so capture, overlay tracking and click-through can be tested without HoloJan.
- GitHub Actions can build and upload a Windows installer artifact when CI succeeds.

### What the current build cannot do yet

- It does not yet perform OCR or draw real translations; the live overlay currently contains only a manual calibration patch.
- Transparent-pixel click-through, pixel-perfect alignment and HoloJan window-mode compatibility are not proven until the diagnostic fixture passes and the actual HoloJan PC client is tested.
- It cannot recognize on-screen Japanese text.
- It cannot yet translate ordinary Japanese UI text automatically. The optional online provider adapter is planned but not implemented.
- It cannot add automatic tile identity labels.

The current preview is a terminology and interaction prototype only. A successful installer build proves packaging, not live translation.

## How the live translation pipeline should work

The intended flow is local-first and event-driven; online translation is an optional text-only fallback:

1. **Select and follow HoloJan (capture foundation implemented).** The user selects one external game window. The native layer tracks its bounds, visibility, DPI and size, and hides the overlay when another app is in front.
2. **Capture and inspect changes (selected-window preview implemented).** Windows Graphics Capture receives only the selected window handle. The diagnostic preview is scaled down and rate-limited; later work will add change detection before OCR.
3. **Find text regions (not implemented).** Crop only changed candidate text regions and prepare them for OCR. Do not repeatedly process static areas.
4. **Recognize Japanese (not implemented).** A local OCR engine returns the exact Japanese text, confidence and bounding box in source-window coordinates.
5. **Apply Mahjong-aware translation (glossary matcher implemented for manual text only).** Check the local Mahjong glossary first so terms such as カン remain **KAN**, not a literal translation.
6. **Translate ordinary Japanese (not implemented).** In Hybrid mode, send only stable, recognized Japanese text to the configured online provider. In Local-only mode, use the packaged local fallback once available. Keep identifiable names and game-specific proper nouns unchanged.
7. **Stabilize the result (not implemented).** Reuse cached results for unchanged text. Require stronger evidence for uncertain text, and avoid repainting labels when the text and box have not materially changed.
8. **Draw at the source location (manual calibration overlay implemented; OCR placement not implemented).** The transparent overlay tracks the game window and provides a draggable test patch. Future OCR bounding boxes will position real translated labels at source coordinates.
9. **Remove stale overlays (not implemented).** Clear labels when the text disappears, the game moves/resizes/minimizes, or the capture target changes.

### Translation priority

| Detected text | Translation path | Example output |
|---|---|---|
| Established Mahjong term | Glossary takes priority | カン → **KAN** |
| Ordinary game UI text | Optional online fallback in Hybrid mode, local model in Local-only mode | English wording that fits the UI |
| Player/talent name | Preserve recognized proper noun | Keep the name unchanged |
| Low-confidence or unknown text | Do not replace | Original Japanese remains visible |

The provider adapter is not implemented yet. The first provider will be selected based on Japanese-to-English quality, request latency, privacy terms, cost/limits and custom terminology support. The local glossary remains authoritative: a provider result must never replace a protected Mahjong display term.

### Example

| Text detected | Main overlay | Hover/focus details |
|---|---|---|
| カン | **KAN** | Original Japanese source + Mahjong explanation |
| ロン | **RON** | Original Japanese source + Mahjong explanation |
| 立直 | **RIICHI** | Original Japanese source + ready-hand explanation |
| A normal Japanese menu phrase | Natural English equivalent | Original Japanese phrase |
| Uncertain OCR text | No overlay | Leave the original text untouched |

The current TypeScript matcher supports NFKC normalization, glossary spellings and aliases, and longer-match priority (so 役満 resolves to **YAKUMAN**, not **YAKU**). It currently works on manually entered text; it is not connected to OCR or a general translation provider/model.

### Translation modes and privacy

- **Local-only:** the glossary and OCR run locally; once a local general-translation model is packaged, all general text translation also stays on the PC. No recognized text or image leaves the device.
- **Hybrid (optional):** capture and OCR still run locally. Only a stable Japanese text string that is not handled by the local Mahjong glossary may be sent to the selected online provider. Screenshots and captured frames are never uploaded.
- Hybrid mode must be explicitly enabled by the player. If the network or provider fails, the original Japanese remains visible; the game and capture loop must not wait for the response.
- Provider credentials must be entered by the user and stored in the Windows credential store. Never embed a shared provider key in the installer or commit a key to the repository.
- Cache repeated strings, debounce changes, bound concurrency, and discard stale responses so network latency cannot create a growing queue or overwrite newer text.
- The translation provider adapter and secure credential storage are planned, not implemented. Privacy and offline claims must be verified with network-disconnected tests before release.

### Installation note: WebView2

Tauri uses Microsoft's WebView2 runtime to display the HTML interface. Windows 10 version 1803 and later, and Windows 11, normally include WebView2. The current small-installer configuration uses Tauri's default WebView2 bootstrapper behavior, which may need internet access if WebView2 is missing or damaged on a particular PC.

A completely offline installer can bundle Microsoft's WebView2 offline installer, but this adds roughly 127 MB to the setup file. This is separate from translation: Hybrid mode will call an online provider only for OCR-recognized text after explicit opt-in; WebView2 installation behavior is a separate concern.

## Run the built-in capture test window

The diagnostic fixture is a synthetic window included for validating the Windows capture and overlay foundation before testing HoloJan itself. It uses sample Japanese labels and does not contain game assets or game data.

1. Install a Windows build that includes the diagnostic fixture.
2. In the controller, press **Open Diagnostic Test Window**.
3. Refresh the window list and select **[TEST FIXTURE] HoloJan Capture Test Fixture**.
4. Press **Select Game Window**, then **Start Capture**. The app should focus the fixture after capture starts.
5. Confirm the live preview shows the fixture only. The transparent overlay and draggable calibration patch should appear while the fixture is foreground.
6. Drag the patch over one of the large Japanese labels and hover it to show the test tooltip.
7. Move the pointer away from the patch and click **クリックテスト** at the bottom of the fixture. Its click counter should increase; this checks that empty overlay space passes clicks through.
8. Move and resize the fixture, switch to another app, minimize/restore it, and stop capture. Check that the overlay follows or hides as appropriate.

The fixture is a reproducible Windows smoke test, not proof of compatibility with HoloJan's graphics mode. After it passes, repeat the checks with the real HoloJan PC client. Capture screenshots or a short recording only when reporting a problem; the app must not upload them automatically.

## Current milestone — capture, overlay and diagnostic fixture

**Status: ACTIVE — implementation in code; fixture CI/runtime proof and real HoloJan proof still required**

The Windows app now contains selected-window capture, a separate overlay, and a synthetic test target. The fixture is designed to validate the Windows capture/overlay path without requiring HoloJan. This milestone is not complete until the fixture passes on Windows and the actual HoloJan client is separately checked.

### Implemented in code (runtime proof pending)

- Enumerate external top-level windows and let the user choose HoloJan explicitly.
- Show a built-in diagnostic target titled **HoloJan Capture Test Fixture** with synthetic Japanese UI text and a click-through counter; it is intentionally marked as a test target, not HoloJan.
- Capture only the selected HWND with Windows Graphics Capture. There is no desktop-capture fallback.
- Show a locally generated, downscaled diagnostic preview with original frame dimensions.
- Create a separate borderless, always-on-top overlay window and track the selected game window's screen bounds and DPI.
- Show a draggable **manual calibration patch** that can be placed over an actual Japanese word. Its tooltip explicitly identifies it as a test patch, not OCR translation.
- Use a transparent Tauri overlay and a native cursor-region hit test. Tauri's ignore-cursor setting is enabled while the cursor is outside the small patch and disabled only inside the patch or during dragging. This keeps the rest of the window click-through while retaining patch hover and drag input.
- Hide the overlay when the game is minimized, hidden, closed or no longer the foreground app. Stop capture and clear the overlay when the user presses Stop Capture.

The diagnostic preview is rate-limited to approximately 3 updates per second when frames are available and reduced to a maximum 960-pixel long edge. This is an initial preview setting, not a performance benchmark or an OCR rate.

### Proof checklist — definition of done

Use the built-in fixture first to test capture, preview, target foreground tracking, overlay display, patch hover/drag, click-through, move/resize and minimize/restore. Then repeat the relevant checks on the installed HoloJan PC client. Passing the fixture validates the app's basic Windows path, but does not prove HoloJan-specific rendering compatibility.

1. **Correct capture target:** the fixture is listed as `[TEST FIXTURE]`; the preview contains that window only, not the desktop.
2. **Live capture:** the preview updates and reports captured dimensions.
3. **Overlay alignment:** the overlay follows the fixture when it is moved and resized; the patch remains in the correct position.
4. **Transparency:** the fixture remains visible everywhere outside the calibration patch.
5. **Click-through:** clicking the fixture's bottom click-test button while the pointer is outside the patch increments its counter.
6. **Patch interaction:** hovering and dragging the patch works and shows its test tooltip.
7. **Foreground/lifecycle:** the overlay hides when another app is foreground or the fixture is minimized, and returns when the fixture is foreground again.
8. **Safe stop:** stopping capture or closing the fixture hides the overlay and releases capture resources.
9. **HoloJan compatibility:** repeat the test on HoloJan in windowed/borderless mode; confirm target capture, Japanese-text alignment, click-through and behavior at the active Windows DPI scale.

### Evidence required to call it proven

- A diagnostic screenshot showing `[TEST FIXTURE]` selected and its live captured dimensions.
- A screenshot showing the fixture's test patch overlay and its position over a Japanese sample label.
- A short recording or clear before/after counter evidence showing the underlying click-through button received the click.
- A screenshot or short recording showing the calibration patch over a real HoloJan Japanese word.
- A recorded click-through test showing an underlying HoloJan control still works outside the patch, plus a hover/drag test on the patch.
- Target bounds, overlay bounds, frame dimensions and DPI scale recorded for the test.

The calibration patch is test-only. **OCR, automatic text detection, and real translations from live game frames are not implemented yet.** Do not skip this gate: use the fixture to catch basic capture/overlay bugs before adding OCR.

Detailed implementation and acceptance notes: [Capture + Overlay Proof Milestone](docs/architecture/phase-1-capture-overlay-proof.md).

## Future phases — unfinished work only

These phases are deliberately limited to work that has not been completed. When a phase is verified working, remove it from this future roadmap and update the Current application section instead.

### Phase 2 — Japanese OCR and text regions
- Benchmark at least two local Japanese OCR candidates against HoloJan screenshots and the synthetic fixture before locking the model.
- Recognize text from changed portions of captured frames and return source text, confidence and bounding boxes in game-window coordinates.
- Keep static text cached, bound the OCR work queue and avoid repeated recognition on unchanged regions.
- Leave low-confidence text untouched; build an OCR regression set from user-approved sample screenshots.

### Phase 3 — terminology-safe translation service
- Keep the local Mahjong glossary authoritative and expand it with HoloJan-specific phrases.
- Add a provider-neutral translation interface and an optional online provider (DeepL API is the initial candidate, subject to current plan, cost and quality checks).
- Keep Local-only mode available; add a packaged local general-translation model only if it is practical for accuracy, latency and installer size.
- Store user-supplied provider credentials in Windows Credential Manager; never ship a shared key.
- Protect exact Mahjong terms and proper nouns before/after general translation; cache, debounce and discard stale online responses.
- Verify that online failures never block capture or hide the original Japanese text.

### Phase 4 — live in-place translation
- Connect OCR results, translation decisions and overlay labels using explicit target-window coordinates.
- Replace only high-confidence source text at its actual bounding box.
- Keep the original Japanese, OCR confidence and translation source available on hover/focus.
- Prevent flicker, stale labels, overlap and layout drift; retain click-through outside interactive labels.

### Phase 5 — performance and HoloJan-specific polish
- Tune sampling, caching and change detection against real matches.
- Measure CPU, GPU, memory, and end-to-end text-to-overlay latency (including online round trips separately).
- Test disconnect/reconnect, slow responses, provider errors, rate limits and repeated text.
- Add game-specific vocabulary and context handling.

### Phase 6 — optional tile recognition
- Add visual tile recognition and top-right beginner labels: 1–9 for Characters, Bamboo and Circles; E/S/W/N for Winds; WH/GR/RD for Dragons.
- Keep the tile artwork unchanged and show a marker only when recognition confidence is high.

### Phase 7 — release and full test build
- Package only the validated OCR resources actually needed by the app.
- Test clean installation, window-mode compatibility, credential storage, Local-only mode and Hybrid mode.
- Publish a Windows x64 installer with a clear first-run setup and a repeatable end-to-end test checklist.

### Phase 4 — automatic in-place translation
- Feed OCR bounding boxes and translation results into the real overlay.
- Replace Japanese text at its original position with readable English.
- Keep the original Japanese and explanation available on hover/focus.
- Prevent flicker, stale labels, overlap and layout drift.
- Keep empty overlay areas click-through.

### Phase 5 — performance and HoloJan-specific polish
- Tune sampling, caching and change detection against real matches.
- Measure CPU, GPU, memory and text-to-overlay latency.
- Add optional visual tile recognition and top-right beginner labels: 1–9 for Characters, Bamboo and Circles; E/S/W/N for Winds; WH/GR/RD for Dragons.
- Add game-specific vocabulary and context handling.

### Phase 6 — release
- Package the OCR and translation models with the Windows installer.
- Test clean installation, window-mode compatibility and fully offline behavior.
- Publish versioned Windows x64 releases with clear release notes.

### What screenshots help us build HoloJan recognition

You can help before live capture is ready by sharing original PNG screenshots from HoloJan. Useful examples are:

- A full match screen showing the table and the positions of the UI panels.
- Screens where a **CHI**, **PON**, **KAN**, **RON**, **TSUMO**, or **RIICHI** prompt is visible.
- Tutorial or help screens that explain rules.
- Menus, settings, match results, score breakdowns, and notifications.
- Any character dialogue or event text that you would like translated.

For each image, please include a short note describing the screen (for example, "ranked match, Kan prompt") and the Mahjong term you expect to see if it is not obvious. Original full-resolution PNGs are best. A separate enlarged crop of small text is useful, but please keep the original full screen too. You may cover account IDs or personal details, but avoid covering, recoloring, or compressing the Japanese text we need to recognize.

Do not send passwords, account credentials, payment information, or other private data.

### How we will report OCR problems

For a future recognition report, the useful evidence is:

- The original Japanese characters visible in the game.
- What the app detected.
- What the app displayed.
- Where on the game screen the text appeared.
- Whether the text was animated, small, glowing, or partially obscured.

This lets us distinguish an OCR problem (wrong characters detected) from a glossary problem (correct characters, wrong Mahjong term).

## GitHub Actions and CI status

The Windows CI workflow runs tests, type-checks/builds the frontend, creates an NSIS installer and uploads it as the **HoloJan-Translator-Windows-x64** artifact when successful. Recent workflow runs have successfully built installer artifacts, including the manual Lens-style preview and tile-marker documentation updates.

- Development artifacts are downloaded from the **Artifacts** section of the successful GitHub Actions run.
- CI artifacts currently expire after 14 days. Download a build before its expiration.
- A development artifact is not the same as a published versioned Release. Tagged releases are handled by the separate release workflow.
- Only call a build ready when the matching commit's workflow is green and the installer artifact is present.
- Unsigned builds may trigger a Windows SmartScreen warning.

Older failed runs remain in the Actions history. They document earlier setup issues and do not mean that newer successful runs are broken.

## HoloJan UI reference catalogue

The first public-reference research pass is documented in [the HoloJan UI Reference Catalogue](docs/research/holojan-ui-reference-catalogue.md). It maps the known match screen, beginner assistance, calls/wins, menus, lobby/story and score/result screens. A machine-readable companion catalogue is available at `docs/research/holojan-ui-reference-catalogue.json`.

The catalogue distinguishes official references, third-party pre-release reports and details that still require verification against the installed PC client. It intentionally does **not** invent pixel coordinates. The initial calibration input is one original full-window screenshot from a current PC match.



## Lens-style translation — required live behavior

The current manual preview demonstrates one important piece of the final experience: the translated term appears over its Japanese source in the preview, and hover/focus reveals the original text and explanation.

The actual game experience must go further:

- The native overlay window sits transparently above the selected HoloJan window.
- Each recognized Japanese phrase is replaced at its actual on-screen bounding box.
- Ordinary Japanese text is translated into English; Mahjong-specific vocabulary uses the local Mahjong glossary first.
- The translated text is sized to fit its source area where practical. If a translation is too long, use a readable compact layout without covering nearby controls.
- The original Japanese source and explanation remain available on hover/focus.
- Unmatched or low-confidence text is never covered.
- The overlay follows game-window movement/resizing and clears when the target is hidden or unavailable.

The in-place translator remains a staged feature: capture and manual overlay test are present in code, but automatic OCR-backed translation is not implemented. A successful CI build alone is not proof of live behavior.



## Beginner-friendly tile identity markers

Add an optional, small marker in the **top-right corner of each recognized Mahjong tile** so newer players can identify tiles at a glance. This is separate from Japanese text translation: the original HoloJan tile artwork stays visible and unchanged.

| Tile group | Corner marker |
|---|---|
| Characters (Manzu) | Rank **1–9** |
| Bamboo (Souzu) | Rank **1–9** |
| Circles (Pinzu) | Rank **1–9** |
| Winds | **E**, **S**, **W**, **N** |
| Dragons | **WH** (White), **GR** (Green), **RD** (Red) |

The same numeric rank is used across all three numbered suits; the suit remains identifiable from the original tile design. Honor labels use distinct abbreviations, especially **WH** for White Dragon so it cannot be confused with **W** for West Wind. A hover/focus help label should reveal the full tile name (for example, "East Wind" or "White Dragon").

The labels should be optional through a beginner-label setting, compact, high-contrast and positioned without hiding the tile's original symbols, red-five colouring or game indicators. Only show a marker when the tile identity is recognized confidently; leave uncertain tiles untouched.

**Implementation status:** planned. This requires visual tile recognition in addition to Japanese text OCR, so it belongs in the later HoloJan-specific tile-recognition work. It is not part of the current text-preview build.

## Run the development app (Windows)

The application uses a Tauri desktop shell with a web frontend.

### Prerequisites

- Windows 10 (version 1803 or later) or Windows 11 for the planned Windows capture APIs.
- Node.js 22 or later with npm.
- Rust stable toolchain.
- Microsoft C++ Build Tools / MSVC toolchain and Windows SDK.
- Microsoft Edge WebView2 Runtime.

### Commands

```powershell
npm install
npm run tauri dev
```

Build a Windows installer locally:

```powershell
npm run tauri build
```

The Tauri build is configured for an NSIS setup executable. Output is written under `src-tauri/target/release/bundle/nsis/`.

## Install a ready-made build

The intended distribution method is a Windows installer attached to a GitHub Release. Players should not need Node.js, Rust, Python, or a local development environment to install a published release.

**There is no downloadable installer until a GitHub Actions release build has completed successfully and an installer has been attached to a Release.** Check the repository's [Releases](https://github.com/rachmawan123/Holojan-Translator/releases) page for published builds.

Unsigned development builds may trigger a Windows SmartScreen warning. A code-signing certificate would be needed to provide a verified publisher identity.

## Contributing terminology

When adding a term, prefer a well-established Riichi Mahjong term as the display label. Add an explanation only to clarify its meaning; do not replace the accepted term with a literal dictionary translation.

A useful glossary contribution includes:
- Japanese text as it appears in HoloJan.
- Preferred mahjong display term.
- Short explanation.
- Context/category.
- Alternate OCR spellings, if known.
- A screenshot or source note when available (remove personal information first).

## Project links

- Repository: https://github.com/rachmawan123/Holojan-Translator
- Releases: https://github.com/rachmawan123/Holojan-Translator/releases

---

HoloJan Translator is an independent fan-made companion project. It is not an official COVER Corporation or HoloLive product and is not affiliated with the game developers.
