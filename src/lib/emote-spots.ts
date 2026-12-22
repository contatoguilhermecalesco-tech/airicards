// Emote por lugar do app: cada lugar pode usar um emote diferente.
// Fica em wallets.inventory.emoteSpots; o perfil público (RPC) já devolve o
// inventário inteiro, então os amigos veem sem mudar nada no banco.
// Lugar sem escolha usa o emote equipado (equipped.emote), como antes.
import { FREE_EMOTE_KEYS, isEmoteKey } from "@/lib/duel-emote-rules";

export type EmoteSpot = "profile" | "friends" | "duel";
/** Valor que esconde o emote naquele lugar. */
export const EMOTE_NONE = "none";
export type EmoteSpots = Partial<Record<EmoteSpot, string>>;

export const EMOTE_SPOTS: { id: EmoteSpot; label: string; hint: string; allowNone: boolean }[] = [
  { id: "profile", label: "Perfil", hint: "Balão ao lado da sua foto. Quem toca vê o emote pular.", allowNone: true },
  { id: "friends", label: "Amigos", hint: "Aparece no seu cartão na lista de amigos dos outros.", allowNone: true },
  { id: "duel", label: "Duelo", hint: "Vem primeiro na bandeja de emotes do duelo.", allowNone: false },
];

const SPOT_IDS = new Set<string>(EMOTE_SPOTS.map((s) => s.id));

export function ownsEmote(cosmetics: string[], key: string): boolean {
  return (FREE_EMOTE_KEYS as readonly string[]).includes(key) || cosmetics.includes(key);
}

/** Limpa o que veio do banco: só lugares conhecidos e emotes que a pessoa tem. */
export function cleanEmoteSpots(raw: unknown, cosmetics: string[]): EmoteSpots {
  const out: EmoteSpots = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [spot, key] of Object.entries(raw as Record<string, unknown>)) {
    if (!SPOT_IDS.has(spot) || typeof key !== "string") continue;
    if (key === EMOTE_NONE ? spot !== "duel" : isEmoteKey(key) && ownsEmote(cosmetics, key)) {
      out[spot as EmoteSpot] = key;
    }
  }
  return out;
}

/** Emote que aparece num lugar (null = nenhum). */
export function emoteForSpot(
  w: { equipped?: { emote?: string }; emoteSpots?: EmoteSpots } | null | undefined,
  spot: EmoteSpot,
): string | null {
  const chosen = w?.emoteSpots?.[spot];
  if (chosen === EMOTE_NONE) return null;
  return chosen || w?.equipped?.emote || null;
}
