import { invoke, isTauri } from "@tauri-apps/api/core";
import { GLOSSARY, type MahjongTerm } from "./data/glossary";
import { filterGlossary, findTranslations, type TranslationMatch } from "./translator";
import "./style.css";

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

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderTranslationCard(match: TranslationMatch): HTMLElement {
  const card = element("article", "translation-card lens-card");
  const top = element("div", "translation-card-top");
  top.append(
    element("span", "translation-source-label", "SCREEN TEXT"),
    element("span", "term-category", match.term.category)
  );

  const previewLine = element("div", "lens-preview-line");
  const originalText = element("span", "lens-original-underlay", match.matchedText);
  originalText.setAttribute("aria-hidden", "true");

  const overlay = element("div", "lens-term-wrap");
  const tooltipId = "term-tooltip-" + match.term.id + "-" + Math.random().toString(36).slice(2, 8);
  const translatedButton = element("button", "lens-term-button");
  translatedButton.type = "button";
  translatedButton.setAttribute("aria-describedby", tooltipId);
  translatedButton.setAttribute(
    "aria-label",
    match.term.display + ". Original Japanese: " + match.matchedText + ". " + match.term.explanation
  );
  translatedButton.append(
    element("strong", "lens-term-label", match.term.display),
    element("span", "lens-info-mark", "ⓘ")
  );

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
  button.append(
    element("span", "glossary-japanese", term.japanese[0] ?? ""),
    copy,
    element("span", "glossary-arrow", "↗")
  );
  button.addEventListener("click", () => {
    sourceInput.value = term.japanese[0] ?? term.display;
    renderMatches();
  });
  return button;
}

function renderGlossary(query = ""): void {
  const entries = filterGlossary(GLOSSARY, query);
  glossaryList.replaceChildren();
  glossaryCount.textContent = String(entries.length);
  if (entries.length === 0) {
    glossaryList.append(element("p", "list-empty", "No matching terms."));
    return;
  }
  for (const term of entries) glossaryList.append(renderGlossaryItem(term));
}

translateButton.addEventListener("click", renderMatches);
sourceInput.addEventListener("input", renderMatches);
glossarySearch.addEventListener("input", () => renderGlossary(glossarySearch.value));

document.querySelectorAll<HTMLButtonElement>("[data-sample]").forEach((button) => {
  button.addEventListener("click", () => {
    sourceInput.value = button.dataset.sample ?? "";
    renderMatches();
    sourceInput.focus();
  });
});

async function loadDesktopStatus(): Promise<void> {
  if (!isTauri()) {
    runtimeStatus.textContent = "Browser preview";
    appVersion.textContent = "WEB";
    return;
  }
  try {
    const version = await invoke<string>("get_app_version");
    runtimeStatus.textContent = "Desktop shell ready";
    appVersion.textContent = "v" + version;
  } catch {
    runtimeStatus.textContent = "Desktop shell";
    appVersion.textContent = "DEV";
  }
}

renderGlossary();
renderMatches();
void loadDesktopStatus();
