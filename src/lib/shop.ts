// Loja airi ✦ — catálogo de decks pagos, packs, cosméticos e power-ups.
import { supabase } from "@/integrations/supabase/client";
import {
  getWallet,
  spend,
  grantCosmetic,
  grantPowerup,
  refundCrystals,
} from "@/lib/wallet-store";
import { importPublishedDeck, type PublishedDeckRow } from "@/lib/marketplace";
import { markFirstBundlePurchased } from "@/lib/daily-challenges";
import { readPromo } from "@/lib/shop-promo";

export type ShopKind = "pack" | "cosmetic" | "powerup" | "bundle";

export type ShopItem = {
  id: string;
  kind: ShopKind;
  name: string;
  description: string;
  price: number;
  payload: Record<string, unknown>;
  icon: string;
  accent: string;
  active: boolean;
  sort_order: number;
};

export async function listShopItems(): Promise<ShopItem[]> {
  // Traz itens ativos + TODOS os bundles (mesmo inativos/ocultos), pois a loja
  // usa a lista de bundles para esconder os cosméticos que pertencem a eles.
  const { data, error } = await supabase
    .from("shop_items")
    .select("*")
    .or("active.eq.true,kind.eq.bundle")
    .order("sort_order", { ascending: true });
  if (error || !data) return [];
  return (data as unknown as ShopItem[]).map((it) => {
    const promo = readPromo(it.price, it.payload);
    return promo ? { ...it, price: promo.price, payload: { ...it.payload, promoResolved: promo } } : it;
  });
}

/**
 * Todos os cosméticos, inclusive os inativos — itens de bundle ficam inativos
 * na loja, mas quem os possui precisa vê-los no inventário do perfil.
 */
export async function listCosmeticCatalog(): Promise<ShopItem[]> {
  const { data, error } = await supabase
    .from("shop_items")
    .select("*")
    .eq("kind", "cosmetic")
    .order("sort_order", { ascending: true });
  if (error || !data) return [];
  return data as unknown as ShopItem[];
}

/**
 * Ids de cosméticos que ainda dá para conseguir: os vendidos sozinhos (ativos)
 * e os que fazem parte de algum bundle (mesmo fora de rotação).
 */
export async function listObtainableCosmeticIds(): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("shop_items")
    .select("id, kind, active, payload")
    .in("kind", ["bundle", "cosmetic"]);
  const ids = new Set<string>();
  if (error || !data) return ids;
  for (const row of data as Array<{ id: string; kind: string; active: boolean; payload: { items?: unknown } | null }>) {
    if (row.kind === "cosmetic" && row.active) ids.add(row.id);
    if (row.kind === "bundle" && Array.isArray(row.payload?.items)) {
      for (const id of row.payload.items) if (typeof id === "string") ids.add(id);
    }
  }
  return ids;
}

/** Itens por id (inclui os inativos — ex.: itens que só existem dentro de bundles). */
export async function listShopItemsByIds(ids: string[]): Promise<ShopItem[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("shop_items").select("*").in("id", ids);
  if (error || !data) return [];
  return data as unknown as ShopItem[];
}

// Admin-only: returns every item, active or not.
export async function listAllShopItems(): Promise<ShopItem[]> {
  const { data, error } = await supabase
    .from("shop_items")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error || !data) return [];
  return data as unknown as ShopItem[];
}

export async function updateShopItem(
  id: string,
  patch: Partial<
    Pick<
      ShopItem,
      "active" | "sort_order" | "price" | "name" | "description" | "icon" | "accent" | "payload"
    >
  >,
): Promise<void> {
  const { error } = await supabase
    .from("shop_items")
    .update(patch as never)
    .eq("id", id);
  if (error) throw error;

}

export async function deleteShopItem(id: string): Promise<void> {
  const { error } = await supabase.from("shop_items").delete().eq("id", id);
  if (error) throw error;
}

export async function listMyPurchases(profileId: string) {
  const { data } = await supabase
    .from("shop_purchases")
    .select("*")
    .eq("buyer_profile_id", profileId)
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []) as unknown as Array<{
    id: string;
    buyer_profile_id: string;
    item_kind: string;
    item_id: string | null;
    deck_id: string | null;
    price_paid: number;
    payload: Record<string, unknown>;
    created_at: string;
  }>;
}

