import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { GLOSSARY, type MahjongTerm } from "./data/glossary";
import { filterGlossary, findTranslations, type TranslationMatch } from "./translator";
import "./style.css";

interface CaptureWindowOption { hwnd: string; title: string; width: number; height: number; processId: number; isTestFixture: boolean }
interface CaptureFramePayload { jpegBase64: string; width: number; height: number; previewWidth: number; previewHeight: number; capturedAtMs: number }
interface CaptureStatusPayload { status: string; message: string; targetTitle: string | null }
interface CaptureGeometryPayload { x: number; y: number; width: number; height: number; dpi: number; dpiScale: number }

function requiredElement<T extends HTMLElement>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error("Missing required UI element: " + selector);
  return node;
}

const sourceInput = requiredElement<HTMLTextAreaElement>("#source-text");
const translateButton = requiredElement<HTMLButtonElement>("#translate-button");
const translationResults = requiredElement<HTMLDivElement>("#translation-results");
const matchCount = requiredElement<HTMLSpanElement>("#match-count");
const glossaryList = requiredElement<HTMLDivElement>("#glossary-list");
const glossarySearch = requiredElement<HTMLInputElement>("#glossary-search");
const glossaryCount = requiredElement<HTMLSpanElement>("#glossary-count");
const runtimeStatus = requiredElement<HTMLSpanElement>("#runtime-status");
const appVersion = requiredElement<HTMLSpanElement>("#app-version");
const windowSelect = requiredElement<HTMLSelectElement>("#target-window-select");
const refreshWindowButton = requiredElement<HTMLButtonElement>("#refresh-window-button");
const selectWindowButton = requiredElement<HTMLButtonElement>("#select-window-button");
const startCaptureButton = requiredElement<HTMLButtonElement>("#start-capture-button");
const stopCaptureButton = requiredElement<HTMLButtonElement>("#stop-capture-button");
const captureStatePill = requiredElement<HTMLSpanElement>("#capture-state-pill");
const captureTargetStatus = requiredElement<HTMLSpanElement>("#capture-target-status");
const capturePreview = requiredElement<HTMLImageElement>("#capture-preview-image");
const capturePreviewPlaceholder = requiredElement<HTMLDivElement>("#capture-preview-placeholder");
const captureFrameSize = requiredElement<HTMLSpanElement>("#capture-frame-size");
const captureTargetGeometry = requiredElement<HTMLSpanElement>("#capture-target-geometry");
const showCaptureFixtureButton = requiredElement<HTMLButtonElement>("#show-capture-fixture-button");
const hideCaptureFixtureButton = requiredElement<HTMLButtonElement>("#hide-capture-fixture-button");

let availableWindows: CaptureWindowOption[] = [];
let selectedWindowTitle: string | null = null;
let selectedWindowIsFixture = false;
let captureRunning = false;
const desktop = isTauri();

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderTranslationCard(match: TranslationMatch): HTMLElement {
  const card = element("article", "translation-card lens-card");
  const top = element("div", "translation-card-top");
  top.append(element("span", "translation-source-label", "SCREEN TEXT"), element("span", "term-category", match.term.category));
  const previewLine = element("div", "lens-preview-line");
  const originalText = element("span", "lens-original-underlay", match.matchedText);
  originalText.setAttribute("aria-hidden", "true");
  const overlay = element("div", "lens-term-wrap");
  const tooltipId = "term-tooltip-" + match.term.id + "-" + Math.random().toString(36).slice(2, 8);
  const translatedButton = element("button", "lens-term-button");
  translatedButton.type = "button";
  translatedButton.setAttribute("aria-describedby", tooltipId);
  translatedButton.setAttribute("aria-label", match.term.display + ". Original Japanese: " + match.matchedText + ". " + match.term.explanation);
  translatedButton.append(element("strong", "lens-term-label", match.term.display), element("span", "lens-info-mark", "ⓘ"));
  const tooltip = element("div", "lens-tooltip");
  tooltip.id = tooltipId;
  tooltip.setAttribute("role", "tooltip");
  tooltip.append(
    element("span", "lens-tooltip-kicker", "ORIGINAL JAPANESE"),
    element("strong", "lens-tooltip-source", match.matchedText),
    element("span", "lens-tooltip-kicker lens-tooltip-explain-label", "MAHJONG EXPLANATION"),
    element("p", "lens-tooltip-explanation", match.term.explanation)
  );
  overlay.append(translatedButton, tooltip);
  previewLine.append(originalText, overlay);
  card.append(top, previewLine);
  return card;
}

