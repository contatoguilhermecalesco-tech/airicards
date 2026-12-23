// Virada de temporada do passe: o programado entra no dia, e nada do que a
// pessoa ganhou se perde, nem com dois aparelhos.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mergePassMeta } from "./battle-pass-merge";

globalThis.window ??= globalThis;
vi.stubGlobal("localStorage", { getItem: () => null });
let settings;
let meta;
let wallet;
let earned;
const subs = new Set();

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/app-settings", () => ({
  appSettingsLoaded: () => true,
  getAppSettings: () => settings,
  subscribeAppSettings: (l) => (subs.add(l), () => subs.delete(l)),
}));
vi.mock("@/lib/flashcards-store", () => ({
  getMeta: (k) => meta[k],
  setMeta: (k, v) => void (meta[k] = structuredClone(v)),
  isStoreHydrated: () => true,
  useMeta: () => undefined,
  getStreak: () => ({ current: 0 }),
}));
vi.mock("@/lib/profile", () => ({ getCurrentProfile: () => ({ id: "p1" }) }));
vi.mock("@/lib/wallet-store", () => ({
  getWallet: () => wallet,
  earn: async (n, why) => void earned.push([n, why]),
  spend: async () => true,
  grantCosmetic: async (k) => void wallet.cosmetics.push(k),
  grantPowerup: async (id) => void earned.push([id]),
}));
vi.mock("@/lib/rank-store", () => ({ awardLp: () => undefined }));
vi.mock("@/lib/shop", () => ({ listShopItems: async () => [] }));
vi.mock("@/lib/pack-grant", () => ({ packHasDeck: () => false, ownsPack: () => false, grantPackDeck: async () => false }));
vi.mock("@/lib/gift-art", () => ({ walletKeyOf: () => "" }));

const cos = (key) => ({ type: "cosmetic", slot: "title", key, name: key });
const arlys = (amount) => ({ type: "arlys", amount });
const pass = (seasonId, start, end, xp = 100) => ({
  seasonId, name: `Passe ${seasonId}`, start, end, premiumPrice: 500,
  bonus: { step: 100, arlys: 25, max: 3 },
  levels: [
    { xp, free: [arlys(10)], premium: [cos(`${seasonId}_a`)] },
    { xp, free: [arlys(20)], premium: [cos(`${seasonId}_b`)] },
  ],
});
const S1 = pass("2027-S1", "2027-01-01", "2027-03-31");
const S2 = pass("2027-S2", "2027-04-01", "2027-06-30", 50);
const S3 = pass("2027-S3", "2027-07-01", "2027-09-30");

let store;
let rules;
const at = (iso) => vi.setSystemTime(new Date(`${iso}T12:00:00`));
async function boot(iso) {
  vi.resetModules();
  at(iso);
  store = await import("./battle-pass-store");
  rules = await import("./battle-pass");
}

beforeEach(() => {
  vi.useFakeTimers();
  subs.clear();
  settings = { battle_pass: S1, battle_pass_next: S2, battle_pass_prev: null };
  meta = {};
  wallet = { loaded: true, profileId: "p1", cosmetics: [] };
  earned = [];
});
afterEach(() => vi.useRealTimers());

