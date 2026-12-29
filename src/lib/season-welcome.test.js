import { describe, expect, it } from "bun:test";
import { isBusyPath, LATEST_WELCOME_ID, pendingWelcome, welcomeById } from "./season-welcome";

describe("boas-vindas da temporada", () => {
  it("não aparece antes da virada", () => {
    expect(pendingWelcome(new Date(2026, 11, 31, 23, 59, 59), [])).toBeNull();
  });
  it("aparece a partir da meia-noite do dia 1º", () => {
    expect(pendingWelcome(new Date(2027, 0, 1), [])?.title).toBe("Temporada 1");
  });
  it("some depois de vista, no aparelho ou no perfil", () => {
    const now = new Date(2027, 0, 2);
    expect(pendingWelcome(now, ["2027-S1", undefined])).toBeNull();
    expect(pendingWelcome(now, [null, "2027-S1"])).toBeNull();
  });
  it("temporada sem tela própria não mostra nada", () => {
    expect(pendingWelcome(new Date(2027, 3, 1), [])).toBeNull();
  });
  it("não interrompe revisão, duelo nem prova", () => {
    expect(isBusyPath("/review")).toBe(true);
    expect(isBusyPath("/duel/abc")).toBe(true);
    expect(isBusyPath("/")).toBe(false);
    expect(isBusyPath("/reviews")).toBe(false);
  });
  it("a prévia do Admin tem o que mostrar", () => {
    expect(welcomeById(LATEST_WELCOME_ID)).not.toBeNull();
  });
});
