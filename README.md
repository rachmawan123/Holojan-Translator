# HoloJan Translator

A Windows companion for **HoloJan (ホロじゃん)** that watches the selected game window and draws English translations **directly over the original Japanese words**, in their original screen positions, using a transparent Lens-style overlay.

The game remains visible and playable underneath. Mahjong vocabulary keeps its established Riichi Mahjong wording; other Japanese game text receives ordinary English translation. The intended processing path is local/offline, lightweight and stable rather than a full-rate screen recorder or a separate translation feed.

> **Project status:** Early prototype. The repository currently has a Tauri desktop shell, a starter Mahjong glossary, a manual in-place translation preview, and a working Windows CI installer workflow. Real game capture, Japanese OCR, offline general translation and the transparent live overlay are **not implemented yet**.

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
- **General Japanese text second:** when a string is not a Mahjong glossary match, use an offline Japanese-to-English translation engine. The glossary must not be mistaken for a complete translator.
- **Names and game-specific words:** preserve identifiable player names, Hololive talent names and other proper nouns rather than translating them as ordinary prose.
- **Confidence matters:** do not cover the source when OCR or translation confidence is too low. Keep unknown text unchanged instead of inventing an answer.
- **Source remains available:** retain the exact Japanese string, OCR confidence, translation source and screen bounding box so the explanation and diagnostics can refer to the original.

### Non-negotiable product rules

- Translate **on top of the word at its original position**; do not make a separate reading list the primary experience.
- Keep the game playable: no clicks, key presses, gameplay automation, game-memory inspection, file modification or injection.
- Keep processing local/offline after installation; do not send screenshots or text to cloud translation services.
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
5. Japanese text is detected only when needed, translated locally and drawn over the source text at its bounding box.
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
| Translation | Mahjong glossary + offline Japanese-to-English engine | Preserve Riichi terms and translate ordinary UI/dialogue text |
| Tile helper | Visual tile recognition (later milestone) | Optional rank/wind/dragon corner labels |
| Distribution | GitHub Actions | Build Windows x64 installers and attach tagged releases |

HTML/CSS/TypeScript remains suitable for the controller and overlay presentation. Rust owns native Windows capture, overlay-window positioning, scheduling and the CPU-sensitive pipeline. The OCR and general-translation engines are deliberately not locked to a library yet: we should benchmark local accuracy, latency, memory use and package size against real HoloJan screenshots before choosing them.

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

## Development status

| Feature | Status |
|---|---|
| Tauri 2 desktop shell and Windows installer workflow | Implemented; Windows CI build verified |
| Starter Mahjong glossary and matching | Implemented |
| Manual Lens-style text preview with hover explanation | Implemented; preview only |
| Product target and overlay-first architecture | Documented |
| Select HoloJan window | Not implemented |
| Native selected-window capture | Not implemented |
| Transparent overlay window that follows HoloJan | Not implemented |
| Japanese OCR with confidence and bounding boxes | Not implemented |
| Offline Japanese-to-English fallback | Not implemented |
| Live in-place translation over HoloJan | Not implemented |
| Flicker/latency/resource tuning on a real match | Not implemented |
| Optional tile identity corner labels | Specified; visual recognition not implemented |

The existing Tauri shell and glossary are a prototype foundation, not a finished translator. Do not mark a live-translation feature complete until it works over the actual HoloJan window, keeps the game playable and passes performance checks. We do **not** need to discard the current foundation; the next work is to add the correct native capture/overlay architecture before investing in the OCR and translation pipeline.

## How the live translation pipeline should work

The intended flow is local and event-driven:

1. **Select and follow HoloJan (not implemented).** The user selects one game window. The native layer tracks its bounds, visibility, DPI and size.
2. **Capture and detect changes (not implemented).** Capture only that window. Compare a small downscaled frame or known region against the previous sample to find meaningful visual changes.
3. **Find text regions (not implemented).** Crop only changed candidate text regions and prepare them for OCR. Do not repeatedly process static areas.
4. **Recognize Japanese (not implemented).** A local OCR engine returns the exact Japanese text, confidence and bounding box in source-window coordinates.
5. **Apply Mahjong-aware translation (glossary matcher implemented for manual text only).** Check the local Mahjong glossary first so terms such as カン remain **KAN**, not a literal translation.
6. **Translate ordinary Japanese (not implemented).** If there is no domain-glossary match, use a packaged offline Japanese-to-English model. Keep identifiable names and game-specific proper nouns unchanged.
7. **Stabilize the result (not implemented).** Reuse cached results for unchanged text. Require stronger evidence for uncertain text, and avoid repainting labels when the text and box have not materially changed.
8. **Draw at the source location (preview interaction implemented; live overlay not implemented).** Paint a readable patch and English label over the original Japanese bounding box. A hover/focus tooltip reveals the source text and explanation.
9. **Remove stale overlays (not implemented).** Clear labels when the text disappears, the game moves/resizes/minimizes, or the capture target changes.

