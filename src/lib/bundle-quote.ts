// Regras puras de preço da loja (sem Supabase, para testar fácil).
import type { ShopItem } from "./shop";

/** Chave do cosmético na carteira ("<slot>:<key>"). */
export function cosmeticKeyOfItem(item: ShopItem): string {
  return `${String(item.payload.slot ?? "cosmetic")}:${String(item.payload.key ?? item.id)}`;
}

/** Texto do botão quando não há Arlys: "Falta 1 ✦" / "Faltam 30 ✦". */
export function shortLabel(missing: number): string {
  return `${missing === 1 ? "Falta" : "Faltam"} ${missing} ✦`;
}

export type BundleQuote = {
  /** Preço a pagar agora (só pelo que falta). */
  price: number;
  /** Preço cheio do bundle. */
  full: number;
  owned: number;
  missing: number;
  total: number;
};

/**
 * Preço do bundle descontando os cosméticos que a pessoa já tem: paga a
 * fração do valor (preço avulso) dos itens que faltam. Power-ups sempre
 * contam como "faltando" (são consumíveis).
 */
export function quoteBundle(
  bundle: ShopItem,
  contents: ShopItem[],
  isOwned: (child: ShopItem) => boolean,
): BundleQuote {
  const full = bundle.price;
  const total = contents.length;
  const ownedSet = new Set(contents.filter((c) => c.kind === "cosmetic" && isOwned(c)));
  const owned = ownedSet.size;
  const missing = total - owned;
  if (owned === 0 || total === 0) return { price: full, full, owned, missing, total };
  if (missing === 0) return { price: 0, full, owned, missing, total };
  const value = (c: ShopItem) => Math.max(0, c.price ?? 0);
  const sumAll = contents.reduce((s, c) => s + value(c), 0);
  const sumMissing = contents.filter((c) => !ownedSet.has(c)).reduce((s, c) => s + value(c), 0);
  const ratio = sumAll > 0 ? sumMissing / sumAll : missing / total;
  const price = full > 0 ? Math.max(1, Math.round(full * ratio)) : 0;
  return { price, full, owned, missing, total };
}

