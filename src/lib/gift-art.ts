// Arte e link de inventário de um item da loja, usados nas telas de presente.
import type { ShopItem } from "@/lib/shop";
import { payloadArt } from "@/lib/shop-upload";
import { getEquippedArt, getShopAssetOverride } from "@/lib/shop-asset-overrides";

type ItemLike = Pick<ShopItem, "id" | "kind" | "payload">;

export function walletKeyOf(item: ItemLike) {
  return `${String(item.payload?.slot ?? "cosmetic")}:${String(item.payload?.key ?? item.id)}`;
}

/** Miniatura do item; num bundle sem arte própria usa a do primeiro item com arte. */
export function itemArt(item: ItemLike, byId?: Map<string, ItemLike>): string | undefined {
  const own =
    payloadArt(item.payload) ??
    getShopAssetOverride(item.id)?.art ??
    (item.kind === "cosmetic" ? getEquippedArt(walletKeyOf(item)) : undefined);
  if (own) return own;
  if (item.kind === "bundle" && byId) {
    const ids = Array.isArray(item.payload?.items) ? (item.payload.items as unknown[]).map(String) : [];
    for (const id of ids) {
      const child = byId.get(id);
      if (!child) continue;
      const a = itemArt(child);
      if (a) return a;
    }
  }
  return undefined;
}

/** Para onde levar quem recebeu o item ("Ver no inventário"). */
export function inventoryHrefOf(item: ItemLike | null | undefined): string {
  if (!item) return "/perfil?inv=novo";
  if (item.kind === "cosmetic" && typeof item.payload?.slot === "string") {
    return `/perfil?inv=${encodeURIComponent(item.payload.slot)}`;
  }
  return "/perfil?inv=novo";
}
