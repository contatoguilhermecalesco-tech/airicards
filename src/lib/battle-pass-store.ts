// Passe da Temporada — estado do perfil, XP e resgates.
//
// O estado fica em profile_data.data.meta.battlePass (sincroniza PC ↔ celular,
// igual à Caça aos Fragmentos). As regras puras estão em battle-pass.ts.
import { toast } from "sonner";
import { getMeta, setMeta, isStoreHydrated, useMeta, getStreak } from "@/lib/flashcards-store";
import { getCurrentProfile } from "@/lib/profile";
import { earn, spend, grantCosmetic, grantPowerup, getWallet } from "@/lib/wallet-store";
import { awardLp } from "@/lib/rank-store";
import { listShopItems } from "@/lib/shop";
import { packHasDeck, ownsPack, grantPackDeck } from "@/lib/pack-grant";
import { rarityForPrice } from "@/lib/shop-pricing";
import { walletKeyOf } from "@/lib/gift-art";
import { passConfigOf, passConfigReady, passNow } from "@/lib/battle-pass-config";
import {
  PASS_NAME,
  PASS_SEASON_ID,
  PASS_START,
  PASS_LEVELS,
  PREMIUM_PRICE,
  BONUS_ARLYS,
  XP_TABLE,
  catchupMultiplier,
  levelFromXp,
  passPhase,
  passWeek,
  rewardsFor,
  rewardLabel,
  unclaimedOf,
  walletKeyOfReward,
  weeklyMissionsFor,
  type PassPhase,
  type Reward,
  type Track,
  type WeeklyMission,
  type WeeklyType,
  type XpSource,
} from "@/lib/battle-pass";

const META_KEY = "battlePass";
/** Temporada que acabou, até os prêmios esquecidos serem entregues. */
const PREV_KEY = "battlePassPrev";

export type PassLogEntry = { at: number; source: XpSource; xp: number };

export type PassState = {
  season: string;
  xp: number;
  premium: boolean;
  premiumAt: number | null;
  claimedFree: number[];
  claimedPremium: number[];
  /** Níveis bônus já pagos depois do 30. */
  bonusPaid: number;
  daily: { day: string; counts: Partial<Record<XpSource, number>> };
  /** Dias (AAAA-MM-DD) em que estudou nesta temporada. */
  studyDays: string[];
  weekly: WeeklyMission[];
  /** Duelos já contados (id:played / id:won). */
  creditedDuels: string[];
  log: PassLogEntry[];
};

function dayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function empty(): PassState {
  return {
    season: PASS_SEASON_ID,
    xp: 0,
    premium: false,
    premiumAt: null,
    claimedFree: [],
    claimedPremium: [],
    bonusPaid: 0,
    daily: { day: dayKey(), counts: {} },
    studyDays: [],
    weekly: [],
    creditedDuels: [],
    log: [],
  };
}

function nums(v: unknown): number[] {
  return Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= PASS_LEVELS) : [];
}

export function normalizePass(raw: unknown): PassState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<PassState>;
  if (r.season !== PASS_SEASON_ID) return empty(); // temporada nova começa do zero
  const base = empty();
  return {
    season: PASS_SEASON_ID,
    xp: Math.max(0, Math.floor(Number(r.xp) || 0)),
    premium: !!r.premium,
    premiumAt: r.premiumAt ? Number(r.premiumAt) : null,
    claimedFree: nums(r.claimedFree),
    claimedPremium: nums(r.claimedPremium),
    bonusPaid: Math.max(0, Math.floor(Number(r.bonusPaid) || 0)),
    daily:
      r.daily && typeof r.daily === "object" && typeof r.daily.day === "string"
        ? { day: r.daily.day, counts: { ...(r.daily.counts ?? {}) } }
        : base.daily,
    studyDays: Array.isArray(r.studyDays) ? r.studyDays.filter((d) => typeof d === "string").slice(-120) : [],
    weekly: Array.isArray(r.weekly) ? (r.weekly as WeeklyMission[]) : [],
    creditedDuels: Array.isArray(r.creditedDuels) ? r.creditedDuels.slice(-200) : [],
    log: Array.isArray(r.log) ? r.log.slice(0, 40) : [],
  };
}

