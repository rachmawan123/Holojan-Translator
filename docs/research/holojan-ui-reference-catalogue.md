# HoloJan UI Reference Catalogue

**Purpose:** Give the capture/OCR implementation a grounded list of HoloJan screen types, text categories and candidate capture regions before integrating a live game feed.

**Research baseline:** 3 December 2026  
**Target:** Windows PC version of HoloJan (ホロライブ麻雀 -ホロじゃん-)  
**Status:** Research reference only. This is not a pixel-perfect screen map, and it does not claim the OCR/capture implementation exists.

## 1. How to read this catalogue

Every observation is labelled by evidence strength:

- **Official reference:** Published on HoloJan's official website or official YouTube channel.
- **Preview-reported:** Described or pictured in a third-party hands-on/review. This can be a pre-release build and may differ from the current release.
- **Needs in-game verification:** The feature is known, but exact Japanese strings, visual location, scaling, timing or behavior must be confirmed against the installed PC client.
- **Candidate region:** A semantic screen area to inspect. It is deliberately not a hard-coded rectangle.

Do not use promotional compositions or pre-release images as the sole source for final OCR coordinates. The one real full-window screenshot from a current PC match should be used later to calibrate scaling and first-pass regions.

## 2. Research findings

### 2.1 Active Mahjong match

The official game introduction shows a four-player table with player/character panels around a central playfield and the player's hand along the lower edge. The Game8 hands-on review also describes HoloJan's in-match beginner assist: Shanten count, recommended discard guidance, desired-tile information and safe/dangerous tile indicators.

**Reference-backed elements to catalogue:**

- Central Mahjong table and discard/play area.
- Four player/character information areas.
- Player's own hand and discard area.
- Round/match and score information.
- Beginner-assist information, including Shanten and tile safety guidance.

**Still to verify in the live PC client:** exact screen coordinates, whether HUD positions change by aspect ratio, whether assist items can be hidden, and which elements are text versus icons/colour-only.

### 2.2 Beginner assist

The Game8 review reports a continuously visible Shanten count, a recommended tile/discard feature, and visual safety/danger indications for tiles against opponents. It also describes an assistance view that can show possible Yaku and the tiles required for them.

GAME Watch's hands-on preview describes three assist features by name:

| Japanese label as reported | Working English explanation | OCR/translation handling |
|---|---|---|
| オススメ牌表示 | Recommended tile display | Explain as a recommendation; do not imply the app itself recommends a move |
| 欲しい牌表示 | Wanted/needed tile display | Preserve tile names and counts |
| 役候補表示 | Candidate Yaku display | Translate Yaku names using Mahjong vocabulary |
| シャンテン数 | Shanten count | Display **SHANTEN** |
| 安牌 | Safe tile | Display **ANPAI** or "Safe tile" depending on context |
| 危険牌 | Dangerous tile | Display **KIKENPAI** or "Danger tile" depending on context |

The first three labels are terms reported in the GAME Watch preview. The exact rendering and wording in the live PC client must be confirmed. Some assist information may be conveyed by colour, highlighting or tile graphics rather than OCR-readable text.

### 2.3 Calls, Riichi and winning

HoloJan's preview material describes dedicated voices for the common calls and winning actions, including Pon, Chi, Kan, Riichi, Tsumo and Ron. It also describes character-specific cut-in effects for Riichi and Agari, and a Ron win example.

This confirms the game concepts and vocabulary we should support, but **voice cues are not proof that each term is always rendered as a readable on-screen label**.

| Japanese | Preferred display | Explanation |
|---|---|---|
| チー | **CHI** | Call a sequence |
| ポン | **PON** | Call a triplet |
| カン / 槓 | **KAN** | Declare a Kan |
| リーチ / 立直 | **RIICHI** | Declare a ready hand |
| ツモ | **TSUMO** | Self-draw win |
| ロン | **RON** | Win on another player's discard |
| 和了 / アガリ | **AGARI** | Winning hand / win result |
| 役 | **YAKU** | Qualifying hand pattern |
| 点数 | **SCORE** or context-specific scoring wording | Points / score |

