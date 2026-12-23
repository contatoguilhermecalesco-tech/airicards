// Spaced repetition store synced to Lovable Cloud per profile.
// Every mutation writes to Cloud (debounced) and Realtime pushes updates
// back to other devices, so PC/celular ficam sempre em sincronia por perfil.
import { mergePassMeta } from "@/lib/battle-pass-merge";
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentProfile } from "@/lib/profile";
import { awardLp, getRank, isDecayEligible, LP } from "@/lib/rank-store";
import { trackReview, trackEnemyDefeated } from "@/lib/daily-challenges";
import { consumePowerupCharges, getWallet, subscribeWallet } from "@/lib/wallet-store";
import { missedDays } from "@/lib/powerups";
import { toast } from "sonner";

export const ENEMY_THRESHOLD = 3;

export type CardMode = "word" | "sentence" | "expression";
export type CardSource = string;

export type Card = {
  id: string;
  deckId: string;
  front: string;
  back: string;
  ease: number;
  interval: number;
  reps: number;
  dueAt: number;
  createdAt: number;
  lapses?: number;
  successes?: number;
  // Wave 1 — sentence mining (método RRSLG).
  mode?: CardMode;
  targetWord?: string;
  source?: CardSource;
  /** Marcada como "já aprendida": fica oculta das revisões até ser restaurada. */
  learnedAt?: number;
};

export function isLearned(card: Card): boolean {
  return typeof card.learnedAt === "number";
}

/** Carta entra na fila de revisão: vencida e não marcada como aprendida. */
export function isDueForReview(card: Card, at: number = Date.now()): boolean {
  return !isLearned(card) && card.dueAt <= at;
}

export type Deck = {
  id: string;
  name: string;
  description?: string;
  color?: string;
  /**
   * Moldura de deck (cosmético `deck_frame:<key>`). Vazio = usa a moldura
   * padrão equipada no perfil; "none" = sem moldura neste deck.
   */
  frame?: string;
  createdAt: number;
};

type State = { decks: Deck[]; cards: Card[]; meta?: Record<string, unknown> };
type DeletionMap = Record<string, number>;
const DELETED_CARDS_META_KEY = "deletedCardIds";
const DELETED_DECKS_META_KEY = "deletedDeckIds";

function readDeletionMap(meta: Record<string, unknown> | undefined, key: string): DeletionMap {
  const value = meta?.[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value).filter(
    (entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]),
  );
  return Object.fromEntries(entries);
}

function mergeSyncMeta(
  remoteMeta: Record<string, unknown> | undefined,
  localMeta: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!remoteMeta && !localMeta) return undefined;
  const pass: Record<string, unknown> = {};
  for (const key of ["battlePass", "battlePassPrev"]) {
    const merged = mergePassMeta(remoteMeta?.[key], localMeta?.[key]);
    if (merged !== undefined) pass[key] = merged;
  }
  return {
    ...(remoteMeta ?? {}),
    ...(localMeta ?? {}),
    ...pass,
    [DELETED_CARDS_META_KEY]: {
      ...readDeletionMap(remoteMeta, DELETED_CARDS_META_KEY),
      ...readDeletionMap(localMeta, DELETED_CARDS_META_KEY),
    },
    [DELETED_DECKS_META_KEY]: {
      ...readDeletionMap(remoteMeta, DELETED_DECKS_META_KEY),
      ...readDeletionMap(localMeta, DELETED_DECKS_META_KEY),
    },
  };
}

function withoutDeletedItems(input: State, meta: Record<string, unknown> | undefined): State {
  const deletedCards = readDeletionMap(meta, DELETED_CARDS_META_KEY);
  const deletedDecks = readDeletionMap(meta, DELETED_DECKS_META_KEY);
  return {
    decks: input.decks.filter((deck) => deletedDecks[deck.id] === undefined),
    cards: input.cards.filter(
      (card) => deletedCards[card.id] === undefined && deletedDecks[card.deckId] === undefined,
    ),
    meta,
  };
}
export type StreakDayStatus = "done";
export type Streak = {
  current: number;
  longest: number;
  lastDay: string; // dateKey of the last day the user reviewed ≥1 card
  startedOn?: string; // dateKey when the current streak began
  history?: Record<string, StreakDayStatus>; // últimos ~400 dias
  milestonesReached?: number[]; // marcos já recompensados
};
type PunishmentsState = {
  streakBrokenAppliedFor?: string; // dayKey da lastDay já penalizada
  enemyPenaltyDay?: string; // dayKey em que já foi cobrada punição de inimigos ignorados
  decayLastDay?: string; // último dia em que foi aplicado decay
};
type HomeSessions = {
  day: string;
  count: number;
  reviewed?: number;
  streak?: Streak;
  punishments?: PunishmentsState;
};

