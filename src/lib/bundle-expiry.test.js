import { describe, it, expect } from "vitest";
import {
  bundleExpiresAt,
  christmasDeadline,
  deadlineInDays,
  formatCountdown,
  isBundleExpired,
  nextChristmas,
} from "./bundle-expiry";

describe("prazo dos bundles", () => {
  it("sem expires_at não tem prazo e nunca expira", () => {
    expect(bundleExpiresAt({ items: [] })).toBeNull();
    expect(isBundleExpired({ items: [] })).toBe(false);
    expect(isBundleExpired(null)).toBe(false);
  });

  it("expira depois da data", () => {
    const p = { expires_at: "2026-12-20T12:00:00.000Z" };
    expect(isBundleExpired(p, Date.parse("2026-12-20T11:59:59Z"))).toBe(false);
    expect(isBundleExpired(p, Date.parse("2026-12-20T12:00:00Z"))).toBe(true);
  });

  it("Natal: fim do dia 25/12 em Brasília", () => {
    expect(christmasDeadline(2026).toISOString()).toBe("2026-12-26T02:59:59.000Z");
    expect(nextChristmas(new Date("2026-12-10T12:00:00Z")).getFullYear()).toBe(2026);
    expect(nextChristmas(new Date("2026-12-27T12:00:00Z")).toISOString()).toBe("2027-12-26T02:59:59.000Z");
  });

  it("deadlineInDays termina no fim do dia", () => {
    const d = deadlineInDays(14, new Date(2026, 11, 10, 9, 30));
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([24, 23, 59]);
  });

  it("cronômetro: dias e horas, ou relógio no último dia", () => {
    expect(formatCountdown((13 * 24 + 4) * 3600_000 + 5000)).toBe("13d 04h");
    expect(formatCountdown(5 * 3600_000 + 12 * 60_000 + 33_000)).toBe("05:12:33");
    expect(formatCountdown(-1)).toBe("00:00:00");
  });
});
