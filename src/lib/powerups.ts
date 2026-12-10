/**
 * Catálogo único dos power-ups. Cada um diz COMO é usado:
 * - auto:     age sozinho quando precisa (Escudo de Streak);
 * - session:  ativado no inventário, vale na próxima sessão de revisão (Dobrador de LP);
 * - timed:    ativado no inventário, vale por um tempo (Dobrador de Arlys, Portal Temporal);
 * - instant:  usado na hora, no inventário (Purga Inimiga);
 * - review:   usado durante a revisão (Segunda Chance, Dica Arcana);
 * - missions: usado na página de Desafios diários (Troca de Missão).
 */
export type PowerupId =
  | "streak_shield"
  | "double_arlys"
  | "double_lp"
  | "time_warp"
  | "second_chance"
  | "enemy_purge"
  | "hint_arcana"
  | "promo_amulet"
  | "mission_swap";

export type PowerupUse = "auto" | "session" | "timed" | "instant" | "review" | "missions";

/** Campo de prazo (em Boosts da carteira) de cada power-up com tempo. */
export const BOOST_KEY = {
  double_arlys: "double_arlys_until",
  time_warp: "time_freeze_until",
} as const;
export type BoostKey = (typeof BOOST_KEY)[keyof typeof BOOST_KEY];

export type PowerupDef = {
  id: PowerupId;
  name: string;
  /** Uma frase: o que faz. */
  effect: string;
  /** Uma frase: como usar. */
  how: string;
  use: PowerupUse;
  /** Paleta da loja (shop-visuals POWERUP_PALETTE). */
  accent: string;
  icon: string;
  /** Limite de cargas guardadas. */
  max?: number;
  /** Duração (timed). */
  durationH?: number;
  /** Detalhes mostrados antes da compra. */
  notes: string[];
};

export const POWERUPS: Record<PowerupId, PowerupDef> = {
  streak_shield: {
    id: "streak_shield",
    name: "Escudo de Streak",
    effect: "Se você passar um dia sem estudar, o escudo é gasto e sua sequência continua.",
    how: "Automático: basta ter no inventário.",
    use: "auto",
    accent: "sky",
    icon: "shield",
    max: 3,
    notes: [
      "Cada escudo cobre 1 dia sem estudar.",
      "É gasto sozinho, só quando você precisa.",
      "Você pode guardar até 3.",
    ],
  },
  double_lp: {
    id: "double_lp",
    name: "Dobrador de LP",
    effect: "Dobra o LP que você ganha acertando cartas na próxima sessão de revisão.",
    how: "Ative aqui e depois faça uma revisão.",
    use: "session",
    accent: "violet",
    icon: "zap",
    notes: [
      "Vale para todos os acertos da próxima revisão.",
      "Os erros não dobram: a perda de LP continua igual.",
      "Acaba quando a revisão termina.",
    ],
  },
  double_arlys: {
    id: "double_arlys",
    name: "Dobrador de Arlys",
    effect: "Todo Arlys que você ganhar vem em dobro por 24 horas.",
    how: "Ative aqui; o tempo começa a contar na hora.",
    use: "timed",
    accent: "amber",
    icon: "sparkles",
    durationH: 24,
    notes: [
      "Vale para todo Arlys ganho: missões, streak, rank, duelos e provas.",
      "Começa a contar quando você ativa.",
      "Ativar outro soma mais 24h.",
    ],
  },
  second_chance: {
    id: "second_chance",
    name: "Segunda Chance",
    effect: "Perdoa um erro: a carta não conta como erro, não vira inimiga e você não perde LP.",
    how: "Na revisão, ao errar, toque em “Usar Segunda Chance”.",
    use: "review",
    accent: "pink",
    icon: "heart",
    notes: [
      "Cada compra traz 3 usos.",
      "O botão aparece na revisão quando você erra.",
      "Você escolhe se quer usar ou não.",
    ],
  },
  time_warp: {
    id: "time_warp",
    name: "Portal Temporal",
    effect:
      "Congela o tempo por 72 horas: você não perde LP por ficar sem estudar nem por cartas inimigas esquecidas.",
    how: "Ative antes de uma viagem ou semana cheia.",
    use: "timed",
    accent: "lavender",
    icon: "moon",
    durationH: 72,
    notes: [
      "Ideal para viagens ou semanas cheias.",
      "Ativar outro soma mais 72h.",
      "Não protege a sequência de dias: para isso use o Escudo de Streak.",
    ],
  },
  enemy_purge: {
    id: "enemy_purge",
    name: "Purga Inimiga",
    effect: "Escolha uma carta inimiga: ela volta a ser uma carta comum.",
    how: "Use aqui e escolha a carta.",
    use: "instant",
    accent: "emerald",
    icon: "swords",
    notes: [
      "Você escolhe qual carta inimiga limpar.",
      "A carta continua no baralho, como carta comum.",
      "Gasta 1 Purga por carta.",
    ],
  },
  hint_arcana: {
    id: "hint_arcana",
    name: "Dica Arcana",
    effect: "Mostra a primeira letra de cada palavra da resposta, para você lembrar sem ver tudo.",
    how: "Na revisão, toque em “Dica” antes de responder.",
    use: "review",
    accent: "cyan",
    icon: "book",
    notes: [
      "Cada compra traz 3 dicas.",
      "Uma dica por carta; você ainda digita a resposta.",
      "Acertar com dica vale normalmente.",
    ],
  },
  promo_amulet: {
    id: "promo_amulet",
    name: "Amuleto da Promoção",
    effect: "Na série de promoção, a derrota que te eliminaria não conta: a série continua.",
    how: "Automático: basta ter no inventário quando estiver numa série.",
    use: "auto",
    accent: "ruby",
    icon: "crown",
    max: 2,
    notes: [
      "Só é gasto na derrota decisiva, quando você perderia a série.",
      "Vale para séries de promoção de divisão e de tier.",
      "Você pode guardar até 2.",
    ],
  },
  mission_swap: {
    id: "mission_swap",
    name: "Troca de Missão",
    effect: "Troca uma missão diária que você não quer fazer por outra de outro tipo.",
    how: "Em Desafios diários, toque em “Trocar” na missão.",
    use: "missions",
    accent: "lime",
    icon: "target",
    notes: [
      "Só missões ainda não coletadas podem ser trocadas.",
      "A missão nova começa do zero.",
      "Gasta 1 Troca por missão.",
    ],
  },
};

