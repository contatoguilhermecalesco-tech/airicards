// Testa os 3 power-ups novos (Dica Arcana, Amuleto da Promoção, Troca de
// Missão) com um banco falso em memória — nada é gravado no Supabase.
import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------- ambiente de "navegador" mínimo ----------
const memory = new Map();
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => undefined;
globalThis.removeEventListener ??= () => undefined;
globalThis.document ??= { addEventListener: () => undefined, removeEventListener: () => undefined, visibilityState: "visible", hidden: false };
globalThis.localStorage ??= {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
};

// ---------- Supabase falso ----------
const db = { tables: {} };
let version = 0;
function rowsOf(table) {
  return (db.tables[table] ??= []);
}
function builder(table) {
  const q = { op: "select", payload: null, filters: [], single: false };
  const run = () => {
    const rows = rowsOf(table);
    const match = (r) => q.filters.every(([k, v]) => r[k] === v);
    if (q.op === "insert") {
      const list = Array.isArray(q.payload) ? q.payload : [q.payload];
      const added = list.map((r) => ({ ...r, updated_at: `v${++version}` }));
      rows.push(...added);
      return { data: q.single ? added[0] : added, error: null };
    }
    if (q.op === "update" || q.op === "upsert") {
      const hit = rows.filter(match);
      if (q.op === "upsert" && hit.length === 0) {
        const r = { ...q.payload, updated_at: `v${++version}` };
        rows.push(r);
        return { data: q.single ? r : [r], error: null };
      }
      for (const r of hit) Object.assign(r, structuredClone(q.payload), { updated_at: `v${++version}` });
      return { data: q.single ? hit[0] ?? null : hit.map((r) => ({ ...r })), error: null };
    }
    if (q.op === "delete") return { data: null, error: null };
    const hit = rows.filter(match).map((r) => structuredClone(r));
    return { data: q.single ? hit[0] ?? null : hit, error: null };
  };
  const api = {
    select: () => api,
    insert: (p) => ((q.op = "insert"), (q.payload = p), api),
    update: (p) => ((q.op = "update"), (q.payload = p), api),
    upsert: (p) => ((q.op = "upsert"), (q.payload = p), api),
    delete: () => ((q.op = "delete"), api),
    eq: (k, v) => (q.filters.push([k, v]), api),
    in: () => api,
    order: () => api,
    limit: () => api,
    gte: () => api,
    lte: () => api,
    neq: () => api,
    maybeSingle: () => ((q.single = true), Promise.resolve(run())),
    single: () => ((q.single = true), Promise.resolve(run())),
    then: (res, rej) => Promise.resolve(run()).then(res, rej),
  };
  return api;
}
const channel = () => {
  const ch = { on: () => ch, subscribe: () => ch, unsubscribe: () => undefined };
  return ch;
};
const fakeSupabase = {
  from: (t) => builder(t),
  rpc: () => Promise.resolve({ data: null, error: null }),
  channel,
  removeChannel: () => undefined,
  auth: {
    getSession: () => Promise.resolve({ data: { session: null } }),
    getUser: () => Promise.resolve({ data: { user: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
  },
  functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
  storage: { from: () => ({ upload: () => Promise.resolve({}), getPublicUrl: () => ({ data: {} }) }) },
};
vi.mock("@/integrations/supabase/client", () => ({ supabase: fakeSupabase }));
vi.mock("sonner", () => ({ toast: Object.assign(() => undefined, { success: () => undefined, error: () => undefined, info: () => undefined }) }));

const P = "perfil-teste";
const flush = () => new Promise((r) => setTimeout(r, 30));

function seed(powerups = {}) {
  db.tables = {
    wallets: [{ profile_id: P, crystals: 100, inventory: { cosmetics: [], equipped: {}, powerups, boosts: {} }, updated_at: "v0" }],
  };
  memory.clear();
}

async function boot() {
  vi.resetModules();
  const wallet = await import("./wallet-store");
  await wallet.loadWallet(P, true);
  await flush();
  return wallet;
}

describe("catálogo dos novos", () => {
  it("existem no catálogo e o código da loja é reconhecido", async () => {
    const { powerupDef, canonicalPowerup } = await import("./powerups");
    expect(powerupDef("hint_arcana")?.use).toBe("review");
    expect(powerupDef("promo_amulet")?.max).toBe(2);
    expect(powerupDef("mission_swap")?.use).toBe("missions");
    expect(canonicalPowerup("pu.promo_amulet")).toBe("promo_amulet");
  });
});

describe("Dica Arcana", () => {
  it("gasta 1 carga por dica", async () => {
    seed({ hint_arcana: 3 });
    const wallet = await boot();
    expect(await wallet.consumePowerup("hint_arcana")).toBe(true);
    expect(wallet.getWallet().powerups.hint_arcana).toBe(2);
  });
});

describe("Amuleto da Promoção", () => {
  async function intoSeries() {
    const rank = await import("./rank-store");
    rank.awardLp(100, "teste");
    expect(rank.getRank().promo).not.toBeNull();
    return rank;
  }

  it("a derrota decisiva não elimina e gasta 1 amuleto", async () => {
    seed({ promo_amulet: 2 });
    const wallet = await boot();
    const rank = await intoSeries();
    rank.awardLp(-5, "erro");
    const r = rank.awardLp(-5, "erro");
    expect(r.promoLost).toBe(false);
    expect(rank.getRank().promo).toEqual(expect.objectContaining({ losses: 1 }));
    await flush();
    expect(wallet.getWallet().powerups.promo_amulet).toBe(1);
  });

  it("só gasta na derrota decisiva", async () => {
    seed({ promo_amulet: 1 });
    const wallet = await boot();
    const rank = await intoSeries();
    rank.awardLp(-5, "erro");
    await flush();
    expect(wallet.getWallet().powerups.promo_amulet).toBe(1);
  });

  it("sem amuleto, a série é perdida (controle)", async () => {
    seed({});
    await boot();
    const rank = await intoSeries();
    rank.awardLp(-5, "erro");
    const r = rank.awardLp(-5, "erro");
    expect(r.promoLost).toBe(true);
    expect(rank.getRank().promo).toBeNull();
  });
});

describe("Troca de Missão", () => {
  it("troca por um tipo novo, gasta 1 carga e mantém após recarregar", async () => {
    seed({ mission_swap: 1 });
    const wallet = await boot();
    const dm = await import("./daily-missions");
    await dm.loadDailyMissions(P);
    const before = dm.getDailyMissions().missions;
    const target = before[1];
    const next = await dm.swapMission(target.id);
    expect(next).not.toBeNull();
    expect(before.map((m) => m.type)).not.toContain(next.type);
    expect(wallet.getWallet().powerups.mission_swap ?? 0).toBe(0);
    await dm.loadDailyMissions(P);
    expect(dm.getDailyMissions().missions.map((m) => m.id)).toContain(next.id);
    expect(dm.getDailyMissions().missions.map((m) => m.id)).not.toContain(target.id);
  });

  it("sem carga, não troca", async () => {
    seed({});
    await boot();
    const dm = await import("./daily-missions");
    await dm.loadDailyMissions(P);
    const id = dm.getDailyMissions().missions[0].id;
    expect(await dm.swapMission(id)).toBeNull();
  });
});
