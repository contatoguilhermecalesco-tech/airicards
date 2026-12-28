// Passe da Temporada — regras puras (sem React, sem Supabase).
// Especificação aprovada: docs/passe-temporada-1.md (versão 2, 30 níveis).

// Os valores abaixo são "vivos": começam com o Passe 1 e são trocados pelo
// passe que o Admin publicar (applyPassConfig). Quem importa vê o valor atual.
export let PASS_SEASON_ID = "2027-S1";
export let PASS_NAME = "Primeira Luz";
/** Início (00:00 do dia, horário do aparelho). */
export let PASS_START = new Date(2027, 0, 1);
/** Fim (23:59:59 do último dia). */
export let PASS_END = new Date(2027, 2, 31, 23, 59, 59);

export let PASS_LEVELS = 30;
export let PREMIUM_PRICE = 500;
/** Depois do último nível: cada BONUS_XP_STEP XP vale BONUS_ARLYS ✦, até BONUS_MAX vezes. */
export let BONUS_XP_STEP = 1000;
export let BONUS_ARLYS = 25;
export let BONUS_MAX = 10;
/** "Vento a favor": quem está 3+ níveis atrás do ritmo ganha +50%. */
export const CATCHUP_GAP = 3;
export const CATCHUP_MULTIPLIER = 1.5;

/** XP da barra de cada nível (índice 0 = nível 1). */
export let XP_PER_LEVEL: number[] = Array.from({ length: 30 }, (_, i) => (i < 10 ? 600 : i < 20 ? 750 : 900));

/** Artes enviadas pelo Admin: fundo da temporada e ícone/splash de cada prêmio. */
/**
 * Enquadramento de uma arte larga no palco do passe, separado para celular
 * (m) e PC (d): posição em % (x: 0 = esquerda, 100 = direita; y: 0 = topo,
 * 100 = base) e zoom (1 = sem zoom, até 3).
 */
export type ArtFrame = {
  mx: number;
  my: number;
  mz: number;
  dx: number;
  dy: number;
  dz: number;
  /** PC: de que lado fica o nome do prêmio (o desenho fica do outro). Padrão: esquerda. */
  side?: "left" | "right";
};
export const DEFAULT_FRAME: ArtFrame = { mx: 50, my: 50, mz: 1, dx: 35, dy: 20, dz: 1 };

export type PassArt = {
  background?: string;
  backgroundFrame?: ArtFrame;
  /** Chave: "<nível>:<free|premium>". */
  rewards: Record<string, { icon?: string; splash?: string; splashFrame?: ArtFrame }>;
};

/** Lê o enquadramento salvo (aceita o antigo "FocusX" só da horizontal no celular). */
export function parseFrame(v: unknown, legacyX?: unknown): ArtFrame | undefined {
  const pct = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(100, Math.max(0, Math.round(x))) : d);
  const zoom = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.min(3, Math.max(1, Math.round(x * 100) / 100)) : 1);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return {
      mx: pct(o.mx, 50),
      my: pct(o.my, 50),
      mz: zoom(o.mz),
      dx: pct(o.dx, 35),
      dy: pct(o.dy, 20),
      dz: zoom(o.dz),
      ...(o.side === "right" ? { side: "right" as const } : {}),
    };
  }
  if (typeof legacyX === "number") return { ...DEFAULT_FRAME, mx: pct(legacyX, 50) };
  return undefined;
}
export let PASS_ART: PassArt = { rewards: {} };

/* --------------------------------- XP ---------------------------------- */

/** XP da barra que libera o nível `level`. */
export function xpForLevel(level: number): number {
  if (level < 1 || level > PASS_LEVELS) return 0;
  return XP_PER_LEVEL[level - 1] ?? XP_PER_LEVEL[XP_PER_LEVEL.length - 1] ?? 750;
}

/** XP acumulado para alcançar o nível (nível 0 = 0 XP). */
export function xpToReach(level: number): number {
  let total = 0;
  for (let l = 1; l <= Math.min(level, PASS_LEVELS); l++) total += xpForLevel(l);
  return total;
}

