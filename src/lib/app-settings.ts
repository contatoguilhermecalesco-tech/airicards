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
};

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
};

let state: AppSettings = { ...DEFAULTS };
const listeners = new Set<() => void>();
function emit() {
  state = { ...state };
  listeners.forEach((l) => l());
}

let bootstrapped = false;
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
    }
  }
  state = next;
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

export { channel as __appSettingsChannel };
