// Notificações automáticas: catálogo + liga/desliga (tabela notification_automations).
// Sem a migração, tudo segue ligado e o comportamento é o de antes.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export type AutomationKey = "duel_reminder" | "duel_ended" | "poke_push" | "player_gift_push";

export type AutomationDef = {
  key: AutomationKey;
  emoji: string;
  title: string;
  when: string;
  channel: "app" | "push";
  audience: string;
  example: string;
};

export const AUTOMATIONS: AutomationDef[] = [
  {
    key: "duel_reminder",
    emoji: "⚔️",
    title: "Lembrete de duelo",
    when: "Faltam menos de 24h e alguém ainda não jogou o duelo da semana (uma vez por duelo).",
    channel: "app",
    audience: "Todos, dentro do app",
    example: "⚔️ Duelo termina em 12h",
  },
  {
    key: "duel_ended",
    emoji: "🏆",
    title: "Duelo encerrado",
    when: "O prazo do duelo acabou: vitória por WO ou duelo expirado.",
    channel: "app",
    audience: "Todos, dentro do app",
    example: "🏆 Duelo encerrado por WO",
  },
  {
    key: "poke_push",
    emoji: "👆",
    title: "Cutucão",
    when: "Alguém manda um cutucão para outra pessoa.",
    channel: "push",
    audience: "Quem foi cutucado, no celular",
    example: "Guilherme te cutucou! 👆",
  },
  {
    key: "player_gift_push",
    emoji: "🎁",
    title: "Presente entre jogadores",
    when: "Um jogador compra um presente na loja para outro.",
    channel: "push",
    audience: "Quem recebeu, no celular",
    example: "Vitor te deu um presente! 🎁",
  },
];

type Row = { key: string; enabled: boolean; updated_at: string };
type Snapshot = { rows: Map<string, Row>; missing: boolean; loaded: boolean };

let snapshot: Snapshot = { rows: new Map(), missing: false, loaded: false };
const SERVER: Snapshot = { rows: new Map(), missing: false, loaded: false };
const listeners = new Set<() => void>();
let channel: ReturnType<typeof supabase.channel> | null = null;
let subscribers = 0;

function emit(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((l) => l());
}

const sb = supabase as any;

function isMissingTable(error: { code?: string; message?: string } | null) {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /notification_automations/.test(error.message ?? ""));
}

async function load() {
  const { data, error } = await sb.from("notification_automations").select("key, enabled, updated_at");
  if (error) {
    emit({ missing: isMissingTable(error), loaded: true });
    return;
  }
  emit({ rows: new Map((data as Row[]).map((r) => [r.key, r])), missing: false, loaded: true });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  subscribers++;
  if (subscribers === 1 && typeof window !== "undefined") {
    void load();
    channel = supabase
      .channel("notification-automations")
      .on("postgres_changes", { event: "*", schema: "public", table: "notification_automations" }, () => void load())
      .subscribe();
  }
  return () => {
    listeners.delete(cb);
    subscribers--;
    if (subscribers === 0 && channel) {
      void supabase.removeChannel(channel);
      channel = null;
    }
  };
}

export function useAutomations() {
  return useSyncExternalStore(subscribe, () => snapshot, () => SERVER);
}

export function automationEnabled(s: Snapshot, key: AutomationKey) {
  return s.rows.get(key)?.enabled ?? true;
}

/** Só admin (RLS). */
export async function setAutomation(key: AutomationKey, enabled: boolean) {
  const prev = snapshot.rows.get(key);
  const optimistic = new Map(snapshot.rows);
  optimistic.set(key, { key, enabled, updated_at: new Date().toISOString() });
  emit({ rows: optimistic });
  const { error } = await sb
    .from("notification_automations")
    .upsert({ key, enabled, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) {
    const rollback = new Map(snapshot.rows);
    if (prev) rollback.set(key, prev);
    else rollback.delete(key);
    emit({ rows: rollback });
    throw new Error(isMissingTable(error) ? "Aplique a migração notification_automations no Lovable." : error.message);
  }
}
