// Presentes da loja: comprar um item para outro perfil.
// Tabela public.shop_gifts (RLS por current_profile_id()). Quem envia paga na
// hora e registra o presente; o app de quem recebe resgata sozinho — marca
// como "accepted" (só um aparelho consegue) e coloca o item na carteira.
import { supabase } from "@/integrations/supabase/client";
import { PROFILES } from "@/lib/profile";
import { notifyPhones } from "@/lib/push";
import { grantPackDeck } from "@/lib/pack-grant";
import type { ProfileId } from "@/lib/social-store";
import {
  cosmeticKeyOfItem,
  getBundleContents,
  type ShopItem,
} from "@/lib/shop";
import {
  getWallet,
  grantCosmetic,
  grantPowerup,
  loadWallet,
  refundCrystals,
  spend,
} from "@/lib/wallet-store";

export type ShopGift = {
  id: string;
  fromProfile: string;
  toProfile: string;
  itemId: string;
  itemName: string;
  itemKind: string;
  price: number;
  note: string | null;
  /** Item entregue (para mostrar arte e levar ao inventário). */
  item?: ShopItem | null;
  /** Itens de dentro do bundle, quando for um. */
  contents?: ShopItem[];
};

const nameOf = (id: string) => PROFILES.find((p) => p.id === id)?.name ?? id;

export type SendShopGiftResult =
  | { ok: true }
  | { ok: false; reason: "insufficient" | "error" };

export async function sendShopGift(input: {
  from: string;
  to: string;
  item: ShopItem;
  /** Preço cobrado (no bundle, só o que falta para quem recebe). */
  price: number;
  note?: string;
}): Promise<SendShopGiftResult> {
  if (input.from === input.to) return { ok: false, reason: "error" };
  const paid = await spend(input.price, `Presente: ${input.item.name}`);
  if (!paid) return { ok: false, reason: "insufficient" };

  const { error } = await (supabase as any).from("shop_gifts").insert({
    from_profile: input.from,
    to_profile: input.to,
    item_id: input.item.id,
    item_name: input.item.name,
    item_kind: input.item.kind,
    price: input.price,
    note: input.note?.trim().slice(0, 120) || null,
    status: "pending",
  });
  if (error) {
    console.error("sendShopGift", error);
    await refundCrystals(input.price);
    return { ok: false, reason: "error" };
  }

  await supabase.from("shop_purchases").insert({
    buyer_profile_id: input.from,
    item_kind: input.item.kind,
    item_id: input.item.id,
    price_paid: input.price,
    payload: { ...(input.item.payload ?? {}), gift_to: input.to },
  } as never);

  notifyPhones({
    to: [input.to as ProfileId],
    title: `${nameOf(input.from)} te deu um presente! 🎁`,
    body: `${input.item.name} — já está no seu inventário.`,
    url: "/perfil",
    kind: "player_gift_push",
  });
  return { ok: true };
}

/** Coloca o item do presente na carteira de quem recebeu. */
async function grantGiftItem(itemId: string): Promise<{ item: ShopItem | null; contents: ShopItem[] }> {
  const { data } = await supabase.from("shop_items").select("*").eq("id", itemId).maybeSingle();
  if (!data) return { item: null, contents: [] };
  const item = data as unknown as ShopItem;
  const give = async (it: ShopItem) => {
    if (it.kind === "cosmetic") {
      const key = cosmeticKeyOfItem(it);
      if (!getWallet().cosmetics.includes(key)) await grantCosmetic(key);
    } else if (it.kind === "powerup") {
      const effect = String(it.payload.effect ?? it.id);
      await grantPowerup(effect, Number(it.payload.uses ?? 1) || 1);
    } else if (it.kind === "pack") {
      await grantPackDeck(it);
    }
  };
  if (item.kind === "bundle") {
    const contents = await getBundleContents(item);
    for (const child of contents) {
      try {
        await give(child);
      } catch {
        /* segue com os outros itens */
      }
    }
    return { item, contents };
  }
  await give(item);
  return { item, contents: [] };
}

let claiming = false;

/** Resgata os presentes pendentes para mim; devolve os que entraram agora. */
export async function claimShopGifts(meId: string): Promise<ShopGift[]> {
  if (claiming) return [];
  claiming = true;
  try {
    const { data } = await (supabase as any)
      .from("shop_gifts")
      .select("*")
      .eq("to_profile", meId)
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(20);
    const rows = (data ?? []) as Record<string, unknown>[];
    if (rows.length === 0) return [];
    await loadWallet(meId);
    const claimed: ShopGift[] = [];
    for (const r of rows) {
      // Só um aparelho consegue virar o status — evita entregar em dobro.
      const { data: won } = await (supabase as any)
        .from("shop_gifts")
        .update({ status: "accepted", responded_at: new Date().toISOString() })
        .eq("id", r.id)
        .eq("status", "pending")
        .select("id");
      if (!won || won.length === 0) continue;
      const granted = await grantGiftItem(String(r.item_id));
      claimed.push({
        id: String(r.id),
        fromProfile: String(r.from_profile),
        toProfile: String(r.to_profile),
        itemId: String(r.item_id),
        itemName: String(r.item_name),
        itemKind: String(r.item_kind ?? "cosmetic"),
        price: Number(r.price ?? 0),
        note: (r.note as string | null) ?? null,
        item: granted.item,
        contents: granted.contents,
      });
    }
    return claimed;
  } finally {
    claiming = false;
  }
}
