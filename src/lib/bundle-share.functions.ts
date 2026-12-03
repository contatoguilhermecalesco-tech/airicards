// Dados públicos de um bundle para a prévia de compartilhamento (/b/<id>).
// O WhatsApp abre o link sem login, e visitantes anônimos não leem
// shop_items; por isso a leitura acontece no servidor, devolvendo só
// nome, descrição e capas.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const inputSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-zA-Z0-9._-]+$/),
});

export type BundleShareData = {
  name: string;
  description: string;
  /** Capa enviada pelo Admin (payload.splash_url). */
  splashUrl: string | null;
  /** Capa definida na Vitrine (shop_featured_slots). */
  slotSplashUrl: string | null;
};

export const getBundleShareFn = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<BundleShareData | null> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const [{ data: item }, { data: slot }] = await Promise.all([
        supabaseAdmin
          .from("shop_items")
          .select("name, description, payload")
          .eq("id", data.id)
          .eq("kind", "bundle")
          .maybeSingle(),
        supabaseAdmin
          .from("shop_featured_slots")
          .select("splash_url")
          .eq("item_id", data.id)
          .not("splash_url", "is", null)
          .limit(1)
          .maybeSingle(),
      ]);
      if (!item) return null;
      const payload = (item.payload ?? {}) as { splash_url?: unknown };
      return {
        name: item.name,
        description: item.description ?? "",
        splashUrl:
          typeof payload.splash_url === "string" && payload.splash_url ? payload.splash_url : null,
        slotSplashUrl: slot?.splash_url ?? null,
      };
    } catch {
      // Sem acesso ao banco (ex.: ambiente local sem service role): a rota
      // cai para a arte estática do código.
      return null;
    }
  });
