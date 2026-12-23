// Liga o passe do Admin (app_settings) às regras do passe: o publicado
// (battle_pass) ou, a partir da data de início, o programado (battle_pass_next).
// Sem nada publicado, vale o Passe 1 que está no código.
import { useSyncExternalStore } from "react";
import { appSettingsLoaded, getAppSettings, subscribeAppSettings } from "@/lib/app-settings";
import { applyPassConfig, defaultPassConfig, parsePassConfig, resolveLivePass, type PassConfig } from "@/lib/battle-pass";

/**
 * Data usada pelo passe. No ambiente de teste (só no dev) dá para simular a
 * temporada: localStorage 'airi.dev.passNow' = '2027-01-15'.
 */
export function passNow(): Date {
  if (import.meta.env.DEV && typeof window !== "undefined") {
    const fake = localStorage.getItem("airi.dev.passNow");
    if (fake) {
      const [y, m, d] = fake.split("-").map(Number);
      const now = new Date();
      if (y && m && d) return new Date(y, m - 1, d, now.getHours(), now.getMinutes());
    }
  }
  return new Date();
}

let version = 0;
let lastRaw: unknown = undefined;
let lastNext: unknown = undefined;
let published: PassConfig | null = null;
let next: PassConfig | null = null;
let applied: PassConfig | null = null;
const listeners = new Set<() => void>();

function sync() {
  const { battle_pass, battle_pass_next } = getAppSettings();
  if (battle_pass !== lastRaw || battle_pass_next !== lastNext || version === 0) {
    lastRaw = battle_pass;
    lastNext = battle_pass_next;
    published = parsePassConfig(battle_pass);
    next = parsePassConfig(battle_pass_next);
    applied = null;
  }
  const live = resolveLivePass(published, next, passNow()) ?? defaultPassConfig();
  if (applied && (live === applied || live.seasonId === applied.seasonId)) return;
  applied = live;
  applyPassConfig(live);
  version += 1;
  listeners.forEach((l) => l());
}

let started = false;
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  subscribeAppSettings(sync);
  sync();
  // O programado entra no dia certo mesmo com o app aberto na virada.
  window.setInterval?.(sync, 30_000);
}
start();

/** O passe publicado já chegou do banco? (antes disso não grava XP). */
export function passConfigReady(): boolean {
  start();
  if (appSettingsLoaded()) sync();
  return appSettingsLoaded();
}

/** Passe de uma temporada que o banco ainda guarda (atual, programado ou anterior). */
export function passConfigOf(seasonId: string): PassConfig | null {
  const s = getAppSettings();
  for (const raw of [s.battle_pass, s.battle_pass_next, s.battle_pass_prev]) {
    const cfg = parsePassConfig(raw);
    if (cfg?.seasonId === seasonId) return cfg;
  }
  return null;
}

export function subscribePassConfig(cb: () => void): () => void {
  start();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Redesenha quando o passe troca (publicado pelo Admin ou programado que entrou). */
export function usePassConfigVersion(): number {
  start();
  return useSyncExternalStore(
    subscribePassConfig,
    () => version,
    () => 0,
  );
}
