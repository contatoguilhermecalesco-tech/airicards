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
import { passConfigReady } from "@/lib/battle-pass-config";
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

/**
 * Data usada pelo passe. No ambiente de teste (só no dev) dá para simular a
 * temporada: localStorage 'airi.dev.passNow' = '2027-01-15'.
 */
export function passNow(): Date {
  if (import.meta.env.DEV && typeof window !== "undefined") {
    const fake = localStorage.getItem("airi.dev.passNow");
    if (fake) {
      const [y, m, d] = fake.split("-").map(Number);
      const now = new Date();
      if (y && m && d) return new Date(y, m - 1, d, now.getHours(), now.getMinutes());
    }
  }
  return new Date();
}

export function currentPassPhase(): PassPhase {
  return passPhase(passNow());
}

/* -------------------------------- estado -------------------------------- */

export function getPass(): PassState {
  return normalizePass(getMeta<PassState>(META_KEY));
}

function save(s: PassState) {
  setMeta<PassState>(META_KEY, s);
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

function canWrite(): boolean {
  return isStoreHydrated() && passConfigReady() && !!getCurrentProfile() && currentPassPhase() === "active";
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

/** Resgata tudo o que estiver liberado (as duas trilhas e os níveis bônus). */
export async function claimAll(): Promise<string[]> {
  if (claimingAll) return []; // segundo toque enquanto o primeiro ainda entrega
  claimingAll = true;
  try {
    return await claimEverything();
  } finally {
    claimingAll = false;
  }
}

async function claimEverything(): Promise<string[]> {
  const got: string[] = [];
  const s = getPass();
  const level = levelFromXp(s.xp).level;
  for (let l = 1; l <= level; l++) {
    for (const t of ["free", "premium"] as Track[]) {
      if (canClaim(getPass(), l, t)) got.push(...((await claimLevel(l, t)) ?? []));
    }
  }
  got.push(...(await claimBonus()));
  return got;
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

/** Compra o Passe Premium com Arlys. */
export async function buyPremium(): Promise<"ok" | "owned" | "no_funds" | "closed"> {
  if (!isStoreHydrated() || !passConfigReady() || currentPassPhase() === "ended") return "closed";
  if (getPass().premium) return "owned";
  const ok = await spend(PREMIUM_PRICE, `Passe Premium · ${PASS_NAME}`);
  if (!ok) return "no_funds";
  save({ ...getPass(), premium: true, premiumAt: Date.now() });
  return "ok";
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
