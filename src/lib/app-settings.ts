// Global app settings (admin-controlled). Synced via Supabase realtime.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export type AppSettings = {
  exam_visible: boolean;
  /** Controle admin do Desafio Relâmpago. */
  lightning: LightningControl;
  /** Qual Airi aparece na Loja (admin). */
  shop_mascot: ShopMascotMode;
  /** Números de vitrine do perfil (Admin): substituem cartas/dominadas/inimigas mostradas. */
  profile_showcase: Record<string, ShowcaseStats>;
  /** Forja e fragmentos ligados (Admin → Recursos). */
  forge_enabled: boolean;
  /** Duelos e apostas ligados (Admin → Recursos). */
  duels_enabled: boolean;
  /** Marketplace de decks ligado (Admin → Recursos). */
  marketplace_enabled: boolean;
  /** Presentes entre jogadores ligados (Admin → Recursos). */
  gifts_enabled: boolean;
  /** Tela "Instalar atualização" (Admin → Tela de atualização). */
  update_screen: UpdateScreenControl;
  /** Passe da Temporada publicado (Admin → Passe). JSON validado em battle-pass.ts. */
  battle_pass: unknown;
  /** Rascunho do passe em edição no Admin (não aparece para os jogadores). */
  battle_pass_draft: unknown;
  /** Próximo passe, programado: entra sozinho na data de início dele. */
  battle_pass_next: unknown;
  /** Passe anterior: guarda os prêmios para entregar a quem não resgatou. */
  battle_pass_prev: unknown;
  /** Início: artes, ordem e o que aparece (Admin → Início). JSON validado em home-config.ts. */
  home: unknown;
};

export type UpdateScreenControl = {
  /** Mostra a tela ao abrir o app numa versão nova. */
  enabled: boolean;
  /** Versão anunciada (vazio = a do código, src/lib/app-version.ts). */
  version: string;
  /** Muda quando o Admin pede para mostrar de novo para todos. */
  nonce: number;
};
function parseUpdateScreen(v: unknown): UpdateScreenControl {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    enabled: o.enabled !== false,
    version: typeof o.version === "string" ? o.version.trim().replace(/^v/i, "") : "",
    nonce: typeof o.nonce === "number" ? o.nonce : 0,
  };
}

export type ShowcaseStats = { cardsTotal: number; mastered: number; enemies: number };
function parseShowcase(v: unknown): Record<string, ShowcaseStats> {
  if (!v || typeof v !== "object") return {};
  const out: Record<string, ShowcaseStats> = {};
  for (const [id, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0);
    out[id] = { cardsTotal: n(o.cardsTotal), mastered: n(o.mastered), enemies: n(o.enemies) };
  }
  return out;
}

export type ShopMascotMode = "auto" | "normal" | "black";
function parseShopMascot(v: unknown): ShopMascotMode {
  return v === "normal" || v === "black" ? v : "auto";
}

export type LightningMode = "auto" | "open" | "closed";
export type LightningControl = { mode: LightningMode; releasedAt: number };
const LIGHTNING_DEFAULT: LightningControl = { mode: "auto", releasedAt: 0 };

function parseLightning(v: unknown): LightningControl {
  if (!v || typeof v !== "object") return { ...LIGHTNING_DEFAULT };
  const o = v as Record<string, unknown>;
  const mode = o.mode === "open" || o.mode === "closed" ? o.mode : "auto";
  const releasedAt = typeof o.releasedAt === "number" ? o.releasedAt : 0;
  return { mode, releasedAt };
}

const DEFAULTS: AppSettings = {
  exam_visible: false,
  lightning: { mode: "auto", releasedAt: 0 },
  shop_mascot: "auto",
  profile_showcase: {},
  forge_enabled: true,
  duels_enabled: true,
  marketplace_enabled: true,
  gifts_enabled: true,
  update_screen: { enabled: true, version: "", nonce: 0 },
  battle_pass: null,
  battle_pass_draft: null,
  battle_pass_next: null,
  battle_pass_prev: null,
  home: null,
};

