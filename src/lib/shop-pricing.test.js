import { describe, it, expect } from "vitest";
import { bundlePrice, deckPrice, normalizeRarity, rarityForPrice, standardPrice } from "./shop-pricing";

describe("shop pricing", () => {
  it("normaliza raridades em português", () => {
    expect(normalizeRarity("mitico")).toBe("mythic");
    expect(normalizeRarity("Lendário")).toBe("legendary");
    expect(normalizeRarity("epic")).toBe("epic");
    expect(normalizeRarity("xyz")).toBeNull();
    expect(normalizeRarity(undefined)).toBeNull();
  });
  it("preço de decks e packs por carta", () => {
    expect(deckPrice(20)).toBe(40);
    expect(deckPrice(25)).toBe(50);
    expect(deckPrice(45)).toBe(90);
    expect(deckPrice(5)).toBe(40);
  });
  it("bundle com 40% de desconto arredondado", () => {
    expect(bundlePrice([350, 350, 180])).toBe(530);
    expect(bundlePrice([])).toBe(0);
  });
  it("preço padrão por tipo", () => {
    expect(standardPrice({ kind: "cosmetic", price: 400, payload: {} }, "mythic")).toBe(350);
    expect(standardPrice({ kind: "cosmetic", price: 150, payload: { chroma_of: "x" } }, "mythic")).toBe(60);
    expect(standardPrice({ kind: "cosmetic", price: 0, payload: {} }, "mythic")).toBe(0);
    expect(standardPrice({ kind: "powerup", price: 260, payload: { effect: "double_arlys" } }, "rare")).toBe(120);
    expect(standardPrice({ kind: "pack", price: 210, payload: { cards: 45 } }, "rare")).toBe(90);
  });
  it("raridade pelo preço segue a tabela", () => {
    expect(rarityForPrice(40)).toBe("common");
    expect(rarityForPrice(100)).toBe("rare");
    expect(rarityForPrice(180)).toBe("epic");
    expect(rarityForPrice(260)).toBe("legendary");
    expect(rarityForPrice(350)).toBe("mythic");
  });
});