/** Total para completar o passe. */
export let PASS_TOTAL_XP = xpToReach(PASS_LEVELS);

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

export type XpRule = { xp: number; dailyCap?: number; label: string };
export const DEFAULT_XP_TABLE: Record<XpSource, XpRule> = {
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
export let XP_TABLE: Record<XpSource, XpRule> = DEFAULT_XP_TABLE;

/* ------------------------------ Recompensas ---------------------------- */

export type PowerupId =
  | "streak_shield"
  | "double_lp"
  | "double_arlys"
  | "second_chance"
  | "mission_swap"
  | "hint_arcana"
  | "promo_amulet"
  | "time_warp";

/** Slot do cosmético (os da loja + "emote"). */
export type PassCosmeticSlot = string;

/** Mesmos nomes de tipo usados no catálogo da loja. */
export const PASS_SLOT_LABEL: Record<string, string> = {
  player_card: "Cartão de jogador",
  emote: "Emote da Airi",
  title: "Título de perfil",
  nameplate: "Coroa / moldura",
  enemy_seal: "Selo das cartas inimigas",
  table: "Mesa de revisão",
  overlay: "Partículas do perfil",
  decoration: "Aura de avatar",
  deck_frame: "Moldura de deck",
  sound: "Rádio da revisão",
  charm: "Pingente de carta",
  profile_frame: "Moldura do perfil",
  name_style: "Estilo do nome",
};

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

export const DEFAULT_PASS_REWARDS: PassLevel[] = [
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

export let PASS_REWARDS: PassLevel[] = DEFAULT_PASS_REWARDS;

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
  time_warp: "Portal Temporal",
};

export function rewardLabel(r: Reward): string {
  switch (r.type) {
    case "arlys":
      return `${r.amount} ✦`;
    case "lp":
      return `${r.amount} LP`;
    case "powerup":
      return POWERUP_LABEL[r.id] ?? r.id;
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

/** Quantas semanas a temporada tem. */
export function passWeeks(): number {
  return Math.max(1, Math.ceil((PASS_END.getTime() - PASS_START.getTime()) / (7 * 86_400_000)));
}

/** Semana da temporada (1–N) a partir da data. */
export function passWeek(now: Date): number {
  const days = Math.floor((now.getTime() - PASS_START.getTime()) / 86_400_000);
  return Math.min(passWeeks(), Math.max(1, Math.floor(days / 7) + 1));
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

/* ------------------------ Configuração (Admin) ------------------------- */

/** Passe completo como o Admin edita e publica (guardado em app_settings). */
export type PassConfig = {
  seasonId: string;
  name: string;
  /** "AAAA-MM-DD" */
  start: string;
  /** "AAAA-MM-DD" (último dia, inclusive) */
  end: string;
  premiumPrice: number;
  bonus: { step: number; arlys: number; max: number };
  /** Um item por nível. */
  levels: { xp: number; free: Reward[]; premium: Reward[] }[];
  xpTable: Record<XpSource, { xp: number; dailyCap?: number }>;
  art: PassArt;
};

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function parseYmd(v: string, endOfDay: boolean): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  return endOfDay ? new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59) : new Date(+m[1], +m[2] - 1, +m[3]);
}

/** O Passe 1 ("Primeira Luz"), que vale enquanto o Admin não publica outro. */
export function defaultPassConfig(): PassConfig {
  return {
    seasonId: "2027-S1",
    name: "Primeira Luz",
    start: "2027-01-01",
    end: "2027-03-31",
    premiumPrice: 500,
    bonus: { step: 1000, arlys: 25, max: 10 },
    levels: DEFAULT_PASS_REWARDS.map((lv, i) => ({
      xp: i < 10 ? 600 : i < 20 ? 750 : 900,
      free: lv.free.map((r) => ({ ...r })),
      premium: lv.premium.map((r) => ({ ...r })),
    })),
    xpTable: Object.fromEntries(
      (Object.keys(DEFAULT_XP_TABLE) as XpSource[]).map((k) => [k, { xp: DEFAULT_XP_TABLE[k].xp, dailyCap: DEFAULT_XP_TABLE[k].dailyCap }]),
    ) as PassConfig["xpTable"],
    art: { rewards: {} },
  };
}

/** Configuração atual (o que está valendo agora). */
export function currentPassConfig(): PassConfig {
  return {
    seasonId: PASS_SEASON_ID,
    name: PASS_NAME,
    start: ymd(PASS_START),
    end: ymd(PASS_END),
    premiumPrice: PREMIUM_PRICE,
    bonus: { step: BONUS_XP_STEP, arlys: BONUS_ARLYS, max: BONUS_MAX },
    levels: PASS_REWARDS.map((lv) => ({ xp: xpForLevel(lv.level), free: lv.free, premium: lv.premium })),
    xpTable: Object.fromEntries(
      (Object.keys(XP_TABLE) as XpSource[]).map((k) => [k, { xp: XP_TABLE[k].xp, dailyCap: XP_TABLE[k].dailyCap }]),
    ) as PassConfig["xpTable"],
    art: PASS_ART,
  };
}

const num = (v: unknown, min: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.round(v)) : fallback;

function parseReward(v: unknown): Reward | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  switch (o.type) {
    case "arlys":
    case "lp":
      return { type: o.type, amount: num(o.amount, 1, 10) };
    case "powerup":
      return typeof o.id === "string" ? { type: "powerup", id: o.id as PowerupId } : null;
    case "pack":
      return { type: "pack" };
    case "chest":
      return { type: "chest" };
    case "cosmetic":
      return typeof o.slot === "string" && typeof o.key === "string" && o.key
        ? { type: "cosmetic", slot: o.slot, key: o.key, name: typeof o.name === "string" && o.name ? o.name : o.key }
        : null;
    default:
      return null;
  }
}

/** Valida o que veio do banco. Devolve null se não der para usar. */
export function parsePassConfig(raw: unknown): PassConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const base = defaultPassConfig();
  const start = typeof o.start === "string" && parseYmd(o.start, false) ? o.start : null;
  const end = typeof o.end === "string" && parseYmd(o.end, true) ? o.end : null;
  if (!start || !end || typeof o.seasonId !== "string" || !o.seasonId.trim()) return null;
  const levelsRaw = Array.isArray(o.levels) ? o.levels : [];
  const levels = levelsRaw
    .map((lv) => {
      const l = (lv ?? {}) as Record<string, unknown>;
      const list = (x: unknown) => (Array.isArray(x) ? x.map(parseReward).filter((r): r is Reward => Boolean(r)) : []);
      return { xp: num(l.xp, 1, 750), free: list(l.free), premium: list(l.premium) };
    })
    .slice(0, 100);
  if (!levels.length) return null;
  const b = (o.bonus ?? {}) as Record<string, unknown>;
  const xt = (o.xpTable ?? {}) as Record<string, unknown>;
  const xpTable = { ...base.xpTable };
  for (const k of Object.keys(xpTable) as XpSource[]) {
    const r = xt[k] as Record<string, unknown> | undefined;
    if (r) xpTable[k] = { xp: num(r.xp, 0, xpTable[k].xp), dailyCap: r.dailyCap == null || r.dailyCap === 0 ? undefined : num(r.dailyCap, 1, 1) };
  }
  const artRaw = (o.art ?? {}) as Record<string, unknown>;
  const rewardsArt: PassArt["rewards"] = {};
  if (artRaw.rewards && typeof artRaw.rewards === "object") {
    for (const [k, v] of Object.entries(artRaw.rewards as Record<string, unknown>)) {
      const r = (v ?? {}) as Record<string, unknown>;
      const icon = typeof r.icon === "string" && r.icon ? r.icon : undefined;
      const splash = typeof r.splash === "string" && r.splash ? r.splash : undefined;
      const splashFrame = parseFrame(r.splashFrame, r.splashFocusX);
      if (icon || splash) rewardsArt[k] = { icon, splash, ...(splashFrame ? { splashFrame } : {}) };
    }
  }
  return {
    seasonId: o.seasonId.trim(),
    name: typeof o.name === "string" && o.name.trim() ? o.name.trim() : "Passe da Temporada",
    start,
    end,
    premiumPrice: num(o.premiumPrice, 0, base.premiumPrice),
    bonus: { step: num(b.step, 1, base.bonus.step), arlys: num(b.arlys, 0, base.bonus.arlys), max: num(b.max, 0, base.bonus.max) },
    levels,
    xpTable,
    art: {
      background: typeof artRaw.background === "string" && artRaw.background ? artRaw.background : undefined,
      ...((): { backgroundFrame?: ArtFrame } => {
        const fr = parseFrame(artRaw.backgroundFrame, artRaw.backgroundFocusX);
        return fr ? { backgroundFrame: fr } : {};
      })(),
      rewards: rewardsArt,
    },
  };
}