**Terminology rule:** Never replace the primary label KAN with "Quad Call", RON with "Discard Win", or CHI with "Sequence Call". Put the explanation below or behind a help affordance.

### 2.4 Menus and modes

The official game website and published game-introduction material show a mode-selection area. The review material identifies these major modes:

| Japanese / game wording | Preferred display |
|---|---|
| ランクマッチ | Ranked Match |
| 大会 | Tournament |
| シングルモード | Single Mode |
| フレンドマッチ | Friend Match |
| 作成 | Create |
| 参加 | Join |
| 観戦 | Spectate |
| 牌譜 | Game Record / Replay (confirm the exact screen context) |

These should be handled as ordinary game UI translations, not Mahjong-native terms. Confirm all menu names against the current installed client before treating this table as final.

### 2.5 Lobby, character and story content

The official website presents a character area, while published previews describe a lobby with a selected supporter character and a separate original-story experience. Story scenes include character dialogue and speech bubbles.

Recommended behavior:

- Keep Hololive talent names and player names unchanged.
- Translate ordinary UI actions and descriptive dialogue.
- Do not transliterate character names automatically unless there is a consistent official English spelling.
- Keep dialogue separate from Mahjong call terminology.
- Avoid adding fan nicknames or inferred character identity to the glossary without a source.

### 2.6 Results, score announcements and effects

Preview material shows score-announcement/point reporting screens and character-specific Riichi/Agari effects. Some score and Yaku text may be static long enough for OCR; cut-ins and voice-linked animations may be too brief for a low-rate sample.

The capture scheduler should temporarily increase sampling when a large visual change or a likely modal/action region change is detected. That is a future optimization, not a current feature.

### 2.7 Beginner-friendly tile identity markers

A user-requested beginner aid is to place a compact identity marker in the **top-right corner of each recognized tile**. This is a tile-recognition overlay, not a translation of the game's UI text.

| Tile group | Tile identity | Corner marker |
|---|---|---|
| Characters (Manzu / 萬子) | 1–9 | **1–9** |
| Bamboo (Souzu / 索子) | 1–9 | **1–9** |
| Circles (Pinzu / 筒子) | 1–9 | **1–9** |
| Winds | East, South, West, North | **E**, **S**, **W**, **N** |
| Dragons | White, Green, Red | **WH**, **GR**, **RD** |

The number indicates rank; the original tile art continues to identify which numbered suit it belongs to. The honor abbreviations are deliberately distinct: **W** means West Wind, while **WH** means White Dragon. A hover/focus explanation should reveal the full tile name.

Display requirements:

- Keep the marker small, high-contrast and inside the tile's top-right corner.
- Preserve the original tile artwork and do not cover important symbols, red-five colouring or game status indicators.
- Make the labels optional with a beginner-label toggle.
- Render a marker only when the tile's identity is recognized confidently; leave uncertain tiles unchanged.
- Keep this feature separate from the Japanese text overlay and glossary.

This feature needs **visual tile recognition**, not OCR alone. It is planned for the HoloJan-specific tile-recognition phase; it is not implemented in the current text-preview build. Exact marker size and contrast should be calibrated against a real PC match screenshot.

## 3. Candidate semantic capture regions

The first capture implementation should capture the selected HoloJan window as a whole. These candidate regions describe where later region-of-interest (ROI) processing may be useful. **No fixed pixel coordinates are assigned yet.**

