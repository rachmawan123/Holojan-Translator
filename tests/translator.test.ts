import { describe, expect, it } from "vitest";
import { GLOSSARY } from "../src/data/glossary";
import { filterGlossary, findTranslations } from "../src/translator";

describe("Mahjong-native glossary matching", () => {
  it("maps カン to KAN, not a literal English label", () => {
    const result = findTranslations("カン", GLOSSARY);
    expect(result).toHaveLength(1);
    expect(result[0].term.display).toBe("KAN");
  });

  it("keeps KAN as the displayed term and provides a Mahjong explanation", () => {
    const kan = GLOSSARY.find((term) => term.id === "kan");
    expect(kan?.display).toBe("KAN");
    expect(kan?.display).not.toBe("Quad Call");
    expect(kan?.explanation).toContain("four identical tiles");
    expect(kan?.explanation).toContain("replacement draw");
  });

  it("recognizes the kanji spelling 槓", () => {
    const result = findTranslations("槓", GLOSSARY);
    expect(result[0].term.display).toBe("KAN");
  });

  it("maps Ron and Chi to their accepted table terms", () => {
    expect(findTranslations("ロン", GLOSSARY)[0].term.display).toBe("RON");
    expect(findTranslations("チー", GLOSSARY)[0].term.display).toBe("CHI");
  });

  it("matches Japanese terms inside a longer OCR string", () => {
    const result = findTranslations("プレイヤー：ロンできます", GLOSSARY);
    expect(result.map((match) => match.term.display)).toContain("RON");
  });

  it("prefers the longest overlapping term", () => {
    const result = findTranslations("役満", GLOSSARY);
    expect(result).toHaveLength(1);
    expect(result[0].term.display).toBe("YAKUMAN");
  });

  it("matches romanized glossary aliases without case sensitivity", () => {
    expect(findTranslations("riichi", GLOSSARY)[0].term.display).toBe("RIICHI");
  });

  it("filters the glossary by Japanese source and display term", () => {
    expect(filterGlossary(GLOSSARY, "カン").map((term) => term.display)).toContain("KAN");
    expect(filterGlossary(GLOSSARY, "TSUMO").map((term) => term.display)).toContain("TSUMO");
  });

  it("returns no guesses for unknown text", () => {
    expect(findTranslations("未知の文章", GLOSSARY)).toEqual([]);
  });
});
