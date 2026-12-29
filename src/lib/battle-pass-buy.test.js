// Compra do Passe Premium com o código real da carteira e um banco em memória.
import { mock, test, expect, beforeEach } from "bun:test";

const db = { wallets: {}, ledger: [] };
let version = 1;
const stamp = () => "v" + version++;
let meta = {};

function from(table) {
  const filters = {};
  let patch = null;
  const q = {
    select: () => q,
    eq: (k, v) => ((filters[k] = v), q),
    update: (p) => ((patch = p), q),
    insert: (p) => (table === "arlys_ledger" && db.ledger.push(p), q),
    maybeSingle: async () => ({ data: structuredClone(db.wallets[filters.profile_id]), error: null }),
    then: (ok, no) => Promise.resolve().then(() => {
      if (!patch) return { data: [], error: null };
      const row = db.wallets[filters.profile_id];
      if (filters.updated_at && row.updated_at !== filters.updated_at) return { data: [], error: null };
      Object.assign(row, structuredClone(patch), { updated_at: stamp() });
      return { data: [{ updated_at: row.updated_at }], error: null };
    }).then(ok, no),
  };
  return q;
}

mock.module("@/integrations/supabase/client", () => ({ supabase: { from } }));
mock.module("@/lib/flashcards-store", () => ({
  getMeta: (k) => meta[k],
  setMeta: (k, v) => void (meta[k] = structuredClone(v)),
  isStoreHydrated: () => true,
  useMeta: () => null,
  getStreak: () => 0,
}));
mock.module("@/lib/profile", () => ({ getCurrentProfile: () => ({ id: "teste" }) }));
mock.module("@/lib/rank-store", () => ({ awardLp: () => {} }));
mock.module("@/lib/shop", () => ({ listShopItems: async () => [] }));
mock.module("@/lib/pack-grant", () => ({ packHasDeck: () => false, ownsPack: () => false, grantPackDeck: async () => false }));
mock.module("sonner", () => ({ toast: Object.assign(() => {}, { success() {}, error() {} }) }));
mock.module("@/lib/battle-pass-config", () => ({
  passConfigOf: () => null,
  passConfigReady: () => true,
  passNow: () => new Date(2027, 0, 1, 0, 1),
}));

const { applyPassConfig, defaultPassConfig } = await import("@/lib/battle-pass");
applyPassConfig({ ...defaultPassConfig(), premiumPrice: 250 });
const { loadWallet } = await import("@/lib/wallet-store");
const { buyPremium, canClaim, claimLevel, getPass } = await import("@/lib/battle-pass-store");

const saldo = () => db.wallets.teste.crystals;
async function abrir(crystals) {
  db.wallets.teste = { profile_id: "teste", crystals, inventory: { cosmetics: ["title:x"] }, updated_at: stamp() };
  await loadWallet("teste", true);
}

beforeEach(() => {
  meta = {};
  db.ledger = [];
});

test("cobra uma vez, libera o Premium e registra no extrato", async () => {
  await abrir(1000);
  expect(await buyPremium()).toBe("ok");
  expect(saldo()).toBe(750);
  expect(meta.battlePass.premium).toBe(true);
  expect(db.ledger.map((l) => l.amount)).toEqual([-250]);
  expect(await buyPremium()).toBe("owned");
  expect(saldo()).toBe(750);
  expect(db.wallets.teste.inventory.cosmetics).toContain("title:x");
});

test("saldo exato compra; faltando 1 não cobra nada", async () => {
  await abrir(250);
  expect(await buyPremium()).toBe("ok");
  expect(saldo()).toBe(0);
  meta = {};
  await abrir(249);
  expect(await buyPremium()).toBe("no_funds");
  expect(saldo()).toBe(249);
  expect(getPass().premium).toBe(false);
});

test("dois toques ao mesmo tempo cobram uma vez só", async () => {
  await abrir(1000);
  expect(await Promise.all([buyPremium(), buyPremium()])).toEqual(["ok", "busy"]);
  expect(saldo()).toBe(750);
});

test("saldo gasto em outro aparelho não libera o Premium", async () => {
  await abrir(300);
  Object.assign(db.wallets.teste, { crystals: 100, updated_at: stamp() });
  expect(await buyPremium()).toBe("no_funds");
  expect(saldo()).toBe(100);
  expect(getPass().premium).toBe(false);
});

test("sem internet não cobra nem libera", async () => {
  await abrir(1000);
  const real = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  try {
    expect(await buyPremium()).toBe("offline");
  } finally {
    Object.defineProperty(globalThis, "navigator", real);
  }
  expect(saldo()).toBe(1000);
  expect(getPass().premium).toBe(false);
});

test("níveis já alcançados liberam na compra, uma vez cada", async () => {
  await abrir(1000);
  meta.battlePass = { ...getPass(), xp: 700 };
  expect(canClaim(getPass(), 1, "premium")).toBe(false);
  await buyPremium();
  expect(getPass().xp).toBe(700);
  expect((await claimLevel(1, "premium")).length).toBeGreaterThan(0);
  expect(await claimLevel(1, "premium")).toBeNull();
  expect(db.wallets.teste.inventory.cosmetics).toHaveLength(2);
});
