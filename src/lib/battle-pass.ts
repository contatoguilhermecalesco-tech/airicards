// Passe da Temporada — regras puras (sem React, sem Supabase).
// Especificação aprovada: docs/passe-temporada-1.md (versão 2, 30 níveis).

export const PASS_SEASON_ID = "2027-S1";
export const PASS_NAME = "Primeira Luz";
/** 1º de janeiro de 2027, 00:00 (horário do aparelho). */
export const PASS_START = new Date(2027, 0, 1);
/** Termina em 31 de março de 2027, 23:59:59. */
export const PASS_END = new Date(2027, 2, 31, 23, 59, 59);

export const PASS_LEVELS = 30;
export const PREMIUM_PRICE = 500;
/** Depois do nível 30: cada 1.000 XP vale 25 ✦, até 10 vezes. */
export const BONUS_XP_STEP = 1000;
export const BONUS_ARLYS = 25;
export const BONUS_MAX = 10;
/** "Vento a favor": quem está 3+ níveis atrás do ritmo ganha +50%. */
export const CATCHUP_GAP = 3;
export const CATCHUP_MULTIPLIER = 1.5;

/* --------------------------------- XP ---------------------------------- */

/** XP da barra que libera o nível `level` (1–30). */
export function xpForLevel(level: number): number {
  if (level < 1 || level > PASS_LEVELS) return 0;
  if (level <= 10) return 600;
  if (level <= 20) return 750;
  return 900;
}

/** XP acumulado para alcançar o nível (nível 0 = 0 XP). */
export function xpToReach(level: number): number {
  let total = 0;
  for (let l = 1; l <= Math.min(level, PASS_LEVELS); l++) total += xpForLevel(l);
  return total;
}

/** Total para completar o passe (22.500 XP). */
export const PASS_TOTAL_XP = xpToReach(PASS_LEVELS);

export type LevelInfo = {
  /** Nível alcançado (0–30). Prêmios até este nível estão liberados. */
  level: number;
  /** XP dentro da barra atual. */
  into: number;
  /** Tamanho da barra atual (no 30: barra dos níveis bônus). */
  need: number;
  /** Níveis bônus já cheios depois do 30. */
  bonusSteps: number;
  maxed: boolean;
};

export function levelFromXp(xp: number): LevelInfo {
  let level = 0;
  let rest = Math.max(0, Math.floor(xp));
  while (level < PASS_LEVELS && rest >= xpForLevel(level + 1)) {
    rest -= xpForLevel(level + 1);
    level++;
  }
  if (level < PASS_LEVELS) return { level, into: rest, need: xpForLevel(level + 1), bonusSteps: 0, maxed: false };
  const bonusSteps = Math.min(BONUS_MAX, Math.floor(rest / BONUS_XP_STEP));
  const into = bonusSteps >= BONUS_MAX ? BONUS_XP_STEP : rest % BONUS_XP_STEP;
  return { level, into, need: BONUS_XP_STEP, bonusSteps, maxed: bonusSteps >= BONUS_MAX };
}

/** Fração da temporada já passada (0–1). */
export function seasonProgress(now: Date): number {
  const total = PASS_END.getTime() - PASS_START.getTime();
  return Math.min(1, Math.max(0, (now.getTime() - PASS_START.getTime()) / total));
}

/** Nível esperado para quem segue o ritmo (completa na reta final). */
export function expectedLevel(now: Date): number {
  return Math.floor(seasonProgress(now) * PASS_LEVELS);
}

/** Multiplicador do "Vento a favor". */
export function catchupMultiplier(level: number, now: Date): number {
  return expectedLevel(now) - level >= CATCHUP_GAP ? CATCHUP_MULTIPLIER : 1;
}

export type PassPhase = "before" | "active" | "ended";
export function passPhase(now: Date): PassPhase {
  if (now < PASS_START) return "before";
  if (now > PASS_END) return "ended";
  return "active";
}

/* ---------------------------- Fontes de XP ----------------------------- */

export type XpSource =
  | "review"
  | "first_study"
  | "daily_mission"
  | "daily_chest"
  | "journey_step"
  | "study_session"
  | "duel_played"
  | "duel_won"
  | "rematch_played"
  | "enemy_defeated"
  | "streak_milestone"
  | "rank_division"
  | "exam_done"
  | "weekly_mission";

