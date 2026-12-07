// Presentes enviados pelo admin: escolhe o item, quem manda e quem recebe.
// Grava em public.shop_gifts com service role (sem cobrar ninguém). O app de
// quem recebe resgata sozinho (ShopGiftClaimer) e mostra a tela de presente.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function assertAdmin(supabaseClient: unknown) {
  const client = supabaseClient as {
    rpc: (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await client.rpc("is_admin");
  if (error || data !== true) throw new Error("Forbidden: caller is not admin");
}

const MISSING_TABLE =
  "A tabela de presentes ainda não existe no banco. Aplique a migração shop_gifts no Lovable.";

function isMissingTable(err: unknown) {
  const e = err as { code?: string; message?: string } | null;
  const msg = e?.message ?? "";
  return (
    e?.code === "PGRST205" ||
    e?.code === "42P01" ||
    (/shop_gifts/.test(msg) && /exist|schema cache/i.test(msg))
  );
}

export type AdminGiftRow = {
  id: string;
  from_profile: string;
  to_profile: string;
  item_id: string;
  item_name: string;
  item_kind: string;
  note: string | null;
  status: "pending" | "accepted";
  created_at: string;
  responded_at: string | null;
};

const sendSchema = z.object({
  itemId: z.string().min(1).max(200),
  from: z.string().min(1).max(60),
  to: z.array(z.string().min(1).max(60)).min(1).max(10),
  note: z.string().max(120).optional(),
});

export const adminSendGiftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => sendSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ sent: number; itemName: string }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: item, error: iErr } = await supabaseAdmin
      .from("shop_items")
      .select("id, name, kind")
      .eq("id", data.itemId)
      .maybeSingle();
    if (iErr) throw iErr;
    if (!item) throw new Error("Item não encontrado");
    const it = item as { id: string; name: string; kind: string };

    const to = Array.from(new Set(data.to)).filter((p) => p !== data.from);
    if (to.length === 0) throw new Error("Escolha alguém diferente de quem envia");

    const note = data.note?.trim().slice(0, 120) || null;
    const rows = to.map((p) => ({
      from_profile: data.from,
      to_profile: p,
      item_id: it.id,
      item_name: it.name,
      item_kind: it.kind,
      price: 0,
      note,
      status: "pending",
    }));
    const { error } = await (supabaseAdmin as unknown as {
      from: (t: string) => { insert: (r: unknown) => Promise<{ error: unknown }> };
    })
      .from("shop_gifts")
      .insert(rows);
    if (error) {
      if (isMissingTable(error)) throw new Error(MISSING_TABLE);
      throw error;
    }
    return { sent: to.length, itemName: it.name };
  });

export const adminListGiftsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ rows: AdminGiftRow[]; missing: boolean }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          order: (
            c: string,
            o: { ascending: boolean },
          ) => { limit: (n: number) => Promise<{ data: unknown; error: unknown }> };
        };
      };
    })
      .from("shop_gifts")
      .select("id, from_profile, to_profile, item_id, item_name, item_kind, note, status, created_at, responded_at")
      .order("created_at", { ascending: false })
      .limit(40);
    if (error) {
      if (isMissingTable(error)) return { rows: [], missing: true };
      throw error;
    }
    return { rows: (data ?? []) as AdminGiftRow[], missing: false };
  });
