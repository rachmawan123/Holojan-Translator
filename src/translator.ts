import type { MahjongTerm } from "./data/glossary";

export interface TranslationMatch {
  term: MahjongTerm;
  matchedText: string;
  start: number;
  end: number;
}

export function normalizeText(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase();
}

/**
 * Finds glossary terms embedded in screen text or typed text.
 * Longer matches win when entries overlap (役満 resolves to YAKUMAN, not YAKU).
 */
export function findTranslations(input: string, glossary: MahjongTerm[]): TranslationMatch[] {
  const trimmed = input.trim();
  const normalizedInput = normalizeText(trimmed);
  if (!normalizedInput) return [];

  const candidates: TranslationMatch[] = [];

  for (const term of glossary) {
    const forms = [...term.japanese, term.display, ...(term.aliases ?? [])];
    let best: TranslationMatch | undefined;

    for (const form of forms) {
      const normalizedForm = normalizeText(form.trim());
      if (!normalizedForm) continue;

      // Latin aliases are accepted as whole words to avoid matching CHI inside RIICHI.
      const isLatin = /^[a-z0-9 ]+$/i.test(form);
      let start = -1;
      if (isLatin) {
        if (normalizedInput.trim() === normalizedForm) start = 0;
        else {
          const escaped = normalizedForm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const expression = new RegExp("(^|[^a-z0-9])(" + escaped + ")(?=$|[^a-z0-9])", "i");
          const found = expression.exec(normalizedInput);
          if (found) start = found.index + found[1].length;
        }
      } else {
        start = normalizedInput.indexOf(normalizedForm);
      }

      if (start < 0) continue;
      const candidate: TranslationMatch = {
        term,
        matchedText: trimmed.slice(start, start + form.length),
        start,
        end: start + normalizedForm.length
      };
      if (!best || candidate.end - candidate.start > best.end - best.start) best = candidate;
    }
    if (best) candidates.push(best);
  }

  candidates.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

  const accepted: TranslationMatch[] = [];
  for (const candidate of candidates) {
    const overlaps = accepted.some((item) => candidate.start < item.end && candidate.end > item.start);
    if (!overlaps) accepted.push(candidate);
  }
  return accepted;
}

export function filterGlossary(glossary: MahjongTerm[], query: string): MahjongTerm[] {
  const normalizedQuery = normalizeText(query.trim());
  if (!normalizedQuery) return glossary;

  return glossary.filter((term) => {
    const searchable = [
      ...term.japanese, term.display, term.explanation, term.category, ...(term.aliases ?? [])
    ].join(" ");
    return normalizeText(searchable).includes(normalizedQuery);
  });
}
