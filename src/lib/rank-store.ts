// Sistema de rank estilo LoL — unificado entre dispositivos via Lovable Cloud.
// Cache local (localStorage) para paint instantâneo + sync realtime por perfil.
import { useSyncExternalStore } from "react";
import { getCurrentProfile, subscribeProfile, PROFILES } from "@/lib/profile";
import { supabase } from "@/integrations/supabase/client";
import { alreadyCharged, missingEvents, pickCanonicalRank, RANK_HISTORY_MAX } from "@/lib/rank-override";
import { consumePowerup, getWallet } from "@/lib/wallet-store";
import { toast } from "sonner";
import { seasonFor, isPreSeasonId, softReset, seasonReward, placementDelta, createSeasonTransition, PLACEMENT_EVENTS, type SeasonRecord, type SeasonTransition } from "@/lib/season-engine";

/** Aplica a virada de temporada se o estado for de um split anterior. */
export function applySeason(s: RankState, now = new Date(), force = false): RankState {
  const current = seasonFor(now).id;
  if (!s.season) return { ...s, season: current, placementsLeft: s.placementsLeft ?? 0 };
  if (s.season === current && !force) return s;
  // Ids antigos de teste (antes de 2027) passam a ser a Temporada 0, sem reset.
  if (!force && isPreSeasonId(s.season) && isPreSeasonId(current)) return { ...s, season: current };
  const reward = seasonReward(s.peakTier);
  const reset = softReset(s.peakTier);
  const record: SeasonRecord = { season: s.season, tier: s.peakTier, division: s.peakDivision, reward };
  return {
    ...s,
    tier: reset.tier,
    division: reset.division,
    lp: 0,
    promo: null,
    peakTier: reset.tier,
    peakDivision: reset.division,
    season: current,
    placementsLeft: PLACEMENT_EVENTS,
    seasonHistory: [record, ...(s.seasonHistory ?? [])].slice(0, 20),
    pendingSeasonReward: (s.pendingSeasonReward ?? 0) + reward,
    seasonTransition: createSeasonTransition(record, current, reset),
  };
}

export type Tier =
  | "iron"
  | "bronze"
  | "silver"
  | "gold"
  | "platinum"
  | "emerald"
  | "diamond"
  | "master"
  | "grandmaster"
  | "challenger";

export type Division = 4 | 3 | 2 | 1 | null;

export type PromoSeries = {
  wins: number;
  losses: number;
  target: number; // vitórias necessárias
  maxLosses: number; // derrotas que cancelam
};

export type RankEvent = {
  at: number;
  delta: number;
  reason: string;
};

export type RankState = {
  tier: Tier;
  division: Division;
  lp: number;
  promo: PromoSeries | null;
  history: RankEvent[];
  totalEarned: number;
  totalLost: number;
  peakTier: Tier;
  peakDivision: Division;
  season?: string;
  placementsLeft?: number;
  seasonHistory?: SeasonRecord[];
  pendingSeasonReward?: number;
  seasonTransition?: SeasonTransition;
  /** Momento do último ajuste manual feito pelo admin (vence caches antigos). */
  adminOverrideAt?: number;
  /** Splits cuja recompensa já foi resgatada (união entre aparelhos). */
  rewardClaimedFor?: string[];
  rewardsV2?: boolean;
};

/** Recompensa pendente = splits encerrados ainda não resgatados. Une resgates de dois aparelhos. */
export function normalizeRewards(s: RankState, other?: RankState): RankState {
  // Registros de teste anteriores à Temporada 0 são descartados em todos os aparelhos.
  // Também descarta registros da temporada em andamento (ex.: virada simulada na Temporada 0) e duplicados.
  const currentId = seasonFor(new Date()).id;
  const seen = new Set<string>();
  const history = (s.seasonHistory ?? []).filter((h) => {
    if (isPreSeasonId(h.season) && h.season !== "S0") return false;
    if (h.season === currentId || seen.has(h.season)) return false;
    seen.add(h.season);
    return true;
  });
  s = { ...s, seasonHistory: history };
  let claimed = new Set([...(s.rewardClaimedFor ?? []), ...(other?.rewardClaimedFor ?? [])]);
  if (!s.rewardsV2 && !(other?.rewardsV2)) claimed = new Set([...claimed, ...history.map((h) => h.season)]);
  const pending = history.filter((h) => !claimed.has(h.season)).reduce((sum, h) => sum + h.reward, 0);
  return { ...s, rewardClaimedFor: [...claimed], rewardsV2: true, pendingSeasonReward: pending };
}