/* ------------------------------- relógio -------------------------------- */

export { passNow };

export function currentPassPhase(): PassPhase {
  return passPhase(passNow());
}

/* -------------------------------- estado -------------------------------- */

export function getPass(): PassState {
  return normalizePass(getMeta<PassState>(META_KEY));
}

function save(s: PassState) {
  // updatedAt decide, entre dois aparelhos, qual temporada é a mais nova.
  setMeta(META_KEY, { ...s, updatedAt: Date.now() });
}

export function usePass(): PassState {
  const raw = useMeta<PassState>(META_KEY);
  return normalizePass(raw);
}

/** Garante as missões semanais até a semana atual (as antigas não feitas continuam). */
function ensureWeekly(s: PassState, profileId: string, now: Date): PassState {
  const week = passWeek(now);
  const have = new Set(s.weekly.map((m) => m.week));
  let weekly = s.weekly;
  for (let w = 1; w <= week; w++) {
    if (!have.has(w)) weekly = [...weekly, ...weeklyMissionsFor(profileId, w)];
  }
  return weekly === s.weekly ? s : { ...s, weekly };
}

/** Missões até a semana atual, só para mostrar (não grava; elas são salvas no primeiro XP). */
export function weeklyView(s: PassState, profileId: string, now: Date): WeeklyMission[] {
  return passPhase(now) === "active" ? ensureWeekly(s, profileId, now).weekly : s.weekly;
}

function canWrite(): boolean {
  if (!isStoreHydrated() || !passConfigReady() || !getCurrentProfile() || currentPassPhase() !== "active") return false;
  return archivePreviousSeason();
}

/* --------------------------------- XP ----------------------------------- */

type AwardResult = { xp: number; levelUp: number | null };

function addXp(s: PassState, source: XpSource, base: number, now: Date): { s: PassState; r: AwardResult } {
  const before = levelFromXp(s.xp).level;
  const mult = catchupMultiplier(before, now);
  const gained = Math.round(base * mult);
  const next = {
    ...s,
    xp: s.xp + gained,
    log: [{ at: now.getTime(), source, xp: gained }, ...s.log].slice(0, 40),
  };
  const after = levelFromXp(next.xp).level;
  return { s: next, r: { xp: gained, levelUp: after > before ? after : null } };
}

function bumpWeekly(s: PassState, type: WeeklyType, amount: number, now: Date, set?: number): PassState {
  let completed: WeeklyMission[] = [];
  const weekly = s.weekly.map((m) => {
    if (m.done || m.type !== type) return m;
    const progress = Math.min(m.target, set !== undefined ? Math.max(m.progress, set) : m.progress + amount);
    const done = progress >= m.target;
    const nm = { ...m, progress, done };
    if (done) completed = [...completed, nm];
    return nm;
  });
  let next: PassState = { ...s, weekly };
  for (const m of completed) {
    const { s: after, r } = addXp(next, "weekly_mission", XP_TABLE.weekly_mission.xp, now);
    next = after;
    toast.success(`Missão semanal concluída: ${m.title}`, { description: `+${r.xp} XP do passe` });
    if (r.levelUp) announceLevel(r.levelUp);
  }
  return next;
}

function announceLevel(level: number) {
  toast.success(`Passe da Temporada: nível ${level}!`, { description: "Tem prêmio esperando no passe." });
}

/**
 * Dá XP do passe por uma ação do app. Respeita o limite diário de cada fonte
 * e avança as missões semanais ligadas a ela. Fora da temporada não faz nada.
 */
