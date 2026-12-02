# HoloJan Translator

A lightweight Windows companion for **HoloJan (ホロじゃん)** that reads visible Japanese game text and presents it using familiar **Riichi Mahjong terminology**.

The goal is not literal Japanese-to-English translation. The goal is to help players understand the game without replacing mahjong terms they already know.

> **Project status:** Early development. The repository now contains a Tauri desktop shell, a searchable starter glossary, a text translation preview, and Windows CI/release workflow definitions. Live game capture and OCR are planned milestones, not finished features yet.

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

1. Start HoloJan.
2. Start HoloJan Translator.
3. Choose the HoloJan game window in the Windows capture picker.
4. Keep the translator's small floating panel beside the game.
5. The app periodically samples the selected window, recognizes Japanese text, looks it up in the local glossary, and displays the mahjong-native term and explanation.
6. Unknown text can be reviewed and added to the glossary in a later update.

The translator is a read-only companion. It does not click buttons, play the game, modify game files, inspect game memory, or automate gameplay.

## Technology

| Area | Choice | Responsibility |
|---|---|---|
| Desktop shell | Tauri 2 | Windows app window, installer and native integration |
| UI | HTML, CSS, TypeScript | Settings, glossary, translation panel |
| Native layer | Rust | Window capture scheduling, image preparation and OCR integration |
| Capture API | Windows Graphics Capture | Capture a user-selected game window |
| Translation | Local glossary and context rules | Mahjong-native wording |
| Distribution | GitHub Actions | Build Windows installers and attach them to GitHub Releases |

HTML is the interface, not the screen-capture engine. A normal browser page cannot freely inspect another Windows application. The native desktop layer is responsible for requesting capture permission and receiving frames.

## Performance design

The translator does not need video-recording frame rates. Mahjong interface text changes much less frequently than the game's animation.

Initial performance targets:

- Capture only the selected game window.
- Start at **2 processed frames per second**; allow a lower rate such as 1 FPS.
- Resize frames for OCR (initial target: up to 1280 pixels wide).
- Prefer cropping known UI regions when those regions have been configured.
- Keep only the newest frame; discard stale frames rather than building a processing queue.
- Skip OCR when the sampled image has not changed enough to justify another pass.
- Run OCR and glossary matching locally.
- Do not upload or retain captured frames by default.

These are design targets. Actual CPU/GPU use and OCR accuracy must be measured with HoloJan running on real hardware. Capture can still add some system load.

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
| Project structure and desktop shell | Initial foundation |
| Mahjong-native glossary | Initial starter vocabulary |
| Glossary search / text preview | First UI milestone |
| Select HoloJan window | Planned |
| Low-rate window capture | Planned |
| Japanese OCR | Planned |
| Automatic on-screen translation | Planned |
| Floating / always-on-top panel | Planned |
| OCR region selection and tuning | Planned |
| Windows installer from GitHub Actions | Release workflow added; build not yet verified |

Features marked planned are not available yet. The first release should not be described as a live screen translator until capture, OCR and overlay behavior have been implemented and tested together.



## How the translation system works

The translator is designed as a **local OCR + glossary matching system**, not a general-purpose online translation service.

### The pipeline

1. **Capture the game window (planned).** The user chooses the HoloJan window. The native Windows layer samples it at a low rate (initial target: 1–2 frames per second), rather than recording or processing every game frame.
2. **Recognize Japanese text (planned).** A local Japanese OCR engine reads the visible characters from the sampled image. The OCR model and required runtime will be included with the app so recognition can run on the player's PC.
3. **Normalize the text (implemented for manual input).** The matcher applies Unicode NFKC normalization and case normalization. This helps treat compatible Japanese/ASCII forms consistently.
4. **Match the local glossary (implemented).** The matcher checks known Japanese spellings, kanji variants, and romanized aliases against the local glossary. Longer matches take priority over shorter overlapping entries.
5. **Show a Mahjong-native result (implemented in the preview).** The UI presents the original Japanese text, the preferred Mahjong display term, and a short explanation. Unknown text is left unmatched rather than being guessed.

### Example

