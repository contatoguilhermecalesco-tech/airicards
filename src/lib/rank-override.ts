// Regras puras para o Admin definir manualmente o elo de um perfil.
import type { Division, RankEvent, RankState, Tier } from "@/lib/rank-store";
import { seasonFor } from "@/lib/season-engine";

export const ADMIN_TIERS: Tier[] = [
  "iron", "bronze", "silver", "gold", "platinum", "emerald", "diamond", "master", "grandmaster", "challenger",
];

const ELITE: Tier[] = ["master", "grandmaster", "challenger"];
export const ELITE_LP_RANGE: Record<"master" | "grandmaster" | "challenger", [number, number]> = {
  master: [0, 799],
  grandmaster: [800, 1999],
  challenger: [2000, 99999],
};

export function isEliteTier(tier: Tier) {
  return ELITE.includes(tier);
}

/** Normaliza tier/divisão/LP para um estado válido do motor de rank. */
export function normalizeRankTarget(tier: Tier, division: Division, lp: number) {
  const safeLp = Number.isFinite(lp) ? Math.floor(lp) : 0;
  if (isEliteTier(tier)) {
    const [min, max] = ELITE_LP_RANGE[tier as keyof typeof ELITE_LP_RANGE];
    return { tier, division: null as Division, lp: Math.min(max, Math.max(min, safeLp)) };
  }
  const div = (division === 1 || division === 2 || division === 3 || division === 4 ? division : 4) as Division;
  return { tier, division: div, lp: Math.min(99, Math.max(0, safeLp)) };
}

const BASE: RankState = {
  tier: "iron", division: 4, lp: 0, promo: null, history: [], totalEarned: 0, totalLost: 0,
  peakTier: "iron", peakDivision: 4,
};

/** Constrói o novo rank definido pelo admin, preservando estatísticas e histórico. */
export function buildAdminRank(
  current: Partial<RankState> | null,
  target: { tier: Tier; division: Division; lp: number },
  label: string,
  now = new Date(),
): RankState {
  const base: RankState = { ...BASE, ...(current ?? {}) };
  const t = normalizeRankTarget(target.tier, target.division, target.lp);
  return {
    ...base,
    tier: t.tier,
    division: t.division,
    lp: t.lp,
    promo: null,
    peakTier: t.tier,
    peakDivision: t.division,
    season: seasonFor(now).id,
    placementsLeft: 0,
    seasonTransition: undefined,
    adminOverrideAt: now.getTime(),
    history: [{ at: now.getTime(), delta: 0, reason: `Elo definido pelo admin: ${label}` }, ...(base.history ?? [])].slice(0, 60),
  };
}

/** Todo LP que já entrou ou saiu. Só cresce, então o maior é o rank mais completo. */
const activity = (r: RankState) => (r.totalEarned ?? 0) + (r.totalLost ?? 0);

/**
 * Escolhe o estado canônico entre dois dispositivos: ajuste do admin mais recente
 * vence; senão, o que tem mais movimento de LP (ganho E perdido). Olhar só o LP
 * ganho fazia um aparelho antigo desfazer as perdas registradas em outro.
 */
export function pickCanonicalRank(a: RankState, b: RankState): RankState {
  const ao = a.adminOverrideAt ?? 0;
  const bo = b.adminOverrideAt ?? 0;
  if (ao !== bo) return bo > ao ? b : a;
  const diff = activity(b) - activity(a);
  if (diff !== 0) return diff > 0 ? b : a;
  return (b.history?.[0]?.at ?? 0) > (a.history?.[0]?.at ?? 0) ? b : a;
}

/** Tamanho máximo do histórico guardado (os mais antigos saem). */
export const RANK_HISTORY_MAX = 60;

/** Eventos que valem uma vez por dia, mesmo se dois aparelhos os aplicarem. */
const ONCE_A_DAY = /^(punish\.|streak\.)/;

function eventKey(e: RankEvent): string {
  if (!ONCE_A_DAY.test(e.reason)) return `${e.at}|${e.reason}|${e.delta}`;
  const d = new Date(e.at);
  return `${e.reason.split(":")[0]}|${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Esta perda do dia (inimigas, inatividade, sequência) já foi cobrada? Na virada
 * do dia o perfil antigo pode chegar do banco e apagar a marca de "já cobrado".
 */
export function alreadyCharged(history: RankEvent[] | undefined, reason: string, at = Date.now()): boolean {
  if (!reason.startsWith("punish.") && reason !== "streak.broken") return false;
  const key = eventKey({ at, delta: 0, reason });
  return (history ?? []).some((e) => eventKey(e) === key);
}

/** Eventos de `other` que `base` não tem e que ainda valem (temporada e ajuste do admin atuais). */
export function missingEvents(base: RankState, other: RankState, now = new Date()): RankEvent[] {
  const mine = base.history ?? [];
  // Com o histórico cheio, eventos mais velhos que o último já saíram da lista:
  // não dá para saber se faltam, então ficam de fora para não contar em dobro.
  const oldest = mine.length >= RANK_HISTORY_MAX ? mine[mine.length - 1].at : 0;
  const since = Math.max(seasonFor(now).start.getTime(), base.adminOverrideAt ?? 0, oldest);
  const known = new Set(mine.map(eventKey));
  return (other.history ?? [])
    .filter((e) => e.delta !== 0 && e.at > since && !known.has(eventKey(e)))
    .sort((x, y) => x.at - y.at);
}