export const TIER_ORDER: Tier[] = [
  "iron",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "emerald",
  "diamond",
  "master",
  "grandmaster",
  "challenger",
];

export const TIER_LABEL: Record<Tier, string> = {
  iron: "Ferro",
  bronze: "Bronze",
  silver: "Prata",
  gold: "Ouro",
  platinum: "Platina",
  emerald: "Esmeralda",
  diamond: "Diamante",
  master: "Mestre",
  grandmaster: "Grão-Mestre",
  challenger: "Desafiante",
};

export const DIVISION_ROMAN: Record<Exclude<Division, null>, string> = {
  4: "IV",
  3: "III",
  2: "II",
  1: "I",
};

// Paletas iOS sóbrias — sem neon. Cada tier tem cor primária + secundária
// para gradientes de emblema e halos de UI.
export const TIER_COLORS: Record<
  Tier,
  { from: string; to: string; ring: string; text: string; glow: string }
> = {
  iron: { from: "#6b6975", to: "#3a3841", ring: "#8a8794", text: "#c6c4cf", glow: "rgba(138,135,148,0.25)" },
  bronze: { from: "#c88a55", to: "#7a4a25", ring: "#e0a473", text: "#f0c7a3", glow: "rgba(224,164,115,0.28)" },
  silver: { from: "#d8dbe4", to: "#8b90a0", ring: "#e6e9f0", text: "#f2f4f9", glow: "rgba(230,233,240,0.28)" },
  gold: { from: "#f2c94c", to: "#a37619", ring: "#ffd66b", text: "#ffe9a8", glow: "rgba(255,214,107,0.32)" },
  platinum: { from: "#a7e5da", to: "#4c8a80", ring: "#c5f0e6", text: "#dcf5ee", glow: "rgba(197,240,230,0.28)" },
  emerald: { from: "#3ecf8e", to: "#1a6b48", ring: "#6be0aa", text: "#b6f0d3", glow: "rgba(107,224,170,0.3)" },
  diamond: { from: "#8ab8ff", to: "#2f4e9e", ring: "#b3d1ff", text: "#d8e6ff", glow: "rgba(179,209,255,0.3)" },
  master: { from: "#b78bff", to: "#5a2fa8", ring: "#d0b3ff", text: "#e6d6ff", glow: "rgba(208,179,255,0.35)" },
  grandmaster: { from: "#ff6b7a", to: "#8a1e2a", ring: "#ff96a2", text: "#ffcfd5", glow: "rgba(255,150,162,0.32)" },
  challenger: { from: "#f5f0ff", to: "#a48bff", ring: "#ffffff", text: "#ffffff", glow: "rgba(245,240,255,0.4)" },
};

const LP_PER_DIVISION = 100;
const PROMO_WINS_REQUIRED = 3;
const PROMO_MAX_LOSSES = 2;

// Elite (a partir de Mestre): LP total é livre. Faixas visuais:
const ELITE_GRANDMASTER_LP = 800;
const ELITE_CHALLENGER_LP = 2000;


export const INITIAL_RANK: RankState = {
  tier: "iron",
  division: 4,
  lp: 0,
  promo: null,
  history: [],
  totalEarned: 0,
  totalLost: 0,
  peakTier: "iron",
  peakDivision: 4,
};

