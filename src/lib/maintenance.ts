/**
 * Manutenção por área: lista de áreas, rotas e regras de bloqueio.
 * Uma única assinatura em tempo real alimenta a tela de bloqueio e os
 * pontinhos da navegação.
 */
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/lib/profile";

export type MaintenanceRow = {
  area_key: string;
  enabled: boolean;
  message: string;
  expected_return_at: string | null;
  block_admins?: boolean;
  auto_release?: boolean;
};

export type MaintenanceArea = {
  key: string;
  label: string;
  description: string;
  /** Rotas que a área cobre. */
  prefixes: string[];
};

/** "all" = app inteiro (menos o Admin). */
export const APP_WIDE_KEY = "all";

/**
 * Lista única de áreas: o Admin, o servidor e a tela de bloqueio usam esta.
 * Aba nova no app = uma linha aqui (o teste maintenance.test.js cobra).
 */
export const MAINTENANCE_AREAS: MaintenanceArea[] = [
  { key: "pass", label: "Passe da Temporada", description: "Níveis, prêmios, missões semanais e Passe Premium.", prefixes: ["/passe"] },
  { key: "social", label: "Social", description: "Feed, curtidas, comentários e atividades dos amigos.", prefixes: ["/social"] },
  { key: "review", label: "Revisão", description: "Sessões de revisão e repetição de cartas.", prefixes: ["/review"] },
  { key: "library", label: "Biblioteca", description: "Decks, cartas e organização da biblioteca.", prefixes: ["/library", "/deck", "/d", "/b"] },
  { key: "study", label: "Estudo", description: "Trilhas, conteúdos e atividades de estudo.", prefixes: ["/study"] },
  { key: "duels", label: "Duelos", description: "Disputas e partidas entre jogadores.", prefixes: ["/duel"] },
  { key: "challenges", label: "Desafios", description: "Missões diárias e recompensa final.", prefixes: ["/desafios"] },
  { key: "streak", label: "Streak", description: "Central de Streak e chama da sequência.", prefixes: ["/streak"] },
  { key: "exam", label: "Prova", description: "Prova do mês e histórico.", prefixes: ["/exam"] },
  { key: "rank", label: "Rank", description: "Classificação e evolução competitiva.", prefixes: ["/rank"] },
  { key: "achievements", label: "Conquistas", description: "Marcos, medalhas e recompensas.", prefixes: ["/conquistas"] },
  { key: "shop", label: "Loja", description: "Loja, compras e pacotes.", prefixes: ["/shop"] },
  { key: "marketplace", label: "Marketplace", description: "Trocas e vendas entre jogadores.", prefixes: ["/marketplace"] },
  { key: "wallet", label: "Carteira", description: "Saldo de Arlys e movimentações.", prefixes: ["/carteira"] },
  { key: "inventory", label: "Inventário", description: "Itens e personalizações.", prefixes: ["/inventory"] },
  { key: "enemies", label: "Inimigas", description: "Cartas difíceis e arena.", prefixes: ["/enemies"] },
  { key: "forge", label: "Forja", description: "Fragmentos e criação de cosméticos.", prefixes: ["/forja"] },
  { key: "news", label: "Novidades", description: "Novidades e notas de atualização.", prefixes: ["/novidades"] },
  { key: "notifications", label: "Notificações", description: "Central de notificações.", prefixes: ["/notificacoes"] },
  { key: "profile", label: "Perfil", description: "Perfil público e personalização.", prefixes: ["/perfil"] },
  { key: "settings", label: "Configurações", description: "Preferências e configurações da conta.", prefixes: ["/settings"] },
  { key: "about", label: "Sobre o airi", description: "Versão do app e informações.", prefixes: ["/sobre"] },
];

/** Rotas que nunca bloqueiam (o Admin precisa sempre conseguir desligar a manutenção). */
const NEVER_BLOCK = ["/admin"];

export function isAreaKey(key: string): boolean {
  return key === APP_WIDE_KEY || MAINTENANCE_AREAS.some((a) => a.key === key);
}

export function areaLabel(key: string): string {
  if (key === APP_WIDE_KEY) return "App inteiro";
  return MAINTENANCE_AREAS.find((a) => a.key === key)?.label ?? key;
}

