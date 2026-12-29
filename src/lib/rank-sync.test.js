// Rank entre aparelhos: nem ganho nem perda de LP pode sumir.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.window ??= globalThis;
const P = "perfil-teste";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const db = { row: null, writes: 0, offline: false };
let storage;
globalThis.localStorage = {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};

const channel = () => {
  const ch = { on: () => ch, subscribe: () => ch };
  return ch;
};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const api = {
        select: () => api,
        eq: () => api,
        in: () => api,
        maybeSingle: async () => {
          await wait(3);
          return db.offline ? { data: null, error: { message: "offline" } } : { data: structuredClone(db.row), error: null };
        },
        upsert: async (p) => {
          await wait(3);
          if (db.offline) return { error: { message: "offline" } };
          db.row = { ...db.row, ...structuredClone(p) };
          db.writes += 1;
          return { error: null };
        },
        then: (a, b) => Promise.resolve({ data: [], error: null }).then(a, b),
      };
      return api;
    },
    rpc: async () => ({ data: null, error: null }),
    channel,
    removeChannel: () => undefined,
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
    },
  },
}));
vi.mock("@/lib/profile", () => ({
  PROFILES: [{ id: "perfil-teste" }],
  getCurrentProfile: () => ({ id: "perfil-teste" }),
  subscribeProfile: () => () => undefined,
}));
vi.mock("@/lib/wallet-store", () => ({
  getWallet: () => ({ loaded: false, powerups: {} }),
  consumePowerup: async () => false,
}));
vi.mock("sonner", () => ({ toast: { success: () => undefined } }));

const NOW = Date.now();
const ev = (minutesAgo, delta, reason) => ({ at: NOW - minutesAgo * 60_000, delta, reason });
const rank = (o = {}) => ({
  tier: "challenger", division: null, lp: 2709, promo: null, peakTier: "challenger", peakDivision: null,
  totalEarned: 9740, totalLost: 3722, season: undefined, placementsLeft: 0, history: [ev(9000, 12, "streak.day")], ...o,
});

/** Abre o app em um aparelho com a memória (localStorage) dele. */
async function open(mem) {
  storage = mem;
  vi.resetModules();
  const m = await import("./rank-store");
  await wait(20);
  return { ...m, use: () => (storage = mem) };
}
const memory = (r) => new Map([[`airi.rank.${P}.v1`, JSON.stringify(r)]]);
const saved = () => wait(460);

beforeEach(() => {
  db.writes = 0;
  db.offline = false;
});

describe("LP abaixo de Mestre", () => {
  afterEach(saved); // a gravação atrasada não pode cair no banco do próximo teste

  const gold = (o) => rank({ tier: "gold", division: 2, lp: 20, peakTier: "gold", peakDivision: 2, ...o });
  const start = async (o) => {
    db.row = { rank: gold(o) };
    return open(memory(gold(o)));
  };

  it("o Dobrador de LP vale também nas divisões", async () => {
    const m = await start();
    m.awardLp(3, "review.easy", 3); // sessão com o Dobrador
    expect(m.getRank().lp).toBe(29);
    expect(m.getRank().history[0].delta).toBe(9);
  });

  it("a perda do dia é cobrada uma vez só, mesmo se a marca do perfil sumir", async () => {
    const m = await start({ lp: 90 });
    m.awardLp(-12, "punish.decay:15d");
    m.awardLp(-3, "punish.enemies_ignored:1");
    m.awardLp(-12, "punish.decay:15d");
    m.awardLp(-3, "punish.enemies_ignored:2");
    expect(m.getRank().lp).toBe(75);
    // Erros de revisão continuam contando todos.
    m.awardLp(-4, "review.wrong");
    m.awardLp(-4, "review.wrong");
    expect(m.getRank().lp).toBe(67);
  });

  it("a perda de ontem não impede a de hoje", async () => {
    const m = await start({ lp: 90, history: [ev(24 * 60, -12, "punish.decay:14d")] });
    m.awardLp(-12, "punish.decay:15d");
    expect(m.getRank().lp).toBe(78);
  });

  it("sem power-up o ganho e a perda continuam iguais", async () => {
    const m = await start();
    m.awardLp(3, "review.easy");
    m.awardLp(-4, "review.wrong");
    expect(m.getRank().lp).toBe(19);
  });

  it("na calibração ganha 1,5x e não perde LP nem divisão", async () => {
    const m = await start({ placementsLeft: 5, lp: 2 });
    m.awardLp(-10, "review.wrong");
    expect([m.getRank().lp, m.getRank().division]).toEqual([2, 2]);
    m.awardLp(10, "daily.mission");
    expect([m.getRank().lp, m.getRank().placementsLeft]).toEqual([17, 4]);
  });

  it("na calibração um erro não conta como derrota na promoção", async () => {
    const promo = { wins: 1, losses: 1, target: 3, maxLosses: 2 };
    const m = await start({ placementsLeft: 5, lp: 100, promo });
    m.awardLp(-4, "review.wrong");
    expect(m.getRank().promo).toEqual(promo);
  });

  it("passar de 100 com o Dobrador abre a série de promoção", async () => {
    const m = await start({ lp: 95 });
    m.awardLp(3, "review.easy", 3);
    expect([m.getRank().lp, m.getRank().promo?.target]).toEqual([100, 3]);
  });
});

