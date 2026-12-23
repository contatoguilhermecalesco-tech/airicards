// Junta o progresso do passe de dois aparelhos. Regras puras (sem estado).
//
// Cada aparelho guarda uma cópia; sem isto, o que ficou dias fechado abria com
// a cópia velha e ela apagava o XP e os resgates feitos no outro.

type Raw = Record<string, unknown>;

const obj = (v: unknown): Raw | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : null);
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const union = (a: unknown, b: unknown) => [...new Set([...arr(a), ...arr(b)])];

function mergeDaily(a: unknown, b: unknown): unknown {
  const x = obj(a);
  const y = obj(b);
  if (!x || !y) return x ?? y ?? undefined;
  if (x.day !== y.day) return String(x.day) > String(y.day) ? x : y;
  const cx = obj(x.counts) ?? {};
  const cy = obj(y.counts) ?? {};
  const counts: Raw = {};
  for (const k of new Set([...Object.keys(cx), ...Object.keys(cy)])) counts[k] = Math.max(n(cx[k]), n(cy[k]));
  return { day: x.day, counts };
}

function mergeWeekly(a: unknown, b: unknown): unknown[] {
  const byId = new Map<string, Raw>();
  for (const v of [...arr(a), ...arr(b)]) {
    const m = obj(v);
    if (!m) continue;
    const id = `${String(m.week)}:${String(m.id ?? m.type)}`;
    const had = byId.get(id);
    byId.set(id, had ? { ...had, progress: Math.max(n(had.progress), n(m.progress)), done: !!had.done || !!m.done } : m);
  }
  return [...byId.values()];
}

function mergeLog(a: unknown, b: unknown): unknown[] {
  const seen = new Map<string, Raw>();
  for (const v of [...arr(a), ...arr(b)]) {
    const e = obj(v);
    if (e) seen.set(`${n(e.at)}:${String(e.source)}:${n(e.xp)}`, e);
  }
  return [...seen.values()].sort((x, y) => n(y.at) - n(x.at)).slice(0, 40);
}

/** Mesma temporada: nada do que foi ganho ou resgatado volta atrás. Temporadas diferentes: vale a gravada por último. */
export function mergePassMeta(a: unknown, b: unknown): unknown {
  const x = obj(a);
  const y = obj(b);
  if (!x || !y) return x ?? y ?? undefined;
  if (x.season !== y.season) return n(x.updatedAt) >= n(y.updatedAt) ? x : y;
  const premiumAt = [x.premiumAt, y.premiumAt].map(n).filter(Boolean);
  return {
    ...x,
    ...y,
    xp: Math.max(n(x.xp), n(y.xp)),
    premium: !!x.premium || !!y.premium,
    premiumAt: premiumAt.length ? Math.min(...premiumAt) : null,
    claimedFree: union(x.claimedFree, y.claimedFree),
    claimedPremium: union(x.claimedPremium, y.claimedPremium),
    bonusPaid: Math.max(n(x.bonusPaid), n(y.bonusPaid)),
    daily: mergeDaily(x.daily, y.daily),
    studyDays: union(x.studyDays, y.studyDays).sort(),
    weekly: mergeWeekly(x.weekly, y.weekly),
    creditedDuels: union(x.creditedDuels, y.creditedDuels),
    log: mergeLog(x.log, y.log),
    // Temporada anterior já entregue em um dos aparelhos: entregue em todos.
    ...("settled" in x || "settled" in y ? { settled: !!x.settled || !!y.settled } : {}),
    updatedAt: Math.max(n(x.updatedAt), n(y.updatedAt)),
  };
}