export type BuyResult =
  | { ok: true; kind: ShopKind | "deck"; message: string; deckId?: string }
  | { ok: false; reason: "insufficient" | "already_owned" | "limit" | "expired" | "error" };

async function logPurchase(row: {
  buyer_profile_id: string;
  item_kind: string;
  item_id?: string | null;
  deck_id?: string | null;
  price_paid: number;
  payload?: Record<string, unknown>;
}) {
  await supabase.from("shop_purchases").insert(row as never);
}

export { cosmeticKeyOfItem, shortLabel, quoteBundle, type BundleQuote } from "./bundle-quote";
import { cosmeticKeyOfItem, quoteBundle } from "./bundle-quote";
import { grantPackDeck, ownsPack, packHasDeck } from "./pack-grant";
import { powerupDef } from "./powerups";
import { isBundleExpired } from "./bundle-expiry";

export async function buyShopItem(profileId: string, item: ShopItem): Promise<BuyResult> {
  const wallet = getWallet();
  let price = item.price;
  let bundleContents: ShopItem[] | null = null;
  if (item.kind === "bundle") {
    if (isBundleExpired(item.payload)) return { ok: false, reason: "expired" };
    bundleContents = await getBundleContents(item);
    const q = quoteBundle(item, bundleContents, (c) =>
      c.kind === "pack" ? ownsPack(c.id) : wallet.cosmetics.includes(cosmeticKeyOfItem(c)),
    );
    if (q.total > 0 && q.missing === 0) return { ok: false, reason: "already_owned" };
    price = q.price;
  }

  if (item.kind === "cosmetic") {
    const key = String(item.payload.key ?? item.id);
    const slot = String(item.payload.slot ?? "cosmetic");
    const full = `${slot}:${key}`;
    if (wallet.cosmetics.includes(full)) return { ok: false, reason: "already_owned" };
  }

  if (item.kind === "powerup") {
    // Power-ups com limite de cargas (ex.: Escudo de Streak, máx. 3).
    const def = powerupDef(String(item.payload.effect ?? item.id));
    const max = Number(item.payload.max ?? def?.max ?? 0);
    if (def && max > 0 && (wallet.powerups[def.id] ?? 0) >= max) return { ok: false, reason: "limit" };
  }

  if (item.kind === "pack") {
    // Pack sem conteúdo nunca é cobrado.
    if (!packHasDeck(item)) return { ok: false, reason: "error" };
    if (ownsPack(item.id)) return { ok: false, reason: "already_owned" };
  }

  if (wallet.crystals < price) return { ok: false, reason: "insufficient" };
  const ok = await spend(price, `Loja: ${item.name}`);
  if (!ok) return { ok: false, reason: "insufficient" };

  let deckId: string | null = null;
  try {
    if (item.kind === "pack") {
      deckId = await grantPackDeck(item);
      if (!deckId) throw new Error("pack_not_granted");
    } else if (item.kind === "cosmetic") {
      const key = String(item.payload.key ?? item.id);
      const slot = String(item.payload.slot ?? "cosmetic");
      await grantCosmetic(`${slot}:${key}`);
    } else if (item.kind === "powerup") {
      const effect = String(item.payload.effect ?? item.id);
      const uses = Number(item.payload.uses ?? 1) || 1;
      await grantPowerup(effect, uses);
    } else if (item.kind === "bundle") {
      // Grant every contained item at once — bundle price is charged once above.
      const contained = bundleContents ?? (await getBundleContents(item));
      for (const child of contained) {
        try {
          if (child.kind === "cosmetic") {
            const key = String(child.payload.key ?? child.id);
            const slot = String(child.payload.slot ?? "cosmetic");
            const full = `${slot}:${key}`;
            // Skip cosmetics already owned so nothing breaks
            const w = getWallet();
            if (!w.cosmetics.includes(full)) await grantCosmetic(full);
          } else if (child.kind === "powerup") {
            const effect = String(child.payload.effect ?? child.id);
            const uses = Number(child.payload.uses ?? 1) || 1;
            await grantPowerup(effect, uses);
          } else if (child.kind === "pack") {
            await grantPackDeck(child);
          }
        } catch {
          // best-effort per child
        }
      }
      // A jornada de boas-vindas encerra com a primeira compra de bundle.
      markFirstBundlePurchased();
    }
    await logPurchase({
      buyer_profile_id: profileId,
      item_kind: item.kind,
      item_id: item.id,
      price_paid: price,
      payload: item.payload,
    });
    return {
      ok: true,
      kind: item.kind,
      ...(deckId ? { deckId } : {}),
      message:
        item.kind === "pack"
          ? "Pack liberado — o deck já está na sua biblioteca."
          : item.kind === "cosmetic"
            ? "Item cosmético desbloqueado."
            : item.kind === "bundle"
              ? "Bundle desbloqueado — todos os itens já estão no seu inventário."
              : "Power-up adicionado ao inventário.",
    };
  } catch {
    // Nada foi entregue: devolve os Arlys cobrados.
    if (item.kind === "pack" && price > 0) await refundCrystals(price);
    return { ok: false, reason: "error" };
  }
}