// -------- persistência por perfil (localStorage) ----------------------
function isBrowser() {
  return typeof window !== "undefined";
}
function keyFor(profileId: string) {
  return `airi.rank.${profileId}.v1`;
}
function load(profileId: string): RankState {
  if (!isBrowser()) return INITIAL_RANK;
  try {
    const raw = localStorage.getItem(keyFor(profileId));
    if (!raw) return INITIAL_RANK;
    const parsed = JSON.parse(raw) as RankState;
    return normalizeRewards(applySeason({ ...INITIAL_RANK, ...parsed }));
  } catch {
    return INITIAL_RANK;
  }
}
function save(profileId: string, state: RankState) {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(keyFor(profileId), JSON.stringify(state));
  } catch {}
}

// -------- estado em memória -------------------------------------------
let activeProfile: string | null = null;
let state: RankState = INITIAL_RANK;
const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((l) => l());
}

// Cache global de ranks de TODOS os perfis (para leaderboard sincronizado).
const remoteRanks = new Map<string, RankState>();
const remoteListeners = new Set<() => void>();
function emitRemote() {
  remoteListeners.forEach((l) => l());
}
export function subscribeAllRanks(cb: () => void) {
  remoteListeners.add(cb);
  return () => {
    remoteListeners.delete(cb);
  };
}

// -------- eventos de promoção (para animação de UI) --------------------
export type RankPromotionEvent = {
  fromTier: Tier;
  fromDivision: Division;
  toTier: Tier;
  toDivision: Division;
  kind: "tier" | "division";
  at: number;
};
const promoListeners = new Set<(e: RankPromotionEvent) => void>();
export function onRankPromotion(cb: (e: RankPromotionEvent) => void) {
  promoListeners.add(cb);
  return () => promoListeners.delete(cb);
}
function emitPromotion(e: RankPromotionEvent) {
  promoListeners.forEach((l) => {
    try { l(e); } catch {}
  });
}

// -------- sync com Lovable Cloud --------------------------------------
let cloudSaveTimer: ReturnType<typeof setTimeout> | null = null;
let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

function isValidRank(r: unknown): r is RankState {
  if (!r || typeof r !== "object") return false;
  const rr = r as Partial<RankState>;
  return typeof rr.tier === "string" && "lp" in rr;
}

/**
 * Junta o rank deste aparelho com o do banco: parte do mais completo e soma os
 * eventos que só o outro tem. Assim nem ganho nem perda some entre aparelhos.
 */
export function mergeRanks(local: RankState, remote: RankState, now = new Date()): RankState {
  const a = applySeason(local, now);
  const b = applySeason(remote, now);
  const base = pickCanonicalRank(a, b);
  const other = base === a ? b : a;
  let merged = base;
  for (const e of missingEvents(base, other, now)) {
    const calibrating = (merged.placementsLeft ?? 0) > 0 && e.delta > 0;
    const counted: RankState = {
      ...merged,
      placementsLeft: calibrating ? (merged.placementsLeft ?? 1) - 1 : merged.placementsLeft,
      history: [e, ...merged.history].sort((x, y) => y.at - x.at).slice(0, RANK_HISTORY_MAX),
      totalEarned: merged.totalEarned + Math.max(0, e.delta),
      totalLost: merged.totalLost + Math.max(0, -e.delta),
    };
    merged = updatePeak(applyLp(counted, e.delta, () => false).next);
  }
  return normalizeRewards(merged, other);
}

/** Compara o conteúdo sem depender da ordem dos campos (o banco reordena). */
function sameRank(a: RankState, b: RankState): boolean {
  const stable = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(stable)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v)
              .filter(([, x]) => x !== undefined)
              .sort(([x], [y]) => (x < y ? -1 : 1))
              .map(([k, x]) => [k, stable(x)]),
          )
        : v;
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}

/** Rank gravado no banco: null = ainda não existe; undefined = a leitura falhou. */
async function readCloudRank(profileId: string): Promise<RankState | null | undefined> {
  const { data, error } = await supabase
    .from("profile_data")
    .select("rank")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) {
    console.error("[airi/rank] pull failed", error);
    return undefined;
  }
  const rank = (data as { rank?: unknown } | null)?.rank;
  return isValidRank(rank) ? { ...INITIAL_RANK, ...rank } : null;
}

