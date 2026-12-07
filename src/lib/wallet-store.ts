// Arlys ✦ — moeda virtual do app. Sincronizada via Supabase (tabela `wallets`).
// Foco em consistência: ganho vem de streak, rank, duelos e exames.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ProfileId } from "@/lib/social-store";

export type Cosmetic = string; // key identifier (e.g. "deck_frame:aurora")

export type CosmeticSlot =
  | "nameplate"
  | "decoration"
  | "badge"
  | "effect"
  | "overlay"
  | "companion"
  | "veil"
  | "table"
  | "streak_flame"
  | "enemy_seal"
  | "title"
  | "victory_splash"
  | "deck_frame"
  | "sound"
  | "charm"
  | "player_card";

export type EquippedMap = Partial<Record<CosmeticSlot, string>>;

export type WalletState = {
  profileId: string;
  crystals: number;
  cosmetics: string[];
  equipped: EquippedMap;
  powerups: Record<string, number>;
  activePowerup: string | null;
  bio: string;
  avatarUrl: string;
  /** IDs de itens da loja marcados na lista de desejos. */
  wishlist: string[];
  /** IDs dos packs da loja já liberados (viram decks na biblioteca). */
  packs: string[];
  /** Extrato: últimos ganhos (+) e gastos (−) de Arlys, mais recente primeiro. */
  ledger: LedgerEntry[];
  loaded: boolean;
};

export type LedgerEntry = { at: number; amount: number; reason: string; balance: number };
const LEDGER_MAX = 150;

function cleanLedger(raw: unknown): LedgerEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (e): e is LedgerEntry =>
        !!e &&
        typeof e === "object" &&
        typeof (e as LedgerEntry).at === "number" &&
        typeof (e as LedgerEntry).amount === "number",
    )
    .map((e) => ({
      at: e.at,
      amount: e.amount,
      reason: typeof e.reason === "string" ? e.reason : "",
      balance: typeof e.balance === "number" ? e.balance : 0,
    }))
    .slice(0, LEDGER_MAX);
}

const empty = (id = ""): WalletState => ({
  profileId: id,
  crystals: 0,
  cosmetics: [],
  equipped: {},
  powerups: {},
  activePowerup: null,
  bio: "",
  avatarUrl: "",
  wishlist: [],
  packs: [],
  ledger: [],
  loaded: false,
});


let state: WalletState = empty();
const listeners = new Set<() => void>();
function emit() {
  state = { ...state };
  listeners.forEach((l) => l());
}