/* --------------------------- Bundle helpers --------------------------- */

export function bundleItemIds(item: ShopItem): string[] {
  const arr = (item.payload as { items?: unknown })?.items;
  return Array.isArray(arr) ? (arr as unknown[]).map((x) => String(x)).filter(Boolean) : [];
}

export async function getBundleContents(item: ShopItem): Promise<ShopItem[]> {
  const ids = bundleItemIds(item);
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("shop_items")
    .select("*")
    .in("id", ids);
  if (error || !data) return [];
  const map = new Map<string, ShopItem>();
  (data as unknown as ShopItem[]).forEach((r) => map.set(r.id, r));
  // Preserve the admin-defined order
  return ids.map((id) => map.get(id)).filter((x): x is ShopItem => Boolean(x));
}

export async function createShopBundle(input: {
  id: string;
  name: string;
  description: string;
  price: number;
  items: string[];
  icon?: string;
  accent?: string;
  sort_order?: number;
  rarity?: string | null;
  active?: boolean;
  /** Capa panorâmica 16:9 (Splash Art) enviada pelo Admin. */
  splash_url?: string | null;
  /** Quando sai da loja (ISO); null/ausente = sem prazo. */
  expires_at?: string | null;
}): Promise<ShopItem> {
  const payload: Record<string, unknown> = { items: input.items };
  if (input.rarity) payload.rarity = input.rarity;
  if (input.splash_url) payload.splash_url = input.splash_url;
  if (input.expires_at) payload.expires_at = input.expires_at;
  const row = {
    id: input.id,
    kind: "bundle",
    name: input.name,
    description: input.description,
    price: Math.max(0, Math.round(input.price)),
    payload,
    icon: input.icon ?? "crown",
    accent: input.accent ?? "lavender",
    active: input.active ?? true,
    sort_order: input.sort_order ?? 0,
  };
  const { data, error } = await supabase
    .from("shop_items")
    .insert(row as never)
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as ShopItem;
}

/**
 * Admin — altera um cosmético dinâmico já criado. Slot e chave não mudam
 * (as carteiras guardam `slot:key`); o resto do payload é preservado.
 */
export async function updateDynamicCosmetic(
  item: ShopItem,
  input: {
    name: string;
    description: string;
    price: number;
    rarity?: string | null;
    artUrl: string | null;
    config: Record<string, unknown>;
  },
): Promise<ShopItem> {
  const payload: Record<string, unknown> = {
    ...((item.payload ?? {}) as Record<string, unknown>),
    art_url: input.artUrl,
    config: input.config,
  };
  if (input.rarity) payload.rarity = input.rarity;
  else delete payload.rarity;
  const { data, error } = await supabase
    .from("shop_items")
    .update({
      name: input.name,
      description: input.description,
      price: Math.max(0, Math.round(input.price)),
      payload,
    } as never)
    .eq("id", item.id)
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as ShopItem;
}

