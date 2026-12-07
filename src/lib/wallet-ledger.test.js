import { describe, it, expect } from "vitest";
import { categoryOf, mergeLedger, summarize, percentChange, monthBounds } from "./wallet-ledger";

const row = (key, at, amount, reason, balance = NaN) => ({ key, at, amount, reason, balance });

describe("categoryOf", () => {
  it("classifica motivos conhecidos", () => {
    expect(categoryOf("Loja: Aura Natalina")).toBe("shop");
    expect(categoryOf("Deck: Viagem")).toBe("shop");
    expect(categoryOf("Presente: Aura")).toBe("gift");
    expect(categoryOf("Ajuste da administração")).toBe("admin");
    expect(categoryOf("Reembolso: Pack")).toBe("admin");
    expect(categoryOf("Pote do duelo")).toBe("duel");
    expect(categoryOf("Streak de 7 dias")).toBe("streak");
    expect(categoryOf("Desafio Relâmpago")).toBe("lightning");
    expect(categoryOf("Desafio diário: Revisar 20")).toBe("missions");
    expect(categoryOf("Baú dos desafios diários")).toBe("missions");
    expect(categoryOf("mission.kill")).toBe("enemies");
    expect(categoryOf("season.reward")).toBe("rank");
    expect(categoryOf("Subiu de divisão")).toBe("rank");
    expect(categoryOf("shard.dissolve")).toBe("forge");
    expect(categoryOf("qualquer coisa")).toBe("other");
  });
});

describe("mergeLedger", () => {
  it("não repete o que já está no banco e só usa compras antigas antes do extrato", () => {
    const remote = [row("r1", 10_000_000, 30, "Desafio Relâmpago")];
    const local = [row("l1", 10_000_500, 30, "Desafio Relâmpago"), row("l2", 9_000_000, -50, "Forja")];
    const older = [row("p1", 8_000_000, -150, "Loja: Aura"), row("p2", 11_000_000, -10, "Loja: X")];
    const out = mergeLedger(remote, local, older);
    expect(out.map((r) => r.key)).toEqual(["r1", "l2", "p1"]);
  });
});

describe("summarize", () => {
  it("soma ganhos, gastos e fontes do período", () => {
    const rows = [
      row("a", 100, 60, "Subiu de divisão"),
      row("b", 200, 20, "Desafio Relâmpago"),
      row("c", 300, 20, "Desafio Relâmpago"),
      row("d", 400, -90, "Loja: Pack"),
      row("e", 5, 999, "fora do período"),
    ];
    const s = summarize(rows, 50, 1000);
    expect(s.gained).toBe(100);
    expect(s.spent).toBe(90);
    expect(s.sources[0]).toEqual({ category: "rank", amount: 60, share: 0.6 });
    expect(s.sources[1].category).toBe("lightning");
  });
});

describe("helpers", () => {
  it("percentChange e monthBounds", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(10, 0)).toBeNull();
    const { thisMonth, lastMonth } = monthBounds(new Date(2026, 0, 15));
    expect(new Date(thisMonth).getMonth()).toBe(0);
    expect(new Date(lastMonth).getFullYear()).toBe(2025);
    expect(new Date(lastMonth).getMonth()).toBe(11);
  });
});

describe("mergeLedger com compras repetidas", () => {
  it("mantém duas compras iguais no mesmo instante", () => {
    const older = [row("p1", 1000, -200, "Loja: Dobrador"), row("p2", 1500, -200, "Loja: Dobrador")];
    expect(mergeLedger([], [], older)).toHaveLength(2);
  });
  it("cada linha do banco cobre só uma linha local", () => {
    const remote = [row("r1", 1000, 30, "Relâmpago")];
    const local = [row("l1", 1000, 30, "Relâmpago"), row("l2", 1200, 30, "Relâmpago")];
    expect(mergeLedger(remote, local, []).map((r) => r.key)).toEqual(["l2", "r1"]);
  });
});
