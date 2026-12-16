// Social store — Duelos, Presentes de cartas, Feed de atividade (kudos).
// App familiar com poucos perfis fixos (ver PROFILES). Cada duelo é 1v1 entre
// quem criou e o rival escolhido; o "rival" selecionado vale para duelo,
// carta secreta, aposta, presentes e cutucadas.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getPrefsOf } from "@/lib/user-prefs";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES, getCurrentProfile, subscribeProfile } from "@/lib/profile";
import { trackDuelWin } from "@/lib/daily-challenges";

export type ProfileId = "guilherme" | "arlayne" | "vitor";

/** Todos os outros perfis (possíveis rivais/amigos). */
export function othersOf(id: string): ProfileId[] {
  return PROFILES.filter((p) => p.id !== id).map((p) => p.id as ProfileId);
}

// ---- Rival selecionado (por perfil, salvo no aparelho) -------------------
const RIVAL_KEY = "airi.rival.v1";
let rivalMap: Record<string, string> = {};
const rivalListeners = new Set<() => void>();
if (typeof window !== "undefined") {
  try {
    rivalMap = JSON.parse(localStorage.getItem(RIVAL_KEY) ?? "{}") ?? {};
  } catch {
    rivalMap = {};
  }
}

/** Rival atual do perfil (o escolhido, ou o primeiro outro perfil). */
export function rivalOf(id: string): ProfileId {
  const others = othersOf(id);
  const picked = rivalMap[id] as ProfileId | undefined;
  return picked && others.includes(picked) ? picked : (others[0] ?? (id as ProfileId));
}

export function setRival(me: string, rival: string) {
  if (rivalMap[me] === rival) return;
  rivalMap = { ...rivalMap, [me]: rival };
  try {
    localStorage.setItem(RIVAL_KEY, JSON.stringify(rivalMap));
  } catch {
    /* noop */
  }
  rivalListeners.forEach((l) => l());
}

export function useRival(meId: string | undefined): ProfileId | null {
  const map = useSyncExternalStore(
    (cb) => {
      rivalListeners.add(cb);
      return () => {
        rivalListeners.delete(cb);
      };
    },
    () => rivalMap,
    () => rivalMap,
  );
  void map;
  return meId ? rivalOf(meId) : null;
}

/** Compatibilidade: "o outro perfil" agora é o rival selecionado. */
export function otherProfile(id: ProfileId): ProfileId {
  return rivalOf(id);
}

/** Duelos antigos (antes do 1v1) não gravavam o oponente. */
function legacyOpponent(createdBy: string): ProfileId {
  return createdBy === "guilherme" ? "arlayne" : "guilherme";
}

/** O duelo é entre esses dois perfis (em qualquer ordem)? */
export function isDuelBetween(d: Duel, a: string, b: string): boolean {
  return (d.createdBy === a && d.opponent === b) || (d.createdBy === b && d.opponent === a);
}
export function duelInvolves(d: Duel, id: string): boolean {
  return d.createdBy === id || d.opponent === id;
}

export function profileMeta(id: string) {
  return PROFILES.find((p) => p.id === id) ?? PROFILES[0];
}

