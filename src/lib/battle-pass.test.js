import { test, expect } from "bun:test";
import * as live from "./battle-pass";
import {
  PASS_TOTAL_XP,
  PASS_REWARDS,
  levelFromXp,
  trackTotals,
  catchupMultiplier,
  weeklyMissionsFor,
  passPhase,
  passWeek,
  defaultPassConfig,
  parsePassConfig,
  applyPassConfig,
  rewardsFor,
} from "./battle-pass";

test("30 níveis somam 22.500 XP", () => {
  expect(PASS_REWARDS.length).toBe(30);
  expect(PASS_TOTAL_XP).toBe(22500);
});

test("nível a partir do XP", () => {
  expect(levelFromXp(0).level).toBe(0);
  expect(levelFromXp(599).level).toBe(0);
  expect(levelFromXp(600).level).toBe(1);
  expect(levelFromXp(6000).level).toBe(10);
  expect(levelFromXp(6000 + 750).level).toBe(11);
  expect(levelFromXp(22499).level).toBe(29);
  const max = levelFromXp(22500);
  expect(max.level).toBe(30);
  expect(max.bonusSteps).toBe(0);
  expect(levelFromXp(22500 + 2500).bonusSteps).toBe(2);
  expect(levelFromXp(22500 + 50000).bonusSteps).toBe(10);
});

test("todo nível tem prêmio nas duas trilhas", () => {
  for (const lv of PASS_REWARDS) {
    expect(lv.free.length).toBeGreaterThan(0);
    expect(lv.premium.length).toBeGreaterThan(0);
  }
});

test("totais batem com a especificação", () => {
  expect(trackTotals("free")).toEqual({ arlys: 355, lp: 210, powerups: 6, packs: 4, chests: 2, cosmetics: 4 });
  expect(trackTotals("premium")).toEqual({ arlys: 360, lp: 160, powerups: 3, packs: 3, chests: 3, cosmetics: 14 });
});

test("vento a favor só para quem está 3+ níveis atrás", () => {
  const mid = new Date(2027, 1, 14); // ~metade da temporada → esperado ~15
  expect(catchupMultiplier(15, mid)).toBe(1);
  expect(catchupMultiplier(10, mid)).toBe(1.5);
});

test("missões semanais: 3, sem repetir, estáveis", () => {
  const a = weeklyMissionsFor("vitor", 1);
  expect(a.length).toBe(3);
  expect(new Set(a.map((m) => m.type)).size).toBe(3);
  expect(weeklyMissionsFor("vitor", 1)).toEqual(a);
});

test("fases e semanas", () => {
  expect(passPhase(new Date(2026, 11, 31))).toBe("before");
  expect(passPhase(new Date(2027, 0, 1))).toBe("active");
  expect(passPhase(new Date(2027, 3, 1))).toBe("ended");
  expect(passWeek(new Date(2027, 0, 1))).toBe(1);
  expect(passWeek(new Date(2027, 0, 8))).toBe(2);
  expect(passWeek(new Date(2027, 2, 31))).toBe(13);
});

test("config do Admin: valida, aplica e volta ao Passe 1", () => {
  const def = defaultPassConfig();
  expect(parsePassConfig(JSON.parse(JSON.stringify(def)))).toEqual(JSON.parse(JSON.stringify(def)));
  expect(parsePassConfig({ seasonId: "", start: "x" })).toBeNull();
  const cfg = parsePassConfig({
    ...def,
    seasonId: "2027-S2",
    start: "2027-04-01",
    end: "2027-06-30",
    levels: [
      { xp: 100, free: [{ type: "arlys", amount: 10 }], premium: [{ type: "cosmetic", slot: "title", key: "s2_x", name: "X" }] },
      { xp: 200, free: [{ type: "lixo" }], premium: [] },
    ],
  });
  applyPassConfig(cfg);
  const m = live;
  expect(m.PASS_LEVELS).toBe(2);
  expect(m.PASS_TOTAL_XP).toBe(300);
  expect(levelFromXp(150).level).toBe(1);
  expect(rewardsFor(2, "free")).toEqual([]);
  expect(passPhase(new Date(2027, 4, 1))).toBe("active");
  applyPassConfig(defaultPassConfig());
  expect(m.PASS_LEVELS).toBe(30);
  expect(m.PASS_TOTAL_XP).toBe(22500);
});
