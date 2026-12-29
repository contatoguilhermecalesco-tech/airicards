// Boas-vindas da temporada: quando aparece e quem espera por ela.
// Ordem ao abrir o app: tela de atualização → boas-vindas → cerimônia do rank.
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouterState } from "@tanstack/react-router";

import { appSettingsLoaded } from "@/lib/app-settings";
import { getMeta, isStoreHydrated, setMeta, useMeta } from "@/lib/flashcards-store";
import { APP_WIDE_KEY, isActive, useMaintenance } from "@/lib/maintenance";
import { useCurrentProfile, useIsAdmin } from "@/lib/profile";
import { isBusyPath, pendingWelcome, type SeasonWelcome } from "@/lib/season-welcome";
import { useWallet } from "@/lib/wallet-store";

const META_KEY = "seasonWelcome";
const localKey = (profileId: string) => `airi.seasonWelcome.v1:${profileId}`;

function readLocal(profileId: string): string | null {
  try {
    return localStorage.getItem(localKey(profileId));
  } catch {
    return null;
  }
}

/* A tela de atualização avisa quando está aberta (as duas não aparecem juntas). */
let updateOpen = false;
let seenVersion = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export function setUpdateScreenOpen(open: boolean) {
  if (updateOpen === open) return;
  updateOpen = open;
  emit();
}

/** Marca como vista neste aparelho e no perfil (vale nos outros aparelhos). */
export function markWelcomeSeen(profileId: string, season: string) {
  try {
    localStorage.setItem(localKey(profileId), season);
  } catch {
    /* sem localStorage: vale só pelo perfil */
  }
  if (isStoreHydrated() && getMeta<string>(META_KEY) !== season) setMeta(META_KEY, season);
  seenVersion += 1;
  emit();
}

/**
 * `checked`: já deu para saber se há boas-vindas (antes disso, ninguém abre).
 * `pending`: há boas-vindas a mostrar (a cerimônia do rank espera).
 * `ready`: já pode abrir agora.
 */
export function useSeasonWelcome(): { checked: boolean; pending: SeasonWelcome | null; ready: boolean } {
  const me = useCurrentProfile();
  const isAdmin = useIsAdmin();
  const wallet = useWallet();
  const onProfile = useMeta<string>(META_KEY);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { rows, loaded: maintenanceLoaded } = useMaintenance();
  const updating = useSyncExternalStore(subscribe, () => updateOpen, () => false);
  useSyncExternalStore(subscribe, () => seenVersion, () => 0);

  // Reavalia de tempos em tempos: a temporada pode virar com o app aberto.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const pending = me && now ? pendingWelcome(now, [readLocal(me.id), onProfile]) : null;
  const waiting = !!pending;

  // Os dados do perfil e as configurações chegam depois; confere até estarem prontos.
  const [dataReady, setDataReady] = useState(false);
  useEffect(() => {
    setDataReady(false);
    if (!waiting) return;
    let settle = 0;
    const t = window.setInterval(() => {
      if (!isStoreHydrated() || !appSettingsLoaded()) return;
      window.clearInterval(t);
      // Folga para a tela de atualização abrir primeiro, se houver uma.
      settle = window.setTimeout(() => setDataReady(true), 700);
    }, 250);
    return () => {
      window.clearInterval(t);
      window.clearTimeout(settle);
    };
  }, [waiting, me?.id]);

  const closed = !isAdmin && isActive(rows.find((r) => r.area_key === APP_WIDE_KEY));
  const walletReady = wallet.loaded && wallet.profileId === me?.id;
  const ready = waiting && dataReady && walletReady && maintenanceLoaded && !updating && !closed && !isBusyPath(pathname);
  return { checked: !!me && !!now, pending, ready };
}
