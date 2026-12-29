import { describe, it, expect } from "vitest";
import { HOME_TILE_KEYS, defaultHomeConfig, parseHomeConfig, sameHomeConfig } from "./home-config";

describe("configuração do Início", () => {
  it("sem nada salvo (ou lixo) usa o padrão", () => {
    for (const raw of [null, undefined, {}, "x", [], { order: 3, tiles: "a", hero: [1], hiddenBlocks: {} }]) {
      expect(parseHomeConfig(raw)).toEqual(defaultHomeConfig());
    }
  });

  it("a ordem antiga ganha os cartazes que faltam, sem repetir nem inventar", () => {
    const { order } = parseHomeConfig({ order: ["exam", "duel", "exam", "nada"] });
    expect(order.slice(0, 2)).toEqual(["exam", "duel"]);
    expect([...order].sort()).toEqual([...HOME_TILE_KEYS].sort());
  });

  it("quem já tinha o Início salvo ganha o cartaz do Parabel visível, sem mexer no resto", () => {
    const cfg = parseHomeConfig({ order: ["lightning", "pass", "missions", "duel", "exam"], tiles: { pass: { hidden: true } } });
    expect(cfg.order.at(-1)).toBe("parabel");
    expect(cfg.tiles).toEqual({ pass: { hidden: true } });
  });

  it("só aceita arte https e corta textos longos", () => {
    const cfg = parseHomeConfig({ tiles: { duel: { art: "javascript:alert(1)", title: "a".repeat(99) }, pass: { art: "https://x.y/a.webp" } } });
    expect(cfg.tiles.duel.art).toBeUndefined();
    expect(cfg.tiles.duel.title.length).toBe(28);
    expect(cfg.tiles.pass.art).toBe("https://x.y/a.webp");
  });

  it("campo vazio conta como padrão", () => {
    const cfg = { ...defaultHomeConfig(), tiles: { duel: { title: "  ", hidden: false } }, hero: { done: {} } };
    expect(sameHomeConfig(cfg, defaultHomeConfig())).toBe(true);
    expect(sameHomeConfig({ ...cfg, tiles: { duel: { hidden: true } } }, defaultHomeConfig())).toBe(false);
  });
});