/** Marcos de streak (em dias). Cruzá-los concede LP extra e uma celebração. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365];
export function nextStreakMilestone(current: number): number {
  for (const m of STREAK_MILESTONES) if (m > current) return m;
  return current + 100;
}

// ---- Streak milestone event bus (para celebração global) --------------
export type StreakMilestoneEvent = { days: number; lpGained: number; at: number };
type StreakMilestoneListener = (e: StreakMilestoneEvent) => void;
const streakMilestoneListeners = new Set<StreakMilestoneListener>();
export function onStreakMilestone(fn: StreakMilestoneListener): () => void {
  streakMilestoneListeners.add(fn);
  return () => streakMilestoneListeners.delete(fn);
}
function emitStreakMilestone(e: StreakMilestoneEvent) {
  streakMilestoneListeners.forEach((l) => l(e));
}

// ---- Streak change event bus — ganho/perda visual global --------------
export type StreakChangeEvent =
  | { kind: "gained"; current: number; at: number }
  | { kind: "lost"; previous: number; at: number };
type StreakChangeListener = (e: StreakChangeEvent) => void;
const streakChangeListeners = new Set<StreakChangeListener>();
export function onStreakChange(fn: StreakChangeListener): () => void {
  streakChangeListeners.add(fn);
  return () => streakChangeListeners.delete(fn);
}
function emitStreakChange(e: StreakChangeEvent) {
  streakChangeListeners.forEach((l) => l(e));
}

function isBrowser() {
  return typeof window !== "undefined";
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// --- Local cache keyed per profile so first paint is instant ---------
function cacheKey(profileId: string) {
  return `airi.cache.${profileId}.v1`;
}
function loadCache(profileId: string): {
  state: State;
  home: HomeSessions;
} {
  if (!isBrowser()) return { state: { decks: [], cards: [] }, home: { day: todayKey(), count: 0 } };
  try {
    const raw = localStorage.getItem(cacheKey(profileId));
    if (!raw) return { state: { decks: [], cards: [] }, home: { day: todayKey(), count: 0 } };
    return JSON.parse(raw);
  } catch {
    return { state: { decks: [], cards: [] }, home: { day: todayKey(), count: 0 } };
  }
}
function saveCache(profileId: string, state: State, home: HomeSessions) {
  if (!isBrowser()) return;
  localStorage.setItem(cacheKey(profileId), JSON.stringify({ state, home }));
}

// --- In-memory active state ------------------------------------------
let activeProfile: string | null = null;
let state: State = { decks: [], cards: [] };
let home: HomeSessions = { day: todayKey(), count: 0 };

const listeners = new Set<() => void>();
const homeListeners = new Set<() => void>();
function emit() {
  listeners.forEach((l) => l());
}
function emitHome() {
  homeListeners.forEach((l) => l());
}

// --- Cloud sync -------------------------------------------------------
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
// Timestamp da nossa última escrita bem-sucedida. Realtime devolve nossos
// próprios writes; se puxarmos o remoto durante esse eco enquanto ainda há
// mutações locais em curso, o item deletado "volta" na UI. Janela curta
// para absorver o eco imediato sem bloquear updates de outro device.
let lastLocalSaveAt = 0;
const REMOTE_ECHO_WINDOW_MS = 500;
// Timestamp da última mutação local. Se um pull chega poucos segundos
// depois de uma criação/edição, preservamos itens locais que ainda não
// estão no remoto (proteção contra last-write-wins entre devices).
let lastLocalMutationAt = 0;
const LOCAL_MUTATION_WINDOW_MS = 5000;
let persistInFlight: Promise<void> | null = null;
// Hidratado = já concluímos o primeiro pull do servidor para o perfil ativo.
// Antes disso NÃO escrevemos no cloud — caso contrário o cache local (que
// pode estar defasado em relação a outro dispositivo) sobrescreve dados
// recém-criados em outro device, quebrando a sincronia PC ↔ celular.
let hydrated = false;
// Fila de mutações pedidas antes da hidratação — quando o pull termina,
// disparamos um save único com o estado já mesclado com o servidor.
let pendingSaveBeforeHydration = false;

// --- Sync status tracker ---------------------------------------------
// Estados possíveis do sincronismo com o banco (Lovable Cloud).
// - 'synced'  : tudo salvo remotamente.
// - 'saving'  : escrita em andamento.
// - 'pending' : alterações locais aguardando envio (hidratação/offline).
// - 'error'   : última tentativa falhou.
// - 'offline' : navegador sem rede.
export type SyncStatus = "synced" | "saving" | "pending" | "error" | "offline";
let syncStatus: SyncStatus = "synced";
const syncListeners = new Set<() => void>();
// IDs de decks/cartas com mutações locais ainda não confirmadas no banco.
const pendingItems = new Set<string>();
const pendingItemListeners = new Set<() => void>();
function setSyncStatus(next: SyncStatus) {
  if (syncStatus === next) return;
  syncStatus = next;
  syncListeners.forEach((l) => l());
}
function emitPendingItems() {
  pendingItemListeners.forEach((l) => l());
}
function markItemPending(id: string) {
  if (!id) return;
  pendingItems.add(id);
  emitPendingItems();
}
function clearPendingItems() {
  if (pendingItems.size === 0) return;
  pendingItems.clear();
  emitPendingItems();
}
function computeIdleStatus(): SyncStatus {
  if (isBrowser() && navigator.onLine === false) return "offline";
  return "synced";
}


async function pullFromCloud(profileId: string, opts?: { force?: boolean }) {
  if (!opts?.force && Date.now() - lastLocalSaveAt < REMOTE_ECHO_WINDOW_MS) {
    // É provavelmente o eco do nosso próprio save — ignora.
    return;
  }
  // Se ainda há um save agendado, garante que ele vá pro servidor antes
  // de sobrescrevermos o estado local com a leitura remota.
  if (saveTimer) {
    await flushSave();
  }
  // Aguarda qualquer escrita em andamento terminar.
  if (persistInFlight) {
    try { await persistInFlight; } catch { /* ignore */ }
  }
  const { data, error } = await supabase
    .from("profile_data")
    .select("data, home_sessions")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) {
    console.error("[airi] pull failed", error);
    // Mesmo em falha, liberamos as escritas para não travar o app offline.
    if (!hydrated) {
      hydrated = true;
      if (pendingSaveBeforeHydration) {
        pendingSaveBeforeHydration = false;
        void persistNow(profileId);
      }
    }
    return;
  }
  if (data) {
    if (activeProfile !== profileId) return; // profile switched meanwhile
    const remote = (data.data ?? { decks: [], cards: [] }) as State;
    const remoteHome = (data.home_sessions ?? { day: todayKey(), count: 0 }) as HomeSessions;

    // Merge inteligente:
    // - Base = remoto (fonte da verdade entre devices).
    // - Preserva itens locais criados/editados nos últimos LOCAL_MUTATION_WINDOW_MS
    //   que ainda não apareceram no remoto — protege trabalho recente
    //   contra pulls que chegam antes do nosso próprio save propagar.
    const withinLocalWindow =
      Date.now() - lastLocalMutationAt < LOCAL_MUTATION_WINDOW_MS;
    const shouldMerge = (!hydrated && pendingSaveBeforeHydration) || withinLocalWindow;

    const mergedMeta = mergeSyncMeta(remote.meta, state.meta);
    const cleanRemote = withoutDeletedItems(remote, mergedMeta);
    const cleanLocal = withoutDeletedItems(state, mergedMeta);

    if (shouldMerge) {
      const remoteDeckIds = new Set(cleanRemote.decks.map((d) => d.id));
      const remoteCardIds = new Set(cleanRemote.cards.map((c) => c.id));
      const extraDecks = cleanLocal.decks.filter((d) => !remoteDeckIds.has(d.id));
      const extraCards = cleanLocal.cards.filter((c) => !remoteCardIds.has(c.id));
      state = withoutDeletedItems({
        decks: [...extraDecks, ...remote.decks],
        cards: [...extraCards, ...remote.cards],
        // Campos locais recentes vencem, mas marcadores de exclusão sempre
        // são unidos para impedir que uma cópia remota antiga recrie itens.
        meta: mergedMeta,
      }, mergedMeta);
      // Se preservamos itens locais, precisamos re-enviar pro servidor para
      // que o outro device também os veja.
      if (extraDecks.length > 0 || extraCards.length > 0) {
        pendingSaveBeforeHydration = true;
      }
    } else {
      state = cleanRemote;
    }
    // BUGFIX: quando o `home` remoto era de um dia anterior, sobrescrevíamos
    // o objeto inteiro e perdíamos `streak` + `punishments`. Agora apenas
    // zeramos os contadores diários e mantemos o resto.
    home =
      remoteHome.day === todayKey()
        ? remoteHome
        : { ...remoteHome, day: todayKey(), count: 0, reviewed: 0 };
    saveCache(profileId, state, home);
    emit();
    emitHome();
  }
  // Libera escritas para o cloud a partir de agora.
  if (!hydrated) {
    hydrated = true;
    if (pendingSaveBeforeHydration) {
      pendingSaveBeforeHydration = false;
      void persistNow(profileId);
    }
  } else if (pendingSaveBeforeHydration) {
    // Merge preservou itens locais — precisa reenviar.
    pendingSaveBeforeHydration = false;
    void persistNow(profileId);
  }
}

