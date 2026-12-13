import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../../drizzle/migrations/0013_restrict_social_notes_read.sql", import.meta.url),
  "utf8",
);

describe("acesso ao mural social", () => {
  it("exige um perfil vinculado para ler o mural compartilhado", () => {
    expect(migration).toMatch(
      /ALTER POLICY "social_notes_select_all"\s+ON public\.social_notes\s+TO authenticated\s+USING \(\(SELECT public\.current_profile_id\(\)\) IS NOT NULL\);/,
    );
    expect(migration).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });

  it("não altera as permissões de publicar ou excluir recados", () => {
    const changes = migration.match(/(?:ALTER|CREATE|DROP) POLICY[^;]+;/gi);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toContain('"social_notes_select_all"');
    expect(migration).not.toMatch(/GRANT|INSERT INTO|DELETE FROM|UPDATE public/i);
  });
});