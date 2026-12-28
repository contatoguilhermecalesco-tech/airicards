// Liga a configuração do Início (app_settings.home) às telas.
import { useSyncExternalStore } from "react";
import { appSettingsLoaded, getAppSettings, subscribeAppSettings } from "@/lib/app-settings";
import { defaultHomeConfig, parseHomeConfig, type HomeConfig } from "@/lib/home-config";

const CACHE_KEY = "airi.home.config";
const SERVER = defaultHomeConfig();

let cache: unknown;
/** Última configuração vista neste aparelho: evita a arte antiga piscar ao abrir. */
function readCache(): unknown {
  if (cache !== undefined) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
  } catch {
    cache = null;
  }
  return cache;
}

let lastRaw: unknown;
let current: HomeConfig | null = null;
export function getHomeConfig(): HomeConfig {
  const settings = getAppSettings();
  const loaded = appSettingsLoaded();
  const raw = loaded ? settings.home : readCache();
  if (current && raw === lastRaw) return current;
  lastRaw = raw;
  current = parseHomeConfig(raw);
  if (loaded) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(current));
    } catch {
      /* sem espaço: só não lembra */
    }
  }
  return current;
}

export function useHomeConfig(): HomeConfig {
  return useSyncExternalStore(subscribeAppSettings, getHomeConfig, () => SERVER);
}