let state: AppSettings = { ...DEFAULTS };
const listeners = new Set<() => void>();
function emit() {
  state = { ...state };
  listeners.forEach((l) => l());
}

let bootstrapped = false;
/** Já leu as configurações do banco pelo menos uma vez. */
let loaded = false;
let channel: ReturnType<typeof supabase.channel> | null = null;

async function fetchAll() {
  const { data, error } = await supabase.from("app_settings").select("key, value");
  if (error || !data) return;
  const next: AppSettings = { ...DEFAULTS };
  for (const row of data) {
    if (row.key === "exam_visible") {
      next.exam_visible = row.value === true || row.value === "true";
    } else if (row.key === "lightning") {
      next.lightning = parseLightning(row.value);
    } else if (row.key === "shop_mascot") {
      next.shop_mascot = parseShopMascot(row.value);
    } else if (row.key === "profile_showcase") {
      next.profile_showcase = parseShowcase(row.value);
    } else if (row.key === "battle_pass" || row.key === "battle_pass_draft" || row.key === "battle_pass_next" || row.key === "battle_pass_prev" || row.key === "home") {
      next[row.key] = row.value ?? null;
    } else if (row.key === "update_screen") {
      next.update_screen = parseUpdateScreen(row.value);
    } else if (row.key === "forge_enabled" || row.key === "duels_enabled" || row.key === "marketplace_enabled" || row.key === "gifts_enabled") {
      next[row.key] = !(row.value === false || row.value === "false");
    }
  }
  state = next;
  loaded = true;
  emit();
}

function ensureBootstrap() {
  if (bootstrapped || typeof window === "undefined") return;
  bootstrapped = true;
  void fetchAll();
  channel = supabase
    .channel("app_settings-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "app_settings" },
      () => void fetchAll(),
    )
    .subscribe();
}

export function useAppSettings(): AppSettings {
  ensureBootstrap();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => DEFAULTS,
  );
}

export async function setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key, value: value as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
  state = { ...state, [key]: value };
  emit();
}

/** Números de vitrine de um perfil, se o Admin definiu. */
export function useShowcaseStats(profileId: string | undefined | null): ShowcaseStats | null {
  const s = useAppSettings();
  return profileId ? s.profile_showcase[profileId] ?? null : null;
}

/** Funções que o Admin pode desligar por inteiro (Admin → Recursos do app). */
export type FeatureKey = "forge" | "duels" | "marketplace" | "gifts";
export const FEATURE_SETTING = {
  forge: "forge_enabled",
  duels: "duels_enabled",
  marketplace: "marketplace_enabled",
  gifts: "gifts_enabled",
} as const satisfies Record<FeatureKey, keyof AppSettings>;

/** Função ligada? (hook) */
export function useFeatureEnabled(f: FeatureKey): boolean {
  return useAppSettings()[FEATURE_SETTING[f]];
}

/** Forja e fragmentos ligados? (hook) */
export function useForgeEnabled(): boolean {
  return useAppSettings().forge_enabled;
}

/**
 * Forja ligada, para código fora do React (ex.: sorteio de fragmentos).
 * Enquanto as configurações não chegaram do banco, responde "desligada"
 * para não soltar fragmento de uma função que o Admin desativou.
 */
export function isForgeEnabled(): boolean {
  ensureBootstrap();
  return loaded && state.forge_enabled;
}

/** Para código fora do React: lê as configurações e avisa quando mudam. */
export function getAppSettings(): AppSettings {
  ensureBootstrap();
  return state;
}
export function subscribeAppSettings(cb: () => void): () => void {
  ensureBootstrap();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Já leu as configurações do banco? (chame dentro de um componente que usa useAppSettings) */
export function appSettingsLoaded(): boolean {
  return loaded;
}

export { channel as __appSettingsChannel };