export const POWERUP_ORDER: PowerupId[] = [
  "double_lp",
  "second_chance",
  "double_arlys",
  "streak_shield",
  "time_warp",
  "enemy_purge",
  "hint_arcana",
  "promo_amulet",
  "mission_swap",
];

/** Códigos antigos que ainda podem estar salvos em inventários. */
const ALIASES: Record<string, PowerupId> = {
  lp_multiplier_2x: "double_lp",
  "powerup:double_lp": "double_lp",
  "pu.double_lp": "double_lp",
  double_xp: "double_lp",
  shield: "streak_shield",
  "powerup:shield": "streak_shield",
  "pu.streak_shield": "streak_shield",
  "powerup:double_arlys": "double_arlys",
  "pu.double_arlys": "double_arlys",
  extra_life: "second_chance",
  "powerup:extra_life": "second_chance",
  "pu.second_chance": "second_chance",
  reset_revisions: "time_warp",
  "powerup:reset_revisions": "time_warp",
  "pu.time_warp": "time_warp",
  "pu.enemy_purge": "enemy_purge",
  "pu.hint_arcana": "hint_arcana",
  "pu.promo_amulet": "promo_amulet",
  "pu.mission_swap": "mission_swap",
};

export function canonicalPowerup(id: string | null | undefined): PowerupId | null {
  if (!id) return null;
  if (id in POWERUPS) return id as PowerupId;
  return ALIASES[id] ?? null;
}

/** Junta códigos antigos no código atual (somando as cargas). */
export function normalizePowerups(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || n <= 0) continue;
    const id = canonicalPowerup(key) ?? key;
    out[id] = (out[id] ?? 0) + n;
  }
  return out;
}

export function powerupDef(id: string | null | undefined): PowerupDef | null {
  const c = canonicalPowerup(id);
  return c ? POWERUPS[c] : null;
}

/** Quantos dias de streak o escudo precisa cobrir (0 = nada a cobrir). */
export function missedDays(lastDay: string, today: string, daysBetween: (a: string, b: string) => number): number {
  const gap = daysBetween(lastDay, today);
  return gap >= 2 ? gap - 1 : 0;
}

export function formatRemaining(ms: number): string {
  if (ms <= 0) return "acabou";
  const totalMin = Math.ceil(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m} min`;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const rh = h % 24;
    return rh ? `${d}d ${rh}h` : `${d}d`;
  }
  return m ? `${h}h ${m}min` : `${h}h`;
}