| Text detected | Main display | Explanation |
|---|---|---|
| カン | **KAN** | Declare a Kan (four tiles of the same type) |
| ロン | **RON** | Win using another player's discard |
| チー | **CHI** | Call a sequence |
| ポン | **PON** | Call a triplet |
| 役満 | **YAKUMAN** | Top-limit hand value |

The longer-match rule matters. For example, **役満** must be recognized as **YAKUMAN**, not split and displayed as the shorter **YAKU** entry.

The primary display is the term a Mahjong player expects to read. The explanation is there to clarify the meaning; it must not replace accepted table terminology with a literal dictionary phrase such as "Quad Call".

### Why translation does not need the internet

The translation work is performed on the PC:

- The glossary is shipped as local application data.
- Text normalization and term matching run inside the application.
- The planned OCR engine and Japanese recognition model will be packaged with the Windows release.
- No text or screenshot needs to be sent to Google Translate, a cloud AI service, or a translation API.
- No account, API key, subscription, or translation server is required.

Once the app and its local OCR assets are installed, **screen recognition and glossary translation are intended to work offline**. Internet access is only needed to download the installer or optional future app/glossary updates.

**Current limitation:** live capture and OCR are not implemented yet. The current preview translates text entered by the user using the local glossary. We will only mark the offline OCR pipeline complete after the OCR engine/model has been bundled and tested with the network disconnected.

### Installation note: WebView2

Tauri uses Microsoft's WebView2 runtime to display the HTML interface. Windows 10 version 1803 and later, and Windows 11, normally include WebView2. The current small-installer configuration uses Tauri's default WebView2 bootstrapper behavior, which may need internet access if WebView2 is missing or damaged on a particular PC.

A completely offline installer can bundle Microsoft's WebView2 offline installer, but this adds roughly 127 MB to the setup file. This is separate from translation: the translator itself does not call an online service. We will decide whether the larger fully-offline installer is worthwhile after testing the first Windows build.

## Current phase and acceptance checks

The project is currently in **Phase 1 — Desktop foundation and terminology preview**.

### Phase 1 — what to check

When a downloadable build is available, please check:

- Enter `カン`: the main result must be **KAN**, never "Quad Call".
- Enter `ロン`: the main result must be **RON**.
- Enter `チー`: the main result must be **CHI**.
- Enter `ポン`: the main result must be **PON**.
- Enter `立直`: the main result must be **RIICHI**.
- Enter `役満`: it must resolve to **YAKUMAN**, not YAKU.
- Enter an unknown Japanese phrase: it should show no match, not invent a translation.
- Search the glossary by Japanese spelling and English/Romaji spelling.

Please tell us if a displayed term feels unnatural to a Riichi Mahjong player. The glossary is meant to follow player terminology, not literal dictionary translations.

### Phase 2 — what we will ask you to check

Once window capture is implemented, we will ask you to:

1. Start HoloJan and open a normal match.
2. Start the translator and select the HoloJan window in the capture picker.
3. Confirm the app captures HoloJan only, not another window or your whole desktop.
4. Try 1 FPS and 2 FPS and report whether the game remains smooth.
5. Check the app when HoloJan is resized, minimized, restored, or switched between windowed and fullscreen modes.
6. Confirm that OCR text matches what is visibly written in the game.

We will provide a simple diagnostic/export action before asking for technical logs. It should collect app version, capture settings, OCR text and confidence values. A screenshot should only be attached when the user explicitly chooses to share it; diagnostics must not silently upload game images.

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

GitHub Actions runs checks whenever code is pushed. A red **X** means that particular commit's workflow ended in failure; it does not mean the repository or the game itself is broken. Older failed runs remain in the Actions history even after the underlying problem has been fixed.

The initial scaffold produced several failed runs while the workflow and project were being brought up:

- **Run #1:** the Node setup step expected a package lock file for npm caching; that cache setting was removed.
- **Runs #2–#4:** the glossary tests passed, but strict TypeScript checking caught nullable DOM element references. The element lookup was corrected.
- **Run #5:** glossary tests and the frontend build passed; the Rust build then found that the Windows application icon was missing.
- **Run #6:** the glossary tests and frontend build also passed; Windows installer packaging stopped for the same missing `src-tauri/icons/icon.ico` file. The artifact upload was skipped because packaging had failed.