export function awardPassXp(source: XpSource, times = 1): void {
  if (!canWrite() || times <= 0) return;
  const profile = getCurrentProfile();
  if (!profile) return;
  const now = passNow();
  const today = dayKey(now);
  let s = ensureWeekly(getPass(), profile.id, now);
  if (s.daily.day !== today) s = { ...s, daily: { day: today, counts: {} } };

  const def = XP_TABLE[source];
  const used = s.daily.counts[source] ?? 0;
  const allowed = def.dailyCap !== undefined ? Math.max(0, Math.min(times, def.dailyCap - used)) : times;
  s = { ...s, daily: { ...s.daily, counts: { ...s.daily.counts, [source]: used + times } } };

  let levelUp: number | null = null;
  if (allowed > 0) {
    const { s: after, r } = addXp(s, source, def.xp * allowed, now);
    s = after;
    levelUp = r.levelUp;
  }

  // Estudo do dia: primeiro estudo dá bônus e conta para "dias diferentes".
  const studyish = source === "review" || source === "study_session";
  if (studyish && !s.studyDays.includes(today)) {
    s = { ...s, studyDays: [...s.studyDays, today] };
    const first = addXp(s, "first_study", XP_TABLE.first_study.xp, now);
    s = first.s;
    levelUp = first.r.levelUp ?? levelUp;
    s = bumpWeekly(s, "study_days", 1, now);
  }

  // Missões semanais ligadas a esta ação.
  if (source === "review") s = bumpWeekly(s, "reviews", times, now);
  if (source === "daily_mission") s = bumpWeekly(s, "daily_missions", times, now);
  if (source === "enemy_defeated") s = bumpWeekly(s, "enemies", times, now);
  if (source === "study_session") s = bumpWeekly(s, "sessions", times, now);
  if (source === "duel_played" || source === "rematch_played") s = bumpWeekly(s, "duels_played", times, now);
  if (source === "duel_won") s = bumpWeekly(s, "duel_win", times, now);
  s = bumpWeekly(s, "streak_days", 0, now, getStreak().current ?? 0);

  save(s);
  if (levelUp) announceLevel(levelUp);
}

/** Dá XP uma única vez por chave (duelo, prova do mês…). */
export function awardPassXpOnce(key: string, source: XpSource): void {
  if (!canWrite()) return;
  const s = getPass();
  if (s.creditedDuels.includes(key)) return;
  save({ ...s, creditedDuels: [...s.creditedDuels, key] });
  awardPassXp(source);
}

/**
 * Duelo terminado: conta uma vez por duelo (jogado, revanche ou vitória).
 * Só duelos encerrados durante a temporada.
 */
export function creditDuel(duelId: string, kind: "played" | "rematch" | "won", completedAt?: string | null): void {
  if (completedAt && new Date(completedAt) < PASS_START) return;
  awardPassXpOnce(`${duelId}:${kind}`, kind === "played" ? "duel_played" : kind === "rematch" ? "rematch_played" : "duel_won");
}

/* ------------------------------- Resgates ------------------------------- */

export function isClaimed(s: PassState, level: number, track: Track): boolean {
  return (track === "free" ? s.claimedFree : s.claimedPremium).includes(level);
}

export function canClaim(s: PassState, level: number, track: Track): boolean {
  if (isClaimed(s, level, track)) return false;
  if (track === "premium" && !s.premium) return false;
  return levelFromXp(s.xp).level >= level;
}