function renderMatches(): void {
  const matches = findTranslations(sourceInput.value, GLOSSARY);
  translationResults.replaceChildren();
  matchCount.textContent = matches.length + (matches.length === 1 ? " match" : " matches");
  if (matches.length === 0) {
    translationResults.className = "translation-results empty-state";
    translationResults.append(
      element("div", "empty-icon", "あ"),
      element("strong", "", sourceInput.value.trim() ? "No glossary match found" : "Your translation will appear here"),
      element("p", "", sourceInput.value.trim()
        ? "This starter glossary does not recognize that text yet. Unknown text is not automatically guessed."
        : "Enter Japanese text above or choose a quick example.")
    );
    return;
  }
  translationResults.className = "translation-results";
  for (const match of matches) translationResults.append(renderTranslationCard(match));
}

function renderGlossaryItem(term: MahjongTerm): HTMLElement {
  const button = element("button", "glossary-item");
  button.type = "button";
  button.setAttribute("aria-label", "Try " + term.display);
  const copy = element("span", "glossary-term-copy");
  copy.append(element("strong", "", term.display), element("small", "", term.category));
  button.append(element("span", "glossary-japanese", term.japanese[0] ?? ""), copy, element("span", "glossary-arrow", "↗"));
  button.addEventListener("click", () => { sourceInput.value = term.japanese[0] ?? term.display; renderMatches(); });
  return button;
}

function renderGlossary(query = ""): void {
  const entries = filterGlossary(GLOSSARY, query);
  glossaryList.replaceChildren();
  glossaryCount.textContent = String(entries.length);
  if (entries.length === 0) { glossaryList.append(element("p", "list-empty", "No matching terms.")); return; }
  for (const term of entries) glossaryList.append(renderGlossaryItem(term));
}

function updateCaptureControls(): void {
  const hasSelection = selectedWindowTitle !== null;
  windowSelect.disabled = !desktop || captureRunning;
  refreshWindowButton.disabled = !desktop || captureRunning;
  selectWindowButton.disabled = !desktop || captureRunning || !windowSelect.value;
  startCaptureButton.disabled = !desktop || captureRunning || !hasSelection;
  stopCaptureButton.disabled = !desktop || !captureRunning;
  showCaptureFixtureButton.disabled = !desktop;
  hideCaptureFixtureButton.disabled = !desktop;
}

function setCaptureStatus(status: string, message: string, targetTitle = selectedWindowTitle): void {
  captureStatePill.textContent = status.toUpperCase();
  captureTargetStatus.textContent = message;
  if (targetTitle) selectedWindowTitle = targetTitle;
  if (status === "stopped" || status === "closed" || status === "error") captureRunning = false;
  else if (status === "capturing" || status === "minimized" || status === "background") captureRunning = true;
  if (status === "closed") selectedWindowTitle = null;
  updateCaptureControls();
}

async function refreshAvailableWindows(): Promise<void> {
  if (!desktop) return;
  refreshWindowButton.disabled = true;
  captureTargetStatus.textContent = "Looking for open windows…";
  try {
    availableWindows = await invoke<CaptureWindowOption[]>("list_capture_windows");
    const previous = windowSelect.value;
    windowSelect.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = availableWindows.length ? "Choose the HoloJan game window…" : "No capturable windows found";
    windowSelect.append(placeholder);
    for (const item of availableWindows) {
      const option = document.createElement("option");
      option.value = item.hwnd;
      option.textContent = (item.isTestFixture ? "[TEST FIXTURE] " : "") +
        item.title + " · " + item.width + "×" + item.height;
      windowSelect.append(option);
    }
    if (availableWindows.some((item) => item.hwnd === previous)) windowSelect.value = previous;
    captureTargetStatus.textContent = availableWindows.length
      ? availableWindows.length + " window(s) found · Choose HoloJan"
      : "No windows found · Open HoloJan or the diagnostic test window, then refresh";
  } catch (error) {
    captureTargetStatus.textContent = "Could not list windows: " + String(error);
  } finally { updateCaptureControls(); }
}

async function showCaptureFixture(): Promise<void> {
  try {
    await invoke("show_capture_test_fixture");
    await refreshAvailableWindows();
    captureTargetStatus.textContent = "Diagnostic test window opened · select [TEST FIXTURE] from the window list";
  } catch (error) {
    captureTargetStatus.textContent = "Could not open diagnostic test window: " + String(error);
  }
}

async function hideCaptureFixture(): Promise<void> {
  try {
    await invoke("hide_capture_test_fixture");
    await refreshAvailableWindows();
    if (selectedWindowIsFixture) {
      selectedWindowTitle = null;
      selectedWindowIsFixture = false;
      captureRunning = false;
      setCaptureStatus("stopped", "Diagnostic test window closed · capture stopped", null);
    }
  } catch (error) {
    captureTargetStatus.textContent = "Could not close diagnostic test window: " + String(error);
  }
}

