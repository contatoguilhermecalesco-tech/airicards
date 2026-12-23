// Toda aba do app precisa poder entrar em manutenção.
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
const { MAINTENANCE_AREAS, areaForPath, areaLabel, blockingRow, isAreaKey } = await import("./maintenance");

/** Ficam sempre abertas: Início (use "App inteiro"), Admin e o aviso de status. */
const ALWAYS_OPEN = ["/", "/admin", "/atualizacoes"];

const pages = readdirSync(fileURLToPath(new URL("../routes", import.meta.url)))
  .filter((f) => f.endsWith(".tsx") && !f.startsWith("__"))
  .map((f) => "/" + f.replace(/\.tsx$/, "").split(".").filter((p) => p !== "index").map((p) => p.replace(/_$/, "")).join("/"));

describe("áreas de manutenção", () => {
  it("nenhuma tela fica de fora", () => {
    expect(pages.length).toBeGreaterThan(20);
    expect(pages.filter((p) => !ALWAYS_OPEN.includes(p) && !areaForPath(p))).toEqual([]);
  });

  it("as chaves são únicas e aceitas pelo banco", () => {
    const keys = MAINTENANCE_AREAS.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.filter((k) => !/^[a-z][a-z_]{1,39}$/.test(k))).toEqual([]);
    expect([isAreaKey("pass"), isAreaKey("all"), isAreaKey("xyz")]).toEqual([true, true, false]);
  });

  it("o passe em manutenção bloqueia o jogador e deixa o Admin entrar", () => {
    const row = { area_key: "pass", enabled: true, message: "m", expected_return_at: null, block_admins: false };
    expect(blockingRow([row], "/passe", false)).toEqual({ row, adminBypass: false });
    expect(blockingRow([row], "/passe", true)?.adminBypass).toBe(true);
    expect(blockingRow([{ ...row, block_admins: true }], "/passe", true)?.adminBypass).toBe(false);
    expect(blockingRow([row], "/perfil", false)).toBeNull();
    expect(blockingRow([{ ...row, enabled: false }], "/passe", false)).toBeNull();
    expect(areaLabel("pass")).toBe("Passe da Temporada");
  });
});