/**
 * Qual passe vale em `now`: o publicado ou, a partir do dia de início dele, o programado.
 */
export function resolveLivePass(published: PassConfig | null, next: PassConfig | null, now: Date): PassConfig | null {
  if (!next || next.seasonId === published?.seasonId) return published;
  if (published && next.start <= published.start) return published;
  return ymd(now) >= next.start ? next : published;
}

export type Unclaimed = { items: { level: number; track: Track; rewards: Reward[] }[]; bonusSteps: number };

/** Prêmios que a pessoa liberou num passe e não resgatou. */
export function unclaimedOf(
  cfg: PassConfig,
  s: { xp?: number; premium?: boolean; claimedFree?: number[]; claimedPremium?: number[]; bonusPaid?: number },
): Unclaimed {
  let rest = Math.max(0, Math.floor(Number(s.xp) || 0));
  const items: Unclaimed["items"] = [];
  let level = 0;
  for (const lv of cfg.levels) {
    if (rest < lv.xp) break;
    rest -= lv.xp;
    level += 1;
    if (lv.free.length && !s.claimedFree?.includes(level)) items.push({ level, track: "free", rewards: lv.free });
    if (s.premium && lv.premium.length && !s.claimedPremium?.includes(level)) items.push({ level, track: "premium", rewards: lv.premium });
  }
  const steps = level === cfg.levels.length ? Math.min(cfg.bonus.max, Math.floor(rest / cfg.bonus.step)) : 0;
  return { items, bonusSteps: Math.max(0, steps - (Number(s.bonusPaid) || 0)) };
}

