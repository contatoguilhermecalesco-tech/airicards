// Testa os efeitos reais dos power-ups (carteira + cartas/streak) com um
// banco falso em memória — nada é gravado no Supabase de verdade.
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

// LP: registra cada chamada (para conferir perdas/ganhos).
const lpCalls = [];
let fakeTier = "gold";
vi.mock("@/lib/rank-store", async (orig) => {
  const real = await orig();
  return {
    ...real,
    awardLp: (delta, reason, mult = 1) => {
      lpCalls.push({ delta, reason, mult, total: Math.round(delta * mult) });
      return { state: {}, promoted: false, demoted: false, promoStarted: false, promoWon: false, promoLost: false };
    },
    getRank: () => ({ tier: fakeTier, division: 4, lp: 0 }),
  };
});
vi.mock("sonner", () => ({ toast: Object.assign(() => undefined, { success: () => undefined, error: () => undefined, info: () => undefined }) }));

const P = "perfil-teste";
const DAY = 86_400_000;
const key = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const daysAgo = (n) => key(new Date(Date.now() - n * DAY));
const flush = () => new Promise((r) => setTimeout(r, 30));

function seed({ powerups = {}, boosts = {}, crystals = 100, cards = [], streak, punishments } = {}) {
  db.tables = {
    wallets: [{ profile_id: P, crystals, inventory: { cosmetics: [], equipped: {}, powerups, boosts }, updated_at: "v0" }],
    profile_data: [
      {
        profile_id: P,
        data: { decks: [{ id: "d1", name: "Deck", createdAt: 0 }], cards },
        home_sessions: { day: key(new Date()), count: 0, streak, punishments },
      },
    ],
  };
  memory.clear();
  lpCalls.length = 0;
}

async function boot() {
  vi.resetModules();
  const wallet = await import("./wallet-store");
  const store = await import("./flashcards-store");
  await wallet.loadWallet(P, true);
  store.setActiveProfileId(P);
  await flush();
  await flush();
  return { wallet, store };
}

const card = (id, o = {}) => ({
  id,
  deckId: "d1",
  front: id,
  back: id,
  ease: 2.5,
  interval: 1,
  reps: 1,
  dueAt: Date.now() - 1000,
  createdAt: 0,
  lapses: 0,
  successes: 0,
  ...o,
});

beforeEach(() => {
  fakeTier = "gold";
});

describe("Dobrador de Arlys", () => {
  it("dobra o Arlys ganho por 24h e soma +24h ao reativar", async () => {
    seed({ powerups: { double_arlys: 2 }, crystals: 100 });
    const { wallet } = await boot();
    expect(await wallet.activatePowerup("double_arlys")).toBe(true);
    const until = wallet.getWallet().boosts.double_arlys_until;
    expect(until - Date.now()).toBeGreaterThan(23.9 * 3_600_000);
    expect(wallet.getWallet().powerups.double_arlys).toBe(1);
    await wallet.earn(10, "teste");
    expect(wallet.getWallet().crystals).toBe(120);
    await wallet.activatePowerup("double_arlys");
    expect(wallet.getWallet().boosts.double_arlys_until - until).toBeGreaterThan(23.9 * 3_600_000);
    // ficou salvo no banco
    expect(db.tables.wallets[0].inventory.boosts.double_arlys_until).toBeGreaterThan(until);
  });

  it("reembolso não é dobrado", async () => {
    seed({ boosts: { double_arlys_until: Date.now() + DAY }, crystals: 100 });
    const { wallet } = await boot();
    await wallet.refundCrystals(50, "Aposta devolvida");
    expect(wallet.getWallet().crystals).toBe(150);
  });

  it("depois do prazo, volta ao normal", async () => {
    seed({ boosts: { double_arlys_until: Date.now() - 1000 }, crystals: 0 });
    const { wallet } = await boot();
    await wallet.earn(10, "teste");
    expect(wallet.getWallet().crystals).toBe(10);
  });
});

describe("Dobrador de LP", () => {
  it("ativa para a próxima revisão e não deixa ativar dois", async () => {
    seed({ powerups: { double_lp: 2 } });
    const { wallet } = await boot();
    expect(await wallet.activatePowerup("double_lp")).toBe(true);
    expect(wallet.getWallet().activePowerup).toBe("double_lp");
    expect(await wallet.activatePowerup("double_lp")).toBe(false);
    expect(wallet.getWallet().powerups.double_lp).toBe(1);
    await wallet.deactivatePowerup();
    expect(wallet.getWallet().activePowerup).toBeNull();
  });

  it("código antigo (lp_multiplier_2x) também funciona", async () => {
    seed({ powerups: { lp_multiplier_2x: 1 } });
    const { wallet } = await boot();
    expect(wallet.getWallet().powerups).toEqual({ double_lp: 1 });
    expect(await wallet.activatePowerup("double_lp")).toBe(true);
  });
});

