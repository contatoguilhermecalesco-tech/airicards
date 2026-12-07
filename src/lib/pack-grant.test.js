import { describe, it, expect, vi, beforeEach } from "vitest";

const decks = [];
const cards = [];
const packs = [];
vi.mock("@/lib/flashcards-store", () => ({
  createDeck: (name, description, color) => {
    const d = { id: `d${decks.length + 1}`, name, description, color };
    decks.push(d);
    return d;
  },
  createCard: (deckId, front, back, extras) => cards.push({ deckId, front, back, ...extras }),
  flushSave: async () => {},
}));
vi.mock("@/lib/wallet-store", () => ({
  getWallet: () => ({ packs }),
  markPackOwned: async (id) => packs.push(id),
}));

const { grantPackDeck, ownsPack, packHasDeck } = await import("./pack-grant");

const travel = { id: "pack.travel", name: "Pack Viagem", description: "30 cartas", payload: { cards: 30, theme: "travel" } };

describe("grantPackDeck", () => {
  beforeEach(() => {
    decks.length = 0;
    cards.length = 0;
    packs.length = 0;
  });

  it("cria o deck com todas as cartas e marca o pack como entregue", async () => {
    const id = await grantPackDeck(travel);
    expect(id).toBe("d1");
    expect(decks[0]).toMatchObject({ name: "Viagem", color: "blue" });
    expect(cards.filter((c) => c.deckId === "d1")).toHaveLength(30);
    expect(cards[0].source).toBe("pack:pack.travel");
    expect(ownsPack("pack.travel")).toBe(true);
  });

  it("não entrega duas vezes", async () => {
    await grantPackDeck(travel);
    expect(await grantPackDeck(travel)).toBeNull();
    expect(decks).toHaveLength(1);
  });

  it("pack sem conteúdo não é vendável", async () => {
    const empty = { ...travel, id: "pack.x", payload: { theme: "nada" } };
    expect(packHasDeck(empty)).toBe(false);
    expect(await grantPackDeck(empty)).toBeNull();
  });
});
