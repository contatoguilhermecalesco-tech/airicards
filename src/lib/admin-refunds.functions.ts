// Reembolso de compras da loja (admin).
// Valida `is_admin()` no banco e só então usa service role para devolver Arlys,
// remover o item do inventário do comprador e apagar o registro da compra.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { logAdminLedger } from "@/lib/admin-ledger";

async function assertAdmin(supabaseClient: unknown) {
  const client = supabaseClient as {
    rpc: (
      name: string,
      args?: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await client.rpc("is_admin");
  if (error || data !== true) throw new Error("Forbidden: caller is not admin");
}

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

export type AdminPurchaseRow = {
  id: string;
  buyer_profile_id: string;
  item_kind: string;
  item_id: string | null;
  deck_id: string | null;
  price_paid: number;
  payload: Record<string, Json>;
  created_at: string;
  item_name: string | null;
};

export const adminListPurchasesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminPurchaseRow[]> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data, error } = await supabaseAdmin
      .from("shop_purchases")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const rows = (data ?? []) as unknown as AdminPurchaseRow[];

    const ids = Array.from(
      new Set(rows.map((r) => r.item_id).filter(Boolean) as string[]),
    );
    let names = new Map<string, string>();
    if (ids.length > 0) {
      const { data: items } = await supabaseAdmin
        .from("shop_items")
        .select("id, name")
        .in("id", ids);
      names = new Map(
        ((items ?? []) as Array<{ id: string; name: string }>).map((i) => [
          i.id,
          i.name,
        ]),
      );
    }
    return rows.map((r) => ({
      ...r,
      item_name: r.item_id ? (names.get(r.item_id) ?? r.item_id) : null,
    }));
  });

type Inventory = {
  cosmetics?: string[];
  equipped?: Record<string, string>;
  powerups?: Record<string, number>;
  [k: string]: unknown;
};

function removeCosmetic(inv: Inventory, full: string): Inventory {
  const cosmetics = (inv.cosmetics ?? []).filter((c) => c !== full);
  const equipped = { ...(inv.equipped ?? {}) };
  for (const [slot, value] of Object.entries(equipped)) {
    if (value === full) delete equipped[slot];
  }
  return { ...inv, cosmetics, equipped };
}

function removePowerup(inv: Inventory, effect: string, uses: number): Inventory {
  const powerups = { ...(inv.powerups ?? {}) };
  const next = (powerups[effect] ?? 0) - uses;
  if (next > 0) powerups[effect] = next;
  else delete powerups[effect];
  return { ...inv, powerups };
}

const refundSchema = z.object({
  purchaseId: z.string().uuid(),
  refundArlys: z.boolean().default(true),
  removeItems: z.boolean().default(true),
  /** Valor parcial em Arlys; se omitido devolve o preço pago inteiro. */
  amount: z.number().int().min(0).max(1_000_000).optional(),
});

export const adminRefundPurchaseFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => refundSchema.parse(input))
  .handler(
    async ({
      data,
      context,
    }): Promise<{
      ok: true;
      refunded: number;
      profileId: string;
      newBalance: number;
      removed: number;
    }> => {
      await assertAdmin(context.supabase);
      const { supabaseAdmin } = await import(
        "@/integrations/supabase/client.server"
      );

      const { data: purchase, error: pErr } = await supabaseAdmin
        .from("shop_purchases")
        .select("*")
        .eq("id", data.purchaseId)
        .maybeSingle();
      if (pErr) throw pErr;
      if (!purchase) throw new Error("Compra não encontrada");

      const row = purchase as unknown as {
        buyer_profile_id: string;
        item_kind: string;
        item_id: string | null;
        price_paid: number;
        payload: Record<string, unknown>;
      };

      // Itens que essa compra entregou (para bundles, todos os filhos).
      const toRemove: Array<{ kind: string; id: string; payload: Record<string, unknown> }> = [];
      if (data.removeItems) {
        if (row.item_kind === "bundle") {
          const childIds = Array.isArray((row.payload as { items?: unknown }).items)
            ? (row.payload as { items: unknown[] }).items.map(String)
            : [];
          if (childIds.length > 0) {
            const { data: children } = await supabaseAdmin
              .from("shop_items")
              .select("id, kind, payload")
              .in("id", childIds);
            for (const c of (children ?? []) as Array<{
              id: string;
              kind: string;
              payload: Record<string, unknown>;
            }>) {
              toRemove.push({ kind: c.kind, id: c.id, payload: c.payload ?? {} });
            }
          }
        } else if (row.item_id) {
          toRemove.push({ kind: row.item_kind, id: row.item_id, payload: row.payload ?? {} });
        }
      }

      const refunded = data.refundArlys
        ? Math.max(0, data.amount ?? row.price_paid)
        : 0;

      // Concorrência otimista: só grava se a carteira não mudou desde a leitura.
      let current = 0;
      let removed = 0;
      for (let attempt = 0; ; attempt++) {
        const { data: walletRow } = await supabaseAdmin
          .from("wallets")
          .select("crystals, inventory, updated_at")
          .eq("profile_id", row.buyer_profile_id)
          .maybeSingle();
        if (!walletRow) throw new Error("Carteira não encontrada");
        const w = walletRow as {
          crystals: number | null;
          inventory: Inventory | null;
          updated_at: string;
        };
        current = w.crystals ?? 0;
        let inv = (w.inventory ?? {}) as Inventory;
        const before = JSON.stringify([inv.cosmetics ?? [], inv.powerups ?? {}]);
        removed = 0;
        for (const it of toRemove) {
          if (it.kind === "cosmetic") {
            const key = String(it.payload.key ?? it.id);
            const slot = String(it.payload.slot ?? "cosmetic");
            const full = slot + ":" + key;
            if ((inv.cosmetics ?? []).includes(full)) removed++;
            inv = removeCosmetic(inv, full);
          } else if (it.kind === "powerup") {
            const effect = String(it.payload.effect ?? it.id);
            const uses = Number(it.payload.uses ?? 1) || 1;
            if ((inv.powerups ?? {})[effect]) removed++;
            inv = removePowerup(inv, effect, uses);
          }
        }
        const invChanged =
          before !== JSON.stringify([inv.cosmetics ?? [], inv.powerups ?? {}]);
        const patch: Record<string, unknown> = {
          crystals: current + refunded,
          updated_at: new Date().toISOString(),
        };
        if (invChanged) patch.inventory = inv;
        const { data: upd, error: wErr } = await supabaseAdmin
          .from("wallets")
          .update(patch as never)
          .eq("profile_id", row.buyer_profile_id)
          .eq("updated_at", w.updated_at)
          .select("profile_id");
        if (wErr) throw wErr;
        if ((upd ?? []).length > 0) break;
        if (attempt >= 4) throw new Error("Carteira mudou durante o reembolso, tente de novo");
      }
      if (refunded > 0) {
        let name = row.item_id ?? "compra";
        if (row.item_id) {
          const { data: it } = await supabaseAdmin
            .from("shop_items")
            .select("name")
            .eq("id", row.item_id)
            .maybeSingle();
          if (it) name = (it as { name: string }).name;
        }
        await logAdminLedger(
          supabaseAdmin,
          row.buyer_profile_id,
          refunded,
          current + refunded,
          `Reembolso: ${name}`,
        );
      }

      const { error: dErr } = await supabaseAdmin
        .from("shop_purchases")
        .delete()
        .eq("id", data.purchaseId);
      if (dErr) throw dErr;

      return {
        ok: true as const,
        refunded,
        profileId: row.buyer_profile_id,
        newBalance: current + refunded,
        removed,
      };
    },
  );
