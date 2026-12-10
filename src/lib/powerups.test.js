import { describe, it, expect } from "vitest";
import { POWERUPS, POWERUP_ORDER, canonicalPowerup, normalizePowerups, missedDays, formatRemaining } from "./powerups";

const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

describe("power-ups", () => {
  it("todo power-up da loja tem definição", () => {
    for (const id of ["streak_shield", "double_arlys", "double_lp", "time_warp", "second_chance", "enemy_purge"]) {
      expect(POWERUPS[id].name).toBeTruthy();
      expect(POWERUP_ORDER).toContain(id);
    }
  });

  it("códigos antigos viram o código atual", () => {
    expect(canonicalPowerup("lp_multiplier_2x")).toBe("double_lp");
    expect(canonicalPowerup("powerup:shield")).toBe("streak_shield");
    expect(canonicalPowerup("extra_life")).toBe("second_chance");
    expect(canonicalPowerup("time_warp")).toBe("time_warp");
    expect(canonicalPowerup("nada")).toBeNull();
  });

  it("junta cargas de códigos antigos e descarta zeros", () => {
    expect(normalizePowerups({ shield: 1, streak_shield: 2, double_lp: 0, lp_multiplier_2x: 1, x: "a" })).toEqual({
      streak_shield: 3,
      double_lp: 1,
    });
    expect(normalizePowerups(null)).toEqual({});
  });

  it("escudo: conta os dias perdidos", () => {
    expect(missedDays("2026-12-09", "2026-12-10", days)).toBe(0); // estudou ontem
    expect(missedDays("2026-12-10", "2026-12-10", days)).toBe(0); // estudou hoje
    expect(missedDays("2026-12-08", "2026-12-10", days)).toBe(1); // perdeu 1 dia
    expect(missedDays("2026-12-06", "2026-12-10", days)).toBe(3);
  });

  it("Portal Temporal congela por 72h", () => {
    expect(POWERUPS.time_warp.use).toBe("timed");
    expect(POWERUPS.time_warp.durationH).toBe(72);
  });

  it("tempo restante legível", () => {
    expect(formatRemaining(23 * 3_600_000 + 10 * 60_000)).toBe("23h 10min");
    expect(formatRemaining(45 * 60_000)).toBe("45 min");
    expect(formatRemaining(0)).toBe("acabou");
    expect(formatRemaining(71 * 3_600_000 + 50 * 60_000)).toBe("2d 23h");
    expect(formatRemaining(72 * 3_600_000)).toBe("3d");
  });
});
