// Tabela padrão de preços da loja (fonte única: popup "Como funciona",
// sugestões do Admin e a reprecificação). Sem dependências de React/Supabase.

export type PriceRarity = "common" | "rare" | "epic" | "legendary" | "mythic";

/** Cosméticos por raridade. */
export const COSMETIC_PRICES: Record<PriceRarity, number> = {
  common: 50,
  rare: 100,
  epic: 180,
  legendary: 260,
  mythic: 350,
};

/** Croma (variação de cor) de um cosmético. */
export const CHROMA_PRICE = 60;

/** Power-ups por efeito. */
export const POWERUP_PRICES: Record<string, number> = {
  enemy_purge: 60,
  second_chance: 80,
  time_warp: 90,
  streak_shield: 100,
  double_lp: 100,
  double_arlys: 120,
};
export const POWERUP_DEFAULT_PRICE = 100;

/** Decks e packs: preço por carta, com mínimo. */
export const PRICE_PER_CARD = 2;
export const DECK_MIN_PRICE = 40;

/** Bundles: desconto sobre a soma dos itens. */
export const BUNDLE_DISCOUNT = 0.4;

const ALIASES: Record<string, PriceRarity> = {
  common: "common",
  comum: "common",
  rare: "rare",
  raro: "rare",
  epic: "epic",
  epico: "epic",
  épico: "epic",
  legendary: "legendary",
  lendario: "legendary",
  lendário: "legendary",
  mythic: "mythic",
  mitico: "mythic",
  mítico: "mythic",
};

/** Normaliza a raridade salva (aceita nomes em português). */
export function normalizeRarity(raw: unknown): PriceRarity | null {
  if (typeof raw !== "string") return null;
  return ALIASES[raw.trim().toLowerCase()] ?? null;
}

const round10 = (n: number) => Math.max(0, Math.round(n / 10) * 10);

export function deckPrice(cards: number): number {
  return Math.max(DECK_MIN_PRICE, round10(cards * PRICE_PER_CARD));
}

export function bundlePrice(childPrices: number[]): number {
  const sum = childPrices.reduce((s, p) => s + Math.max(0, p), 0);
  return round10(sum * (1 - BUNDLE_DISCOUNT));
}

type PricedItem = { kind: string; price: number; payload?: Record<string, unknown> | null };

/**
 * Preço padrão de um item avulso (não-bundle). Itens gratuitos (eventos)
 * continuam gratuitos. `rarity` é a raridade efetiva do item.
 */
export function standardPrice(item: PricedItem, rarity: PriceRarity): number {
  if (item.price <= 0) return 0;
  const p = item.payload ?? {};
  if (item.kind === "pack") return deckPrice(Number(p.cards) || 0);
  if (item.kind === "powerup") return POWERUP_PRICES[String(p.effect ?? "")] ?? POWERUP_DEFAULT_PRICE;
  if (item.kind === "cosmetic") {
    if (typeof p.chroma_of === "string" && p.chroma_of) return CHROMA_PRICE;
    return COSMETIC_PRICES[rarity];
  }
  return item.price;
}

/**
 * Raridade pelo preço (itens sem raridade salva e decks), alinhada à tabela:
 * cada faixa começa no preço padrão da raridade.
 */
export function rarityForPrice(price: number): PriceRarity {
  if (price >= COSMETIC_PRICES.mythic) return "mythic";
  if (price >= COSMETIC_PRICES.legendary) return "legendary";
  if (price >= COSMETIC_PRICES.epic) return "epic";
  if (price >= COSMETIC_PRICES.rare) return "rare";
  return "common";
}