describe("rank entre aparelhos", () => {
  const losses = [ev(30, -12, "punish.decay:9d"), ev(31, -84, "review.wrong")];

  it("aparelho antigo não desfaz as perdas do outro", async () => {
    db.row = { rank: rank({ lp: 2613, totalLost: 3818, history: [...losses, ev(9000, 12, "streak.day")] }) };
    const old = await open(memory(rank()));
    expect(old.getRank().lp).toBe(2613);
    await saved();
    expect(db.row.rank.lp).toBe(2613);
  });

  it("junta o que foi ganho sem internet com a perda registrada no outro", async () => {
    db.row = { rank: rank({ lp: 2613, totalLost: 3818, history: [...losses, ev(9000, 12, "streak.day")] }) };
    const phone = rank({ lp: 2759, totalEarned: 9790, history: [ev(20, 50, "review.easy"), ev(9000, 12, "streak.day")] });
    const a = await open(memory(phone));
    expect(a.getRank().lp).toBe(2663);
    await saved();
    expect(db.row.rank.lp).toBe(2663);
    expect(db.row.rank.totalEarned).toBe(9790);
    expect(db.row.rank.totalLost).toBe(3818);
    // o outro aparelho abre e chega ao mesmo valor, sem somar de novo
    const b = await open(memory(rank({ lp: 2613, totalLost: 3818, history: [...losses, ev(9000, 12, "streak.day")] })));
    expect(b.getRank().lp).toBe(2663);
  });

  it("aba parada há tempo soma no valor novo do banco ao ganhar LP", async () => {
    db.row = { rank: rank() };
    const tab = await open(memory(rank()));
    db.row = { rank: rank({ lp: 2613, totalLost: 3818, history: [...losses, ev(9000, 12, "streak.day")] }) };
    tab.awardLp(25, "battlepass.reward");
    await saved();
    expect(db.row.rank.lp).toBe(2638);
    expect(tab.getRank().lp).toBe(2638);
  });

  it("a mesma punição do dia aplicada em dois aparelhos conta uma vez", async () => {
    const at = new Date();
    at.setHours(12, 0, 0, 0);
    const p = (h) => ({ at: at.getTime() + h * 60_000, delta: -12, reason: "punish.decay:9d" });
    db.row = { rank: rank({ lp: 2697, totalLost: 3734, history: [p(0)] }) };
    const a = await open(memory(rank({ lp: 2697, totalLost: 3734, history: [p(5)] })));
    expect(a.getRank().lp).toBe(2697);
  });

  it("sem internet guarda no aparelho e envia depois", async () => {
    db.row = { rank: rank() };
    const mem = memory(rank());
    const a = await open(mem);
    db.offline = true;
    a.awardLp(30, "lightning.win");
    await saved();
    expect(db.row.rank.lp).toBe(2709);
    db.offline = false;
    await open(mem);
    await saved();
    expect(db.row.rank.lp).toBe(2739);
  });

  it("abrir sem novidade não grava nada no banco", async () => {
    const first = await open(memory(rank()));
    db.row = { rank: Object.fromEntries(Object.entries(first.getRank()).reverse()) };
    db.writes = 0;
    await first.refreshAllRanks();
    await saved();
    expect(db.writes).toBe(0);
  });

  it("ajuste do admin vence e o reset não é desfeito", async () => {
    db.row = { rank: rank({ tier: "gold", division: 2, lp: 40, adminOverrideAt: NOW - 1000, totalEarned: 10, totalLost: 0 }) };
    const a = await open(memory(rank({ history: [ev(20, 50, "review.easy")] })));
    expect([a.getRank().tier, a.getRank().lp]).toEqual(["gold", 40]);
    a.resetRank();
    await saved();
    expect([db.row.rank.tier, db.row.rank.lp]).toEqual(["iron", 0]);
  });

  it("não traz LP da temporada passada para a nova", async () => {
    const m = await open(memory(rank()));
    const jan = new Date(2027, 0, 5);
    const dec = new Date(2026, 11, 30).getTime();
    const x = rank({ season: "S0", history: [{ at: dec, delta: 40, reason: "review.easy" }] });
    const y = rank({ season: "S0", totalLost: 3818, history: [{ at: dec + 5, delta: -96, reason: "review.wrong" }] });
    const r = m.mergeRanks(x, y, jan);
    expect([r.tier, r.lp, r.season]).toEqual(["diamond", 0, "2027-S1"]);
  });
});
