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
/** Estilo do nome equipado por perfil. */
const nameCache: Cache = {};
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

/* Fotos guardadas no aparelho, para a tela de escolher perfil (antes do login). */
const LOGIN_KEY = "airi.loginAvatars.v1";
function readStored(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(LOGIN_KEY) || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
function rememberAvatar(profileId: string, url: string | null) {
  if (typeof window === "undefined") return;
  try {
    const all = readStored();
    if (url && url.length < 600_000) all[profileId] = url;
    else delete all[profileId];
    localStorage.setItem(LOGIN_KEY, JSON.stringify(all));
  } catch {
    /* sem espaço: segue sem guardar */
  }
}

/** Coloca no cache as fotos guardadas no aparelho (sem apagar as que já vieram do banco). */
export function seedStoredAvatars() {
  if (typeof window === "undefined") return;
  let changed = false;
  for (const [id, url] of Object.entries(readStored())) {
    if (!cache[id] && url) {
      cache[id] = url;
      changed = true;
    }
  }
  if (changed) emit();
}

/** Inventário público (undefined = não foi possível ler agora). */
async function fetchPublicInventory(profileId: string): Promise<unknown> {
  const { data, error } = await supabase.rpc("get_public_profile_snapshot", {
    _profile_id: profileId,
  });
  if (!error && data) return (data as { inventory?: unknown }).inventory ?? {};
  // Fallback: leitura direta (funciona para o próprio perfil).
  const direct = await supabase
    .from("wallets")
    .select("inventory")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (direct.error || !direct.data) return undefined;
  return direct.data.inventory ?? {};
}

async function fetchOnce(profileId: string) {
  if (inflight.has(profileId)) return inflight.get(profileId)!;
  const p = (async () => {
    // A carteira de outro perfil só é legível pelo dono (e admin) via RLS;
    // a função pública devolve o inventário de qualquer perfil vinculado.
    const inventory = await fetchPublicInventory(profileId);
    // Sem sessão / sem acesso → não cacheia null para permitir retry após o
    // login (senão a foto do outro perfil ficaria travada como "A").
    if (inventory === undefined) {
      // Mantém a foto que já estava (ex.: guardada no aparelho).
      if (!cache[profileId]) {
        delete cache[profileId];
        emit();
      }
      return;
    }
    const inv = (inventory ?? {}) as {
      avatarUrl?: string;
      equipped?: { player_card?: string; name_style?: string };
    };
    nameCache[profileId] =
      typeof inv.equipped?.name_style === "string" ? inv.equipped.name_style : null;
    cardCache[profileId] =
      typeof inv.equipped?.player_card === "string" ? inv.equipped.player_card : null;
    cache[profileId] = typeof inv.avatarUrl === "string" && inv.avatarUrl ? inv.avatarUrl : null;
    rememberAvatar(profileId, cache[profileId]);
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
  rememberAvatar(profileId, clean);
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
      const nameStyle = w.equipped.name_style ?? null;
      if (nameCache[w.profileId] !== nameStyle) {
        nameCache[w.profileId] = nameStyle;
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

/** Estilo do nome equipado por um perfil. */
export function useProfileNameStyle(profileId: string | undefined): string | null {
  const key = useSyncExternalStore(
    subscribe,
    () => (profileId ? nameCache[profileId] ?? null : null),
    () => null,
  );
  if (profileId && !(profileId in cache)) primeAvatar(profileId);
  return key;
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
