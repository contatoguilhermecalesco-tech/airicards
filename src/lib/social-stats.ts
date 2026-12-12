// Cross-profile stats — lê profile_data dos dois perfis para comparações lado a lado.
// Reaproveita realtime existente (canal separado, não interfere nas outras stores).
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES } from "@/lib/profile";
import type { Card, Streak } from "@/lib/flashcards-store";

export type ProfileStats = {
  profileId: string;
  streak: Streak | null;
  cards: Card[];
  decksCount: number;
  /** Última atividade do perfil (heartbeat de presença). */
  updatedAt: string | null;
  /** Dia (chave sem zero à esquerda) e revisões do dia em home_sessions. */
  homeDay: string | null;
  reviewedOnHomeDay: number;
};

type Store = Record<string, ProfileStats>;

let store: Store = {};
const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((l) => l());
}

let started = false;
let channel: ReturnType<typeof supabase.channel> | null = null;

async function fetchAll() {
  const ids = PROFILES.map((p) => p.id);
  const { data, error } = await supabase
    .from("profile_data")
    .select("profile_id, data, home_sessions, updated_at")
    .in("profile_id", ids);
  if (error || !data) return;
  const next: Store = {};
  for (const row of data as Array<{
    profile_id: string;
    data: unknown;
    home_sessions: unknown;
    updated_at?: string | null;
  }>) {
    const d =
      (row.data as { decks?: unknown[]; cards?: Card[] } | null) ?? {
        decks: [],
        cards: [],
      };
    const hs =
      (row.home_sessions as { streak?: Streak; day?: string; reviewed?: number } | null) ?? {};
    next[row.profile_id] = {
      profileId: row.profile_id,
      streak: hs.streak ?? null,
      cards: (d.cards ?? []) as Card[],
      decksCount: (d.decks ?? []).length,
      updatedAt: row.updated_at ?? null,
      homeDay: hs.day ?? null,
      reviewedOnHomeDay: Number(hs.reviewed ?? 0) || 0,
    };
  }
  store = next;
  emit();
}

export function startSocialStatsSync() {
  if (started) return;
  started = true;
  void fetchAll();
  channel = supabase
    .channel("social-stats")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "profile_data" },
      () => {
        void fetchAll();
      },
    )
    .subscribe();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useProfileStats(profileId: string | undefined): ProfileStats | null {
  const snap = useSyncExternalStore(
    subscribe,
    () => store,
    () => store,
  );
  return profileId ? (snap[profileId] ?? null) : null;
}

export type DerivedStats = {
  streakCurrent: number;
  streakLongest: number;
  totalCards: number;
  mastered: number;
  learning: number;
  enemies: number;
  masteryPct: number;
  decksCount: number;
  weakByCategory: { word: number; sentence: number; expression: number };
};

/** Um cartão é "dominado" quando tem ≥3 acertos e menos de 3 lapsos. */
export function deriveStats(s: ProfileStats | null): DerivedStats {
  const cards = s?.cards ?? [];
  let mastered = 0;
  let enemies = 0;
  let learning = 0;
  const weak = { word: 0, sentence: 0, expression: 0 };
  for (const c of cards) {
    const lapses = c.lapses ?? 0;
    const successes = c.successes ?? 0;
    if (lapses >= 3) {
      enemies++;
      const m = (c.mode ?? "sentence") as keyof typeof weak;
      weak[m] = (weak[m] ?? 0) + 1;
    } else if (successes >= 3) {
      mastered++;
    } else {
      learning++;
    }
  }
  const total = cards.length;
  return {
    streakCurrent: s?.streak?.current ?? 0,
    streakLongest: s?.streak?.longest ?? 0,
    totalCards: total,
    mastered,
    learning,
    enemies,
    masteryPct: total ? Math.round((mastered / total) * 100) : 0,
    decksCount: s?.decksCount ?? 0,
    weakByCategory: weak,
  };
}

// ---------------------------------------------------------------- turma

function paddedKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function plainKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** O perfil estudou (revisou ao menos 1 carta) no dia informado. */
export function studiedOn(s: ProfileStats | null, day: Date): boolean {
  if (!s) return false;
  const plain = plainKey(day);
  const history = s.streak?.history ?? {};
  // O histórico grava datas sem zero à esquerda; aceitamos os dois formatos.
  if (history[plain] === "done" || history[paddedKey(day)] === "done") return true;
  if (s.streak?.lastDay === plain) return true;
  return s.homeDay === plain && s.reviewedOnHomeDay > 0;
}

/** Quantas revisões o perfil fez hoje (0 se o registro é de outro dia). */
export function reviewedToday(s: ProfileStats | null): number {
  if (!s) return 0;
  return s.homeDay === plainKey(new Date()) ? s.reviewedOnHomeDay : 0;
}

/**
 * Chama da turma: dias seguidos em que TODOS estudaram.
 * Se hoje ainda falta alguém, conta até ontem e marca `litToday = false`.
 */
export function teamStreak(all: (ProfileStats | null)[]): { days: number; litToday: boolean; doneToday: number } {
  const today = new Date();
  const doneToday = all.filter((s) => studiedOn(s, today)).length;
  const litToday = all.length > 0 && doneToday === all.length;
  let days = 0;
  const cursor = new Date(today);
  if (!litToday) cursor.setDate(cursor.getDate() - 1);
  for (let i = 0; i < 400; i += 1) {
    if (!all.every((s) => studiedOn(s, cursor))) break;
    days += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { days, litToday, doneToday };
}

/** Snapshot de todos os perfis (para a turma). */
export function useAllProfileStats(): Store {
  return useSyncExternalStore(
    subscribe,
    () => store,
    () => store,
  );
}