export function areaForPath(pathname: string): string | null {
  for (const a of MAINTENANCE_AREAS) {
    if (a.prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"))) return a.key;
  }
  return null;
}

/** A previsão de retorno já passou e a área libera sozinha. */
export function isExpired(row: MaintenanceRow, now = Date.now()): boolean {
  if (!row.expected_return_at || row.auto_release === false) return false;
  const t = new Date(row.expected_return_at).getTime();
  return !Number.isNaN(t) && t <= now;
}

/** Manutenção valendo agora (ligada e não expirada). */
export function isActive(row: MaintenanceRow | undefined, now = Date.now()): row is MaintenanceRow {
  return !!row && row.enabled && !isExpired(row, now);
}

/** Linha que bloqueia esta rota para este usuário, se houver. */
export function blockingRow(
  rows: MaintenanceRow[],
  pathname: string,
  isAdmin: boolean,
  now = Date.now(),
): { row: MaintenanceRow; adminBypass: boolean } | null {
  if (NEVER_BLOCK.some((p) => pathname === p || pathname.startsWith(p + "/"))) return null;
  const area = areaForPath(pathname);
  const candidates = [rows.find((r) => r.area_key === APP_WIDE_KEY), area ? rows.find((r) => r.area_key === area) : undefined];
  for (const row of candidates) {
    if (!isActive(row, now)) continue;
    if (isAdmin && !row.block_admins) return { row, adminBypass: true };
    return { row, adminBypass: false };
  }
  return null;
}

/* ------------------------- loja em tempo real ------------------------- */

let rows: MaintenanceRow[] = [];
let loaded = false;
let started = false;

/** Última resposta do banco: ao abrir, a tela já nasce fechada em vez de piscar o conteúdo. */
const CACHE_KEY = "airi.maintenance.v1";
function readCache(): MaintenanceRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function writeCache(list: MaintenanceRow[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list.filter((r) => r.enabled)));
  } catch {
    /* sem localStorage: só perde o atalho */
  }
}
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function load() {
  const { data, error } = await supabase.from("app_area_maintenance").select("*");
  if (!error) {
    rows = (data ?? []) as MaintenanceRow[];
    writeCache(rows);
  }
  // Só em desenvolvimento: permite testar telas em manutenção sem mexer no banco.
  if (import.meta.env.DEV && window.localStorage.getItem("airi.dev.ignoreMaintenance") === "1") rows = [];
  loaded = true;
  emit();
}

/** Relê na hora (o Admin acabou de mudar). */
export const reloadMaintenance = load;

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const cached = readCache();
  if (cached.some((r) => isActive(r))) {
    rows = cached;
    loaded = true;
  }
  void load();
  supabase
    .channel("app-area-maintenance")
    .on("postgres_changes", { event: "*", schema: "public", table: "app_area_maintenance" }, () => {
      void load();
    })
    .subscribe();
  // Reavalia a cada 30s para a liberação automática acontecer sem recarregar.
  window.setInterval(emit, 30_000);
}

function subscribe(cb: () => void) {
  start();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

let snapshot = { rows, loaded, tick: 0 };
function getSnapshot() {
  if (snapshot.rows !== rows || snapshot.loaded !== loaded) snapshot = { rows, loaded, tick: snapshot.tick };
  return snapshot;
}
const serverSnapshot = { rows: [] as MaintenanceRow[], loaded: false, tick: 0 };

/** Linhas de manutenção + se já carregou. */
export function useMaintenance(): { rows: MaintenanceRow[]; loaded: boolean } {
  const snap = useSyncExternalStore(
    (cb) =>
      subscribe(() => {
        snapshot = { rows, loaded, tick: snapshot.tick + 1 };
        cb();
      }),
    getSnapshot,
    () => serverSnapshot,
  );
  return snap;
}

/** O app inteiro está fechado para esta pessoa (o Admin costuma passar). */
export function useAppClosed(): boolean {
  const { rows } = useMaintenance();
  const isAdmin = useIsAdmin();
  const block = blockingRow(rows, "/", isAdmin);
  return !!block && !block.adminBypass;
}

/** A área está em manutenção agora (para mostrar o pontinho na navegação). */
export function useAreaInMaintenance(key: string): boolean {
  const { rows } = useMaintenance();
  return isActive(rows.find((r) => r.area_key === key)) || isActive(rows.find((r) => r.area_key === APP_WIDE_KEY));
}