### Translation priority

| Detected text | Translation path | Example output |
|---|---|---|
| Established Mahjong term | Glossary takes priority | カン → **KAN** |
| Ordinary game UI text | Offline Japanese-to-English fallback | English wording that fits the UI |
| Player/talent name | Preserve recognized proper noun | Keep the name unchanged |
| Low-confidence or unknown text | Do not replace | Original Japanese remains visible |

The fallback translation engine has not been selected. The choice must be based on accuracy for HoloJan's Japanese, CPU/RAM use, response time and installer size. No cloud translation API is part of the target.

### Example

| Text detected | Main overlay | Hover/focus details |
|---|---|---|
| カン | **KAN** | Original Japanese source + Mahjong explanation |
| ロン | **RON** | Original Japanese source + Mahjong explanation |
| 立直 | **RIICHI** | Original Japanese source + ready-hand explanation |
| A normal Japanese menu phrase | Natural English equivalent | Original Japanese phrase |
| Uncertain OCR text | No overlay | Leave the original text untouched |

The current TypeScript matcher supports NFKC normalization, glossary spellings and aliases, and longer-match priority (so 役満 resolves to **YAKUMAN**, not **YAKU**). It currently works on manually entered text; it is not connected to OCR or an offline general translation model.

### Offline behavior

- The glossary and matching logic are local.
- The OCR engine and Japanese model must be packaged locally.
- The Japanese-to-English fallback model must also be packaged locally.
- Captured game frames and recognized text remain on the PC by default.
- No game image or text is sent to Google Translate, a cloud AI service or a hosted translation API.
- Offline support is not complete until capture, OCR and both translation paths have passed a network-disconnected test.

### Installation note: WebView2

Tauri uses Microsoft's WebView2 runtime to display the HTML interface. Windows 10 version 1803 and later, and Windows 11, normally include WebView2. The current small-installer configuration uses Tauri's default WebView2 bootstrapper behavior, which may need internet access if WebView2 is missing or damaged on a particular PC.

A completely offline installer can bundle Microsoft's WebView2 offline installer, but this adds roughly 127 MB to the setup file. This is separate from translation: the translator itself does not call an online service. We will decide whether the larger fully-offline installer is worthwhile after testing the first Windows build.

## Current phase and acceptance checks

The project is in the **prototype foundation stage**. The glossary/manual preview works, but live capture and translation have not started.

### Product acceptance — what must be true before calling it a live translator

- Translation appears over the Japanese source word at the correct position in the HoloJan window.
- The transparent overlay follows HoloJan when it moves or resizes and hides when HoloJan is minimized or closed.
- Empty overlay areas do not block mouse input to the game.
- Hovering a translated label reveals the original Japanese and a useful explanation.
- Mahjong terms use the glossary; ordinary Japanese UI text uses the offline translation fallback.
- Names are preserved when identifiable.
- Unknown/low-confidence text remains untouched.
- Labels do not flicker, drift, stack up or remain after their source disappears.
- HoloJan remains smooth while capture and translation run.
- CPU, GPU, memory and text-to-overlay latency are measured on a real match.
- The full pipeline works without an internet connection after installation.

### Milestone 0 — existing prototype

- Confirm カン → **KAN**, ロン → **RON**, チー → **CHI**, ポン → **PON**, 立直 → **RIICHI** and 役満 → **YAKUMAN** in the manual preview.
- Hover or keyboard-focus a translated word and check the source/explanation tooltip.
- Remember that this tests the terminology and interaction concept only; it does not test live screen translation.

### Milestone 1 — capture and overlay foundation

