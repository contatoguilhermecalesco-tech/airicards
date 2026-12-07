import { describe, it, expect } from "vitest";
import { quoteBundle, shortLabel } from "./bundle-quote";

const item = (id, price, kind = "cosmetic") => ({ id, price, kind, payload: { slot: "badge", key: id } });
const bundle = { id: "b", price: 1000, kind: "bundle", payload: {} };
const kids = [item("a", 400), item("b1", 400), item("c", 200)];

describe("quoteBundle", () => {
  it("sem nada comprado cobra o preço cheio", () => {
    expect(quoteBundle(bundle, kids, () => false)).toMatchObject({ price: 1000, owned: 0, missing: 3 });
  });
  it("cobra só a fração do valor que falta", () => {
    // falta 400+200 de 1000 em valor avulso → 60%
    expect(quoteBundle(bundle, kids, (c) => c.id === "b1")).toMatchObject({ price: 600, owned: 1, missing: 2 });
  });
  it("tudo comprado → nada a pagar", () => {
    expect(quoteBundle(bundle, kids, () => true)).toMatchObject({ price: 0, missing: 0 });
  });
  it("power-up nunca conta como já tido", () => {
    const q = quoteBundle(bundle, [item("a", 500), item("p", 500, "powerup")], () => true);
    expect(q).toMatchObject({ owned: 1, missing: 1, price: 500 });
  });
  it("bundle grátis continua grátis", () => {
    expect(quoteBundle({ ...bundle, price: 0 }, kids, (c) => c.id === "a").price).toBe(0);
  });
});

describe("shortLabel", () => {
  it("singular e plural", () => {
    expect(shortLabel(1)).toBe("Falta 1 ✦");
    expect(shortLabel(30)).toBe("Faltam 30 ✦");
  });
});