export const XP_TABLE: Record<XpSource, { xp: number; dailyCap?: number; label: string }> = {
  review: { xp: 2, dailyCap: 100, label: "Carta revisada" },
  first_study: { xp: 100, dailyCap: 1, label: "Primeiro estudo do dia" },
  daily_mission: { xp: 50, dailyCap: 3, label: "Missão diária" },
  daily_chest: { xp: 100, dailyCap: 1, label: "Baú das missões" },
  journey_step: { xp: 60, label: "Desafio concluído" },
  study_session: { xp: 80, dailyCap: 2, label: "Sessão de estudo" },
  duel_played: { xp: 80, label: "Duelo jogado" },
  duel_won: { xp: 60, label: "Vitória no duelo" },
  rematch_played: { xp: 40, label: "Revanche jogada" },
  enemy_defeated: { xp: 30, dailyCap: 5, label: "Inimigo derrotado" },
  streak_milestone: { xp: 150, label: "Marco de sequência" },
  rank_division: { xp: 100, label: "Subiu de divisão" },
  exam_done: { xp: 300, label: "Prova mensal" },
  weekly_mission: { xp: 300, label: "Missão semanal" },
};

/* ------------------------------ Recompensas ---------------------------- */

export type PowerupId =
  | "streak_shield"
  | "double_lp"
  | "double_arlys"
  | "second_chance"
  | "mission_swap"
  | "hint_arcana"
  | "promo_amulet";

export type PassCosmeticSlot =
  | "player_card"
  | "emote"
  | "title"
  | "nameplate"
  | "enemy_seal"
  | "table"
  | "overlay"
  | "decoration";

export type Reward =
  | { type: "arlys"; amount: number }
  | { type: "lp"; amount: number }
  | { type: "powerup"; id: PowerupId }
  | { type: "pack" }
  | { type: "chest" }
  | { type: "cosmetic"; slot: PassCosmeticSlot; key: string; name: string };

export type Track = "free" | "premium";

const a = (amount: number): Reward => ({ type: "arlys", amount });
const lp = (amount: number): Reward => ({ type: "lp", amount });
const pu = (id: PowerupId): Reward => ({ type: "powerup", id });
const pack: Reward = { type: "pack" };
const chest: Reward = { type: "chest" };
const cos = (slot: PassCosmeticSlot, key: string, name: string): Reward => ({ type: "cosmetic", slot, key, name });

/** Chave na carteira: "<slot>:<key>" (mesmo formato dos cosméticos da loja). */
export function walletKeyOfReward(r: Extract<Reward, { type: "cosmetic" }>): string {
  return `${r.slot}:${r.key}`;
}

export type PassLevel = { level: number; free: Reward[]; premium: Reward[] };

export const PASS_REWARDS: PassLevel[] = [
  { level: 1, free: [a(30)], premium: [cos("player_card", "s1_primeira_luz", "Cartão “Primeira Luz”")] },
  { level: 2, free: [pu("streak_shield")], premium: [a(40)] },
  { level: 3, free: [lp(25)], premium: [cos("emote", "s1_oi", "Emote da Airi “Oi!”")] },
  { level: 4, free: [pack], premium: [pu("double_lp")] },
  { level: 5, free: [cos("title", "s1_temporada_1", "Título “Temporada 1”")], premium: [cos("nameplate", "s1_aurora", "Placa “Aurora”")] },
  { level: 6, free: [a(30)], premium: [pack] },
  { level: 7, free: [pu("mission_swap")], premium: [lp(50)] },
  { level: 8, free: [lp(30)], premium: [cos("emote", "s1_estudando", "Emote da Airi “Estudando”")] },
  { level: 9, free: [a(35)], premium: [chest] },
  { level: 10, free: [chest], premium: [cos("nameplate", "s1_aura_primeira_luz", "Aura “Primeira Luz”")] },
  { level: 11, free: [a(35)], premium: [pu("double_arlys")] },
  { level: 12, free: [pack], premium: [a(50)] },
  { level: 13, free: [lp(30)], premium: [cos("emote", "s1_uau", "Emote da Airi “Uau!”")] },
  { level: 14, free: [pu("streak_shield")], premium: [pack] },
  { level: 15, free: [cos("emote", "s1_gg", "Emote da Airi “GG!”")], premium: [cos("enemy_seal", "s1_cometa", "Selo “Cometa”")] },
  { level: 16, free: [a(40)], premium: [lp(50)] },
  { level: 17, free: [pu("double_lp")], premium: [chest] },
  { level: 18, free: [lp(35)], premium: [cos("title", "s1_desperta", "Título “Desperta”")] },
  { level: 19, free: [pack], premium: [a(50)] },
  { level: 20, free: [cos("decoration", "s1_faisca", "Decoração “Faísca de Aurora”")], premium: [cos("table", "s1_observatorio", "Mesa “Observatório”")] },
  { level: 21, free: [a(40)], premium: [pu("promo_amulet")] },
  { level: 22, free: [pu("second_chance")], premium: [cos("emote", "s1_orgulho", "Emote da Airi “Orgulho”")] },
  { level: 23, free: [lp(40)], premium: [pack] },
  { level: 24, free: [a(45)], premium: [lp(60)] },
  { level: 25, free: [chest], premium: [cos("overlay", "s1_chuva_estrelas", "Fundo animado “Chuva de Estrelas”")] },
  { level: 26, free: [pack], premium: [a(60)] },
  { level: 27, free: [lp(50)], premium: [chest] },
  { level: 28, free: [a(50)], premium: [cos("nameplate", "s1_aurora_rosa", "Croma “Aurora Rosa”")] },
  { level: 29, free: [pu("promo_amulet")], premium: [a(60)] },
  {
    level: 30,
    free: [cos("player_card", "s1_veterano", "Cartão “Veterano S1”"), a(50)],
    premium: [
      cos("title", "s1_lenda", "Título “Lenda da Temporada 1”"),
      cos("nameplate", "s1_aura_dourada", "Aura “Primeira Luz Dourada”"),
      a(100),
    ],
  },
];