async function pullFromCloud(profileId: string) {
  const remote = await readCloudRank(profileId);
  if (remote === undefined || activeProfile !== profileId) return;
  const local = state;
  if (!remote) {
    // Primeira sincronização: sobe o estado local para a nuvem.
    if (local.totalEarned > 0 || local.history.length > 0) {
      scheduleCloudSave();
    }
    return;
  }
  const merged = mergeRanks(local, remote);
  state = merged;
  save(profileId, merged);
  remoteRanks.set(profileId, merged);
  emit();
  emitRemote();
  // Só grava se este aparelho tinha algo que o banco não tem.
  if (!sameRank(merged, remote)) scheduleCloudSave();
}

let cloudQueue: Promise<unknown> = Promise.resolve();

/** Grava o rank juntando antes com o do banco, que outro aparelho pode ter mudado. */
async function pushToCloud(profileId: string, snapshot: RankState) {
  const remote = await readCloudRank(profileId);
  if (remote === undefined) return; // sem rede: fica no aparelho e vai na próxima
  const isActive = activeProfile === profileId;
  const local = isActive ? state : snapshot;
  const merged = remote ? mergeRanks(local, remote) : local;
  if (isActive && !sameRank(merged, state)) {
    state = merged;
    save(profileId, merged);
    remoteRanks.set(profileId, merged);
    emit();
    emitRemote();
  }
  if (remote && sameRank(merged, remote)) return;
  const { error } = await supabase
    .from("profile_data")
    .upsert(
      {
        profile_id: profileId,
        rank: merged as never,
        updated_at: new Date().toISOString(),
      } as never,
      { onConflict: "profile_id" },
    );
  if (error) console.error("[airi/rank] save failed", error);
}

function scheduleCloudSave() {
  if (!activeProfile || !isBrowser()) return;
  const profileId = activeProfile;
  const snapshot = state;
  if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(() => {
    const push = () => pushToCloud(profileId, snapshot);
    cloudQueue = cloudQueue.then(push, push);
  }, 400);
}

async function fetchAllRemoteRanks() {
  if (!isBrowser()) return;
  // Só faz sentido consultar profile_data quando existe sessão autenticada;
  // sem sessão a RLS bloqueia com 401 e polui o console.
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) return;
  const ids = PROFILES.map((p) => p.id);
  const { data, error } = await supabase
    .from("profile_data")
    .select("profile_id, rank")
    .in("profile_id", ids);
  if (error) {
    console.error("[airi/rank] leaderboard fetch failed", error);
    return;
  }
  const got = new Set<string>();
  for (const row of (data ?? []) as { profile_id: string; rank: unknown }[]) {
    if (isValidRank(row.rank)) {
      remoteRanks.set(row.profile_id, { ...INITIAL_RANK, ...row.rank });
      got.add(row.profile_id);
    }
  }
  // A RLS só deixa ler o próprio profile_data (e o admin, todos). Para os
  // demais, o rank vem da função pública de snapshot.
  await Promise.all(
    ids
      .filter((id) => !got.has(id))
      .map(async (id) => {
        const { data: snap, error: snapErr } = await supabase.rpc("get_public_profile_snapshot", {
          _profile_id: id,
        });
        const rank = snapErr ? null : (snap as { rank?: unknown } | null)?.rank;
        if (isValidRank(rank)) remoteRanks.set(id, { ...INITIAL_RANK, ...rank });
      }),
  );
  emitRemote();
}