- Select the HoloJan window, not the whole desktop.
- Capture a diagnostic frame without sending or saving it by default.
- Create a transparent overlay that tracks the selected window's bounds.
- Verify always-on-top behavior, correct scaling/DPI, click-through behavior and safe hide/show.
- Test windowed and borderless modes before claiming exclusive-fullscreen compatibility.

### Milestone 2 — OCR

- Recognize Japanese text from changed regions.
- Return confidence and accurate source bounding boxes.
- Compare results with the actual visible Japanese.
- Leave uncertain text unchanged and deduplicate repeated observations.

### Milestone 3 — hybrid offline translation

- Give Mahjong glossary matches priority.
- Translate ordinary Japanese UI text using the selected offline Japanese-to-English model.
- Preserve names and support context-aware wording.
- Validate the model's speed, memory footprint and output quality on real HoloJan text.

### Milestone 4 — live overlay integration

- Replace only the source text area, not neighboring UI.
- Maintain correct positions after window movement, resizing and display scaling.
- Add hover/focus explanations without blocking normal game interaction.
- Prevent flicker and stale labels when text changes.

### Milestone 5 — optimization and beginner aids

- Tune baseline sampling and short change-triggered bursts.
- Measure CPU/GPU/RAM and text-to-overlay latency.
- Add optional tile identity recognition and top-right tile labels after OCR/overlay is stable.
- Add settings for pause, hide overlay, beginner tile labels and conservative/performance capture modes.

### Milestone 6 — release

- Package OCR and translation models with the installer.
- Test a clean Windows installation and network-disconnected operation.
- Publish versioned Windows x64 releases with clear limitations and release notes.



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

This is the intended product behavior, not a claim that live capture/OCR has already been implemented. The existing preview is a manual-input prototype only.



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

## Roadmap — do not stray from the product target

The order below builds the actual live overlay in small, testable stages. Do not spend time expanding a glossary-only interface while capture and overlay foundations are still missing.

### Phase 0 — product and terminology foundation (current prototype)
- Keep Tauri 2 + Rust + HTML/CSS/TypeScript.
- Preserve the working glossary, text matcher, tests and manual Lens-style preview.
- Keep the glossary authoritative for Mahjong terms.
- Treat the current UI as a controller/prototype, not the finished player experience.

### Phase 1 — native capture and transparent overlay
- Add selected HoloJan window discovery/selection and Windows Graphics Capture.
- Add a separate transparent, always-on-top overlay window aligned with HoloJan.
- Track movement, resizing, DPI, minimize/restore and target-window closure.
- Verify empty overlay areas pass input through to the game.
- Provide a simple pause/hide control and a diagnostic capture preview.

### Phase 2 — efficient change detection and Japanese OCR
- Add low-cost frame/region change detection.
- Start around 3 samples/second while stable and burst up to around 8 samples/second after meaningful changes; validate and tune on real hardware.
- OCR only changed text regions and keep only the newest pending work.
- Return source text, confidence and source-window bounding boxes.
- Cache stable observations and reject uncertain text rather than guessing.

### Phase 3 — hybrid offline translation
- Match Mahjong terms before general translation.
- Select and package an offline Japanese-to-English model for ordinary UI text.
- Preserve identifiable player/talent names and game-specific proper nouns.
- Benchmark translation quality, latency, CPU/RAM usage and installer size.
- Test the full pipeline while disconnected from the internet.

### Phase 4 — live in-place overlay
- Draw the English translation over the original Japanese text at its actual bounding box.
- Keep the source Japanese and concise explanation in a hover/focus tooltip.
- Prevent flicker, stale labels, overlapping patches and layout drift.
- Resize/reflow translations without obscuring nearby game controls.
- Keep the controller window separate and optional during play.

### Phase 5 — HoloJan-specific polish and tile recognition
- Tune against real HoloJan PC screenshots and game states.
- Add menu/tutorial/result/notification/dialogue vocabulary and context rules.
- Add optional top-right tile markers: 1–9 for Characters, Bamboo and Circles; E/S/W/N for Winds; WH/GR/RD for Dragons.
- Use visual recognition and confidence checks for tile identity; OCR alone is not enough.
- Measure and optimize CPU, GPU, memory and response time.

### Phase 6 — release
- Build Windows x64 installers with OCR and translation assets packaged locally.
- Test clean installation, target-window compatibility and offline operation.
- Publish versioned releases with known limitations and release notes.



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
