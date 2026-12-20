// Preferências do usuário (tela de Configurações), salvas na conta.
//
// - Cada perfil tem uma linha em `user_prefs` (sincroniza entre aparelhos).
// - Uma cópia fica no localStorage para abrir instantâneo e funcionar offline.
// - As preferências dos outros perfis também ficam em cache, porque o app
//   precisa delas (ex.: se a pessoa aceita cutucadas ou esconde o "online").
// - Sem a tabela (migração ainda não aplicada) tudo continua funcionando,
//   só que salvo apenas neste aparelho.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentProfile, subscribeProfile } from "@/lib/profile";

export type NotificationPrefs = {
  sound: boolean;
  vibration: boolean;
  essentialOnly: boolean;
  quietHoursEnabled: boolean;
  quietStart: string; // "HH:MM"
  quietEnd: string; // "HH:MM"
};

export type StudyPrefs = {
  /** Revisões por dia que contam como "meta do dia" (a sequência continua pedindo 1). */
  dailyGoal: number;
  /** Máximo de cartas por sessão de revisão (0 = todas as pendentes). */
  sessionSize: number;
  /** Voz em inglês escolhida (voiceURI do navegador) ou null = automática. */
  voiceURI: string | null;
  /** Velocidade da fala: 0.7 a 1.3. */
  speechRate: number;
};

export type AlertPrefs = {
  poke: boolean;
  studyCall: boolean;
  gifts: boolean;
  duels: boolean;
  /** Ver os emotes que o adversário manda no duelo. */
  duelEmotes: boolean;
};

export type PrivacyPrefs = {
  showOnline: boolean;
  acceptPokes: boolean;
  acceptStudyCalls: boolean;
  showInFeed: boolean;
};

export type UserPrefs = {
  notifications: NotificationPrefs;
  study: StudyPrefs;
  alerts: AlertPrefs;
  privacy: PrivacyPrefs;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  sound: true,
  vibration: true,
  essentialOnly: false,
  quietHoursEnabled: false,
  quietStart: "22:00",
  quietEnd: "07:00",
};

export const DEFAULT_USER_PREFS: UserPrefs = {
  notifications: DEFAULT_NOTIFICATION_PREFS,
  study: { dailyGoal: 20, sessionSize: 0, voiceURI: null, speechRate: 1 },
  alerts: { poke: true, studyCall: true, gifts: true, duels: true, duelEmotes: true },
  privacy: { showOnline: true, acceptPokes: true, acceptStudyCalls: true, showInFeed: true },
};

export type PrefsPatch = { [K in keyof UserPrefs]?: Partial<UserPrefs[K]> };
export type SyncState = "local" | "syncing" | "synced" | "offline";

function isBrowser() {
  return typeof window !== "undefined";
}

/** Junta o que veio salvo com os padrões (campos novos ganham o valor padrão). */
export function normalizePrefs(raw: unknown): UserPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof UserPrefs, unknown>>;
  const part = <T extends object>(base: T, v: unknown): T =>
    ({ ...base, ...(v && typeof v === "object" ? (v as Partial<T>) : {}) }) as T;
  const out: UserPrefs = {
    notifications: part(DEFAULT_USER_PREFS.notifications, r.notifications),
    study: part(DEFAULT_USER_PREFS.study, r.study),
    alerts: part(DEFAULT_USER_PREFS.alerts, r.alerts),
    privacy: part(DEFAULT_USER_PREFS.privacy, r.privacy),
  };
  out.study.dailyGoal = clampInt(out.study.dailyGoal, 1, 500, 20);
  out.study.sessionSize = clampInt(out.study.sessionSize, 0, 500, 0);
  out.study.speechRate = Math.min(1.3, Math.max(0.7, Number(out.study.speechRate) || 1));
  return out;
}

function clampInt(v: unknown, min: number, max: number, fallback: number) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/* ----------------------------- cache local ----------------------------- */

type Stored = { prefs: UserPrefs; updatedAt: number };

function localKey(profileId: string) {
  return `airi.userprefs.${profileId}.v1`;
}
/** Chave antiga (só notificações, por aparelho) — migrada no primeiro uso. */
function legacyNotifKey(profileId: string) {
  return `airi.notifprefs.${profileId}.v1`;
}

function readLocal(profileId: string): Stored | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(localKey(profileId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Stored>;
      return { prefs: normalizePrefs(parsed.prefs), updatedAt: Number(parsed.updatedAt) || 0 };
    }
    const legacy = localStorage.getItem(legacyNotifKey(profileId));
    if (legacy) {
      // updatedAt 1: preferência antiga só vence se não houver nada na conta.
      return { prefs: normalizePrefs({ notifications: JSON.parse(legacy) }), updatedAt: 1 };
    }
  } catch {
    /* cache corrompido: usa os padrões */
  }
  return null;
}

function writeLocal(profileId: string, s: Stored) {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(localKey(profileId), JSON.stringify(s));
  } catch {
    /* sem espaço: segue só em memória */
  }
}

/* ------------------------------- estado -------------------------------- */

let byProfile: Record<string, Stored> = {};
let currentId: string | null = null;
let mine: UserPrefs = DEFAULT_USER_PREFS;
let syncState: SyncState = "local";
let remoteMissing = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

let snapshot: { mine: UserPrefs; byProfile: Record<string, Stored>; syncState: SyncState } = { mine, byProfile, syncState };
function refreshSnapshot() {
  mine = currentId ? (byProfile[currentId]?.prefs ?? DEFAULT_USER_PREFS) : DEFAULT_USER_PREFS;
  snapshot = { mine, byProfile, syncState };
}

