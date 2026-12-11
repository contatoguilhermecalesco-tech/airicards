// Fotos dos perfis para a tela "Escolha seu perfil".
// Antes do login o banco não deixa ler a carteira de ninguém (onde a foto
// fica guardada), então a leitura acontece no servidor e devolve só a foto
// de cada um dos perfis fixos do app.
import { createServerFn } from "@tanstack/react-start";

import { PROFILE_IDS } from "@/lib/profile";

export const getLoginAvatarsFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<Record<string, string | null>> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin
        .from("wallets")
        .select("profile_id, avatar:inventory->>avatarUrl")
        .in("profile_id", PROFILE_IDS);
      if (error || !data) return {};
      const out: Record<string, string | null> = {};
      for (const row of data as Array<{ profile_id: string; avatar: string | null }>) {
        out[row.profile_id] = typeof row.avatar === "string" && row.avatar ? row.avatar : null;
      }
      return out;
    } catch {
      // Sem acesso ao banco (ex.: ambiente local sem service role): a tela
      // usa as fotos guardadas neste aparelho, ou as iniciais.
      return {};
    }
  },
);