export async function updateShopBundle(
  id: string,
  patch: {
    name?: string;
    description?: string;
    price?: number;
    items?: string[];
    icon?: string;
    accent?: string;
    active?: boolean;
    sort_order?: number;
    rarity?: string | null;
    /** Capa 16:9 do bundle; null remove a capa personalizada. */
    splash_url?: string | null;
    /** Quando sai da loja (ISO); null remove o prazo. */
    expires_at?: string | null;
    /** payload atual, para preservar chaves extras ao regravar */
    basePayload?: Record<string, unknown>;
    /** payload completo (ex.: promoções) */
    payload?: Record<string, unknown>;
  },
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.price !== undefined) row.price = Math.max(0, Math.round(patch.price));
  if (patch.icon !== undefined) row.icon = patch.icon;
  if (patch.accent !== undefined) row.accent = patch.accent;
  if (patch.active !== undefined) row.active = patch.active;
  if (patch.sort_order !== undefined) row.sort_order = patch.sort_order;
  if (
    patch.items !== undefined ||
    patch.rarity !== undefined ||
    patch.splash_url !== undefined ||
    patch.expires_at !== undefined
  ) {
    const { promoResolved: _r, ...base } = (patch.basePayload ?? {}) as Record<string, unknown>;
    const payload: Record<string, unknown> = { ...base };
    if (patch.items !== undefined) payload.items = patch.items;
    if (patch.rarity !== undefined) {
      if (patch.rarity) payload.rarity = patch.rarity;
      else delete payload.rarity;
    }
    if (patch.splash_url !== undefined) {
      if (patch.splash_url) payload.splash_url = patch.splash_url;
      else delete payload.splash_url;
    }
    if (patch.expires_at !== undefined) {
      if (patch.expires_at) payload.expires_at = patch.expires_at;
      else delete payload.expires_at;
    }
    row.payload = payload;
  }
  if (patch.payload !== undefined) {
    const { promoResolved: _r, ...clean } = patch.payload as Record<string, unknown>;
    row.payload = clean;
  }
  const { error } = await supabase.from("shop_items").update(row as never).eq("id", id);
  if (error) throw error;
}

/**
 * Admin — edita um item que vive dentro de um bundle (preço, nome, raridade,
 * quantidade de usos do power-up) preservando o restante do payload.
 */
export async function updateBundleChildItem(
  item: ShopItem,
  patch: { name?: string; price?: number; rarity?: string | null; uses?: number | null },
): Promise<void> {
  const row: Partial<ShopItem> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.price !== undefined) row.price = Math.max(0, Math.round(patch.price));
  if (patch.rarity !== undefined || patch.uses !== undefined) {
    const payload: Record<string, unknown> = { ...(item.payload ?? {}) };
    if (patch.rarity !== undefined) {
      if (patch.rarity) payload.rarity = patch.rarity;
      else delete payload.rarity;
    }
    if (patch.uses !== undefined) {
      if (patch.uses && patch.uses > 0) payload.uses = Math.round(patch.uses);
      else delete payload.uses;
    }
    row.payload = payload;
  }
  await updateShopItem(item.id, row);
}

/**
 * Retorna os itens disponíveis na loja, incluindo os "secretos" que pertencem a bundles
 * para que possam ser resolvidos por ID durante uma compra individual.
 */
export async function getShopMapping(): Promise<Map<string, ShopItem>> {
  const all = await listAllShopItems();
  return new Map(all.map((it) => [it.id, it]));
}