async function persistNow(profileId: string) {
  // Serializa escritas: se já houver uma em andamento, encadeia.
  const run = async () => {
    saveCache(profileId, state, home);
    if (!hydrated) {
      pendingSaveBeforeHydration = true;
      setSyncStatus("pending");
      return;
    }
    setSyncStatus("saving");
    const snapshotState = state;
    const snapshotHome = home;
    const { error } = await supabase
      .from("profile_data")
      .upsert(
        {
          profile_id: profileId,
          data: snapshotState as never,
          home_sessions: snapshotHome as never,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "profile_id" },
      );
    if (error) {
      console.error("[airi] save failed", error);
      setSyncStatus(isBrowser() && navigator.onLine === false ? "offline" : "error");
      return;
    }
    lastLocalSaveAt = Date.now();
    clearPendingItems();
    setSyncStatus(computeIdleStatus());
  };
  const prev = persistInFlight ?? Promise.resolve();
  persistInFlight = prev.then(run, run).finally(() => {
    // Só limpa se ninguém encadeou depois de nós.
    if (persistInFlight && persistInFlight === current) persistInFlight = null;
  });
  const current = persistInFlight;
  await current;
}

function scheduleSave() {
  if (!activeProfile || !isBrowser()) return;
  const profileId = activeProfile;
  lastLocalMutationAt = Date.now();
  saveCache(profileId, state, home);
  if (!hydrated) {
    pendingSaveBeforeHydration = true;
    setSyncStatus("pending");
    return;
  }
  setSyncStatus("saving");
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void persistNow(profileId);
  }, 150);
}

/**
 * Força a persistência imediata do estado atual em profile_data, sem esperar
 * o debounce. Útil em operações críticas (delete, compra de deck, import)
 * onde precisamos garantir que a mudança ficou salva antes de qualquer pull.
 */
export async function flushSave(): Promise<void> {
  if (!activeProfile || !isBrowser()) return;
  const profileId = activeProfile;
  lastLocalMutationAt = Date.now();
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  setSyncStatus("saving");
  await persistNow(profileId);
}

// --- Sync hooks & helpers exportados ---------------------------------
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      syncListeners.add(l);
      return () => syncListeners.delete(l);
    },
    () => syncStatus,
    () => "synced",
  );
}
export function useItemPending(id: string | undefined | null): boolean {
  return useSyncExternalStore(
    (l) => {
      pendingItemListeners.add(l);
      return () => pendingItemListeners.delete(l);
    },
    () => (id ? pendingItems.has(id) : false),
    () => false,
  );
}
/** Marca ids (deck/carta) como pendentes de confirmação no banco. */
export function markPending(...ids: (string | undefined | null)[]) {
  for (const id of ids) if (id) markItemPending(id);
}