describe("Segunda Chance", () => {
  it("perdoa o erro: sem erro somado, sem LP perdido", async () => {
    seed({ powerups: { second_chance: 3 }, cards: [card("c1", { lapses: 2 })] });
    const { wallet, store } = await boot();
    expect(await wallet.consumePowerup("second_chance")).toBe(true);
    store.reviewCard("c1", "again", { forgive: true });
    expect(store.getActiveEnemies()).toHaveLength(0); // não virou inimiga (continua com 2 erros)
    expect(lpCalls.filter((l) => l.reason === "review.wrong")).toHaveLength(0);
    expect(wallet.getWallet().powerups.second_chance).toBe(2);
    // sem perdão, o 3º erro transforma em inimiga
    store.reviewCard("c1", "again");
    expect(store.getActiveEnemies().map((x) => x.id)).toEqual(["c1"]);
    expect(lpCalls.filter((l) => l.reason === "review.wrong")).toHaveLength(1);
  });
});

describe("Purga Inimiga", () => {
  it("limpa a inimiga escolhida e recusa carta comum", async () => {
    seed({ cards: [card("e1", { lapses: 5, successes: 1 }), card("n1")] });
    const { store } = await boot();
    expect(store.getActiveEnemies().map((c) => c.id)).toEqual(["e1"]);
    expect(store.purgeEnemy("n1")).toBe(false);
    expect(store.purgeEnemy("e1")).toBe(true);
    expect(store.getActiveEnemies()).toHaveLength(0);
  });
});

describe("Escudo de Streak", () => {
  it("salva a sequência e gasta 1 escudo por dia perdido", async () => {
    seed({
      powerups: { streak_shield: 3 },
      streak: { current: 10, longest: 10, lastDay: daysAgo(3) }, // perdeu 2 dias
    });
    const { wallet, store } = await boot();
    const s = store.getStreak();
    expect(s.current).toBe(10);
    expect(s.lastDay).toBe(daysAgo(1));
    await flush();
    expect(wallet.getWallet().powerups.streak_shield).toBe(1);
    expect(lpCalls.some((l) => l.reason === "streak.broken")).toBe(false);
  });

  it("sem escudos suficientes, a sequência quebra e os escudos ficam", async () => {
    seed({
      powerups: { streak_shield: 1 },
      streak: { current: 10, longest: 10, lastDay: daysAgo(3) },
    });
    const { wallet, store } = await boot();
    expect(store.getStreak().current).toBe(0);
    expect(wallet.getWallet().powerups.streak_shield).toBe(1);
  });

  it("estudou ontem: não gasta escudo", async () => {
    seed({ powerups: { streak_shield: 2 }, streak: { current: 4, longest: 4, lastDay: daysAgo(1) } });
    const { wallet, store } = await boot();
    expect(store.getStreak().current).toBe(4);
    expect(wallet.getWallet().powerups.streak_shield).toBe(2);
  });
});

describe("Portal Temporal (congelar o tempo)", () => {
  const overdueEnemy = card("e1", { lapses: 5, dueAt: Date.now() - 3 * DAY });

  it("ativa por 72h", async () => {
    seed({ powerups: { time_warp: 1 } });
    const { wallet } = await boot();
    expect(await wallet.activatePowerup("time_warp")).toBe(true);
    expect(wallet.getWallet().boosts.time_freeze_until - Date.now()).toBeGreaterThan(71.9 * 3_600_000);
    expect(wallet.isTimeFrozen()).toBe(true);
  });

  it("congelado: sem perda por inimigas esquecidas nem por inatividade", async () => {
    seed({
      boosts: { time_freeze_until: Date.now() + DAY },
      cards: [overdueEnemy],
      streak: { current: 0, longest: 5, lastDay: daysAgo(6) },
      punishments: { streakBrokenAppliedFor: daysAgo(6) },
    });
    await boot();
    expect(lpCalls.filter((l) => l.reason.startsWith("punish."))).toEqual([]);
  });

  it("sem congelar: as perdas acontecem (controle do teste)", async () => {
    seed({
      cards: [overdueEnemy],
      streak: { current: 0, longest: 5, lastDay: daysAgo(6) },
      punishments: { streakBrokenAppliedFor: daysAgo(6) },
    });
    await boot();
    const reasons = lpCalls.map((l) => l.reason);
    expect(reasons.some((r) => r.startsWith("punish.enemies_ignored"))).toBe(true);
    expect(reasons.some((r) => r.startsWith("punish.decay"))).toBe(true);
  });

  it("depois de descongelar, a inatividade conta só a partir do fim", async () => {
    seed({
      boosts: { time_freeze_until: Date.now() - 2 * DAY }, // acabou há 2 dias
      streak: { current: 0, longest: 5, lastDay: daysAgo(10) },
      punishments: { streakBrokenAppliedFor: daysAgo(10) },
    });
    await boot();
    // 2 dias parado desde o fim do congelamento (< 3): sem decaimento
    expect(lpCalls.some((l) => l.reason.startsWith("punish.decay"))).toBe(false);
  });
});
