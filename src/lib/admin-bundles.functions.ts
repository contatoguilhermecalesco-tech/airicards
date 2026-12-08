// Admin — quem já tem cada bundle (lê shop_purchases com service role).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(supabaseClient: unknown) {
  const client = supabaseClient as {
    rpc: (name: string) => Promise<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await client.rpc("is_admin");
  if (error || data !== true) throw new Error("Forbidden: caller is not admin");
}

/** bundleId → perfis que têm o bundle (quem comprou, ou quem recebeu de presente). */
export const adminBundleOwnersFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Record<string, string[]>> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("shop_purchases")
      .select("buyer_profile_id, item_id, payload")
      .eq("item_kind", "bundle");
    if (error) throw error;
    const out: Record<string, Set<string>> = {};
    for (const r of (data ?? []) as Array<{ buyer_profile_id: string; item_id: string | null; payload: Record<string, unknown> | null }>) {
      if (!r.item_id) continue;
      const giftTo = typeof r.payload?.gift_to === "string" ? r.payload.gift_to : null;
      (out[r.item_id] ??= new Set()).add(giftTo ?? r.buyer_profile_id);
    }
    // Presentes do admin (shop_gifts) também contam; sem a tabela, ignora.
    const { data: gifts } = await (supabaseAdmin as any)
      .from("shop_gifts")
      .select("to_profile, item_id");
    for (const g of (gifts ?? []) as Array<{ to_profile: string; item_id: string | null }>) {
      if (g.item_id && out[g.item_id] !== undefined) out[g.item_id].add(g.to_profile);
      else if (g.item_id) out[g.item_id] = new Set([g.to_profile]);
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
  });