export function setActiveRankProfile(profileId: string | null) {
  if (activeProfile === profileId) return;
  activeProfile = profileId;
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
  state = profileId ? load(profileId) : INITIAL_RANK;
  emit();
  if (!profileId) return;
  void pullFromCloud(profileId);
  realtimeChannel = supabase
    .channel(`rank:${profileId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "profile_data", filter: `profile_id=eq.${profileId}` },
      () => void pullFromCloud(profileId),
    )
    .subscribe();
}

if (isBrowser()) {
  const apply = () => {
    const p = getCurrentProfile();
    setActiveRankProfile(p?.id ?? null);
  };
  apply();
  subscribeProfile(apply);
  // Popular leaderboard e ouvir mudanças de qualquer perfil — só depois
  // que houver sessão, para não bater no PostgREST como anon (401).
  void fetchAllRemoteRanks();
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
      void fetchAllRemoteRanks();
    }
  });
  supabase
    .channel("rank:all")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "profile_data" },
      () => void fetchAllRemoteRanks(),
    )
    .subscribe();
}


function persist() {
  if (activeProfile) {
    save(activeProfile, state);
    remoteRanks.set(activeProfile, state);
    emitRemote();
    scheduleCloudSave();
  }
}

// -------- lógica de progressão ----------------------------------------

export function isElite(tier: Tier): boolean {
  return tier === "master" || tier === "grandmaster" || tier === "challenger";
}

function nextDivisionAfterPromo(tier: Tier, division: Division): { tier: Tier; division: Division } {
  if (tier === "diamond" && division === 1) return { tier: "master", division: null };
  if (division === 1) {
    const idx = TIER_ORDER.indexOf(tier);
    return { tier: TIER_ORDER[idx + 1] ?? tier, division: 4 };
  }
  if (division === null) return { tier, division: null };
  return { tier, division: (division - 1) as Division };
}

function prevDivision(tier: Tier, division: Division): { tier: Tier; division: Division } {
  if (division === null) return { tier, division: null }; // sem rebaixamento na elite
  if (division === 4) {
    const idx = TIER_ORDER.indexOf(tier);
    // Proteção: não cai de tier no rebaixamento (fica em IV do mesmo tier).
    if (idx === 0) return { tier: "iron", division: 4 };
    return { tier, division: 4 };
  }
  return { tier, division: (division + 1) as Division };
}

function eliteTierForLp(lp: number): Tier {
  if (lp >= ELITE_CHALLENGER_LP) return "challenger";
  if (lp >= ELITE_GRANDMASTER_LP) return "grandmaster";
  return "master";
}

function updatePeak(next: RankState): RankState {
  const currentIdx = TIER_ORDER.indexOf(next.tier);
  const peakIdx = TIER_ORDER.indexOf(next.peakTier);
  if (currentIdx > peakIdx) {
    return { ...next, peakTier: next.tier, peakDivision: next.division };
  }
  if (currentIdx === peakIdx) {
    // comparar divisões (menor número = maior divisão)
    const curDiv = next.division ?? 0;
    const peakDiv = next.peakDivision ?? 0;
    if (curDiv < peakDiv) return { ...next, peakDivision: next.division };
  }
  return next;
}

/**
 * Regra pura: aplica o LP em tier, divisão e série de promoção (não grava nada).
 * `finalDelta` já vem com o Dobrador de LP e a calibração do início da temporada.
 */
function applyLp(start: RankState, finalDelta: number, useAmulet: () => boolean) {
  let next = start;
  let promoted = false;
  let demoted = false;
  let promoStarted = false;
  let promoWon = false;
  let promoLost = false;
  let promoSaved = false;

  if (isElite(next.tier)) {
    // Elite: LP livre, sem promo/rebaixamento entre master/gm/challenger é automático por faixa.
    const newLp = Math.max(0, next.lp + finalDelta);
    const newTier = eliteTierForLp(newLp);
    if (newTier !== next.tier) {
      // troca visual de faixa elite
      if (TIER_ORDER.indexOf(newTier) > TIER_ORDER.indexOf(next.tier)) promoted = true;
      else demoted = false; // não rebaixamos elite abaixo de mestre
    }
    next = { ...next, lp: newLp, tier: newTier, division: null };
  } else if (next.promo) {
    // Está em série de promoção
    const promo = next.promo;
    if (finalDelta > 0) {
      const p = { ...promo, wins: promo.wins + 1 };
      if (p.wins >= p.target) {
        const jump = nextDivisionAfterPromo(next.tier, next.division);
        next = {
          ...next,
          tier: jump.tier,
          division: jump.division,
          lp: isElite(jump.tier) ? 0 : 0,
          promo: null,
        };
        promoted = true;
        promoWon = true;
      } else {
        next = { ...next, promo: p };
      }
    } else if (finalDelta < 0) {
      const p = { ...promo, losses: promo.losses + 1 };
      if (p.losses >= p.maxLosses && useAmulet()) {
        // Amuleto da Promoção: a derrota decisiva não conta — a série continua.
        promoSaved = true;
      } else if (p.losses >= p.maxLosses) {
        // falhou na promo — volta pra 75 LP
        next = { ...next, promo: null, lp: 75 };
        promoLost = true;
      } else {
        next = { ...next, promo: p };
      }
    }
  } else {
    // Fora da promo, dentro de iron..diamond
    const newLp = next.lp + finalDelta;
    if (newLp >= LP_PER_DIVISION) {
      // dispara série de promoção — LP fica congelado em 100
      next = {
        ...next,
        lp: LP_PER_DIVISION,
        promo: { wins: 0, losses: 0, target: PROMO_WINS_REQUIRED, maxLosses: PROMO_MAX_LOSSES },
      };
      promoStarted = true;
    } else if (newLp < 0) {
      // possível rebaixamento
      const prev = prevDivision(next.tier, next.division);
      if (prev.tier === next.tier && prev.division === next.division) {
        // já está em Ferro IV — LP piso 0
        next = { ...next, lp: 0 };
      } else {
        next = { ...next, tier: prev.tier, division: prev.division, lp: 25 };
        demoted = true;
      }
    } else {
      next = { ...next, lp: newLp };
    }
  }

  return { next, promoted, demoted, promoStarted, promoWon, promoLost, promoSaved };
}

/** Concede/retira LP e recalcula tier/divisão. Retorna evento resultante. */
export function awardLp(delta: number, reason: string, multiplier = 1): {
  state: RankState;
  promoted: boolean;
  demoted: boolean;
  promoStarted: boolean;
  promoWon: boolean;
  promoLost: boolean;
} {
  if (alreadyCharged(state.history, reason)) {
    return { state, promoted: false, demoted: false, promoStarted: false, promoWon: false, promoLost: false };
  }
  const calibrating = (state.placementsLeft ?? 0) > 0;
  const raw = Math.round(delta * multiplier);
  const finalDelta = calibrating ? placementDelta(raw) : raw;
  const before = state;
  let next: RankState = {
    ...state,
    placementsLeft: calibrating && raw > 0 ? (state.placementsLeft ?? 1) - 1 : state.placementsLeft,
    history: [{ at: Date.now(), delta: finalDelta, reason }, ...state.history].slice(0, RANK_HISTORY_MAX),
    totalEarned: finalDelta > 0 ? state.totalEarned + finalDelta : state.totalEarned,
    totalLost: finalDelta < 0 ? state.totalLost + Math.abs(finalDelta) : state.totalLost,
  };

  const step = applyLp(next, finalDelta, spendAmulet);
  const { promoted, demoted, promoStarted, promoWon, promoLost, promoSaved } = step;
  next = step.next;

  next = updatePeak(next);
  state = next;
  persist();
  emit();

  // Dispara evento de promoção para UI (animação + confete)
  if (promoted) {
    const kind: "tier" | "division" =
      before.tier !== next.tier ? "tier" : "division";
    emitPromotion({
      fromTier: before.tier,
      fromDivision: before.division,
      toTier: next.tier,
      toDivision: next.division,
      kind,
      at: Date.now(),
    });
  }

  if (promoSaved && typeof window !== "undefined") {
    toast.success("Amuleto da Promoção usado!", {
      description: "Essa derrota não contou. Sua série de promoção continua.",
      duration: 6000,
    });
  }

  return { state: next, promoted, demoted, promoStarted, promoWon, promoLost };
}

/**
 * Gasta 1 Amuleto da Promoção, se houver (decisão síncrona: a carga sai da
 * carteira em memória na hora; a gravação no banco segue em segundo plano).
 */
function spendAmulet(): boolean {
  const w = getWallet();
  if (!w.loaded || (w.powerups.promo_amulet ?? 0) <= 0) return false;
  void consumePowerup("promo_amulet");
  return true;
}


// LP por tipo de ação — cap e piso já são aplicados pela função awardLp.
// LP por tipo de ação — valores balanceados para tornar a subida de rank
// consistente e progressivamente mais difícil (sem inflar recompensas).
export const LP = {
  reviewEasy: 3,
  reviewGood: 2,
  reviewHard: 1,
  reviewWrong: -4,
  lpMultiplier: 1, // Multiplicador base de LP (afetado por power-ups)
  enemyDefeated: 8,
  enemyEvolved: -12,
  streakDay: (days: number) => Math.min(12, Math.max(2, days * 2)),
  streakMilestone: (days: number) => {
    // Bônus grande por cruzar marcos — cresce com dificuldade.
    if (days >= 365) return 1500;
    if (days >= 180) return 700;
    if (days >= 100) return 400;
    if (days >= 60) return 250;
    if (days >= 30) return 150;
    if (days >= 14) return 80;
    if (days >= 7) return 50;
    if (days >= 3) return 20;
    return 0;
  },
  streakBroken: -35,
  streakBrokenFor: (prevCurrent: number) => {
    if (prevCurrent >= 7) return -35;
    if (prevCurrent >= 3) return -20;
    if (prevCurrent >= 1) return -10;
    return 0;
  },
  grammarLesson: 10,
  writingGood: 15,
  writingGreat: 30,
  examBonusByPercent: (pct: number) =>
    Math.round(25 + Math.max(0, pct - 30) * 1.4), // 25..123
  examFailed: -25,
  // Punições diárias — aplicadas por outros stores com cap.
  enemyIgnoredPerDay: -3,
  enemyIgnoredCapDaily: -15,
  decayPerDay: -2,
  decayCapDaily: -12,
};

/** Tier eligível para decaimento por inatividade (a partir de Ouro). */
export function isDecayEligible(tier: Tier): boolean {
  return TIER_ORDER.indexOf(tier) >= TIER_ORDER.indexOf("gold");
}


/**
 * LP acumulado necessário (a partir de Ferro IV, 0 LP) para *entrar* em um tier.
 * Cada tier tem 4 divisões (IV→I), cada uma 100 LP, e uma série de promoção.
 * Master é considerado como o topo da trilha de divisões (10 tiers × 400 LP = 3600).
 * Grão-Mestre/Desafiante usam LP absoluto do tier Elite (soma-se ao total de Master).
 */
export function lpToReachTier(tier: Tier): number {
  const idx = TIER_ORDER.indexOf(tier);
  if (idx <= 0) return 0;
  // Cada tier abaixo do alvo contribui com 4 divisões × 100 LP
  const base = idx * 4 * LP_PER_DIVISION;
  if (tier === "grandmaster") return base + ELITE_GRANDMASTER_LP;
  if (tier === "challenger") return base + ELITE_CHALLENGER_LP;
  return base;
}


// -------- hooks e helpers ---------------------------------------------

const EMPTY = INITIAL_RANK;

export function getRank(): RankState {
  return state;
}

export function useRank(): RankState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => EMPTY,
  );
}

export function tierLabel(state: RankState): string {
  if (isElite(state.tier)) return TIER_LABEL[state.tier];
  return `${TIER_LABEL[state.tier]} ${DIVISION_ROMAN[state.division as Exclude<Division, null>]}`;
}

/** LP até a próxima divisão (para barra de progresso). */
export function progressToNext(state: RankState): { value: number; max: number; label: string } {
  if (isElite(state.tier)) {
    if (state.tier === "challenger") {
      return { value: state.lp, max: state.lp, label: "Topo do ranking" };
    }
    const nextThreshold =
      state.tier === "master" ? ELITE_GRANDMASTER_LP : ELITE_CHALLENGER_LP;
    return {
      value: state.lp,
      max: nextThreshold,
      label: `${nextThreshold - state.lp} LP para ${state.tier === "master" ? "Grão-Mestre" : "Desafiante"}`,
    };
  }
  const remaining = Math.max(0, LP_PER_DIVISION - state.lp);
  const isPromoToNextTier = state.division === 1;
  const jump = nextDivisionAfterPromo(state.tier, state.division);
  const nextLabel = isPromoToNextTier
    ? `promoção para ${TIER_LABEL[jump.tier]}${
        isElite(jump.tier) ? "" : ` ${DIVISION_ROMAN[jump.division as Exclude<Division, null>]}`
      }`
    : `${TIER_LABEL[jump.tier]} ${DIVISION_ROMAN[jump.division as Exclude<Division, null>]}`;
  return {
    value: state.lp,
    max: LP_PER_DIVISION,
    label: `${remaining} LP para ${nextLabel}`,
  };
}

/** Reseta rank do perfil ativo (usado pelo admin). */
/** Entrega uma única vez as Arlys da temporada encerrada. */
export function claimSeasonReward(): number {
  const amount = state.pendingSeasonReward ?? 0;
  if (amount <= 0) return 0;
  const seasons = (state.seasonHistory ?? []).map((h) => h.season);
  state = { ...state, pendingSeasonReward: 0, rewardClaimedFor: [...new Set([...(state.rewardClaimedFor ?? []), ...seasons])], rewardsV2: true };
  persist();
  emit();
  return amount;
}

/** Dispensa a cerimônia sem apagar uma recompensa ainda não resgatada. */
export function dismissSeasonTransition() {
  if (!state.seasonTransition) return;
  state = { ...state, seasonTransition: undefined };
  persist();
  emit();
}

/** Admin: força a virada como se fosse o próximo split. */
export function simulateSeasonRollover() {
  const now = new Date();
  const previous = seasonFor(new Date(now.getFullYear(), now.getMonth() - 3, 1)).id;
  state = normalizeRewards(applySeason({ ...state, season: previous }, now, previous === seasonFor(now).id));
  persist();
  emit();
}

/** Recarrega o rank de todos os perfis da nuvem (usado após ajuste do admin). */
export async function refreshAllRanks() {
  await fetchAllRemoteRanks();
  if (activeProfile) await pullFromCloud(activeProfile);
}

export function resetRank() {
  // Marca o reset como ajuste manual: senão o rank antigo do banco voltaria.
  state = { ...INITIAL_RANK, adminOverrideAt: Date.now() };
  persist();
  emit();
}

/** Só para exibir: não grava nada. O mesmo objeto devolve sempre o mesmo resultado. */
const seasonView = new WeakMap<RankState, { season: string; view: RankState }>();
function inCurrentSeason(s: RankState): RankState {
  const season = seasonFor(new Date()).id;
  if (!s.season || s.season === season) return s;
  const hit = seasonView.get(s);
  if (hit?.season === season) return hit.view;
  const view = applySeason(s);
  seasonView.set(s, { season, view });
  return view;
}

/** Lê o rank de qualquer perfil (nuvem quando disponível, senão cache local).
 *  Retorna null quando o perfil ainda não tem histórico. */
export function readRankForProfile(profileId: string): RankState | null {
  // Quem ainda não abriu o app depois da virada aparece já na temporada nova.
  const remote = remoteRanks.get(profileId);
  if (remote) return inCurrentSeason(remote);
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(keyFor(profileId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RankState;
    return inCurrentSeason({ ...INITIAL_RANK, ...parsed });
  } catch {
    return null;
  }
}
