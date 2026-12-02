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
- Show detected text and its mahjong-native term.
- Make the panel movable, resizable, translucent and always-on-top.
- Add pause, hide and capture-rate controls.
- Avoid covering the tile hand and important game controls.

### Phase 5 — HoloJan-specific polish
- Tune against real HoloJan screenshots and game states.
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