async function selectTargetWindow(): Promise<void> {
  const hwnd = windowSelect.value;
  if (!availableWindows.some((item) => item.hwnd === hwnd)) return;
  selectWindowButton.disabled = true;
  try {
    const result = await invoke<CaptureWindowOption>("select_capture_window", { hwnd });
    selectedWindowTitle = result.title;
    selectedWindowIsFixture = result.isTestFixture;
    captureTargetGeometry.textContent = "Window: " + result.width + "×" + result.height +
      (result.isTestFixture ? " · synthetic test target" : "");
    setCaptureStatus("selected", "Selected: " + result.title + " · press Start Capture", result.title);
  } catch (error) { setCaptureStatus("error", "Could not select window: " + String(error)); }
}

async function startGameCapture(): Promise<void> {
  startCaptureButton.disabled = true;
  try {
    await invoke("start_capture");
    captureRunning = true;
    setCaptureStatus("capturing", "Capturing " + (selectedWindowTitle ?? "selected game") + " · bring the target to the foreground");
    if (selectedWindowIsFixture) {
      await invoke("focus_capture_test_fixture");
      setCaptureStatus("capturing", "Test fixture focused · verify the preview, overlay patch and click-through button");
    }
  } catch (error) { setCaptureStatus("error", "Capture could not start: " + String(error)); }
}

async function stopGameCapture(): Promise<void> {
  stopCaptureButton.disabled = true;
  try {
    await invoke("stop_capture");
    captureRunning = false;
    capturePreview.hidden = true;
    capturePreview.removeAttribute("src");
    capturePreviewPlaceholder.hidden = false;
    captureFrameSize.textContent = "Frame: —";
    setCaptureStatus("stopped", selectedWindowTitle
      ? "Selected: " + selectedWindowTitle + " · Capture stopped"
      : "No game selected · Capture stopped");
  } catch (error) { setCaptureStatus("error", "Could not stop capture: " + String(error)); }
}

async function bindCaptureEvents(): Promise<void> {
  await listen<CaptureFramePayload>("capture-frame", (event) => {
    const frame = event.payload;
    capturePreview.src = "data:image/jpeg;base64," + frame.jpegBase64;
    capturePreview.hidden = false;
    capturePreviewPlaceholder.hidden = true;
    captureFrameSize.textContent = "Frame: " + frame.width + "×" + frame.height;
  });
  await listen<CaptureStatusPayload>("capture-status", (event) => {
    const payload = event.payload;
    setCaptureStatus(payload.status, payload.message, payload.targetTitle ?? selectedWindowTitle);
  });
  await listen("capture-session-ended", () => {
    captureRunning = false;
    setCaptureStatus("stopped", selectedWindowTitle ? "Capture ended · " + selectedWindowTitle : "Capture ended");
  });
  await listen<CaptureGeometryPayload>("capture-target-geometry", (event) => {
    const geometry = event.payload;
    captureTargetGeometry.textContent = "Window: " + geometry.width + "×" + geometry.height +
      " · DPI " + geometry.dpi + " (" + Math.round(geometry.dpiScale * 100) + "%)";
  });
}

translateButton.addEventListener("click", renderMatches);
sourceInput.addEventListener("input", renderMatches);
glossarySearch.addEventListener("input", () => renderGlossary(glossarySearch.value));
windowSelect.addEventListener("change", updateCaptureControls);
refreshWindowButton.addEventListener("click", () => void refreshAvailableWindows());
showCaptureFixtureButton.addEventListener("click", () => void showCaptureFixture());
hideCaptureFixtureButton.addEventListener("click", () => void hideCaptureFixture());
selectWindowButton.addEventListener("click", () => void selectTargetWindow());
startCaptureButton.addEventListener("click", () => void startGameCapture());
stopCaptureButton.addEventListener("click", () => void stopGameCapture());

document.querySelectorAll<HTMLButtonElement>("[data-sample]").forEach((button) => {
  button.addEventListener("click", () => { sourceInput.value = button.dataset.sample ?? ""; renderMatches(); sourceInput.focus(); });
});

async function loadDesktopStatus(): Promise<void> {
  if (!desktop) {
    runtimeStatus.textContent = "Browser preview";
    appVersion.textContent = "WEB";
    captureStatePill.textContent = "WINDOWS APP ONLY";
    captureTargetStatus.textContent = "Install the Windows desktop build to use game capture";
    updateCaptureControls();
    return;
  }
  try {
    const version = await invoke<string>("get_app_version");
    runtimeStatus.textContent = "Desktop shell ready";
    appVersion.textContent = "v" + version;
    await bindCaptureEvents();
    await refreshAvailableWindows();
  } catch (error) {
    runtimeStatus.textContent = "Desktop shell";
    captureTargetStatus.textContent = "Desktop capture backend unavailable: " + String(error);
    updateCaptureControls();
  }
}

renderGlossary();
renderMatches();
updateCaptureControls();
void loadDesktopStatus();
