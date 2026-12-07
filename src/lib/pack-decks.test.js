import { describe, it, expect } from "vitest";
import { PACK_DECKS, packDeckFor } from "./pack-decks";

// Quantidade prometida na descrição de cada pack da loja.
const PROMISED = { slang: 25, cinema: 35, tech: 40, food: 30, idioms: 45, business: 40, travel: 30 };

describe("pack decks", () => {
  for (const [theme, n] of Object.entries(PROMISED)) {
    it(`${theme} tem ${n} cartas sem repetir`, () => {
      const cards = PACK_DECKS[theme].cards;
      expect(cards).toHaveLength(n);
      expect(new Set(cards.map((c) => c[0])).size).toBe(n);
      for (const [front, back] of cards) {
        expect(front.trim()).not.toBe("");
        expect(back.trim()).not.toBe("");
      }
    });
  }
  it("acha o deck pelo tema do payload", () => {
    expect(packDeckFor({ cards: 25, theme: "slang" })).toBe(PACK_DECKS.slang);
    expect(packDeckFor({ theme: "nada" })).toBeNull();
    expect(packDeckFor(null)).toBeNull();
  });
});