The Windows icon has now been added to the project and explicitly configured for the NSIS installer. The next CI run must confirm that both the Rust build and the Windows installer package succeed. Do not treat an installer as available until the Actions run is green and the artifact is visible.



## HoloJan UI reference catalogue

The first public-reference research pass is documented in [the HoloJan UI Reference Catalogue](docs/research/holojan-ui-reference-catalogue.md). It maps the known match screen, beginner assistance, calls/wins, menus, lobby/story and score/result screens. A machine-readable companion catalogue is available at `docs/research/holojan-ui-reference-catalogue.json`.

The catalogue distinguishes official references, third-party pre-release reports and details that still require verification against the installed PC client. It intentionally does **not** invent pixel coordinates. The initial calibration input is one original full-window screenshot from a current PC match.



## Lens-style translation overlay

The translation preview demonstrates the intended in-game presentation:

- Recognized Japanese text is the source anchor.
- The preferred Mahjong term is drawn **directly over the original text**, in the same screen position, like a Lens-style translation.
- The translated label uses a readable background patch so it can cover the original glyphs instead of stacking a separate translation list over the game.
- Hovering the translated word (or keyboard-focusing it) opens a tooltip with the original Japanese text and its Mahjong explanation.
- Unknown text is not covered or replaced.

For example, the visible game text `カン` is replaced in-place by **KAN**. Hovering or focusing **KAN** reveals the original `カン` and its explanation: "A set of four identical tiles. You can declare an open, closed, or added Kan; after declaring it, you take a replacement draw."

### How this maps to live OCR

When OCR is implemented, each recognized text item must include a bounding box in captured-frame coordinates. The overlay renderer will:

1. Match the recognized text to a glossary entry.
2. Map the OCR bounding box from the resized OCR frame back to the original captured-window coordinates.
3. Draw a small background patch over that text and place the translated term inside the same box.
4. Keep the original Japanese string and glossary explanation as tooltip metadata.
5. Show the tooltip on hover/focus without permanently taking up game space.

This current preview demonstrates the interaction using manually entered text; it does **not** yet draw translations over a real HoloJan screenshot. Live position-aware overlay rendering remains part of Phase 4, after capture and OCR can supply reliable bounding boxes.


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

## Roadmap

### Phase 1 — Terminology foundation
- Establish the glossary schema and translation policy.
- Add common Riichi Mahjong terms, alternate spellings and Japanese source forms.
- Provide a searchable glossary and text-input preview.
- Review wording so the primary label remains the accepted mahjong term.

### Phase 2 — Windows capture
- Use the Windows capture picker to select the HoloJan window.
- Capture at a configurable low processing rate.
- Downscale and optionally crop frames before OCR.
- Drop stale frames and avoid a growing queue.

### Phase 3 — Japanese OCR
- Add local Japanese text recognition.
- Normalize OCR text and match glossary entries.
- Preserve unknown text for review rather than inventing a translation.
- Add confidence and duplicate-detection handling.

### Phase 4 — Live translation panel
- Draw the Mahjong-native term directly over the source text using the OCR bounding box.
- Keep the original Japanese text and explanation in a hover/focus tooltip.
- Make the overlay movable, resizable, translucent and always-on-top.
- Add pause, hide and capture-rate controls.
- Avoid covering the tile hand and important game controls.

### Phase 5 — HoloJan-specific polish
- Tune against real HoloJan screenshots and game states.
- Add visual tile recognition and optional top-right beginner labels: 1–9 for Characters, Bamboo and Circles; E/S/W/N for Winds; WH/GR/RD for Dragons.
- Add menu, tutorial, match result, notification and character-specific vocabulary.
- Handle stylized, animated and short-lived text.
- Measure CPU, GPU, memory and OCR latency.

### Phase 6 — Release
- Build Windows x64 installers with GitHub Actions.
- Test a clean install on a Windows machine without development tools.
- Publish versioned installers and release notes.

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
