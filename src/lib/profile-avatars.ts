// Cross-profile avatar cache. Fetches avatarUrl from the `wallets.inventory` JSON
// for any profile ID, and keeps the current user's avatar in sync with the local
// wallet-store so UI updates instantly when they upload a new photo.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { subscribeWallet, getWallet } from "@/lib/wallet-store";

type Cache = Record<string, string | null>;
const cache: Cache = {};
/** Cartão de Jogador equipado por perfil (chave da carteira). */
const cardCache: Cache = {};
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

async function fetchOnce(profileId: string) {
  if (inflight.has(profileId)) return inflight.get(profileId)!;
  const p = (async () => {
    const { data, error } = await supabase
      .from("wallets")
      .select("inventory")
      .eq("profile_id", profileId)
      .maybeSingle();
    // RLS bloqueia leitura sem sessão → não cacheia null para permitir retry
    // após o login (senão a foto do outro perfil ficaria travada como "A").
    if (error || !data) {
      delete cache[profileId];
      emit();
      return;
    }
    const inv = (data.inventory ?? {}) as {
      avatarUrl?: string;
      equipped?: { player_card?: string };
    };
    cardCache[profileId] =
      typeof inv.equipped?.player_card === "string" ? inv.equipped.player_card : null;
    cache[profileId] = typeof inv.avatarUrl === "string" && inv.avatarUrl ? inv.avatarUrl : null;
    emit();
  })().finally(() => inflight.delete(profileId));
  inflight.set(profileId, p);
  return p;
}

export function primeAvatar(profileId: string) {
  if (typeof window === "undefined") return;
  if (profileId in cache) return;
  cache[profileId] = null;
  void fetchOnce(profileId);
}

export function setAvatarCache(profileId: string, url: string | null) {
  const clean = url && url.length > 0 ? url : null;
  if (cache[profileId] === clean) return;
  cache[profileId] = clean;
  emit();
}

export function refreshAvatar(profileId: string) {
  return fetchOnce(profileId);
}

// Keep current profile's avatar in sync with the local wallet store.
if (typeof window !== "undefined") {
  subscribeWallet(() => {
    const w = getWallet();
    if (w.profileId && w.loaded) {
      setAvatarCache(w.profileId, w.avatarUrl || null);
      const card = w.equipped.player_card ?? null;
      if (cardCache[w.profileId] !== card) {
        cardCache[w.profileId] = card;
        emit();
      }
    }
  });

  // Ao autenticar (ou trocar de sessão), re-busca todos os avatares que
  // ficaram nulos por falta de permissão antes do login.
  supabase.auth.onAuthStateChange((event) => {
    if (event !== "SIGNED_IN" && event !== "TOKEN_REFRESHED" && event !== "INITIAL_SESSION") return;
    for (const id of Object.keys(cache)) {
      if (!cache[id]) {
        delete cache[id];
        void fetchOnce(id);
      }
    }
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useProfileAvatar(profileId: string | undefined): string | null {
  const url = useSyncExternalStore(
    subscribe,
    () => (profileId ? cache[profileId] ?? null : null),
    () => null,
  );
  if (profileId && !(profileId in cache)) {
    // Lazily prime — safe: no-op on server, dedupes in-flight.
    primeAvatar(profileId);
  }
  return url;
}

/** Cartão de Jogador equipado por um perfil (o atual vem da carteira local). */
export function useProfilePlayerCard(profileId: string | undefined): string | null {
  const key = useSyncExternalStore(
    subscribe,
    () => (profileId ? cardCache[profileId] ?? null : null),
    () => null,
  );
  if (profileId && !(profileId in cache)) primeAvatar(profileId);
  return key;
}
