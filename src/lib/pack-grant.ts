import { createCard, createDeck, flushSave } from "@/lib/flashcards-store";
import { packDeckFor } from "@/lib/pack-decks";
import { getWallet, markPackOwned } from "@/lib/wallet-store";

type PackItem = { id: string; name: string; description: string; payload: Record<string, unknown> };

/** true quando o pack tem conteúdo e pode ser vendido. */
export function packHasDeck(item: PackItem): boolean {
  return packDeckFor(item.payload) !== null;
}

/** true se o perfil atual já recebeu este pack. */
export function ownsPack(itemId: string): boolean {
  return getWallet().packs.includes(itemId);
}

/**
 * Entrega um pack da loja como deck na biblioteca do perfil atual.
 * Retorna o id do deck criado, ou null se já tinha o pack / não há conteúdo.
 */
export async function grantPackDeck(item: PackItem): Promise<string | null> {
  const def = packDeckFor(item.payload);
  if (!def || ownsPack(item.id)) return null;
  const name = item.name.replace(/^pack\s+/i, "").trim() || item.name;
  const deck = createDeck(name, item.description || undefined, def.color);
  for (const [front, back, mode] of def.cards) {
    createCard(deck.id, front, back, { mode: mode ?? "expression", source: `pack:${item.id}` });
  }
  // Salva antes de marcar como entregue, para não perder o deck numa corrida
  // com o pullFromCloud.
  await flushSave();
  await markPackOwned(item.id);
  return deck.id;
}