export function setActiveProfileId(profileId: string | null) {
  if (activeProfile === profileId) return;
  activeProfile = profileId;
  // Reinicia o estado de hidratação — writes ficam bloqueadas até o
  // primeiro pull do servidor terminar (evita que o cache local defasado
  // sobrescreva dados criados em outro device).
  hydrated = false;
  pendingSaveBeforeHydration = false;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }

  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  if (!profileId) {
    state = { decks: [], cards: [] };
    home = { day: todayKey(), count: 0 };
    hydrated = true; // sem perfil, nada a sincronizar
    emit();
    emitHome();
    return;
  }

  // Instant paint from local cache.
  const cached = loadCache(profileId);
  state = cached.state;
  home =
    cached.home.day === todayKey()
      ? cached.home
      : { ...cached.home, day: todayKey(), count: 0, reviewed: 0 };
  emit();
  emitHome();
  // Punições diárias com base no estado carregado.
  runDailyPunishments();

  // Refresh from Cloud, then subscribe to Realtime updates from other devices.
  // Force=true garante que o primeiro pull NÃO seja ignorado por eco.
  void pullFromCloud(profileId, { force: true }).then(() => runDailyPunishments());

  realtimeChannel = supabase
    .channel(`profile_data:${profileId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "profile_data", filter: `profile_id=eq.${profileId}` },
      () => {
        void pullFromCloud(profileId);
      },
    )
    .subscribe();
}

// Boot: hydrate for whoever is already selected in localStorage, and
// re-hydrate whenever the current profile changes (Netflix-style switch).
if (isBrowser()) {
  const applyCurrent = () => {
    const p = getCurrentProfile();
    setActiveProfileId(p?.id ?? null);
  };
  applyCurrent();
  void import("@/lib/profile").then(({ subscribeProfile }) => {
    subscribeProfile(applyCurrent);
  });
  // Reconciliação: quando a aba volta ao foco ou a conexão retorna,
  // buscamos o estado mais recente do servidor. Isso resolve o clássico
  // "criei no PC mas não vejo no celular" quando o realtime não entregou
  // o evento (aba dormindo, rede instável, etc.).
  const reconcile = () => {
    if (!activeProfile) return;
    if (document.visibilityState !== "visible") return;
    void pullFromCloud(activeProfile, { force: true });
  };
  window.addEventListener("focus", reconcile);
  document.addEventListener("visibilitychange", reconcile);
  window.addEventListener("online", () => {
    // Voltamos à rede: se havia coisas pendentes, o próximo save resolve;
    // caso contrário, refletimos "synced" imediatamente.
    if (syncStatus === "offline" || syncStatus === "error") {
      setSyncStatus(pendingItems.size > 0 ? "pending" : "synced");
    }
    reconcile();
  });
  window.addEventListener("offline", () => {
    setSyncStatus("offline");
  });
  // Estado inicial coerente com a rede.
  if (navigator.onLine === false) setSyncStatus("offline");
}

// --- React hooks ------------------------------------------------------
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector({ decks: [], cards: [] }),
  );
}

// --- Mutations --------------------------------------------------------
function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function createDeck(
  name: string,
  description?: string,
  color?: string,
  frame?: string,
): Deck {
  const deck: Deck = {
    id: uid(),
    name: name.trim(),
    description: description?.trim() || undefined,
    color: color || undefined,
    frame: frame || undefined,
    createdAt: Date.now(),
  };
  state = { ...state, decks: [deck, ...state.decks] };
  emit();
  markItemPending(deck.id);
  void flushSave();
  return deck;
}

export function deleteDeck(id: string) {
  const affectedCards = state.cards.filter((c) => c.deckId === id).map((c) => c.id);
  const deletedAt = Date.now();
  const deletedDeckIds = {
    ...readDeletionMap(state.meta, DELETED_DECKS_META_KEY),
    [id]: deletedAt,
  };
  const deletedCardIds = { ...readDeletionMap(state.meta, DELETED_CARDS_META_KEY) };
  for (const cardId of affectedCards) deletedCardIds[cardId] = deletedAt;
  state = {
    decks: state.decks.filter((d) => d.id !== id),
    cards: state.cards.filter((c) => c.deckId !== id),
    meta: {
      ...(state.meta ?? {}),
      [DELETED_DECKS_META_KEY]: deletedDeckIds,
      [DELETED_CARDS_META_KEY]: deletedCardIds,
    },
  };
  emit();
  // Deleção: remove marcadores locais desses ids — nada a "confirmar" mais.
  pendingItems.delete(id);
  for (const cid of affectedCards) pendingItems.delete(cid);
  emitPendingItems();
  // Persistência imediata — evita eco/pull que "traz" o deck de volta.
  void flushSave();
}

export function updateDeck(
  id: string,
  patch: Partial<Pick<Deck, "name" | "description" | "color" | "frame">>,
) {
  state = {
    ...state,
    decks: state.decks.map((d) => (d.id === id ? { ...d, ...patch } : d)),
  };
  emit();
  markItemPending(id);
  scheduleSave();
}

export function createCard(
  deckId: string,
  front: string,
  back: string,
  extras?: { mode?: CardMode; targetWord?: string; source?: CardSource },
): Card {
  const card: Card = {
    id: uid(),
    deckId,
    front: front.trim(),
    back: back.trim(),
    ease: 2.5,
    interval: 0,
    reps: 0,
    dueAt: Date.now(),
    createdAt: Date.now(),
    ...(extras?.mode ? { mode: extras.mode } : {}),
    ...(extras?.targetWord?.trim() ? { targetWord: extras.targetWord.trim() } : {}),
    ...(extras?.source ? { source: extras.source } : {}),
  };
  state = { ...state, cards: [card, ...state.cards] };
  emit();
  markItemPending(card.id);
  // Persistência imediata — evita que um pull/echo remoto sobrescreva a carta recém-criada.
  void flushSave();
  return card;
}

export function deleteCard(id: string) {
  state = {
    ...state,
    cards: state.cards.filter((c) => c.id !== id),
    meta: {
      ...(state.meta ?? {}),
      [DELETED_CARDS_META_KEY]: {
        ...readDeletionMap(state.meta, DELETED_CARDS_META_KEY),
        [id]: Date.now(),
      },
    },
  };
  emit();
  pendingItems.delete(id);
  emitPendingItems();
  // Persistência imediata — evita eco/pull que "traz" a carta de volta.
  void flushSave();
}

export function updateCard(
  id: string,
  patch: Partial<Pick<Card, "front" | "back" | "mode" | "source" | "targetWord">>,
) {
  state = {
    ...state,
    cards: state.cards.map((c) => {
      if (c.id !== id) return c;
      const next: Card = { ...c };
      if (patch.front !== undefined) next.front = patch.front.trim();
      if (patch.back !== undefined) next.back = patch.back.trim();
      if (patch.mode !== undefined) next.mode = patch.mode;
      if (patch.source !== undefined) {
        const s = patch.source.trim();
        if (s) next.source = s;
        else delete next.source;
      }
      if (patch.targetWord !== undefined) {
        const t = patch.targetWord.trim();
        if (t) next.targetWord = t;
        else delete next.targetWord;
      }
      return next;
    }),
  };
  emit();
  markItemPending(id);
  void flushSave();
}

/** Oculta (ou restaura) a carta das revisões sem perder o progresso dela. */
export function setCardLearned(id: string, learned: boolean) {
  state = {
    ...state,
    cards: state.cards.map((c) => {
      if (c.id !== id) return c;
      const next: Card = { ...c };
      if (learned) next.learnedAt = Date.now();
      else delete next.learnedAt;
      return next;
    }),
  };
  emit();
  markItemPending(id);
  void flushSave();
}

export type Grade = "again" | "hard" | "good" | "easy";

export function autoClassify(card: Card): "hard" | "good" | "easy" {
  const lapses = card.lapses ?? 0;
  const successes = card.successes ?? 0;
  if (lapses >= 3 || (lapses > 0 && successes < lapses)) return "hard";
  if (successes >= 3 && lapses === 0) return "easy";
  return "good";
}

export function difficultyScore(card: Card): number {
  const lapses = card.lapses ?? 0;
  const successes = card.successes ?? 0;
  return lapses * 2 - successes * 0.5;
}


export function isEnemy(card: Card): boolean {
  return (card.lapses ?? 0) >= ENEMY_THRESHOLD;
}
export function isDefeated(card: Card): boolean {
  return isEnemy(card) && (card.successes ?? 0) > (card.lapses ?? 0);
}

/**
 * `forgive` (Segunda Chance): o erro não conta — a carta volta logo para a
 * fila, mas sem somar erro (não vira inimiga) e sem perder LP.
 */
export function reviewCard(id: string, grade: Grade, opts: { forgive?: boolean } = {}) {
  const forgive = grade === "again" && opts.forgive === true;
  const now = Date.now();
  const minuteMs = 60_000;
  // Cadência contínua: as cartas voltam de minutos em minutos para o usuário
  // sempre ter algo para revisar. Teto baixo (~10 min) mantém o fluxo ativo.
  const MAX_MINUTES = 10;
  // Capturar estado da carta antes da mutação (para detectar viradas de rank).
  const prevCard = state.cards.find((c) => c.id === id);
  const wasEnemyBefore = prevCard ? isEnemy(prevCard) && !isDefeated(prevCard) : false;
  const wasBelowEnemyBefore = prevCard ? (prevCard.lapses ?? 0) < ENEMY_THRESHOLD : false;

  state = {
    ...state,
    cards: state.cards.map((c) => {
      if (c.id !== id) return c;
      let { ease, interval, reps } = c;
      const lapses = c.lapses ?? 0;
      const successes = c.successes ?? 0;

      if (grade === "again") {
        reps = 0;
        interval = 0;
        ease = Math.max(1.3, ease - 0.2);
        if (forgive) return { ...c, reps: 0, interval: 0, dueAt: now + minuteMs };
        return { ...c, ease, interval, reps, dueAt: now + minuteMs, lapses: lapses + 1, successes };
      }

      const q = grade === "hard" ? 3 : grade === "good" ? 4 : 5;
      ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      reps += 1;

      // Passos curtos em minutos (hard / good / easy)
      if (reps === 1) interval = grade === "hard" ? 1 : grade === "good" ? 2 : 4;
      else if (reps === 2) interval = grade === "hard" ? 2 : grade === "good" ? 4 : 7;
      else {
        const factor = grade === "hard" ? 1.15 : grade === "good" ? 1.35 : 1.6;
        interval = Math.round(Math.max(interval, 1) * factor);
      }
      interval = Math.min(interval, MAX_MINUTES);

      return { ...c, ease, interval, reps, dueAt: now + interval * minuteMs, lapses, successes: successes + 1 };
    }),
  };

  // --- Rank / LP ------------------------------------------------------
  const isCorrect = grade !== "again";
  if (forgive) {
    // Segunda Chance: sem perda de LP.
  } else if (grade === "again") {
    awardLp(LP.reviewWrong, "review.wrong");
  } else {
    const delta = grade === "easy" ? LP.reviewEasy : grade === "good" ? LP.reviewGood : LP.reviewHard;
    awardLp(delta, `review.${grade}`);
  }
  // Desafios diários: contabiliza revisão e acerto.
  trackReview(isCorrect);
  // Jornada Compartilhada: progresso do casal (soma dos dois perfis).

  // Detecta viradas de rank sobre a carta:
  const nextCard = state.cards.find((c) => c.id === id);
  if (nextCard) {
    // Inimigo derrotado (era inimigo ativo, agora defeated).
    if (wasEnemyBefore && isDefeated(nextCard)) {
      awardLp(LP.enemyDefeated, "enemy.defeated");
      trackEnemyDefeated();
    }
    // Virou inimigo agora (era não-inimigo, passou o threshold de lapses).
    if (wasBelowEnemyBefore && isEnemy(nextCard) && !isDefeated(nextCard)) {
      awardLp(LP.enemyEvolved, "enemy.evolved");
    }
  }

  // Track cards revisadas hoje for the Home hero ring.
  refreshHomeDay();
  const wasFirstToday = (home.reviewed ?? 0) === 0;
  home = { ...home, reviewed: (home.reviewed ?? 0) + 1 };
  if (wasFirstToday) {
    const prev = home.streak;
    const prevCurrent = prev?.current ?? 0;
    const nextStreak = bumpStreak(prev, todayKey());
    home = { ...home, streak: nextStreak };
    // Bônus diário de streak.
    if (nextStreak.current > 0) {
      awardLp(LP.streakDay(nextStreak.current), "streak.day");
    }
    // Ganhou dia — celebra visualmente.
    if (nextStreak.current > prevCurrent) {
      emitStreakChange({ kind: "gained", current: nextStreak.current, at: Date.now() });
    }
    // Marco atingido? Recompensa em LP + evento de celebração.
    maybeRewardMilestone(prevCurrent, nextStreak.current);
  }
  emitHome();
  emit();
  scheduleSave();
}

// --- Streak -----------------------------------------------------------
function dayKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function parseDayKey(k: string): Date {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function yesterdayKey(today: string): string {
  const dt = parseDayKey(today);
  dt.setDate(dt.getDate() - 1);
  return dayKeyFromDate(dt);
}
function daysBetween(a: string, b: string): number {
  const da = parseDayKey(a).getTime();
  const db = parseDayKey(b).getTime();
  return Math.round((db - da) / 86_400_000);
}

/** Mantém até ~400 dias de frequência para alimentar o calendário anual e a evolução mensal. */
function pruneHistory(history: Record<string, StreakDayStatus> | undefined): Record<string, StreakDayStatus> {
  const out: Record<string, StreakDayStatus> = {};
  if (!history) return out;
  const today = todayKey();
  const cutoff = parseDayKey(today).getTime() - 400 * 86_400_000;
  for (const [k, v] of Object.entries(history)) {
    if (parseDayKey(k).getTime() >= cutoff) out[k] = v;
  }
  return out;
}

function bumpStreak(prev: Streak | undefined, today: string): Streak {
  const yday = yesterdayKey(today);
  const history = pruneHistory(prev?.history);
  history[today] = "done";
  if (!prev || !prev.lastDay) {
    return {
      current: 1,
      longest: Math.max(1, prev?.longest ?? 0),
      lastDay: today,
      startedOn: today,
      milestonesReached: prev?.milestonesReached ?? [],
      history,
    };
  }
  if (prev.lastDay === today) return prev; // already counted today
  // lastDay "no futuro" = data gravada em UTC (servidor) à frente do fuso
  // local. Conta como hoje, sem zerar a sequência.
  if (daysBetween(prev.lastDay, today) < 0) return { ...prev, lastDay: today, history };

  const continued = prev.lastDay === yday;
  const nextCurrent = continued ? prev.current + 1 : 1;

  return {
    current: nextCurrent,
    longest: Math.max(prev.longest ?? 0, nextCurrent),
    lastDay: today,
    startedOn: continued ? prev.startedOn ?? today : today,
    milestonesReached: prev.milestonesReached ?? [],
    history,
  };
}

/** Recompensa em LP ao cruzar um marco (uma única vez por marco). */
function maybeRewardMilestone(prevCurrent: number, nextCurrent: number) {
  const stored = home.streak;
  if (!stored) return;
  const reached = new Set(stored.milestonesReached ?? []);
  const newlyReached: number[] = [];
  for (const m of STREAK_MILESTONES) {
    if (nextCurrent >= m && prevCurrent < m && !reached.has(m)) {
      newlyReached.push(m);
      reached.add(m);
    }
  }
  if (newlyReached.length === 0) return;
  // Recompensa pelo maior marco cruzado neste bump.
  const top = newlyReached[newlyReached.length - 1];
  const bonus = LP.streakMilestone(top);
  if (bonus > 0) awardLp(bonus, `streak.milestone:${top}`);
  home = {
    ...home,
    streak: { ...stored, milestonesReached: Array.from(reached).sort((a, b) => a - b) },
  };
  // Notifica a UI para tocar a celebração.
  emitStreakMilestone({ days: top, lpGained: bonus, at: Date.now() });
}

/** Hoje e ontem no fuso deste aparelho (mesmo formato do lastDay). */
export function localDayKeys(): { today: string; yesterday: string } {
  const today = todayKey();
  return { today, yesterday: yesterdayKey(today) };
}

/**
 * Aplica no app (memória + cache local) um streak que o Admin acabou de
 * gravar no banco. Sem isso, o cache antigo continuava em memória/no
 * localStorage e o próximo save do app devolvia o streak velho ao banco.
 * Não salva no cloud: o servidor já gravou.
 */
export function adminApplyStreakLocal(profileId: string, streak: Streak) {
  if (!isBrowser()) return;
  const apply = (h: HomeSessions): HomeSessions => ({
    ...h,
    streak,
    punishments: {
      ...(h.punishments ?? {}),
      streakBrokenAppliedFor: h.streak?.lastDay || h.punishments?.streakBrokenAppliedFor,
    },
  });
  if (activeProfile === profileId) {
    home = apply(home);
    saveCache(profileId, state, home);
    emitHome();
    return;
  }
  // Outro perfil neste aparelho: só corrige o cache dele.
  const raw = localStorage.getItem(cacheKey(profileId));
  if (!raw) return;
  const cached = loadCache(profileId);
  saveCache(profileId, cached.state, apply(cached.home));
}

/** Returns the effective streak, resetting to 0 if user missed ≥2 days. */
let streakSnapshot: Streak = { current: 0, longest: 0, lastDay: "" };
let streakSnapshotKey = "";
function computeStreak(): Streak {
  refreshHomeDay();
  const s = home.streak;
  const today = todayKey();
  if (!s || !s.lastDay) {
    return { current: 0, longest: s?.longest ?? 0, lastDay: "" };
  }
  if (s.lastDay === today || s.lastDay === yesterdayKey(today)) return s;
  // lastDay à frente de hoje (gravado em UTC por outro fuso): ainda ativo.
  if (daysBetween(s.lastDay, today) < 0) return s;
  // Streak quebrado.
  return {
    current: 0,
    longest: s.longest ?? s.current ?? 0,
    lastDay: s.lastDay,
    milestonesReached: s.milestonesReached ?? [],
    history: pruneHistory(s.history),
  };
}
export function getStreak(): Streak {
  // Punição por streak quebrado — aplicada uma vez por lastDay perdido
  // (ou evitada pelo Escudo de Streak, que ajusta o lastDay).
  maybePenalizeBrokenStreak(computeStreak());
  const s = computeStreak();
  const key = `${s.current}|${s.longest}|${s.lastDay}|${s.startedOn ?? ""}|${(s.milestonesReached ?? []).join(",")}|${Object.keys(s.history ?? {}).length}`;
  if (key !== streakSnapshotKey) {
    streakSnapshotKey = key;
    streakSnapshot = s;
  }
  return streakSnapshot;
}

function maybePenalizeBrokenStreak(effective: Streak) {
  // Antes do primeiro pull, `home` vem do cache local, que pode estar
  // defasado (ex.: streak recém-ajustado no Admin ou em outro aparelho).
  // Punir/salvar com ele zeraria a sequência verdadeira no banco.
  if (!hydrated) return;
  const stored = home.streak;
  if (!stored || !stored.lastDay) return;
  // Só penalizamos quando o streak efetivo caiu a 0 e o storage guarda um streak anterior > 0.
  const prevCurrent = stored.current ?? 0;
  if (effective.current !== 0 || prevCurrent <= 0) return;
  const marker = home.punishments?.streakBrokenAppliedFor;
  if (marker === stored.lastDay) return;

  // Escudo de Streak: espera a carteira deste perfil para saber se há cargas.
  const wallet = getWallet();
  if (!wallet.loaded || wallet.profileId !== activeProfile) return;
  const today = todayKey();
  const missed = missedDays(stored.lastDay, today, daysBetween);
  const shields = wallet.powerups.streak_shield ?? 0;
  if (missed > 0 && shields >= missed) {
    home = { ...home, streak: { ...stored, lastDay: yesterdayKey(today) } };
    void consumePowerupCharges("streak_shield", missed);
    emitHome();
    scheduleSave();
    if (isBrowser()) {
      toast.success(`Escudo de Streak usado — sua sequência de ${prevCurrent} dias está salva!`, {
        description:
          missed === 1
            ? "Você ficou 1 dia sem estudar e o escudo protegeu."
            : `Você ficou ${missed} dias sem estudar e ${missed} escudos protegeram.`,
        duration: 7000,
      });
    }
    return;
  }
  const delta = LP.streakBrokenFor(prevCurrent);
  if (delta < 0) {
    awardLp(delta, "streak.broken");
  }
  home = {
    ...home,
    streak: { ...stored, current: 0 },
    punishments: { ...(home.punishments ?? {}), streakBrokenAppliedFor: stored.lastDay },
  };
  emitStreakChange({ kind: "lost", previous: prevCurrent, at: Date.now() });
  emitHome();
  scheduleSave();
}

/** Executa checagens diárias de punição (inimigos ignorados, decaimento por inatividade). */
function runDailyPunishments() {
  if (!isBrowser() || !activeProfile) return;
  // Só depois do primeiro pull do servidor (ver maybePenalizeBrokenStreak).
  if (!hydrated) return;
  const today = todayKey();
  const punishments: PunishmentsState = { ...(home.punishments ?? {}) };
  let changed = false;

  // 1) Streak quebrado — cobre o caso de ainda não termos chamado getStreak.
  maybePenalizeBrokenStreak(computeStreak());

  // Portal Temporal: precisa da carteira deste perfil para saber se o tempo
  // está congelado. Enquanto congelado, os dias passam sem punição.
  const wallet = getWallet();
  if (!wallet.loaded || wallet.profileId !== activeProfile) return;
  const freezeUntil = wallet.boosts.time_freeze_until ?? 0;
  const frozen = freezeUntil > Date.now();

  // 2) Inimigos ignorados: cartas inimigas com vencimento > 24h atrás.
  if (punishments.enemyPenaltyDay !== today && frozen) {
    punishments.enemyPenaltyDay = today;
    changed = true;
  } else if (punishments.enemyPenaltyDay !== today) {
    const dayMs = 86_400_000;
    const cutoff = Date.now() - dayMs;
    const overdueEnemies = state.cards.filter(
      (c) => isEnemy(c) && !isDefeated(c) && !isLearned(c) && c.dueAt < cutoff,
    ).length;
    if (overdueEnemies > 0) {
      const raw = overdueEnemies * LP.enemyIgnoredPerDay; // negativo
      const capped = Math.max(LP.enemyIgnoredCapDaily, raw);
      awardLp(capped, `punish.enemies_ignored:${overdueEnemies}`);
      punishments.enemyPenaltyDay = today;
      changed = true;
    } else {
      punishments.enemyPenaltyDay = today;
      changed = true;
    }
  }

  // 3) Decaimento por inatividade (a partir de Ouro): mais de 3 dias sem revisar.
  const rank = getRank();
  if (isDecayEligible(rank.tier) && punishments.decayLastDay !== today) {
    const lastDay = home.streak?.lastDay;
    if (lastDay && !frozen) {
      const [ly, lm, ld] = lastDay.split("-").map(Number);
      // Os dias congelados pelo Portal Temporal não contam como inatividade.
      const last = Math.max(new Date(ly, lm - 1, ld).getTime(), freezeUntil);
      const now = Date.now();
      const daysIdle = Math.floor((now - last) / 86_400_000);
      const extra = daysIdle - 3;
      if (extra > 0) {
        const raw = extra * LP.decayPerDay; // negativo
        const capped = Math.max(LP.decayCapDaily, raw);
        awardLp(capped, `punish.decay:${daysIdle}d`);
      }
    }
    punishments.decayLastDay = today;
    changed = true;
  }

  if (changed) {
    home = { ...home, punishments };
    emitHome();
    scheduleSave();
  }
}
const EMPTY_STREAK: Streak = { current: 0, longest: 0, lastDay: "" };
export function useStreak(): Streak {
  return useSyncExternalStore(
    (l) => {
      homeListeners.add(l);
      return () => homeListeners.delete(l);
    },
    () => getStreak(),
    () => EMPTY_STREAK,
  );
}


export function getDueCards(deckId?: string, at: number = Date.now()): Card[] {
  return state.cards.filter((c) => isDueForReview(c, at) && (deckId ? c.deckId === deckId : true));
}

export function getEnemyCards(deckId?: string): Card[] {
  return state.cards.filter(
    (c) => isEnemy(c) && !isLearned(c) && (deckId ? c.deckId === deckId : true),
  );
}

/** Cartas inimigas ainda não derrotadas (alvo da Purga Inimiga). */
export function getActiveEnemies(): Card[] {
  return state.cards.filter((c) => isEnemy(c) && !isDefeated(c) && !isLearned(c));
}

/** Purga Inimiga: a carta volta a ser comum (zera erros e acertos). */
export function purgeEnemy(id: string): boolean {
  const card = state.cards.find((c) => c.id === id);
  if (!card || !isEnemy(card) || isDefeated(card)) return false;
  state = {
    ...state,
    cards: state.cards.map((c) => (c.id === id ? { ...c, lapses: 0, successes: 0 } : c)),
  };
  emit();
  scheduleSave();
  return true;
}

export function cardsForDeck(deckId: string): Card[] {
  return state.cards.filter((c) => c.deckId === deckId);
}

// --- Home stats (sem limite diário) ----------------------------------
// Mantemos o contador só para estatística; sessões são ilimitadas agora.
export const HOME_DAILY_LIMIT = Infinity;

function refreshHomeDay() {
  const today = todayKey();
  if (home.day !== today) {
    // BUGFIX: virava o dia e sobrescrevia `home` inteiro, apagando `streak`
    // e `punishments`. Agora só zeramos os contadores diários e preservamos
    // o restante do estado (streak, milestones, punishments).
    home = {
      ...home,
      day: today,
      count: 0,
      reviewed: 0,
    };
    scheduleSave();
    emitHome();
  }
}

export function getHomeSessionsToday(): number {
  refreshHomeDay();
  return home.count;
}

export function getCardsReviewedToday(): number {
  refreshHomeDay();
  return home.reviewed ?? 0;
}

export function canStartHomeSession(): boolean {
  return true;
}

export function registerHomeSession() {
  refreshHomeDay();
  home = { ...home, day: todayKey(), count: home.count + 1 };
  emitHome();
  scheduleSave();
}


export function useHomeSessionsToday(): number {
  return useSyncExternalStore(
    (l) => {
      homeListeners.add(l);
      return () => homeListeners.delete(l);
    },
    () => getHomeSessionsToday(),
    () => 0,
  );
}

export function useCardsReviewedToday(): number {
  return useSyncExternalStore(
    (l) => {
      homeListeners.add(l);
      return () => homeListeners.delete(l);
    },
    () => getCardsReviewedToday(),
    () => 0,
  );
}

// --- Admin helpers ----------------------------------------------------
export type ProfileSessionInfo = {
  profileId: string;
  day: string;
  count: number;
  reviewed: number;
};

export async function fetchAllProfileSessions(): Promise<ProfileSessionInfo[]> {
  const { data, error } = await supabase
    .from("profile_data")
    .select("profile_id, home_sessions");
  if (error) {
    console.error("[airi] fetchAllProfileSessions failed", error);
    return [];
  }
  return (data ?? []).map((row) => {
    const hs = (row.home_sessions ?? {}) as HomeSessions;
    return {
      profileId: row.profile_id as string,
      day: hs.day ?? "",
      count: hs.count ?? 0,
      reviewed: hs.reviewed ?? 0,
    };
  });
}

export async function resetHomeSessionsForProfile(profileId: string): Promise<void> {
  const fresh: HomeSessions = { day: todayKey(), count: 0, reviewed: 0 };
  const { error } = await supabase
    .from("profile_data")
    .update({ home_sessions: fresh as never, updated_at: new Date().toISOString() })
    .eq("profile_id", profileId);
  if (error) {
    console.error("[airi] resetHomeSessionsForProfile failed", error);
    throw error;
  }
  // If it's the active profile, refresh local state immediately.
  if (activeProfile === profileId) {
    home = fresh;
    saveCache(profileId, state, home);
    emitHome();
  }
}

// --- Meta store (sincroniza dados leves por perfil no cloud) ---------
// Ex.: missões de inimigas, combo, flags de onboarding. Guardado dentro
// de state.meta e persistido junto com decks/cartas em profile_data.data.
/** Os dados do perfil já chegaram da nuvem? (antes disso, gravar no meta apagaria o que está salvo) */
export function isStoreHydrated(): boolean {
  return hydrated;
}
export function getMeta<T>(key: string): T | undefined {
  return state.meta?.[key] as T | undefined;
}
export function setMeta<T>(key: string, value: T) {
  const meta = { ...(state.meta ?? {}), [key]: value };
  state = { ...state, meta };
  emit();
  scheduleSave();
}
export function useMeta<T>(key: string): T | undefined {
  return useStore((s) => s.meta?.[key] as T | undefined);
}



// Quando a carteira carrega (ou muda), confere de novo o streak: o Escudo
// só pode ser avaliado com as cargas do perfil em mãos.
if (typeof window !== "undefined") {
  subscribeWallet(() => {
    if (!hydrated || !activeProfile) return;
    const w = getWallet();
    if (!w.loaded || w.profileId !== activeProfile) return;
    runDailyPunishments();
  });
}