export function getWallet(): WalletState {
  return state;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Pede a quem assina a carteira para redesenhar (ex.: chegou arte de um cosmético dinâmico). */
export function notifyWalletSubscribers() {
  emit();
}

export function subscribeWallet(cb: () => void) {
  return subscribe(cb);
}

export function useWallet(): WalletState {
  return useSyncExternalStore(subscribe, () => state, () => empty());
}

const WELCOME_BONUS = 150;

type WalletRow = {
  profile_id: string;
  crystals: number;
  inventory: {
    cosmetics?: string[];
    equipped?: EquippedMap;
    powerups?: Record<string, number>;
    activePowerup?: string | null;
    bio?: string;
    avatarUrl?: string;
    wishlist?: string[];
    packs?: string[];
    ledger?: unknown;
  } | null;
};

// Corrige equipamentos salvos em slots errados (versões antigas mandavam
// streak_flame/enemy_seal/title/victory_splash para o slot "effect") e
// descarta cosméticos equipados que o perfil não possui de fato (grants
// fantasmas de versões antigas apareciam como "Equipado" sem o item existir).
function repairEquipped(equipped: EquippedMap, owned: string[]): EquippedMap {
  const ownedSet = new Set(owned);
  const next: EquippedMap = {};
  for (const [slot, key] of Object.entries(equipped)) {
    if (typeof key !== "string" || !key) continue;
    if (!ownedSet.has(key)) continue;
    const real = slotFromKey(key);
    next[real] = key;
    if (real === slot) next[slot as CosmeticSlot] = key;
  }
  return next;
}

function normalize(row: WalletRow, profileId: string): WalletState {
  const inv = row.inventory ?? {};
  const cosmetics = Array.isArray(inv.cosmetics) ? inv.cosmetics : [];
  return {
    profileId,
    crystals: row.crystals ?? 0,
    cosmetics,
    equipped:
      inv.equipped && typeof inv.equipped === "object"
        ? repairEquipped(inv.equipped, cosmetics)
        : {},
    powerups: inv.powerups && typeof inv.powerups === "object" ? inv.powerups : {},
    activePowerup: typeof inv.activePowerup === "string" ? inv.activePowerup : null,
    bio: typeof inv.bio === "string" ? inv.bio : "",
    avatarUrl: typeof inv.avatarUrl === "string" ? inv.avatarUrl : "",
    wishlist: Array.isArray(inv.wishlist)
      ? inv.wishlist.filter((x): x is string => typeof x === "string")
      : [],
    packs: Array.isArray(inv.packs)
      ? inv.packs.filter((x): x is string => typeof x === "string")
      : [],
    ledger: cleanLedger(inv.ledger),
    loaded: true,
  };
}



let currentProfileId: string | null = null;
let loadPromise: Promise<void> | null = null;

export async function loadWallet(profileId: string, force = false) {
  if (!force && currentProfileId === profileId && state.loaded) return;
  currentProfileId = profileId;
  loadPromise = (async () => {
    const { data } = await supabase
      .from("wallets")
      .select("profile_id, crystals, inventory")
      .eq("profile_id", profileId)
      .maybeSingle();
    if (data) {
      state = normalize(data as unknown as WalletRow, profileId);
    } else {
      // First login: try to create wallet with welcome bonus.
      const { data: created, error: insertErr } = await supabase
        .from("wallets")
        .insert({
          profile_id: profileId,
          crystals: WELCOME_BONUS,
          inventory: { cosmetics: [], equipped: {}, powerups: {} },
        })
        .select("profile_id, crystals, inventory")
        .maybeSingle();
      if (insertErr || !created) {
        // BUGFIX: antes fingíamos que o usuário tinha WELCOME_BONUS mesmo
        // quando o insert falhava (ex.: RLS bloqueou porque o perfil ainda
        // não foi vinculado). Isso mostrava saldo fantasma. Agora paramos
        // em estado zerado e `loaded=true` só se o insert deu certo.
        if (insertErr) console.error("[airi] wallet insert failed", insertErr);
        state = empty(profileId);
      } else {
        state = normalize(created as unknown as WalletRow, profileId);
      }
    }
    emit();
  })();
  await loadPromise;
}

async function persist() {
  if (!currentProfileId) return;
  await supabase
    .from("wallets")
    .update({
      crystals: state.crystals,
      inventory: {
        cosmetics: state.cosmetics,
        equipped: state.equipped,
        powerups: state.powerups,
        activePowerup: state.activePowerup,
        bio: state.bio,
        avatarUrl: state.avatarUrl,
        wishlist: state.wishlist,
        packs: state.packs,
        ledger: state.ledger,
      },
    })
    .eq("profile_id", currentProfileId);
}

export async function setBio(bio: string) {
  if (!currentProfileId) return;
  state.bio = bio.slice(0, 180);
  emit();
  await persist();
}

/** Marca/desmarca um item da loja na lista de desejos. */
export async function toggleWishlist(itemId: string) {
  if (!currentProfileId) return;
  state.wishlist = state.wishlist.includes(itemId)
    ? state.wishlist.filter((x) => x !== itemId)
    : [...state.wishlist, itemId].slice(-60);
  emit();
  await persist();
}

/** Registra que o pack já foi entregue como deck. */
export async function markPackOwned(itemId: string) {
  if (!currentProfileId || state.packs.includes(itemId)) return;
  state.packs = [...state.packs, itemId];
  emit();
  await persist();
}

export async function setAvatarUrl(dataUrl: string) {
  if (!currentProfileId) return;
  state.avatarUrl = dataUrl;
  emit();
  await persist();
}


function record(amount: number, reason: string) {
  state.ledger = [
    { at: Date.now(), amount, reason, balance: state.crystals },
    ...state.ledger,
  ].slice(0, LEDGER_MAX);
  // Extrato no banco (vale entre aparelhos). Falha silenciosa se a tabela
  // ainda não existir — a cópia local acima continua valendo.
  if (currentProfileId) {
    void supabase
      .from("arlys_ledger" as never)
      .insert({ profile_id: currentProfileId, amount, reason, balance: state.crystals } as never)
      .then(() => undefined, () => undefined);
  }
}

export async function earn(amount: number, reason: string) {
  if (!currentProfileId || amount <= 0) return;
  state.crystals += Math.floor(amount);
  record(Math.floor(amount), reason);
  emit();
  emitEarnedEvent({ amount: Math.floor(amount), reason, at: Date.now() });
  await persist();
}

export async function spend(amount: number, reason = "Gasto"): Promise<boolean> {
  if (!currentProfileId) return false;
  if (state.crystals < amount) return false;
  state.crystals -= Math.floor(amount);
  if (amount > 0) record(-Math.floor(amount), reason);
  emit();
  await persist();
  return true;
}

/** Devolve Arlys sem disparar o aviso de "ganhou" (ex.: envio que falhou). */
export async function refundCrystals(amount: number, reason = "Reembolso") {
  if (!currentProfileId || amount <= 0) return;
  state.crystals += Math.floor(amount);
  record(Math.floor(amount), reason);
  emit();
  await persist();
}

export async function grantCosmetic(key: string) {
  if (!currentProfileId) return;
  if (!state.cosmetics.includes(key)) {
    state.cosmetics = [...state.cosmetics, key];
    emit();
    await persist();
  }
}

// Slot dentro da chave — formato "<slot>:<id>". Aceita apenas os slots
// canônicos; qualquer outro valor cai em "effect" para não perder o item.
const CANONICAL_SLOTS: CosmeticSlot[] = [
  "nameplate",
  "decoration",
  "badge",
  "effect",
  "overlay",
  "companion",
  "veil",
  "table",
  "streak_flame",
  "enemy_seal",
  "title",
  "victory_splash",
  // Antes das heurísticas abaixo: "deck_frame" contém "frame" e cairia em nameplate.
  "deck_frame",
  "sound",
  "charm",
  "player_card",
];

function slotFromKey(key: string): CosmeticSlot {
  const raw = key.split(":")[0]?.toLowerCase() ?? "";
  // Chaves já vêm no formato "<slot>:<id>" — respeita o slot declarado.
  const canonical = CANONICAL_SLOTS.find((s) => s === raw);
  if (canonical) return canonical;
  if (raw.includes("mesa")) return "table";
  if (raw === "overlay" || raw.includes("sakura") || raw.includes("petal") || raw.includes("petala"))
    return "overlay";

  if (raw === "veil" || raw.includes("veu")) return "veil";
  if (raw === "companion" || raw.includes("kitsune") || raw.includes("pet"))
    return "companion";
  if (raw.includes("frame") || raw.includes("deck") || raw.includes("nameplate"))
    return "nameplate";
  if (raw.includes("aura") || raw.includes("decoration")) return "decoration";
  if (raw.includes("badge") || raw.includes("emblem")) return "badge";
  return "effect";
}

export function slotOf(cosmeticKey: string): CosmeticSlot {
  return slotFromKey(cosmeticKey);
}

export async function equipCosmetic(key: string) {
  if (!currentProfileId) return;
  if (!state.cosmetics.includes(key)) return;
  const slot = slotFromKey(key);
  state.equipped = { ...state.equipped, [slot]: key };
  emit();
  await persist();
}

export async function unequipSlot(slot: CosmeticSlot) {
  if (!currentProfileId) return;
  if (!state.equipped[slot]) return;
  const next = { ...state.equipped };
  delete next[slot];
  state.equipped = next;
  emit();
  await persist();
}

export async function grantPowerup(effect: string, uses = 1) {
  if (!currentProfileId) return;
  state.powerups = {
    ...state.powerups,
    [effect]: (state.powerups[effect] ?? 0) + uses,
  };
  emit();
  await persist();
}

export async function consumePowerup(effect: string): Promise<boolean> {
  if (!currentProfileId) return false;
  const cur = state.powerups[effect] ?? 0;
  if (cur <= 0) return false;
  const next = { ...state.powerups, [effect]: cur - 1 };
  if (next[effect] <= 0) {
    delete next[effect];
    if (state.activePowerup === effect) state.activePowerup = null;
  }
  state.powerups = next;
  emit();
  await persist();
  return true;
}

export async function activatePowerup(effect: string): Promise<boolean> {
  if (!currentProfileId || state.activePowerup) return false;
  const available = state.powerups[effect] ?? 0;
  if (available <= 0) return false;

  // Consome uma unidade e ativa no mesmo update do inventário.
  const nextPowerups = { ...state.powerups };
  if (available === 1) delete nextPowerups[effect];
  else nextPowerups[effect] = available - 1;

  state.powerups = nextPowerups;
  state.activePowerup = effect;
  emit();
  await persist();
  return true;
}

export async function deactivatePowerup() {
  if (!currentProfileId) return;
  // Apenas limpa localmente caso seja necessário, mas a persistência
  // deve ser controlada. O usuário final não tem botão de desequipar.
  state.activePowerup = null;
  emit();
  await persist();
}

export function powerupName(id: string): string {
  if (id === "lp_multiplier_2x" || id === "powerup:double_lp" || id === "double_lp") return "LP em Dobro";
  if (id === "powerup:shield" || id === "shield") return "Escudo de Streak";
  if (id === "powerup:extra_life" || id === "extra_life") return "Vida Extra";
  if (id === "powerup:reset_revisions" || id === "reset_revisions") return "Reset de Revisões";
  if (id === "powerup:double_arlys" || id === "double_arlys") return "Arlys em Dobro";
  return "Power-up";
}

export function powerupDesc(id: string): string {
  const name = powerupName(id);
  if (id === "lp_multiplier_2x" || id === "powerup:double_lp" || id === "double_lp") return `Multiplica por 2 a quantidade de LP recebida em cada acerto.`;
  if (id === "powerup:shield" || id === "shield") return "Protege sua sequência de dias caso você esqueça de revisar.";
  if (id === "powerup:extra_life" || id === "extra_life") return "Permite errar uma carta sem perder o multiplicador de combo.";
  if (id === "powerup:reset_revisions" || id === "reset_revisions") return "Zera o contador de revisões diárias para você continuar estudando.";
  if (id === "powerup:double_arlys" || id === "double_arlys") return "Dobra todos os ganhos de Arlys ✦ durante a próxima sessão.";
  return "Um item consumível que concede benefícios temporários durante o estudo.";
}


// ---- earning events (UI toast) ----
export type EarnEvent = { amount: number; reason: string; at: number };
const earnListeners = new Set<(e: EarnEvent) => void>();
function emitEarnedEvent(e: EarnEvent) {
  earnListeners.forEach((l) => l(e));
}
export function onCrystalsEarned(cb: (e: EarnEvent) => void) {
  earnListeners.add(cb);
  return () => {
    earnListeners.delete(cb);
  };
}

// Convenience for external code
export function currentProfileForWallet(): string | null {
  return currentProfileId;
}

export type EarnSource =
  | { kind: "streak"; days: number }
  | { kind: "rank_division" }
  | { kind: "rank_tier" }
  | { kind: "duel_win" }
  | { kind: "exam_done"; score?: number };

export function amountFor(source: EarnSource): number {
  switch (source.kind) {
    case "streak":
      return 20 + source.days * 5;
    case "rank_division":
      return 60;
    case "rank_tier":
      return 200;
    case "duel_win":
      return 40;
    case "exam_done":
      return 120 + Math.round((source.score ?? 0) * 0.4);
  }
}

export type ProfileIdT = ProfileId;
