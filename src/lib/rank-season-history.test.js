import { test, expect, setSystemTime } from "bun:test";
import { normalizeRewards } from "./rank-store";

test("na Temporada 0 o histórico não repete a temporada em andamento", () => {
  setSystemTime(new Date(2026, 10, 15));
  const s = normalizeRewards({ tier: "grandmaster", division: null, lp: 0, seasonHistory: [{ season: "S0", tier: "grandmaster", division: null, reward: 400 }], rewardsV2: true });
  expect(s.seasonHistory).toEqual([]);
  expect(s.pendingSeasonReward).toBe(0);
  setSystemTime();
});

test("depois da virada a Temporada 0 aparece uma única vez como encerrada", () => {
  setSystemTime(new Date(2027, 1, 1));
  const rec = { season: "S0", tier: "diamond", division: 2, reward: 400 };
  const s = normalizeRewards({ tier: "platinum", division: 4, lp: 0, seasonHistory: [rec, rec], rewardsV2: true });
  expect(s.seasonHistory).toEqual([rec]);
  setSystemTime();
});
