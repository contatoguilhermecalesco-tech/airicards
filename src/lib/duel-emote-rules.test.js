import { describe, expect, test } from "bun:test";
import { canReact, isEmoteKey, lastEmoteFrom, orderEmoteKeys } from "./duel-emote-rules";

describe("emotes do duelo", () => {
  test("todo mundo tem os grátis, sem outros cosméticos na bandeja", () => {
    expect(orderEmoteKeys(["title:x", "emote:"])).toEqual(["emote:base_gg", "emote:base_reage"]);
    expect(isEmoteKey("charm:emote:x")).toBe(false);
  });
  test("favorito vem primeiro, sem repetir; favorito que a pessoa não tem é ignorado", () => {
    expect(orderEmoteKeys(["emote:a", "emote:b", "emote:a"], "emote:b")).toEqual(["emote:b", "emote:a", "emote:base_gg", "emote:base_reage"]);
    expect(orderEmoteKeys(["emote:a"], "emote:z")[0]).toBe("emote:a");
  });
  test("último emote de cada lado", () => {
    const list = [
      { id: "1", from: "ana", key: "emote:a", at: 30 },
      { id: "2", from: "bia", key: "emote:b", at: 90 },
      { id: "3", from: "ana", key: "emote:c", at: 20 },
    ];
    expect(lastEmoteFrom(list, "ana")?.id).toBe("1");
    expect(lastEmoteFrom(list, "ninguem")).toBeNull();
  });
  test("depois de encerrado, só reage por 48h", () => {
    const end = "2026-12-20T12:00:00Z";
    const t = new Date(end).getTime();
    expect(canReact({ status: "active", completedAt: null, createdAt: end }, t + 1e12)).toBe(true);
    expect(canReact({ status: "completed", completedAt: end, createdAt: end }, t + 47 * 3600_000)).toBe(true);
    expect(canReact({ status: "completed", completedAt: end, createdAt: end }, t + 49 * 3600_000)).toBe(false);
  });
});