/** Troca o passe que está valendo (todos os valores "vivos" acima). */
export function applyPassConfig(cfg: PassConfig): void {
  PASS_SEASON_ID = cfg.seasonId;
  PASS_NAME = cfg.name;
  PASS_START = parseYmd(cfg.start, false) ?? PASS_START;
  PASS_END = parseYmd(cfg.end, true) ?? PASS_END;
  PREMIUM_PRICE = cfg.premiumPrice;
  BONUS_XP_STEP = cfg.bonus.step;
  BONUS_ARLYS = cfg.bonus.arlys;
  BONUS_MAX = cfg.bonus.max;
  PASS_LEVELS = cfg.levels.length;
  XP_PER_LEVEL = cfg.levels.map((l) => l.xp);
  PASS_REWARDS = cfg.levels.map((l, i) => ({ level: i + 1, free: l.free, premium: l.premium }));
  PASS_TOTAL_XP = xpToReach(PASS_LEVELS);
  XP_TABLE = Object.fromEntries(
    (Object.keys(DEFAULT_XP_TABLE) as XpSource[]).map((k) => [
      k,
      { label: DEFAULT_XP_TABLE[k].label, xp: cfg.xpTable[k]?.xp ?? DEFAULT_XP_TABLE[k].xp, dailyCap: cfg.xpTable[k] ? cfg.xpTable[k].dailyCap : DEFAULT_XP_TABLE[k].dailyCap },
    ]),
  ) as Record<XpSource, XpRule>;
  PASS_ART = cfg.art;
}

/** Chave da arte de um prêmio. */
export const artKey = (level: number, track: Track) => `${level}:${track}`;