async function grantReward(r: Reward, reason: string): Promise<string> {
  switch (r.type) {
    case "arlys":
      await earn(r.amount, reason);
      return `${r.amount} ✦`;
    case "lp":
      awardLp(r.amount, "battlepass.reward");
      return `${r.amount} LP`;
    case "powerup":
      await grantPowerup(r.id, 1);
      return rewardLabel(r);
    case "cosmetic": {
      const key = walletKeyOfReward(r);
      if (!getWallet().cosmetics.includes(key)) await grantCosmetic(key);
      return r.name;
    }
    case "pack": {
      const items = await listShopItems();
      const options = items.filter((i) => i.kind === "pack" && i.active && packHasDeck(i) && !ownsPack(i.id));
      const pick = options[Math.floor(Math.random() * options.length)];
      if (pick && (await grantPackDeck(pick))) return `Deck “${pick.name}”`;
      await earn(40, `${reason} (já tinha todos os decks)`);
      return "40 ✦";
    }
    case "chest": {
      const items = await listShopItems();
      const owned = new Set(getWallet().cosmetics);
      const options = items.filter((i) => {
        if (i.kind !== "cosmetic" || !i.active) return false;
        const rarity = rarityForPrice(i.price);
        return (rarity === "common" || rarity === "rare") && !owned.has(walletKeyOf(i));
      });
      const pick = options[Math.floor(Math.random() * options.length)];
      if (pick) {
        await grantCosmetic(walletKeyOf(pick));
        return pick.name;
      }
      await earn(40, `${reason} (já tinha todos os cosméticos)`);
      return "40 ✦";
    }
  }
}

let claiming = false;

/** Resgata um nível de uma trilha. Devolve o que foi entregue. */
export async function claimLevel(level: number, track: Track): Promise<string[] | null> {
  if (claiming || !isStoreHydrated()) return null;
  const s = getPass();
  if (!canClaim(s, level, track)) return null;
  claiming = true;
  try {
    // Marca antes de entregar: um segundo toque não entrega de novo.
    save({
      ...s,
      claimedFree: track === "free" ? [...s.claimedFree, level] : s.claimedFree,
      claimedPremium: track === "premium" ? [...s.claimedPremium, level] : s.claimedPremium,
    });
    const reason = `Passe da Temporada · nível ${level}${track === "premium" ? " (Premium)" : ""}`;
    const got: string[] = [];
    for (const r of rewardsFor(level, track)) got.push(await grantReward(r, reason));
    return got;
  } finally {
    claiming = false;
  }
}

let claimingAll = false;

/** O que saiu de cada nível no "Resgatar tudo" (level 0 = níveis bônus). */
export type ClaimedLevel = { level: number; track: Track; got: string[] };

/** Resgata tudo o que estiver liberado (as duas trilhas e os níveis bônus). */
export async function claimAll(): Promise<ClaimedLevel[]> {
  if (claimingAll) return []; // segundo toque enquanto o primeiro ainda entrega
  claimingAll = true;
  try {
    return await claimEverything();
  } finally {
    claimingAll = false;
  }
}

async function claimEverything(): Promise<ClaimedLevel[]> {
  const out: ClaimedLevel[] = [];
  const s = getPass();
  const level = levelFromXp(s.xp).level;
  for (let l = 1; l <= level; l++) {
    for (const t of ["free", "premium"] as Track[]) {
      if (!canClaim(getPass(), l, t)) continue;
      const got = await claimLevel(l, t);
      if (got?.length) out.push({ level: l, track: t, got });
    }
  }
  const bonus = await claimBonus();
  if (bonus.length) out.push({ level: 0, track: "free", got: bonus });
  return out;
}

export function bonusAvailable(s: PassState): number {
  return Math.max(0, levelFromXp(s.xp).bonusSteps - s.bonusPaid);
}

export async function claimBonus(): Promise<string[]> {
  if (!isStoreHydrated()) return [];
  const s = getPass();
  const n = bonusAvailable(s);
  if (n <= 0) return [];
  save({ ...s, bonusPaid: s.bonusPaid + n });
  await earn(n * BONUS_ARLYS, `Passe da Temporada · ${n} nível(is) bônus`);
  return [`${n * BONUS_ARLYS} ✦`];
}

let buying = false;

/** Compra o Passe Premium com Arlys. */
export async function buyPremium(): Promise<"ok" | "owned" | "no_funds" | "closed" | "offline" | "busy"> {
  if (buying) return "busy"; // segundo toque não cobra de novo
  if (!isStoreHydrated() || !passConfigReady() || currentPassPhase() === "ended") return "closed";
  if (!archivePreviousSeason()) return "closed";
  if (getPass().premium) return "owned";
  // Sem internet a cobrança não chega ao banco, então nem começa.
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  buying = true;
  try {
    const ok = await spend(PREMIUM_PRICE, `Passe Premium · ${PASS_NAME}`);
    if (!ok) return "no_funds";
    save({ ...getPass(), premium: true, premiumAt: Date.now() });
    return "ok";
  } finally {
    buying = false;
  }
}

