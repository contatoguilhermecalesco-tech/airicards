// Regras puras dos emotes do duelo (sem banco e sem tela).

/** Intervalo entre envios (o banco recusa abaixo de 4s; a tela segura 5s). */
export const EMOTE_COOLDOWN_MS = 5000;
/** Quanto tempo o balão do adversário fica na tela. */
export const EMOTE_BUBBLE_MS = 3500;
/** Depois de encerrado, ainda dá para reagir ao resultado por este tempo. */
export const EMOTE_AFTER_END_MS = 48 * 3600_000;

/** Emotes que todo mundo tem. As chaves também estão na função do banco. */
export const FREE_EMOTE_KEYS = ["emote:base_gg", "emote:base_reage"] as const;

export type DuelEmote = { id: string; from: string; key: string; at: number };

export function isEmoteKey(key: string): boolean {
  return key.startsWith("emote:") && key.length > "emote:".length;
}

/** Ordem da bandeja: favorito, os da carteira e, por fim, os grátis. */
export function orderEmoteKeys(owned: string[], favorite?: string | null): string[] {
  const all = [...new Set([...owned.filter(isEmoteKey), ...FREE_EMOTE_KEYS])];
  return favorite && all.includes(favorite) ? [favorite, ...all.filter((k) => k !== favorite)] : all;
}

/** Último emote de cada lado, qualquer que seja a ordem da lista. */
export function lastEmoteFrom(list: DuelEmote[], profileId: string): DuelEmote | null {
  return list.reduce<DuelEmote | null>(
    (best, e) => (e.from === profileId && (!best || e.at > best.at) ? e : best),
    null,
  );
}

export function canReact(
  duel: { status: string; completedAt: string | null; createdAt: string },
  now: number,
): boolean {
  if (duel.status !== "completed") return true;
  return now - new Date(duel.completedAt ?? duel.createdAt).getTime() < EMOTE_AFTER_END_MS;
}
