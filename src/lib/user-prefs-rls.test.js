import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../../drizzle/migrations/0014_restrict_user_prefs_read.sql", import.meta.url),
  "utf8",
);

describe("acesso às preferências compartilhadas", () => {
  it("exige perfil vinculado sem restringir as consultas sociais ao dono", () => {
    expect(migration).toMatch(
      /ALTER POLICY "user_prefs_select_all"\s+ON public\.user_prefs\s+TO authenticated\s+USING \(\(SELECT public\.current_profile_id\(\)\) IS NOT NULL\);/,
    );
    expect(migration).not.toMatch(/USING\s*\(\s*true\s*\)/i);
    expect(migration).not.toMatch(/profile_id\s*=/i);
  });

  it("preserva as permissões de escrita e altera somente a leitura selecionada", () => {
    const changes = migration.match(/(?:ALTER|CREATE|DROP) POLICY[^;]+;/gi);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toContain('"user_prefs_select_all"');
    expect(migration).not.toMatch(/GRANT|INSERT INTO|DELETE FROM|UPDATE public/i);
  });
});