| Region ID | Semantic region | Text/data to look for | Priority | Evidence / caution |
|---|---|---|---|---|
| `match_table` | Whole match/table | Global match state, visible text and layout anchors | P0 | Official game introduction and preview screenshots |
| `player_huds` | Four player information areas | Player names, score, round/player status | P1 | Exact arrangement/scaling needs current-client check |
| `own_hand` | Player's hand area | Tile labels or adjacent helper text | P1 | Tile symbols are not always OCR text |
| `discard_rivers` | Discard areas | Tile faces, call context, player discards | P2 | Prefer image/tile recognition later; OCR alone is not enough |
| `assist_status` | Beginner-assist information | Shanten, safe/danger, desired tiles, Yaku candidates | P0 | Feature presence reported; exact panel location unverified |
| `action_prompt` | Transient call/win prompt | CHI, PON, KAN, RON, TSUMO, RIICHI | P0 | Exact on-screen text and duration must be captured live |
| `score_result` | Win/result/score overlay | AGARI, Yaku names, Han/Fu, score/point message | P1 | Modal and cut-in presentation may vary |
| `mode_select` | Mode-selection screen | Ranked, Tournament, Single, Friend, Spectate | P2 | Official and review references |
| `lobby_character` | Lobby and character selection | Character names, supporter labels, menu actions | P2 | Preserve talent names |
| `story_dialogue` | Original-story dialogue | Speech bubbles, speaker labels, narrative text | P2 | Text may animate/type in gradually |

Priority meanings:

- **P0:** Core information for the live translator; prioritize OCR and fast refresh.
- **P1:** Important during a match but usually less transient.
- **P2:** Useful outside the immediate Mahjong action; can use slower refresh or manual scan.

The labels above are design IDs, not names extracted from the game.

## 4. Capture and OCR strategy

### Baseline sampling

- Capture only the selected HoloJan window.
- Start with 1–2 processed frames per second.
- Resize only the OCR working copy; never alter HoloJan's own resolution or frame rate.
- Retain the newest frame only and discard stale frames.
- Skip OCR when the relevant image region has not changed.
- Keep the original captured frame transiently in memory; do not save or upload it by default.

### Adaptive sampling proposal

The initial overlay/capture proof should keep the capture rate conservative. The current starting proposal is:

1. Sample at about 3 FPS while the selected game window is stable, using a downscaled comparison frame.
2. Detect a meaningful visual change or modal transition.
3. Temporarily sample at up to about 8 FPS for a short bounded interval.
4. Return to the stable rate when the screen settles.

These are proposal values, not measured optima. The capture/overlay proof should verify correctness first; rate tuning and OCR load measurements happen after the selected-window pipeline is working.

### OCR output contract

Each OCR observation should keep these fields separate:

- `raw_text`: the exact recognized text before glossary matching.
- `normalized_text`: normalized Unicode text used for lookup.
- `confidence`: OCR confidence, if the engine exposes it.
- `bounding_box`: source-text rectangle in the captured frame's coordinate space; used to position the in-place translation overlay.
- `display_box`: final rectangle for the translated label after fitting the term to the source-text area.
- `tooltip_original`: original Japanese string retained for hover/focus disclosure.
- `tooltip_explanation`: Mahjong-native explanation displayed on hover/focus.
- `region_id`: semantic region, if known.
- `glossary_id`: matched term ID, if any.
- `display_term`: preferred Mahjong/UI wording or the offline Japanese-to-English result.
- `explanation`: optional clarification, especially for Mahjong-native terms.
- `translation_source`: `mahjong_glossary`, `offline_machine_translation`, `preserved_name`, or `untranslated`.
- `translation_confidence`: translation confidence when available; keep it separate from OCR confidence.
- `status`: `matched`, `translated`, `preserved`, `unknown`, `low_confidence`, or `needs_review`.

If the OCR confidence is low or the glossary has no entry, retain the raw text and mark it unknown. Do not cover or replace unknown text.

### In-place translation overlay

For a recognized word or compact text block, the native transparent overlay window uses the OCR source bounding box to place a readable English translation patch over the Japanese text, rather than adding a separate translation list. Mahjong glossary matches take priority (for example, カン becomes **KAN**); ordinary Japanese UI text uses the packaged offline Japanese-to-English fallback. Hovering or keyboard-focusing that label reveals the original Japanese text and a useful explanation where applicable. The original OCR text must remain available in metadata even while visually covered. If OCR or translation confidence is too low, leave the original pixels untouched. The overlay follows the selected game's window bounds and should pass mouse input through except at interactive labels.

