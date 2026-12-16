// Liga o passe publicado pelo Admin (app_settings.battle_pass) às regras do
// passe. Sem nada publicado, vale o Passe 1 que está no código.
import { useSyncExternalStore } from "react";
import { appSettingsLoaded, getAppSettings, subscribeAppSettings } from "@/lib/app-settings";
import { applyPassConfig, defaultPassConfig, parsePassConfig } from "@/lib/battle-pass";

let version = 0;
let lastRaw: unknown = undefined;
const listeners = new Set<() => void>();

function sync() {
  const raw = getAppSettings().battle_pass;
  if (raw === lastRaw && version > 0) return;
  lastRaw = raw;
  applyPassConfig(parsePassConfig(raw) ?? defaultPassConfig());
  version += 1;
  listeners.forEach((l) => l());
}

let started = false;
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  subscribeAppSettings(sync);
  sync();
}
start();

/** O passe publicado já chegou do banco? (antes disso não grava XP). */
export function passConfigReady(): boolean {
  start();
  return appSettingsLoaded();
}

/** Redesenha quando o Admin publica outro passe. */
export function usePassConfigVersion(): number {
  start();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
}