function loadCurrent() {
  const p = getCurrentProfile();
  currentId = p?.id ?? null;
  if (currentId && !byProfile[currentId]) {
    const local = readLocal(currentId);
    if (local) byProfile = { ...byProfile, [currentId]: local };
  }
  refreshSnapshot();
  emit();
}

function isMissingTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /user_prefs/.test(error.message ?? "");
}

async function fetchRemote() {
  const { data, error } = await (supabase as any).from("user_prefs").select("profile_id, prefs, updated_at");
  if (error) {
    remoteMissing = isMissingTable(error);
    syncState = remoteMissing ? "local" : "offline";
    refreshSnapshot();
    emit();
    return;
  }
  remoteMissing = false;
  const next: Record<string, Stored> = { ...byProfile };
  let pushMine = false;
  const seen = new Set<string>();
  for (const row of (data ?? []) as Array<{ profile_id: string; prefs: unknown; updated_at: string }>) {
    seen.add(row.profile_id);
    const remote: Stored = { prefs: normalizePrefs(row.prefs), updatedAt: new Date(row.updated_at).getTime() };
    const local = next[row.profile_id];
    if (row.profile_id === currentId && local && local.updatedAt > remote.updatedAt) {
      pushMine = true; // mudou aqui sem internet: a versão deste aparelho vence
      continue;
    }
    next[row.profile_id] = remote;
    if (row.profile_id === currentId) writeLocal(row.profile_id, remote);
  }
  // Primeira vez com a tabela: sobe o que já estava salvo neste aparelho.
  if (currentId && !seen.has(currentId) && next[currentId]) pushMine = true;
  byProfile = next;
  syncState = "synced";
  refreshSnapshot();
  emit();
  if (pushMine) schedulePush(0);
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePush(delay = 600) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void pushMine(), delay);
}

async function pushMine() {
  const id = currentId;
  if (!id || remoteMissing) return;
  const stored = byProfile[id];
  if (!stored) return;
  syncState = "syncing";
  refreshSnapshot();
  emit();
  const { error } = await (supabase as any)
    .from("user_prefs")
    .upsert(
      { profile_id: id, prefs: stored.prefs, updated_at: new Date(stored.updatedAt).toISOString() },
      { onConflict: "profile_id" },
    );
  if (error) {
    remoteMissing = isMissingTable(error);
    syncState = remoteMissing ? "local" : "offline";
    if (!remoteMissing) console.warn("user_prefs", error);
  } else {
    syncState = "synced";
  }
  refreshSnapshot();
  emit();
}

let started = false;
function start() {
  if (started || !isBrowser()) return;
  started = true;
  loadCurrent();
  void fetchRemote();
  subscribeProfile(() => {
    const prev = currentId;
    loadCurrent();
    if (currentId !== prev) void fetchRemote();
  });
  // Nome único: no recarregamento do dev o canal antigo ainda pode existir.
  supabase
    .channel(`user-prefs-${Math.random().toString(36).slice(2, 8)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "user_prefs" }, () => {
      void fetchRemote();
    })
    .subscribe();
  window.addEventListener("online", () => void fetchRemote());
}
if (isBrowser()) start();

/* -------------------------------- API ---------------------------------- */

/** Minhas preferências (perfil atual). */
export function getUserPrefs(): UserPrefs {
  return mine;
}

/** Preferências de outro perfil (padrões se ainda não carregou). */
export function getPrefsOf(profileId: string | null | undefined): UserPrefs {
  if (!profileId) return DEFAULT_USER_PREFS;
  return byProfile[profileId]?.prefs ?? DEFAULT_USER_PREFS;
}

export function setUserPrefs(patch: PrefsPatch) {
  const id = currentId ?? getCurrentProfile()?.id ?? null;
  if (!id) return;
  currentId = id;
  const base = byProfile[id]?.prefs ?? DEFAULT_USER_PREFS;
  const next = normalizePrefs({
    notifications: { ...base.notifications, ...patch.notifications },
    study: { ...base.study, ...patch.study },
    alerts: { ...base.alerts, ...patch.alerts },
    privacy: { ...base.privacy, ...patch.privacy },
  });
  const stored: Stored = { prefs: next, updatedAt: Date.now() };
  byProfile = { ...byProfile, [id]: stored };
  writeLocal(id, stored);
  refreshSnapshot();
  emit();
  schedulePush();
}

/** Volta tudo ao padrão (uma seção ou todas). */
export function resetUserPrefs(section?: keyof UserPrefs) {
  if (section) setUserPrefs({ [section]: DEFAULT_USER_PREFS[section] } as PrefsPatch);
  else setUserPrefs(DEFAULT_USER_PREFS);
}

function subscribe(cb: () => void) {
  start();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useUserPrefs(): UserPrefs {
  return useSyncExternalStore(
    subscribe,
    () => snapshot.mine,
    () => DEFAULT_USER_PREFS,
  );
}

export function usePrefsOf(profileId: string | null | undefined): UserPrefs {
  const all = useSyncExternalStore(
    subscribe,
    () => snapshot.byProfile,
    () => ({}) as Record<string, Stored>,
  );
  return (profileId && all[profileId]?.prefs) || DEFAULT_USER_PREFS;
}

export function usePrefsSyncState(): SyncState {
  return useSyncExternalStore(
    subscribe,
    () => snapshot.syncState,
    () => "local" as SyncState,
  );
}

/** Chamado pelo módulo de notificações (mantém a API antiga funcionando). */
export function subscribeUserPrefs(cb: () => void) {
  return subscribe(cb);
}
