// Gravações simultâneas na carteira: nada pode sumir nem vir em dobro.
// Usa um banco falso em memória, com demora e checagem de versão (updated_at).
import { describe, it, expect, vi, beforeEach } from "vitest";

globalThis.window ??= globalThis;
const docListeners = [];
globalThis.document = {
  addEventListener: (type, fn) => type === "visibilitychange" && docListeners.push(fn),
  removeEventListener: () => undefined,
  visibilityState: "visible",
};

const P = "perfil-teste";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lag = () => wait(Math.random() * 6);
let row;
let version = 0;
let writes = 0;

function wallets() {
  const q = { patch: null, filters: {} };
  const run = async () => {
    await lag();
    let data;
    if (q.patch) {
      const ok = !q.filters.updated_at || q.filters.updated_at === row.updated_at;
      if (ok) {
        row = { ...row, ...q.patch, updated_at: `v${++version}` };
        writes += 1;
      }
      data = ok ? [{ updated_at: row.updated_at }] : [];
    } else data = structuredClone(row);
    await lag();
    return { data, error: null };
  };
  const api = {
    select: () => api,
    update: (p) => ((q.patch = structuredClone(p)), api),
    insert: () => api,
    eq: (k, v) => ((q.filters[k] = v), api),
    maybeSingle: run,
    then: (a, b) => run().then(a, b),
  };
  return api;
}
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t) => (t === "wallets" ? wallets() : { insert: () => Promise.resolve({ error: null }) }),
  },
}));

/** Outro aparelho grava direto no banco. */
function otherDevice(change) {
  row = { ...structuredClone(row), updated_at: `v${++version}` };
  change(row);
}

let wallet;
beforeEach(async () => {
  docListeners.length = 0;
  writes = 0;
  row = { profile_id: P, crystals: 100, inventory: { cosmetics: [], equipped: {}, powerups: {} }, updated_at: `v${++version}` };
  vi.resetModules();
  wallet = await import("./wallet-store");
  await wallet.loadWallet(P, true);
});

const keys = Array.from({ length: 12 }, (_, i) => `emote:e${i}`);
async function claimLikePass() {
  for (const k of keys) {
    await wallet.grantCosmetic(k);
    await wallet.grantPowerup("double_lp", 1);
    await wallet.earn(10, "passe");
  }
}
function expectAll(extra = 0) {
  expect(row.crystals).toBe(100 + 120 + extra);
  expect([...row.inventory.cosmetics].sort()).toEqual([...keys].sort());
  expect(row.inventory.powerups.double_lp).toBe(12);
  expect(wallet.getWallet().crystals).toBe(row.crystals);
}

describe("gravações simultâneas", () => {
  it("ganhos em paralelo não apagam os itens entregues", async () => {
    const claim = claimLikePass();
    const extra = [];
    for (let i = 0; i < 10; i++) {
      await wait(8);
      extra.push(wallet.earn(5, "subiu de divisão"));
    }
    await Promise.all([claim, ...extra]);
    expectAll(50);
  });

  it("voltar para a aba no meio não perde nada", async () => {
    const claim = claimLikePass();
    for (let i = 0; i < 15; i++) {
      await wait(5);
      docListeners.forEach((fn) => fn());
    }
    await claim;
    await wait(40);
    expectAll();
  });

  it("junta com o que outro aparelho gravou", async () => {
    const claim = claimLikePass();
    for (let i = 0; i < 5; i++) {
      await wait(20);
      otherDevice((r) => (r.crystals += 7));
    }
    await claim;
    expectAll(35);
  });

  it("não gasta duas vezes quando o saldo já foi gasto em outro aparelho", async () => {
    otherDevice((r) => (r.crystals = 10));
    expect(await wallet.spend(80, "compra")).toBe(false);
    expect(row.crystals).toBe(10);
    expect(wallet.getWallet().crystals).toBe(10);
  });

  it("não grava por cima enquanto a carteira ainda está abrindo", async () => {
    row.inventory.cosmetics = ["emote:antigo"];
    vi.resetModules();
    const w = await import("./wallet-store");
    void w.loadWallet(P);
    await w.earn(5, "cedo");
    expect(row.crystals).toBe(105);
    expect(row.inventory.cosmetics).toEqual(["emote:antigo"]);
  });
});