## 5. Test matrix for the real PC client

When the capture milestone is ready, verify the following on the installed HoloJan PC version:

| Test | What to verify | Useful evidence |
|---|---|---|
| Normal match | Full table, player areas, hand and assists are captured | One full-window image |
| Resolution/scaling | Text remains readable at the user's normal window size and display scaling | Capture dimensions + one image |
| Action prompt | CHI/PON/KAN/RON/TSUMO/RIICHI can be detected while visible | Short capture or OCR diagnostic |
| Assist panel | Shanten, safe/danger, wanted tile and Yaku information are recognized correctly | Image with assist visible |
| Score result | Winning hand, Yaku and points are separated properly | Result screenshot |
| Menu | Mode text and buttons are recognized | Mode-select screenshot |
| Stable screen | OCR does not repeat the same result every frame | Event log / deduplicated OCR output |
| Performance | Translator sampling does not noticeably disrupt the match | CPU/GPU use and user's observation |
| Offline | Capture, OCR and glossary matching work with network disconnected | Offline test result |

## 6. What to ask the player for

Do not ask the player to upload a large screenshot collection. For the first calibration step, one original full-window PNG of a current PC match is enough to:

- Confirm the real window aspect ratio and screen composition.
- Check if the reference images resemble the release client.
- Identify likely first-pass OCR regions.
- Decide if the bottom hand, player HUDs and assist area need separate ROIs.

If an in-game prompt or score overlay cannot be seen in that one screenshot, use public videos for the first research pass and request a specific additional capture only when that feature is actively being implemented.

For OCR bug reports, collect the raw recognized string, confidence, bounding box and user-corrected expected text. Attach an image only when the user explicitly chooses to include it.

## 7. Reference sources

The following are research links, not assets copied into this repository. Screenshots and artwork remain the property of their respective rights holders.

### Official sources

1. [HoloJan official website](https://www.holo-jong.com/) — official game landing page, mode and character presentation.
2. [HoloJan official YouTube channel](https://www.youtube.com/@hololive_mahjong) — game introduction videos and beginner lessons, including lessons about honor tiles, calls and Riichi.
3. [Official channel: La+ Darknesss pre-release play stream](https://www.youtube.com/watch?v=82AxSld-ZzY) — pre-release gameplay footage. Use for general visual research, not final-client pixel calibration.

### Third-party hands-on references

4. [Game8 — HoloJan pre-release review (10 November 2026)](https://game8.jp/articles/570202) — describes the Shanten, safe/dangerous tile and Yaku-assist UI, plus mode selection and in-match effects. The article explicitly warns that some screens were under development and may differ from the final implementation.
5. [GAME Watch — HoloJan hands-on preview](https://game.watch.impress.co.jp/docs/preview/2156550.html) — discusses assist features and the character/lobby presentation.
6. [GAME Watch — custom elements and game details](https://game.watch.impress.co.jp/docs/news/2147809.html) — reports recommended-tile, desired-tile and Yaku-candidate assist features, plus character-specific game effects.

## 8. Important limitations

- Public references do not reveal exact current-client pixel coordinates.
- Preview/review screenshots may be from a development build.
- Voice lines do not prove that the same word is visible as on-screen text.
- Some assistance is visual/icon-based and may require image recognition, not OCR.
- Character dialogue and decorative effects may be animated and need a different sampling policy.
- This catalogue does not authorize copying HoloJan game art/assets into the app.

**Next implementation target:** Phase 1 — capture + overlay proof. Select the HoloJan window, show a live diagnostic capture, place a manual calibration patch over a visible Japanese word, prove transparent areas pass clicks through to the game, and verify alignment after moving/resizing/minimizing the target. OCR is deliberately out of scope until this passes. See [the Phase 1 proof checklist](../architecture/phase-1-capture-overlay-proof.md).