describe("passe programado", () => {
  it("entra sozinho no primeiro dia, mesmo com o app aberto", async () => {
    await boot("2027-03-31");
    expect(rules.PASS_SEASON_ID).toBe("2027-S1");
    vi.setSystemTime(new Date(2027, 2, 31, 23, 59, 50));
    vi.advanceTimersByTime(31_000);
    expect(rules.PASS_SEASON_ID).toBe("2027-S2");
    expect(rules.PASS_TOTAL_XP).toBe(100);
    expect(store.currentPassPhase()).toBe("active");
  });

  it("escolhe o passe certo em cada situação", async () => {
    await boot("2027-01-10");
    const p = rules.parsePassConfig;
    const id = (a, b, d) => rules.resolveLivePass(p(a), p(b), new Date(`${d}T12:00:00`))?.seasonId;
    expect(id(S1, S2, "2027-03-31")).toBe("2027-S1");
    expect(id(S1, S2, "2027-04-01")).toBe("2027-S2");
    expect(id(S1, {}, "2027-05-01")).toBe("2027-S1"); // programação cancelada
    expect(id(S2, S1, "2027-05-01")).toBe("2027-S2"); // fila velha não volta
    expect(id(S2, S3, "2027-07-02")).toBe("2027-S3");
    expect(id(null, S2, "2027-03-01")).toBeUndefined();
  });

  it("na virada entrega só o que faltava, uma vez, e começa do zero", async () => {
    await boot("2027-03-20");
    // 2 níveis completos + 2 níveis bônus; já resgatou o grátis do nível 1.
    meta.battlePass = { season: "2027-S1", xp: 430, premium: true, claimedFree: [1], claimedPremium: [], bonusPaid: 1 };
    expect(await store.settlePreviousSeason()).toEqual([]); // temporada ainda valendo
    expect(meta.battlePass.season).toBe("2027-S1");

    await boot("2027-04-01");
    const got = await store.settlePreviousSeason();
    expect(got).toHaveLength(4);
    expect(wallet.cosmetics.sort()).toEqual(["title:2027-S1_a", "title:2027-S1_b"]);
    expect(earned.map((e) => e[0])).toEqual([20, 25]);
    expect(meta.battlePass).toMatchObject({ season: "2027-S2", xp: 0, premium: false, claimedFree: [] });
    expect(meta.battlePassPrev.settled).toBe(true);
    expect(await store.settlePreviousSeason()).toEqual([]);
    expect(earned).toHaveLength(2);
  });

  it("sem Premium, não entrega a trilha Premium", async () => {
    await boot("2027-04-02");
    meta.battlePass = { season: "2027-S1", xp: 150, premium: false, claimedFree: [], claimedPremium: [] };
    await store.settlePreviousSeason();
    expect(wallet.cosmetics).toEqual([]);
    expect(earned.map((e) => e[0])).toEqual([10]);
  });

  it("estudar antes da entrega não apaga os prêmios antigos", async () => {
    await boot("2027-04-02");
    meta.battlePass = { season: "2027-S1", xp: 200, premium: true, claimedFree: [1, 2], claimedPremium: [1] };
    store.awardPassXp("review");
    expect(meta.battlePass.season).toBe("2027-S2");
    expect(meta.battlePass.xp).toBeGreaterThan(0);
    const xp = meta.battlePass.xp;
    await store.settlePreviousSeason();
    expect(wallet.cosmetics).toEqual(["title:2027-S1_b"]);
    expect(meta.battlePass.xp).toBe(xp);
  });

  it("acha o passe anterior depois que o novo é publicado por cima", async () => {
    settings = { battle_pass: S2, battle_pass_next: {}, battle_pass_prev: S1 };
    await boot("2027-04-10");
    meta.battlePass = { season: "2027-S1", xp: 100, premium: false };
    await store.settlePreviousSeason();
    expect(earned.map((e) => e[0])).toEqual([10]);
  });

  it("relógio atrasado não apaga a temporada mais nova", async () => {
    await boot("2027-03-31");
    meta.battlePass = { season: "2027-S2", xp: 70, premium: true };
    store.awardPassXp("review");
    await store.settlePreviousSeason();
    expect(meta.battlePass).toMatchObject({ season: "2027-S2", xp: 70, premium: true });
  });
});

describe("dois aparelhos", () => {
  const cloud = { season: "2027-S1", xp: 900, premium: true, premiumAt: 5, claimedFree: [1, 2], claimedPremium: [1], bonusPaid: 0, daily: { day: "2027-01-09", counts: { review: 40 } }, studyDays: ["2027-01-08", "2027-01-09"], weekly: [{ id: "1:reviews", week: 1, progress: 30, done: true }], updatedAt: 200 };
  const oldPhone = { season: "2027-S1", xp: 300, premium: false, premiumAt: null, claimedFree: [1], claimedPremium: [], bonusPaid: 0, daily: { day: "2027-01-05", counts: { review: 3 } }, studyDays: ["2027-01-05"], weekly: [{ id: "1:reviews", week: 1, progress: 4, done: false }], updatedAt: 100 };

  it("cópia velha não volta XP, Premium nem resgates", () => {
    for (const m of [mergePassMeta(cloud, oldPhone), mergePassMeta(oldPhone, cloud)]) {
      expect(m).toMatchObject({ xp: 900, premium: true, premiumAt: 5, claimedPremium: [1], daily: cloud.daily });
      expect([...m.claimedFree].sort()).toEqual([1, 2]);
      expect(m.studyDays).toEqual(["2027-01-05", "2027-01-08", "2027-01-09"]);
      expect(m.weekly).toEqual([{ id: "1:reviews", week: 1, progress: 30, done: true }]);
    }
  });

  it("temporada nova vence a velha, e entregue num aparelho vale para todos", () => {
    const s2 = { season: "2027-S2", xp: 5, updatedAt: 300 };
    expect(mergePassMeta(s2, oldPhone)).toEqual(s2);
    expect(mergePassMeta(oldPhone, s2)).toEqual(s2);
    expect(mergePassMeta({ ...cloud, settled: true }, { ...oldPhone, settled: false }).settled).toBe(true);
    expect(mergePassMeta(undefined, undefined)).toBeUndefined();
    expect(mergePassMeta(cloud, undefined)).toEqual(cloud);
  });
});