/** ISO Week key — "2026-W30". */
export function currentWeekKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((+d - +yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

// ============================================================
// Tipos
// ============================================================

export type DuelCardSnapshot = {
  id: string;
  front: string;
  back: string;
  category?: string;
  /** Duelo v2: 4 alternativas (a certa + 3), na mesma ordem para os dois. */
  options?: string[];
  /** Duelo v2: de quem é o deck desta carta. */
  owner?: string;
};

export type Duel = {
  id: string;
  weekKey: string;
  deckName: string;
  deckSourceId: string | null;
  cardsSnapshot: DuelCardSnapshot[];
  createdBy: ProfileId;
  /** Quem foi desafiado. */
  opponent: ProfileId;
  status: "active" | "completed";
  winner: ProfileId | null;
  forfeitBy: ProfileId | null;
  expiresAt: string;
  remindedAt: string | null;
  createdAt: string;
  completedAt: string | null;
  /** 1 = antigo (Acertei/Errei); 2 = múltipla escolha corrigida no banco. */
  format: number;
  /** v2: "awaiting_deck" enquanto o rival não escolheu o deck dele. */
  phase: "awaiting_deck" | "ready";
  secondsPerCard: number;
  opponentDeckName: string | null;
  /** Revanche: fora do placar semanal. */
  isFriendly: boolean;
  /** Quem já terminou (o resultado do rival fica escondido até você jogar). */
  finishedBy: string[];
};

/** Prazo da rodada (horas) e antecedência do lembrete. */
export const DUEL_WINDOW_HOURS = 48;
export const DUEL_REMIND_HOURS = 24;

export type DuelResult = {
  id: string;
  duelId: string;
  profileId: ProfileId;
  correct: number;
  total: number;
  timeMs: number;
  accuracy: number;
  completedAt: string;
  score: number;
  bestCombo: number;
  finished: boolean;
  openIndex: number | null;
  answers: DuelAnswer[];
};

/** v2: uma resposta (choice = texto escolhido; null = tempo esgotado). */
export type DuelAnswer = { choice: string | null; ms: number };

export const DUEL_V2_CARDS = 10;
export const DUEL_V2_PER_DECK = 5;

export type CardGift = {
  id: string;
  fromProfile: ProfileId;
  toProfile: ProfileId;
  front: string;
  back: string;
  category: "word" | "phrase" | "expression";
  sourceNote: string | null;
  status: "pending" | "imported" | "declined";
  createdAt: string;
  respondedAt: string | null;
};

export type ActivityKind =
  | "rank_up"
  | "exam_done"
  | "streak_milestone"
  | "enemy_defeated"
  | "duel_won";

export type ActivityEvent = {
  id: string;
  profileId: ProfileId;
  kind: ActivityKind;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type ActivityReaction = {
  id: string;
  eventId: string;
  profileId: ProfileId;
  emoji: string;
  createdAt: string;
};

export type ActivityComment = {
  id: string;
  eventId: string;
  profileId: ProfileId;
  body: string;
  createdAt: string;
};

// ============================================================
// Estado in-memory + pub/sub
// ============================================================

type State = {
  duels: Duel[];
  duelResults: DuelResult[];
  gifts: CardGift[];
  events: ActivityEvent[];
  reactions: ActivityReaction[];
  comments: ActivityComment[];
  loaded: boolean;
};

let state: State = {
  duels: [],
  duelResults: [],
  gifts: [],
  events: [],
  reactions: [],
  comments: [],
  loaded: false,
};

const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
function useSocial<T>(selector: (s: State) => T): T {
  const snap = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  return useMemo(() => selector(snap), [snap, selector]);
}

// ============================================================
// Row → domain mapping
// ============================================================

function mapDuel(row: any): Duel {
  return {
    id: row.id,
    weekKey: row.week_key,
    deckName: row.deck_name,
    deckSourceId: row.deck_source_id,
    cardsSnapshot: (row.cards_snapshot ?? []) as DuelCardSnapshot[],
    createdBy: row.created_by,
    opponent: row.opponent ?? legacyOpponent(row.created_by),
    status: row.status,
    winner: row.winner,
    forfeitBy: row.forfeit_by ?? null,
    expiresAt: row.expires_at,
    remindedAt: row.reminded_at ?? null,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    format: Number(row.format ?? 1),
    phase: row.phase === "awaiting_deck" ? "awaiting_deck" : "ready",
    secondsPerCard: Number(row.seconds_per_card ?? 10),
    opponentDeckName: row.opponent_deck_name ?? null,
    isFriendly: !!row.is_friendly,
    finishedBy: (row.finished_by ?? []) as string[],
  };
}
function mapResult(row: any): DuelResult {
  return {
    id: row.id,
    duelId: row.duel_id,
    profileId: row.profile_id,
    correct: row.correct,
    total: row.total,
    timeMs: row.time_ms,
    accuracy: Number(row.accuracy),
    completedAt: row.completed_at,
    score: Number(row.score ?? 0),
    bestCombo: Number(row.best_combo ?? 0),
    finished: row.finished !== false,
    openIndex: row.open_index ?? null,
    answers: (row.answers ?? []) as DuelAnswer[],
  };
}
function mapGift(row: any): CardGift {
  return {
    id: row.id,
    fromProfile: row.from_profile,
    toProfile: row.to_profile,
    front: row.front,
    back: row.back,
    category: row.category,
    sourceNote: row.source_note,
    status: row.status,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
  };
}
function mapEvent(row: any): ActivityEvent {
  return {
    id: row.id,
    profileId: row.profile_id,
    kind: row.kind,
    payload: row.payload ?? {},
    createdAt: row.created_at,
  };
}
function mapReaction(row: any): ActivityReaction {
  return {
    id: row.id,
    eventId: row.event_id,
    profileId: row.profile_id,
    emoji: row.emoji,
    createdAt: row.created_at,
  };
}
function mapComment(row: any): ActivityComment {
  return {
    id: row.id,
    eventId: row.event_id,
    profileId: row.profile_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

// ============================================================
// Bootstrap: fetch inicial + realtime
// ============================================================

let started = false;
let channel: ReturnType<typeof supabase.channel> | null = null;

async function fetchAll() {
  const anySb = supabase as any;
  const [duels, results, gifts, events, reactions, comments] = await Promise.all([
    anySb.from("duels").select("*").order("created_at", { ascending: false }).limit(30),
    anySb.from("duel_results").select("*"),
    anySb.from("card_gifts").select("*").order("created_at", { ascending: false }).limit(50),
    anySb.from("activity_events").select("*").order("created_at", { ascending: false }).limit(30),
    anySb.from("activity_reactions").select("*"),
    anySb.from("activity_comments").select("*").order("created_at", { ascending: true }),
  ]);
  state = {
    duels: (duels.data ?? []).map(mapDuel),
    duelResults: (results.data ?? []).map(mapResult),
    gifts: (gifts.data ?? []).map(mapGift),
    events: (events.data ?? []).map(mapEvent),
    reactions: (reactions.data ?? []).map(mapReaction),
    comments: (comments.data ?? []).map(mapComment),
    loaded: true,
  };
  emit();
}

export function startSocialSync() {
  if (started) return;
  started = true;
  fetchAll()
    .then(() => runDuelMaintenance())
    .catch(() => {});

  channel = supabase
    .channel("social-sync")
    .on("postgres_changes", { event: "*", schema: "public", table: "duels" }, () => fetchAll())
    .on("postgres_changes", { event: "*", schema: "public", table: "duel_results" }, () => fetchAll())
    .on("postgres_changes", { event: "*", schema: "public", table: "card_gifts" }, () => fetchAll())
    .on("postgres_changes", { event: "*", schema: "public", table: "activity_events" }, () => fetchAll())
    .on("postgres_changes", { event: "*", schema: "public", table: "activity_reactions" }, () => fetchAll())
    .on("postgres_changes", { event: "*", schema: "public", table: "activity_comments" }, () => fetchAll())
    .subscribe();

  // O fetch inicial roda antes do login (RLS devolve vazio). Quando o perfil
  // é vinculado ou trocado, busca de novo para o feed não ficar vazio.
  let lastProfileId = getCurrentProfile()?.id ?? null;
  subscribeProfile(() => {
    const id = getCurrentProfile()?.id ?? null;
    if (id && id !== lastProfileId) fetchAll().catch(() => {});
    lastProfileId = id;
  });

  // Verifica prazos a cada 5 minutos.
  if (typeof window !== "undefined") {
    setInterval(() => {
      runDuelMaintenance().catch(() => {});
    }, 5 * 60_000);
  }
}

export function useSocialSync() {
  useEffect(() => {
    startSocialSync();
  }, []);
}

// ============================================================
// DUELOS
// ============================================================

/** Duelo desta semana entre os dois perfis. */
/** Desafio encerrado sem ninguém jogar (o rival nunca escolheu o deck, sem vencedor nem WO). */
export function isCancelledDuel(d: Duel): boolean {
  return d.status === "completed" && d.phase === "awaiting_deck" && !d.winner && !d.forfeitBy;
}

/** Duelo da semana da dupla. Desafio cancelado sem partida não ocupa a vaga. */
export function useWeeklyDuel(meId: string | undefined, oppId: string | null | undefined): Duel | null {
  return useSocial((s) =>
    meId && oppId
      ? (s.duels.find(
          (d) =>
            !d.isFriendly &&
            !isCancelledDuel(d) &&
            d.weekKey === currentWeekKey() &&
            isDuelBetween(d, meId, oppId),
        ) ?? null)
      : null,
  );
}

/** Houve um desafio desta semana cancelado sem partida? (para avisar na tela) */
export function useCancelledWeeklyDuel(meId: string | undefined, oppId: string | null | undefined): Duel | null {
  return useSocial((s) =>
    meId && oppId
      ? (s.duels.find(
          (d) => !d.isFriendly && isCancelledDuel(d) && d.weekKey === currentWeekKey() && isDuelBetween(d, meId, oppId),
        ) ?? null)
      : null,
  );
}

/** Um duelo pelo id (dos 30 mais recentes carregados). */
export function useDuelById(id: string | undefined): Duel | null {
  return useSocial((s) => (id ? (s.duels.find((d) => d.id === id) ?? null) : null));
}

/** Revanche (amistoso) em aberto entre a dupla. */
export function useFriendlyDuel(meId: string | undefined, oppId: string | null | undefined): Duel | null {
  return useSocial((s) =>
    meId && oppId
      ? (s.duels.find((d) => d.isFriendly && d.status === "active" && isDuelBetween(d, meId, oppId)) ?? null)
      : null,
  );
}

/** O perfil já terminou a rodada deste duelo? (funciona mesmo com o resultado escondido) */
export function hasFinished(d: Duel, profileId: string, results: DuelResult[]): boolean {
  return (
    d.finishedBy.includes(profileId) ||
    results.some((r) => r.duelId === d.id && r.profileId === profileId && r.finished)
  );
}
/**
 * Duelos encerrados: entre a dupla (com `oppId`), de um perfil (só `meId`)
 * ou todos.
 */
export function useDuelHistory(meId?: string, oppId?: string | null): Duel[] {
  return useSocial((s) =>
    s.duels
      .filter(
        (d) =>
          d.status === "completed" &&
          (!meId || (oppId ? isDuelBetween(d, meId, oppId) : duelInvolves(d, meId))),
      )
      .slice(0, 20),
  );
}
export function useDuelResults(duelId: string | undefined): DuelResult[] {
  return useSocial((s) => (duelId ? s.duelResults.filter((r) => r.duelId === duelId) : []));
}
/** Placar da dupla (vitórias, −1 por WO). */
export function useDuelScore(meId: string | undefined, oppId: string | null | undefined): { me: number; opp: number } {
  return useSocial((s) => {
    let me = 0;
    let opp = 0;
    if (!meId || !oppId) return { me, opp };
    for (const d of s.duels) {
      if (d.isFriendly || !isDuelBetween(d, meId, oppId)) continue;
      if (d.winner === meId) me++;
      else if (d.winner === oppId) opp++;
      if (d.forfeitBy === meId) me--;
      else if (d.forfeitBy === oppId) opp--;
    }
    return { me, opp };
  });
}

/** Estado do prazo do duelo. */
export function duelDeadline(duel: Duel | null | undefined) {
  if (!duel) return null;
  const expires = new Date(duel.expiresAt).getTime();
  const now = Date.now();
  const msLeft = expires - now;
  return {
    expiresAt: expires,
    msLeft,
    expired: msLeft <= 0,
    remindWindow: msLeft > 0 && msLeft <= DUEL_REMIND_HOURS * 3600_000,
  };
}

/** Cria o duelo da semana com um baralho aleatório. */
export async function createWeeklyDuel(
  createdBy: ProfileId,
  opponent: ProfileId,
  deck: { id: string; name: string },
  cards: DuelCardSnapshot[],
): Promise<Duel | null> {
  const week = currentWeekKey();
  const pool = [...cards];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const snapshot = pool.slice(0, Math.min(5, pool.length));

  const { data, error } = await (supabase as any)
    .from("duels")
    .insert({
      week_key: week,
      deck_name: deck.name,
      deck_source_id: deck.id,
      cards_snapshot: snapshot,
      created_by: createdBy,
      opponent,
      status: "active",
    })
    .select()
    .single();

  if (error) {
    if ((error as any).code === "23505") {
      const { data: existing } = await (supabase as any)
        .from("duels")
        .select("*")
        .eq("week_key", week);
      const found = ((existing ?? []) as any[])
        .map(mapDuel)
        .find((d) => isDuelBetween(d, createdBy, opponent));
      return found ?? null;
    }
    console.error("createWeeklyDuel", error);
    return null;
  }
  return data ? mapDuel(data) : null;
}

/** Registra resultado; se ambos completaram, define winner. */
export async function submitDuelResult(
  duel: Duel,
  profileId: ProfileId,
  result: { correct: number; total: number; timeMs: number },
): Promise<void> {
  const accuracy = result.total > 0 ? result.correct / result.total : 0;
  const { error } = await (supabase as any).from("duel_results").upsert(
    {
      duel_id: duel.id,
      profile_id: profileId,
      correct: result.correct,
      total: result.total,
      time_ms: result.timeMs,
      accuracy: Number(accuracy.toFixed(4)),
    },
    { onConflict: "duel_id,profile_id" },
  );
  if (error) {
    console.error("submitDuelResult", error);
    return;
  }

  // Provação "Duelista": conta assim que o usuário envia seu resultado,
  // vencendo ou perdendo — desafio do primeiro bundle é leve.
  trackDuelWin();


  const { data: allResults } = await (supabase as any)
    .from("duel_results")
    .select("*")
    .eq("duel_id", duel.id);
  const rows: DuelResult[] = (allResults ?? []).map(mapResult);
  if (rows.length >= 2) {
    const [a, b] = rows.sort((x, y) => {
      if (y.accuracy !== x.accuracy) return y.accuracy - x.accuracy;
      return x.timeMs - y.timeMs;
    });
    const winner: ProfileId | null =
      a.accuracy === b.accuracy && a.timeMs === b.timeMs ? null : a.profileId;

    await (supabase as any)
      .from("duels")
      .update({
        status: "completed",
        winner,
        completed_at: new Date().toISOString(),
      })
      .eq("id", duel.id);

    if (winner) {
      const opp = rows.find((r) => r.profileId !== winner);
      await emitActivity(winner, "duel_won", {
        weekKey: duel.weekKey,
        deckName: duel.deckName,
        accuracy: a.accuracy,
        opponentAccuracy: opp?.accuracy ?? 0,
      });
    }
  }
}


// ============================================================
// DUELO v2 — deck misto, múltipla escolha, uma tentativa só
// ============================================================

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const norm = (t: string) => t.trim().toLowerCase();

/**
 * Sorteia até n cartas do deck e monta 4 alternativas para cada uma.
 * As erradas vêm de outras cartas do mesmo deck (sem repetir a certa).
 */
export function buildDuelHalf(
  owner: string,
  deckCards: DuelCardSnapshot[],
  n: number,
  avoidFronts: Set<string> = new Set(),
): DuelCardSnapshot[] {
  const unique = new Map<string, DuelCardSnapshot>();
  for (const c of deckCards) {
    if (!c.front?.trim() || !c.back?.trim()) continue;
    const k = norm(c.front);
    if (avoidFronts.has(k) || unique.has(k)) continue;
    unique.set(k, c);
  }
  const pool = [...unique.values()];
  const picked = shuffled(pool).slice(0, n);
  const backs = Array.from(new Set(deckCards.map((c) => c.back?.trim()).filter(Boolean) as string[]));
  return picked.map((c) => {
    const wrong = shuffled(backs.filter((b) => norm(b) !== norm(c.back))).slice(0, 3);
    return {
      id: c.id,
      front: c.front,
      back: c.back.trim(),
      category: c.category,
      owner,
      options: shuffled([c.back.trim(), ...wrong]),
    };
  });
}

/** Quantas cartas com verso distinto o deck tem (precisa de 4 para ter alternativas). */
export function duelEligibleCount(deckCards: { front: string; back: string }[]): number {
  const backs = new Set(deckCards.map((c) => norm(c.back ?? "")).filter(Boolean));
  return backs.size;
}

/** Cria o desafio: metade das cartas vem do meu deck; o rival escolhe a outra metade. */
export async function createDuelV2(
  createdBy: ProfileId,
  opponent: ProfileId,
  deck: { id: string; name: string },
  deckCards: DuelCardSnapshot[],
  opts: { friendly?: boolean } = {},
): Promise<{ duel: Duel | null; error?: string }> {
  const half = buildDuelHalf(createdBy, deckCards, DUEL_V2_PER_DECK);
  if (half.length < 3) return { duel: null, error: "O deck precisa de pelo menos 4 cartas diferentes." };
  const { data, error } = await (supabase as any)
    .from("duels")
    .insert({
      week_key: currentWeekKey(),
      deck_name: deck.name,
      deck_source_id: deck.id,
      cards_snapshot: half,
      created_by: createdBy,
      opponent,
      status: "active",
      format: 2,
      phase: "awaiting_deck",
      seconds_per_card: 10,
      is_friendly: !!opts.friendly,
      expires_at: new Date(Date.now() + DUEL_WINDOW_HOURS * 3600_000).toISOString(),
    })
    .select()
    .single();
  if (error) {
    console.error("createDuelV2", error);
    if (error.code === "23505")
      return {
        duel: null,
        error: opts.friendly
          ? "Já existe um duelo desta semana com esse rival."
          : "Já existe um duelo desta semana com esse rival. Se o anterior foi cancelado, falta aprovar a migração do duelo no Lovable.",
      };
    if (error.code === "42703" || error.code === "PGRST204")
      return { duel: null, error: "Falta aplicar a migração do Duelo v2 no Lovable." };
    return { duel: null, error: "Não foi possível criar o duelo." };
  }
  await fetchAll().catch(() => {});
  return { duel: mapDuel(data) };
}

/** O desafiado escolhe o deck dele: completa as cartas e o duelo começa. */
export async function addOpponentDeck(
  duel: Duel,
  deck: { id: string; name: string },
  deckCards: DuelCardSnapshot[],
): Promise<{ ok: boolean; error?: string }> {
  const avoid = new Set(duel.cardsSnapshot.map((c) => norm(c.front)));
  const half = buildDuelHalf(duel.opponent, deckCards, DUEL_V2_PER_DECK, avoid);
  if (half.length < 3) return { ok: false, error: "O deck precisa de pelo menos 4 cartas diferentes." };
  const merged = shuffled([...duel.cardsSnapshot, ...half]);
  const expiresAt = new Date(Date.now() + DUEL_WINDOW_HOURS * 3600_000).toISOString();

  // 1º caminho: função do banco que confere o desafiado e grava (não depende da regra da tabela).
  const rpc = await (supabase as any).rpc("accept_duel_with_deck", {
    p_duel_id: duel.id,
    p_cards: merged,
    p_deck_name: deck.name,
    p_expires_at: expiresAt,
  });
  if (!rpc.error) {
    await fetchAll().catch(() => {});
    return { ok: true };
  }
  const rpcMissing =
    rpc.error.code === "PGRST202" || rpc.error.code === "42883" || /accept_duel_with_deck/.test(rpc.error.message ?? "");
  if (!rpcMissing) {
    console.error("accept_duel_with_deck", rpc.error);
    await fetchAll().catch(() => {});
    return { ok: false, error: rpc.error.message || "Não foi possível aceitar o duelo." };
  }

  // Plano B (migração ainda não aplicada): atualiza a tabela direto, como antes.
  const { data, error } = await (supabase as any)
    .from("duels")
    .update({
      cards_snapshot: merged,
      opponent_deck_name: deck.name,
      phase: "ready",
      expires_at: expiresAt,
    })
    .eq("id", duel.id)
    .eq("phase", "awaiting_deck")
    .select("id");
  if (error || !data?.length) {
    console.error("addOpponentDeck", error);
    // Descobre o motivo real em vez de uma mensagem genérica.
    const { data: now } = await (supabase as any)
      .from("duels")
      .select("phase, status, expires_at")
      .eq("id", duel.id)
      .maybeSingle();
    await fetchAll().catch(() => {});
    if (!error && now?.phase === "ready") return { ok: true }; // já tinha sido aceito (toque duplo)
    if (!now) return { ok: false, error: "Este duelo não existe mais." };
    if (now.status !== "active") return { ok: false, error: "Este duelo já foi encerrado." };
    if (now.expires_at && new Date(now.expires_at).getTime() < Date.now())
      return { ok: false, error: "O prazo deste desafio acabou." };
    if (error?.message) return { ok: false, error: `Não foi possível aceitar o duelo: ${error.message}` };
    return {
      ok: false,
      error: "O servidor não deixou aceitar este duelo (permissão). Saia e entre de novo no perfil e tente outra vez.",
    };
  }
  await fetchAll().catch(() => {});
  return { ok: true };
}

/** Motivo do último erro ao começar a rodada (mensagem do banco), para a tela mostrar. */
export let lastDuelRunError: string | null = null;

/** Começa (ou retoma) minha rodada. A carta que estava aberta ao sair conta como erro. */
export async function startDuelRun(duel: Duel, me: ProfileId): Promise<DuelResult | null> {
  const anySb = supabase as any;
  const { data: existing } = await anySb
    .from("duel_results")
    .select("*")
    .eq("duel_id", duel.id)
    .eq("profile_id", me)
    .maybeSingle();
  if (existing) {
    let row = mapResult(existing);
    if (!row.finished && row.openIndex !== null && row.openIndex === row.answers.length) {
      row = (await saveDuelAnswers(duel, row, [...row.answers, { choice: null, ms: duel.secondsPerCard * 1000 }])) ?? row;
    }
    return row;
  }
  const { data, error } = await anySb
    .from("duel_results")
    .insert({ duel_id: duel.id, profile_id: me, answers: [], finished: false, total: duel.cardsSnapshot.length })
    .select()
    .single();
  if (error) {
    console.error("startDuelRun", error);
    lastDuelRunError = error.message ?? null;
    return null;
  }
  lastDuelRunError = null;
  return mapResult(data);
}

/** Marca a carta i como aberta (se sair do app agora, ela conta como erro). */
export async function markDuelCardOpen(row: DuelResult, index: number): Promise<void> {
  await (supabase as any).from("duel_results").update({ open_index: index }).eq("id", row.id).eq("finished", false);
}

/** Grava as respostas; o banco recalcula pontos e decide o vencedor. */
export async function saveDuelAnswers(
  duel: Duel,
  row: DuelResult,
  answers: DuelAnswer[],
): Promise<DuelResult | null> {
  const anySb = supabase as any;
  const { data, error } = await anySb
    .from("duel_results")
    .update({ answers, open_index: null })
    .eq("id", row.id)
    .select()
    .single();
  if (error) {
    console.error("saveDuelAnswers", error);
    return null;
  }
  const next = mapResult(data);
  if (next.finished) {
    trackDuelWin();
    void import("@/lib/battle-pass-store").then((m) =>
      m.creditDuel(duel.id, duel.isFriendly ? "rematch" : "played", new Date().toISOString()),
    );
    // Se fui eu que fechei o duelo, publico a vitória no feed.
    const { data: d } = await anySb.from("duels").select("*").eq("id", duel.id).maybeSingle();
    if (d && d.status === "completed" && d.winner && !d.is_friendly) {
      const { data: rows } = await anySb.from("duel_results").select("*").eq("duel_id", duel.id);
      const all: DuelResult[] = (rows ?? []).map(mapResult);
      const w = all.find((r) => r.profileId === d.winner);
      const l = all.find((r) => r.profileId !== d.winner);
      await emitActivity(d.winner, "duel_won", {
        weekKey: d.week_key,
        deckName: d.deck_name,
        accuracy: w?.accuracy ?? 0,
        opponentAccuracy: l?.accuracy ?? 0,
        score: w?.score ?? 0,
        opponentScore: l?.score ?? 0,
      });
    }
    await fetchAll().catch(() => {});
  }
  return next;
}

/** Pontos de uma resposta (mesma regra do banco, para mostrar na hora). */
export function duelAnswerPoints(hit: boolean, ms: number, limitMs: number, combo: number): number {
  if (!hit) return 0;
  const t = Math.min(Math.max(ms, 0), limitMs);
  return 100 + Math.floor((50 * (limitMs - t)) / limitMs) + (combo >= 3 ? 25 : 0);
}

// ============================================================
// PRESENTES
// ============================================================

export function usePendingGifts(toProfile: ProfileId | undefined): CardGift[] {
  return useSocial((s) =>
    toProfile
      ? s.gifts.filter((g) => g.toProfile === toProfile && g.status === "pending")
      : [],
  );
}

export function useSentGifts(fromProfile: ProfileId | undefined): CardGift[] {
  return useSocial((s) =>
    fromProfile ? s.gifts.filter((g) => g.fromProfile === fromProfile).slice(0, 10) : [],
  );
}

export async function sendCardGift(input: {
  from: ProfileId;
  to: ProfileId;
  front: string;
  back: string;
  category?: "word" | "phrase" | "expression";
  note?: string;
}): Promise<void> {
  const { error } = await (supabase as any).from("card_gifts").insert({
    from_profile: input.from,
    to_profile: input.to,
    front: input.front.trim(),
    back: input.back.trim(),
    category: input.category ?? "phrase",
    source_note: input.note?.trim() || null,
    status: "pending",
  });
  if (error) console.error("sendCardGift", error);
}

export async function respondToGift(giftId: string, action: "imported" | "declined"): Promise<void> {
  const { error } = await (supabase as any)
    .from("card_gifts")
    .update({ status: action, responded_at: new Date().toISOString() })
    .eq("id", giftId);
  if (error) console.error("respondToGift", error);
}

// ============================================================
// ATIVIDADE (kudos)
// ============================================================

export function useActivityFeed(otherId: ProfileId | undefined, limit = 8): ActivityEvent[] {
  return useSocial((s) =>
    otherId ? s.events.filter((e) => e.profileId === otherId).slice(0, limit) : [],
  );
}

/** Feed unificado — eventos dos dois perfis, mais recentes primeiro. */
export function useUnifiedFeed(limit = 30): ActivityEvent[] {
  return useSocial((s) => s.events.slice(0, limit));
}

export function useReactionsForEvent(eventId: string): ActivityReaction[] {
  return useSocial((s) => s.reactions.filter((r) => r.eventId === eventId));
}

export function useCommentsForEvent(eventId: string): ActivityComment[] {
  return useSocial((s) => s.comments.filter((comment) => comment.eventId === eventId));
}

export async function addActivityComment(
  eventId: string,
  profileId: ProfileId,
  body: string,
): Promise<{ ok: true; comment: ActivityComment } | { ok: false; message: string }> {
  const cleanBody = body.trim().slice(0, 280);
  if (!cleanBody) return { ok: false, message: "Escreva um comentário antes de enviar." };
  const { data, error } = await (supabase as any)
    .from("activity_comments")
    .insert({
      event_id: eventId,
      profile_id: profileId,
      body: cleanBody,
    })
    .select("*")
    .single();
  if (error) {
    console.error("addActivityComment", error);
    return { ok: false, message: "Não foi possível enviar. Tente novamente." };
  }
  const comment = mapComment(data);
  state = {
    ...state,
    comments: state.comments.some((item) => item.id === comment.id)
      ? state.comments
      : [...state.comments, comment],
  };
  emit();
  return { ok: true, comment };
}

/** Timeline consolidada de um perfil (eventos + duelos + presentes). */
export function useProfileTimeline(profileId: string | undefined) {
  return useSocial((s) => {
    if (!profileId) return { events: [], duels: [], gifts: [] };
    return {
      events: s.events.filter((e) => e.profileId === profileId),
      duels: s.duels.filter(
        (d) =>
          d.status === "completed" &&
          (d.createdBy === profileId ||
            d.winner === profileId ||
            d.forfeitBy === profileId ||
            s.duelResults.some((r) => r.duelId === d.id && r.profileId === profileId)),
      ),
      gifts: s.gifts.filter(
        (g) => g.fromProfile === profileId || g.toProfile === profileId,
      ),
    };
  });
}

let lastEmit: { key: string; at: number } | null = null;
export async function emitActivity(
  profileId: ProfileId,
  kind: ActivityKind,
  payload: Record<string, unknown> = {},
): Promise<void> {
  // Configurações → Privacidade: "Mostrar minhas conquistas no diário" desligado.
  if (!getPrefsOf(profileId).privacy.showInFeed) return;
  const key = `${profileId}:${kind}:${JSON.stringify(payload)}`;
  const now = Date.now();
  if (lastEmit && lastEmit.key === key && now - lastEmit.at < 4000) return;
  lastEmit = { key, at: now };

  const { error } = await (supabase as any).from("activity_events").insert({
    profile_id: profileId,
    kind,
    payload,
  });
  if (error) console.error("emitActivity", error);
}

export async function toggleReaction(
  eventId: string,
  profileId: ProfileId,
  emoji: string,
): Promise<void> {
  const existing = state.reactions.find(
    (r) => r.eventId === eventId && r.profileId === profileId && r.emoji === emoji,
  );
  if (existing) {
    await (supabase as any).from("activity_reactions").delete().eq("id", existing.id);
  } else {
    await (supabase as any).from("activity_reactions").insert({
      event_id: eventId,
      profile_id: profileId,
      emoji,
    });
  }
}

// ============================================================
// Manutenção automática de duelos (prazo + lembrete)
// ============================================================

let maintenanceRunning = false;

/**
 * Resolve duelos ativos que já expiraram e envia notificação
 * quando o prazo está próximo do fim.
 */
export async function runDuelMaintenance(): Promise<void> {
  if (maintenanceRunning) return;
  maintenanceRunning = true;
  try {
    const now = Date.now();
    const active = state.duels.filter((d) => d.status === "active");
    for (const d of active) {
      const expires = new Date(d.expiresAt).getTime();
      const results = state.duelResults.filter((r) => r.duelId === d.id);

      // Expirou → resolve por WO.
      if (expires <= now) {
        await resolveExpiredDuel(d, results);
        continue;
      }

      // Faltam < 24h e ainda não jogaram todos → lembrete (uma vez).
      const msLeft = expires - now;
      if (!d.remindedAt && msLeft <= DUEL_REMIND_HOURS * 3600_000) {
        await sendDuelReminder(d, results);
      }
    }
  } finally {
    maintenanceRunning = false;
  }
}

async function resolveExpiredDuel(d: Duel, results: DuelResult[]): Promise<void> {
  const anySb = supabase as any;
  // Revanche ou rival que nunca escolheu o deck: só encerra, sem WO no placar.
  if (d.isFriendly || d.phase === "awaiting_deck") {
    await anySb
      .from("duels")
      .update({
        status: "completed",
        winner: null,
        forfeit_by: d.phase === "awaiting_deck" && !d.isFriendly ? d.opponent : null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", d.id)
      .eq("status", "active");
    return;
  }
  const played = new Set(
    [d.createdBy, d.opponent].filter((p) => hasFinished(d, p, results)),
  );
  const creator = d.createdBy;
  const opponent = d.opponent;
  const cPlayed = played.has(creator);
  const oPlayed = played.has(opponent);

  let winner: ProfileId | null = null;
  let forfeit: ProfileId | null = null;

  if (cPlayed && !oPlayed) {
    winner = creator;
    forfeit = opponent;
  } else if (oPlayed && !cPlayed) {
    winner = opponent;
    forfeit = creator;
  } else if (!cPlayed && !oPlayed) {
    // Ninguém jogou — quem criou leva o WO, sem vencedor.
    winner = null;
    forfeit = d.createdBy;
  } else {
    // Ambos jogaram — cai na lógica normal em submitDuelResult, ignore.
    return;
  }

  await anySb
    .from("duels")
    .update({
      status: "completed",
      winner,
      forfeit_by: forfeit,
      completed_at: new Date().toISOString(),
    })
    .eq("id", d.id)
    .eq("status", "active");

  // Notificação de encerramento.
  const title = winner
    ? `🏆 Duelo encerrado por WO`
    : `⌛ Duelo expirado`;
  const body = winner
    ? `${profileMeta(winner).name} venceu — ${profileMeta(forfeit!).name} não jogou a tempo (−1 no placar).`
    : `Ninguém jogou o duelo desta semana. ${profileMeta(forfeit!).name} leva −1 por abrir e não terminar.`;

  await postDuelNotification("duel_ended", d.id, title, body, "Ver duelo");

  if (winner) {
    await emitActivity(winner, "duel_won", {
      weekKey: d.weekKey,
      deckName: d.deckName,
      byForfeit: true,
      opponent: forfeit,
    });
  }
}

/**
 * Aviso automático de duelo. Usa a função do banco (respeita o liga/desliga do
 * admin, não duplica e funciona para qualquer jogador). Sem a migração, cai no
 * insert direto de antes.
 */
async function postDuelNotification(
  kind: "duel_reminder" | "duel_ended",
  duelId: string,
  title: string,
  body: string,
  actionLabel: string,
): Promise<void> {
  const anySb = supabase as any;
  const { error } = await anySb.rpc("post_duel_notification", {
    p_kind: kind,
    p_duel_id: duelId,
    p_title: title,
    p_body: body,
    p_action_label: actionLabel,
  });
  if (!error) return;
  const missingFn = error.code === "PGRST202" || error.code === "42883" || /post_duel_notification/.test(error.message ?? "");
  if (!missingFn) {
    console.warn("duel notification", error);
    return;
  }
  await anySb.from("notifications").insert({
    title,
    body,
    icon: "swords",
    action_label: actionLabel,
    action_route: "/duel",
  });
}

async function sendDuelReminder(d: Duel, results: DuelResult[]): Promise<void> {
  const anySb = supabase as any;
  if (d.isFriendly || d.phase === "awaiting_deck") return;
  const played = new Set(
    [d.createdBy, d.opponent].filter((p) => hasFinished(d, p, results)),
  );
  const missing: ProfileId[] = [d.createdBy, d.opponent].filter((p) => !played.has(p));
  if (missing.length === 0) return;

  const hoursLeft = Math.max(1, Math.round((new Date(d.expiresAt).getTime() - Date.now()) / 3600_000));
  const names = missing.map((p) => profileMeta(p).name).join(" e ");

  await postDuelNotification(
    "duel_reminder",
    d.id,
    `⚔️ Duelo termina em ${hoursLeft}h`,
    `${names} ${missing.length === 1 ? "ainda não jogou" : "ainda não jogaram"} o duelo ${profileMeta(d.createdBy).name} × ${profileMeta(d.opponent).name} desta semana. Jogue agora ou perde por WO.`,
    "Jogar agora",
  );

  await anySb
    .from("duels")
    .update({ reminded_at: new Date().toISOString() })
    .eq("id", d.id);
}