export function rewardsFor(level: number, track: Track): Reward[] {
  return PASS_REWARDS[level - 1]?.[track] ?? [];
}

export const POWERUP_LABEL: Record<PowerupId, string> = {
  streak_shield: "Escudo de Streak",
  double_lp: "LP Duplo",
  double_arlys: "Arlys Duplo",
  second_chance: "Segunda Chance",
  mission_swap: "Troca de Missão",
  hint_arcana: "Dica Arcana",
  promo_amulet: "Amuleto de Promoção",
};

export function rewardLabel(r: Reward): string {
  switch (r.type) {
    case "arlys":
      return `${r.amount} ✦`;
    case "lp":
      return `${r.amount} LP`;
    case "powerup":
      return POWERUP_LABEL[r.id];
    case "pack":
      return "Pacote de cartas";
    case "chest":
      return "Baú do passe";
    case "cosmetic":
      return r.name;
  }
}

/** Soma de uma trilha (para conferir a especificação). */
export function trackTotals(track: Track) {
  const t = { arlys: 0, lp: 0, powerups: 0, packs: 0, chests: 0, cosmetics: 0 };
  for (const lv of PASS_REWARDS) {
    for (const r of lv[track]) {
      if (r.type === "arlys") t.arlys += r.amount;
      else if (r.type === "lp") t.lp += r.amount;
      else if (r.type === "powerup") t.powerups++;
      else if (r.type === "pack") t.packs++;
      else if (r.type === "chest") t.chests++;
      else t.cosmetics++;
    }
  }
  return t;
}

/* --------------------------- Missões semanais -------------------------- */

export type WeeklyType =
  | "reviews"
  | "study_days"
  | "duels_played"
  | "duel_win"
  | "daily_missions"
  | "enemies"
  | "sessions"
  | "streak_days";

export const WEEKLY_POOL: { type: WeeklyType; target: number; title: string }[] = [
  { type: "reviews", target: 150, title: "Revise 150 cartas" },
  { type: "study_days", target: 4, title: "Estude em 4 dias diferentes" },
  { type: "duels_played", target: 2, title: "Jogue 2 duelos" },
  { type: "duel_win", target: 1, title: "Ganhe 1 duelo" },
  { type: "daily_missions", target: 10, title: "Complete 10 missões diárias" },
  { type: "enemies", target: 8, title: "Derrote 8 inimigos" },
  { type: "sessions", target: 2, title: "Faça 2 sessões de Reading, Listening, Speaking ou Writing" },
  { type: "streak_days", target: 5, title: "Chegue a 5 dias de sequência" },
];

export type WeeklyMission = {
  id: string; // `${week}:${type}`
  week: number; // 1–13
  type: WeeklyType;
  target: number;
  title: string;
  progress: number;
  done: boolean;
};

/** Semana da temporada (1–13) a partir da data. */
export function passWeek(now: Date): number {
  const days = Math.floor((now.getTime() - PASS_START.getTime()) / 86_400_000);
  return Math.min(13, Math.max(1, Math.floor(days / 7) + 1));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 3 missões da semana, iguais para o mesmo perfil e semana (sem repetir tipo). */
export function weeklyMissionsFor(profileId: string, week: number): WeeklyMission[] {
  const pool = [...WEEKLY_POOL];
  const picked: typeof WEEKLY_POOL = [];
  let seed = hash(`${PASS_SEASON_ID}:${profileId}:${week}`);
  while (picked.length < 3 && pool.length) {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
    picked.push(pool.splice(seed % pool.length, 1)[0]);
  }
  return picked.map((m) => ({
    id: `${week}:${m.type}`,
    week,
    type: m.type,
    target: m.target,
    title: m.title,
    progress: 0,
    done: false,
  }));
}
