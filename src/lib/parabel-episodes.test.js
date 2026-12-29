import { describe, expect, it } from "vitest";
import { EPISODES, PHRASES, SHELVES, bestStars, mergeObjectives, starsFor, suggestEpisode } from "./parabel-episodes";

const hotel = EPISODES.find((e) => e.id === "hotel");

describe("episódios do Parabel", () => {
  it("os 14 têm id único, prateleira, expressões e 3 objetivos sem repetir", () => {
    expect(EPISODES).toHaveLength(14);
    expect(new Set(EPISODES.map((e) => e.id)).size).toBe(14);
    for (const e of EPISODES) {
      expect(SHELVES.some((s) => s.id === e.shelf)).toBe(true);
      expect(PHRASES[e.category].length).toBeGreaterThan(0);
      expect(new Set(e.objectives.map((x) => x.id)).size).toBe(3);
    }
  });

  it("objetivos só avançam e ids inventados pela IA são ignorados", () => {
    expect(mergeObjectives(hotel, ["breakfast"], ["reservation", "hack", 3])).toEqual(["reservation", "breakfast"]);
    expect(mergeObjectives(hotel, ["breakfast"], undefined)).toEqual(["breakfast"]);
  });

  it("estrelas: concluir, objetivos e nota", () => {
    expect(starsFor(10, 0, 3)).toBe(1);
    expect(starsFor(74, 3, 3)).toBe(2);
    expect(starsFor(75, 2, 3)).toBe(2);
    expect(starsFor(75, 3, 3)).toBe(3);
  });

  it("melhor resultado por nível; antigas valem 1 e refeitas não contam", () => {
    const h = [
      { scenarioId: "hotel", level: "beginner" },
      { scenarioId: "hotel", level: "advanced", stars: 3 },
      { scenarioId: "airport", level: "beginner", stars: 3, retry: true },
    ];
    expect(bestStars(h, "hotel", "beginner")).toBe(1);
    expect(bestStars(h, "hotel")).toBe(3);
    expect(bestStars(h, "airport")).toBe(0);
  });

  it("sugere o que ainda não foi jogado no nível", () => {
    expect(suggestEpisode([], "beginner").id).toBe(EPISODES[0].id);
    expect(suggestEpisode([{ scenarioId: EPISODES[0].id, level: "beginner", stars: 3 }], "beginner").id).toBe(EPISODES[1].id);
  });
});
