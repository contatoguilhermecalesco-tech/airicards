import { test, expect } from "bun:test";
import { CHRISTMAS_BUNDLE, isChristmasSnow } from "./christmas-bundle";

test("bundle natalino contém apenas toquinha, aura e neve", () => {
  expect(CHRISTMAS_BUNDLE.items).toEqual([
    "cosmetic.frame.toquinha_natal", "cosmetic.aura.natal", "cosmetic.overlay.neve_natal",
  ]);
});
test("preço do mini bundle é 380 Arlys", () => {
  expect(CHRISTMAS_BUNDLE.price).toBe(380);
});
test("neve só aparece quando o overlay natalino está equipado", () => {
  expect(isChristmasSnow("overlay:neve_natal")).toBe(true);
  expect(isChristmasSnow("effect:neve_natal")).toBe(false);
  expect(isChristmasSnow(undefined)).toBe(false);
  expect(isChristmasSnow("overlay:chuva_sakura")).toBe(false);
});