/** Quantos prêmios estão esperando resgate (para o selo no menu). */
export function pendingClaims(s: PassState): number {
  const level = levelFromXp(s.xp).level;
  let n = 0;
  for (let l = 1; l <= level; l++) {
    if (!s.claimedFree.includes(l)) n++;
    if (s.premium && !s.claimedPremium.includes(l)) n++;
  }
  return n + bonusAvailable(s);
}

/* ------------------------- Virada de temporada -------------------------- */

type PrevState = Partial<PassState> & { season: string; settled?: boolean };

/**
 * O progresso guardado é de outra temporada? Separa antes de começar a nova, para
 * os prêmios não resgatados não se perderem. Devolve false se o guardado for de uma
 * temporada mais nova (aparelho com o relógio atrasado): aí não se grava nada.
 */
function archivePreviousSeason(): boolean {
  const raw = getMeta<PrevState>(META_KEY);
  if (!raw?.season || raw.season === PASS_SEASON_ID) return true;
  const old = passConfigOf(raw.season);
  const live = passConfigOf(PASS_SEASON_ID);
  if (old && live && old.start > live.start) return false;
  setMeta(PREV_KEY, { ...raw, settled: false, updatedAt: Date.now() });
  save(empty());
  return true;
}

let settling = false;

/** Entrega sozinho o que a pessoa liberou no passe que acabou e não resgatou. */
export async function settlePreviousSeason(): Promise<string[]> {
  if (settling || claiming || claimingAll || !isStoreHydrated() || !passConfigReady()) return [];
  const me = getCurrentProfile()?.id;
  const wallet = getWallet();
  if (!me || !wallet.loaded || wallet.profileId !== me) return [];
  if (!archivePreviousSeason()) return [];
  const first = getMeta<PrevState>(PREV_KEY);
  if (!first || first.settled) return [];
  const cfg = passConfigOf(first.season);
  if (!cfg) return [];
  settling = true;
  const got: string[] = [];
  // Lê de novo a cada passo: outro aparelho pode ter entregado no meio do caminho.
  const prev = () => getMeta<PrevState>(PREV_KEY) ?? first;
  const mark = (change: Partial<PrevState>) => setMeta(PREV_KEY, { ...prev(), ...change, updatedAt: Date.now() });
  try {
    for (const { level, track, rewards } of unclaimedOf(cfg, first).items) {
      if (getCurrentProfile()?.id !== me) return got;
      const field = track === "free" ? "claimedFree" : "claimedPremium";
      const done = prev()[field] ?? [];
      if (done.includes(level)) continue;
      mark({ [field]: [...done, level] });
      const reason = `${cfg.name} · nível ${level}${track === "premium" ? " (Premium)" : ""}`;
      for (const r of rewards) got.push(await grantReward(r, reason));
    }
    const bonus = unclaimedOf(cfg, prev()).bonusSteps;
    if (bonus > 0 && getCurrentProfile()?.id === me) {
      mark({ bonusPaid: (prev().bonusPaid ?? 0) + bonus });
      await earn(bonus * cfg.bonus.arlys, `${cfg.name} · ${bonus} nível(is) bônus`);
      got.push(`${bonus * cfg.bonus.arlys} ✦`);
    }
    if (getCurrentProfile()?.id === me) mark({ settled: true });
    if (got.length) {
      toast.success(`${cfg.name} acabou`, {
        description: `Entregamos ${got.length === 1 ? "1 prêmio que você não tinha resgatado" : `${got.length} prêmios que você não tinha resgatado`}.`,
      });
    }
    return got;
  } finally {
    settling = false;
  }
}