export async function buyPublishedDeck(
  profileId: string,
  deck: PublishedDeckRow,
): Promise<BuyResult> {
  if (deck.owner_profile_id === profileId) {
    // Owner "buys" own deck = free import
    const id = await importPublishedDeck(deck);
    return { ok: true, kind: "deck", message: "Deck importado.", deckId: id };
  }
  const wallet = getWallet();
  if (deck.price > 0) {
    if (wallet.crystals < deck.price) return { ok: false, reason: "insufficient" };
    const ok = await spend(deck.price, `Deck: ${deck.name}`);
    if (!ok) return { ok: false, reason: "insufficient" };
  }
  let newId: string;
  try {
    newId = await importPublishedDeck(deck);
  } catch {
    // O deck não chegou: devolve os Arlys cobrados.
    if (deck.price > 0) await refundCrystals(deck.price, `Reembolso: ${deck.name}`);
    return { ok: false, reason: "error" };
  }
  try {
    await logPurchase({
      buyer_profile_id: profileId,
      item_kind: "deck",
      item_id: null,
      deck_id: deck.id,
      price_paid: deck.price ?? 0,
      payload: { deck_name: deck.name, owner: deck.owner_name },
    });
    return {
      ok: true,
      kind: "deck",
      deckId: newId,
      message: deck.price > 0 ? "Deck adquirido!" : "Deck importado.",
    };
  } catch {
    return { ok: false, reason: "error" };
  }
}

/** Cromas (variações de cor) de um item, na ordem de criação. */
export async function listChromas(baseId: string): Promise<ShopItem[]> {
  const { data, error } = await supabase
    .from("shop_items")
    .select("*")
    .eq("payload->>chroma_of", baseId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as ShopItem[];
}

/** true para linhas que são croma de outro item (não aparecem soltas na loja). */
export function isChromaItem(item: Pick<ShopItem, "payload"> | null | undefined): boolean {
  const v = (item?.payload as { chroma_of?: unknown } | undefined)?.chroma_of;
  return typeof v === "string" && v.length > 0;
}

/**
 * Admin — cria uma croma: cópia do item original com outra chave, a arte e a
 * config já recoloridas, e `chroma_of` apontando para o original.
 */
export async function createChroma(
  base: ShopItem,
  input: {
    slug: string;
    name: string;
    swatch: string;
    price: number;
    artUrl: string | null;
    config: Record<string, unknown>;
  },
): Promise<ShopItem> {
  const bp = (base.payload ?? {}) as Record<string, unknown>;
  const slot = String(bp.slot ?? "");
  const key = `${String(bp.key ?? base.id)}_${input.slug}`.slice(0, 60);
  const payload: Record<string, unknown> = {
    ...bp,
    key,
    art_url: input.artUrl,
    config: input.config,
    chroma_of: base.id,
    chroma: { name: input.name, swatch: input.swatch },
  };
  const row = {
    id: `cosmetic.${slot}.${key}`,
    kind: "cosmetic",
    name: `${base.name} · ${input.name}`,
    description: base.description ?? "",
    price: Math.max(0, Math.round(input.price)),
    payload,
    icon: base.icon ?? "sparkles",
    accent: base.accent ?? "lavender",
    active: true,
    sort_order: base.sort_order ?? 0,
  };
  const { data, error } = await supabase
    .from("shop_items")
    .insert(row as never)
    .select("*")
    .single();
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("Já existe uma croma com esse nome neste item.");
    }
    throw error;
  }
  return data as unknown as ShopItem;
}

/**
 * Admin — cria um cosmético "dinâmico" (arte e parâmetros salvos no banco,
 * sem código). O app desenha pelo slot usando o registro de cosméticos.
 */
export async function createDynamicCosmetic(input: {
  slot: string;
  key: string;
  name: string;
  description: string;
  price: number;
  rarity?: string | null;
  artUrl: string | null;
  config: Record<string, unknown>;
  icon?: string;
  accent?: string;
}): Promise<ShopItem> {
  const payload: Record<string, unknown> = {
    slot: input.slot,
    key: input.key,
    dynamic: true,
    art_url: input.artUrl,
    config: input.config,
  };
  if (input.rarity) payload.rarity = input.rarity;
  const row = {
    id: `cosmetic.${input.slot}.${input.key}`,
    kind: "cosmetic",
    name: input.name,
    description: input.description,
    price: Math.max(0, Math.round(input.price)),
    payload,
    icon: input.icon ?? "sparkles",
    accent: input.accent ?? "lavender",
    active: true,
    sort_order: 0,
  };
  const { data, error } = await supabase
    .from("shop_items")
    .insert(row as never)
    .select("*")
    .single();
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new Error("Já existe um item com essa chave. Mude o nome ou a chave.");
    }
    throw error;
  }
  return data as unknown as ShopItem;
}
