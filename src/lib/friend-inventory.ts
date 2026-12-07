// Inventário público dos outros perfis (o que cada um tem e está usando).
// A carteira dos outros só é legível pelo dono via RLS, então lemos pela
// função pública `get_public_profile_snapshot`.
import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES } from "@/lib/profile";

export type FriendInventory = {
  cosmetics: string[];
  equipped: Record<string, string>;
};

let cache: Record<string, FriendInventory> = {};
const fetchedAt: Record<string, number> = {};
const listeners = new Set<() => void>();
const STALE_MS = 60_000;

function emit() {
  cache = { ...cache };
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function normalize(inv: unknown): FriendInventory {
  const o = (inv ?? {}) as { cosmetics?: unknown; equipped?: unknown };
  const cosmetics = Array.isArray(o.cosmetics)
    ? o.cosmetics.filter((x): x is string => typeof x === "string")
    : [];
  const equipped: Record<string, string> = {};
  if (o.equipped && typeof o.equipped === "object") {
    for (const [slot, key] of Object.entries(o.equipped as Record<string, unknown>)) {
      if (typeof key === "string" && key) equipped[slot] = key;
    }
  }
  return { cosmetics, equipped };
}

export async function fetchFriendInventory(profileId: string, force = false) {
  if (!force && fetchedAt[profileId] && Date.now() - fetchedAt[profileId] < STALE_MS) return;
  fetchedAt[profileId] = Date.now();
  const { data, error } = await supabase.rpc("get_public_profile_snapshot", {
    _profile_id: profileId,
  });
  if (error || !data) {
    delete fetchedAt[profileId];
    return;
  }
  cache[profileId] = normalize((data as { inventory?: unknown }).inventory);
  emit();
}

/** Inventários dos outros perfis (sem o meu), atualizados ao montar. */
export function useFriendInventories(meId: string | undefined): Record<string, FriendInventory> {
  const all = useSyncExternalStore(
    subscribe,
    () => cache,
    () => cache,
  );
  useEffect(() => {
    if (!meId) return;
    for (const p of PROFILES) if (p.id !== meId) void fetchFriendInventory(p.id);
  }, [meId]);
  if (!meId) return {};
  const out: Record<string, FriendInventory> = {};
  for (const [id, inv] of Object.entries(all)) if (id !== meId) out[id] = inv;
  return out;
}
