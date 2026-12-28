// Arlys ✦ — moeda virtual do app. Sincronizada via Supabase (tabela `wallets`).
// Foco em consistência: ganho vem de streak, rank, duelos e exames.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ProfileId } from "@/lib/social-store";
import { cleanEmoteSpots, ownsEmote, EMOTE_NONE, type EmoteSpot, type EmoteSpots } from "@/lib/emote-spots";
import { BOOST_KEY, POWERUPS, canonicalPowerup, normalizePowerups, powerupDef } from "@/lib/powerups";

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
  | "player_card"
  | "emote"
  | "profile_frame"
  | "name_style";

export type EquippedMap = Partial<Record<CosmeticSlot, string>>;

export type WalletState = {
  profileId: string;
  crystals: number;
  cosmetics: string[];
  equipped: EquippedMap;
  /** Emote escolhido para cada lugar do app (perfil, lista de amigos, duelo). */
  emoteSpots: EmoteSpots;
  powerups: Record<string, number>;
  activePowerup: string | null;
  /** Bônus com prazo (ex.: Dobrador de Arlys): fim em ms. */
  boosts: Boosts;
  bio: string;
  /** Frase curta do balão ao lado da foto. */
  status: string;
  avatarUrl: string;
  /** IDs de itens da loja marcados na lista de desejos. */
  wishlist: string[];
  /** IDs dos packs da loja já liberados (viram decks na biblioteca). */
  packs: string[];
  /** Extrato: últimos ganhos (+) e gastos (−) de Arlys, mais recente primeiro. */
  ledger: LedgerEntry[];
  /** Última tela "Instalar atualização" concluída neste perfil (visto no Admin). */
  installedUpdate: InstalledUpdate | null;
  loaded: boolean;
};

export type InstalledUpdate = { version: string; at: number };

export function cleanInstalledUpdate(raw: unknown): InstalledUpdate | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.version !== "string" || typeof r.at !== "number") return null;
  return { version: r.version, at: r.at };
}

export type Boosts = { double_arlys_until?: number; time_freeze_until?: number };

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
  emoteSpots: {},
  powerups: {},
  activePowerup: null,
  boosts: {},
  bio: "",
  status: "",
  avatarUrl: "",
  wishlist: [],
  packs: [],
  ledger: [],
  installedUpdate: null,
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
    emoteSpots?: unknown;
    powerups?: Record<string, number>;
    activePowerup?: string | null;
    boosts?: Boosts;
    bio?: string;
    status?: string;
    avatarUrl?: string;
    wishlist?: string[];
    packs?: string[];
    ledger?: unknown;
    installedUpdate?: unknown;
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

function cleanBoosts(raw: unknown): Boosts {
  const out: Boosts = {};
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.double_arlys_until === "number") out.double_arlys_until = r.double_arlys_until;
  if (typeof r.time_freeze_until === "number") out.time_freeze_until = r.time_freeze_until;
  return out;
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
    emoteSpots: cleanEmoteSpots(inv.emoteSpots, cosmetics),
    powerups: normalizePowerups(inv.powerups),
    activePowerup:
      typeof inv.activePowerup === "string" ? canonicalPowerup(inv.activePowerup) ?? inv.activePowerup : null,
    boosts: cleanBoosts(inv.boosts),
    bio: typeof inv.bio === "string" ? inv.bio : "",
    status: typeof inv.status === "string" ? inv.status : "",
    avatarUrl: typeof inv.avatarUrl === "string" ? inv.avatarUrl : "",
    wishlist: Array.isArray(inv.wishlist)
      ? inv.wishlist.filter((x): x is string => typeof x === "string")
      : [],
    packs: Array.isArray(inv.packs)
      ? inv.packs.filter((x): x is string => typeof x === "string")
      : [],
    ledger: cleanLedger(inv.ledger),
    installedUpdate: cleanInstalledUpdate(inv.installedUpdate),
    loaded: true,
  };
}



let currentProfileId: string | null = null;
let loadPromise: Promise<void> | null = null;
/**
 * Versão (updated_at) da linha da carteira que este aparelho conhece. Cada
 * gravação só vale se a linha no banco ainda estiver nessa versão; se outro
 * aparelho/aba (ou o Admin) mexeu antes, recarregamos e reaplicamos a ação.
 * Antes a carteira inteira era sobrescrita com a cópia em memória — uma aba
 * antiga apagava itens comprados depois que ela abriu.
 */
let rowVersion: string | null = null;

/**
 * Ações já aplicadas na memória e ainda não confirmadas no banco. Sempre que a
 * carteira é relida do banco, elas são reaplicadas por cima: sem isso, a
 * releitura feita por uma ação apagava o item que outra acabara de entregar.
 */
type PendingOp = {
  profileId: string;
  apply: (s: WalletState) => boolean | void;
  status: "pending" | "done" | "dropped";
};
let pendingOps: PendingOp[] = [];

/** Leituras e gravações da carteira acontecem uma de cada vez, em ordem. */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

/** Troca a carteira pela versão do banco e reaplica o que falta gravar. */
function rebase(fresh: WalletState, version: string | null) {
  state = fresh;
  rowVersion = version;
  pendingOps = pendingOps.filter((op) => {
    if (op.profileId === fresh.profileId && op.apply(state) !== false) return true;
    op.status = "dropped";
    return false;
  });
}

function settle(ops: PendingOp[]) {
  for (const op of ops) op.status = "done";
  pendingOps = pendingOps.filter((op) => op.status === "pending");
}

export async function loadWallet(profileId: string, force = false) {
  if (!force && currentProfileId === profileId && state.loaded) return;
  currentProfileId = profileId;
  loadPromise = enqueue(async () => {
    const { data } = await supabase
      .from("wallets")
      .select("profile_id, crystals, inventory, updated_at")
      .eq("profile_id", profileId)
      .maybeSingle();
    if (data) {
      rebase(
        normalize(data as unknown as WalletRow, profileId),
        (data as { updated_at?: string | null }).updated_at ?? null,
      );
    } else {
      // First login: try to create wallet with welcome bonus.
      const { data: created, error: insertErr } = await supabase
        .from("wallets")
        .insert({
          profile_id: profileId,
          crystals: WELCOME_BONUS,
          inventory: { cosmetics: [], equipped: {}, powerups: {} },
        })
        .select("profile_id, crystals, inventory, updated_at")
        .maybeSingle();
      if (insertErr || !created) {
        // BUGFIX: antes fingíamos que o usuário tinha WELCOME_BONUS mesmo
        // quando o insert falhava (ex.: RLS bloqueou porque o perfil ainda
        // não foi vinculado). Isso mostrava saldo fantasma. Agora paramos
        // em estado zerado e `loaded=true` só se o insert deu certo.
        if (insertErr) console.error("[airi] wallet insert failed", insertErr);
        state = empty(profileId);
      } else {
        rebase(
          normalize(created as unknown as WalletRow, profileId),
          (created as { updated_at?: string | null }).updated_at ?? null,
        );
      }
    }
    emit();
  });
  await loadPromise;
}

type PersistResult = "ok" | "conflict" | "error";

async function persistIfUnchanged(profileId: string): Promise<PersistResult> {
  if (state.profileId !== profileId) return "error";
  let q = supabase
    .from("wallets")
    .update({
      crystals: state.crystals,
      inventory: {
        cosmetics: state.cosmetics,
        equipped: state.equipped,
        emoteSpots: state.emoteSpots,
        powerups: state.powerups,
        activePowerup: state.activePowerup,
        boosts: state.boosts,
        bio: state.bio,
        status: state.status,
        avatarUrl: state.avatarUrl,
        wishlist: state.wishlist,
        packs: state.packs,
        ledger: state.ledger,
        installedUpdate: state.installedUpdate,
      },
    })
    .eq("profile_id", profileId);
  if (rowVersion) q = q.eq("updated_at", rowVersion);
  const { data, error } = await q.select("updated_at");
  if (error) {
    console.error("[airi] wallet save failed", error);
    return "error";
  }
  const rows = (data ?? []) as Array<{ updated_at?: string | null }>;
  if (rows.length === 0) return "conflict";
  rowVersion = rows[0].updated_at ?? null;
  return "ok";
}

async function fetchFresh(profileId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("wallets")
    .select("profile_id, crystals, inventory, updated_at")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error || !data) return false;
  rebase(
    normalize(data as unknown as WalletRow, profileId),
    (data as { updated_at?: string | null }).updated_at ?? null,
  );
  return true;
}

type Ledgered = { amount: number; reason: string };

/**
 * Aplica uma ação na carteira e grava sem apagar o que outro aparelho salvou:
 * se a linha mudou no banco, recarrega e reaplica `apply` na versão nova.
 * A mudança aparece na hora; a gravação espera a vez na fila.
 * `apply` devolve false quando a ação não vale (ex.: saldo insuficiente).
 */
async function commit(
  apply: (s: WalletState) => boolean | void,
  ledger?: Ledgered,
): Promise<boolean> {
  const profileId = currentProfileId;
  if (!profileId) return false;
  // Carteira ainda abrindo: espera, para não gravar por cima com uma vazia.
  if (!state.loaded && loadPromise) await loadPromise;
  if (currentProfileId !== profileId || apply(state) === false) return false;
  const op: PendingOp = { profileId, apply, status: "pending" };
  pendingOps.push(op);
  emit();
  await enqueue(async () => {
    for (let attempt = 0; attempt < 4 && op.status === "pending"; attempt += 1) {
      // Uma gravação leva tudo o que já foi aplicado até aqui.
      const sent = [...pendingOps];
      const res = await persistIfUnchanged(profileId);
      if (res !== "conflict") {
        settle(sent);
        return;
      }
      if (!(await fetchFresh(profileId))) break;
      emit();
    }
    if (op.status === "pending") settle([op]);
  });
  // (a releitura pode ter recusado a ação, ex.: saldo gasto em outro aparelho)
  if ((op.status as PendingOp["status"]) === "dropped") return false;
  if (ledger && ledger.amount !== 0) {
    // Extrato no banco (vale entre aparelhos). Falha silenciosa se a tabela
    // ainda não existir — a cópia na carteira continua valendo.
    void supabase
      .from("arlys_ledger" as never)
      .insert({
        profile_id: profileId,
        amount: ledger.amount,
        reason: ledger.reason,
        balance: state.crystals,
      } as never)
      .then(
        () => undefined,
        () => undefined,
      );
  }
  return true;
}

// Ao voltar para a aba/app, puxa a carteira do banco (outro aparelho pode ter
// comprado ou ganhado algo enquanto esta aba estava parada).
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && currentProfileId && state.loaded) {
      const profileId = currentProfileId;
      void enqueue(async () => {
        if (currentProfileId === profileId && (await fetchFresh(profileId))) emit();
      });
    }
  });
}

export async function setBio(bio: string) {
  await commit((s) => {
    s.bio = bio.slice(0, 180);
  });
}

export async function setStatus(status: string) {
  await commit((s) => {
    s.status = status.slice(0, 60);
  });
}

/** Marca/desmarca um item da loja na lista de desejos. */
export async function toggleWishlist(itemId: string) {
  const want = !state.wishlist.includes(itemId);
  await commit((s) => {
    s.wishlist = want
      ? [...s.wishlist.filter((x) => x !== itemId), itemId].slice(-60)
      : s.wishlist.filter((x) => x !== itemId);
  });
}

/** Registra que o pack já foi entregue como deck. */
export async function markPackOwned(itemId: string) {
  await commit((s) => {
    if (s.packs.includes(itemId)) return false;
    s.packs = [...s.packs, itemId];
  });
}

/** Registra que este perfil concluiu a tela "Instalar atualização" (versão#rodada). */
export async function markUpdateInstalled(stamp: string) {
  await commit((s) => {
    if (s.installedUpdate?.version === stamp) return false;
    s.installedUpdate = { version: stamp, at: Date.now() };
  });
}

export async function setAvatarUrl(dataUrl: string) {
  await commit((s) => {
    s.avatarUrl = dataUrl;
  });
}


function record(s: WalletState, amount: number, reason: string) {
  s.ledger = [{ at: Date.now(), amount, reason, balance: s.crystals }, ...s.ledger].slice(
    0,
    LEDGER_MAX,
  );
}

/** Portal Temporal ligado agora (tempo congelado para as punições)? */
export function isTimeFrozen(at = Date.now()): boolean {
  return (state.boosts.time_freeze_until ?? 0) > at;
}

/** Dobrador de Arlys ligado agora? */
export function isArlysDoubled(at = Date.now()): boolean {
  return (state.boosts.double_arlys_until ?? 0) > at;
}

export async function earn(amount: number, reason: string) {
  const base = Math.floor(amount);
  if (!currentProfileId || base <= 0) return;
  const doubled = isArlysDoubled();
  const n = doubled ? base * 2 : base;
  if (doubled) reason = `${reason} (2× Dobrador)`;
  const ok = await commit(
    (s) => {
      s.crystals += n;
      record(s, n, reason);
    },
    { amount: n, reason },
  );
  if (ok) emitEarnedEvent({ amount: n, reason, at: Date.now() });
}

export async function spend(amount: number, reason = "Gasto"): Promise<boolean> {
  const n = Math.floor(amount);
  return commit(
    (s) => {
      if (s.crystals < n) return false;
      s.crystals -= n;
      if (n > 0) record(s, -n, reason);
    },
    { amount: -n, reason },
  );
}

/** Devolve Arlys sem disparar o aviso de "ganhou" (ex.: envio que falhou). */
export async function refundCrystals(amount: number, reason = "Reembolso") {
  const n = Math.floor(amount);
  if (n <= 0) return;
  await commit(
    (s) => {
      s.crystals += n;
      record(s, n, reason);
    },
    { amount: n, reason },
  );
}

export async function grantCosmetic(key: string) {
  await commit((s) => {
    if (s.cosmetics.includes(key)) return false;
    s.cosmetics = [...s.cosmetics, key];
  });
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
  "emote",
  "profile_frame",
  "name_style",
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
  const slot = slotFromKey(key);
  await commit((s) => {
    if (!s.cosmetics.includes(key)) return false;
    s.equipped = { ...s.equipped, [slot]: key };
  });
}

export async function unequipSlot(slot: CosmeticSlot) {
  await commit((s) => {
    if (!s.equipped[slot]) return false;
    const next = { ...s.equipped };
    delete next[slot];
    s.equipped = next;
  });
}

/** Escolhe o emote de um lugar. null volta a usar o emote equipado. */
export async function setEmoteSpot(spot: EmoteSpot, key: string | null) {
  await commit((s) => {
    if (key && key !== EMOTE_NONE && !ownsEmote(s.cosmetics, key)) return false;
    if (key === EMOTE_NONE && spot === "duel") return false;
    if ((s.emoteSpots[spot] ?? null) === key) return false;
    const next = { ...s.emoteSpots };
    if (key) next[spot] = key;
    else delete next[spot];
    s.emoteSpots = next;
  });
}

export async function grantPowerup(effect: string, uses = 1) {
  const id = canonicalPowerup(effect) ?? effect;
  await commit((s) => {
    s.powerups = { ...s.powerups, [id]: (s.powerups[id] ?? 0) + uses };
  });
}

/** Gasta 1 carga (Segunda Chance, Portal, Purga, Escudo). */
export async function consumePowerup(effect: string): Promise<boolean> {
  const id = canonicalPowerup(effect) ?? effect;
  return commit((s) => {
    const cur = s.powerups[id] ?? 0;
    if (cur <= 0) return false;
    const next = { ...s.powerups, [id]: cur - 1 };
    if (next[id] <= 0) delete next[id];
    s.powerups = next;
  });
}

/** Gasta várias cargas de uma vez (ex.: escudo cobrindo 2 dias). */
export async function consumePowerupCharges(effect: string, n: number): Promise<boolean> {
  const id = canonicalPowerup(effect) ?? effect;
  return commit((s) => {
    const cur = s.powerups[id] ?? 0;
    if (n <= 0 || cur < n) return false;
    const next = { ...s.powerups, [id]: cur - n };
    if (next[id] <= 0) delete next[id];
    s.powerups = next;
  });
}

/**
 * Ativa um power-up no inventário:
 * - "session" (Dobrador de LP): fica ativo até o fim da próxima revisão;
 * - "timed" (Dobrador de Arlys): começa a contar agora (soma se já estiver ligado).
 */
export async function activatePowerup(effect: string): Promise<boolean> {
  const def = powerupDef(effect);
  if (!def) return false;
  const id = def.id;
  return commit((s) => {
    const available = s.powerups[id] ?? 0;
    if (available <= 0) return false;
    if (def.use === "session") {
      if (s.activePowerup) return false;
      s.activePowerup = id;
    } else if (def.use === "timed") {
      const key = BOOST_KEY[id as keyof typeof BOOST_KEY];
      if (!key) return false;
      const now = Date.now();
      const from = Math.max(now, s.boosts[key] ?? 0);
      s.boosts = { ...s.boosts, [key]: from + (def.durationH ?? 24) * 3_600_000 };
    } else {
      return false;
    }
    const next = { ...s.powerups };
    if (available === 1) delete next[id];
    else next[id] = available - 1;
    s.powerups = next;
  });
}

export async function deactivatePowerup() {
  // O usuário final não tem botão de desequipar.
  await commit((s) => {
    if (!s.activePowerup) return false;
    s.activePowerup = null;
  });
}

export function powerupName(id: string): string {
  return powerupDef(id)?.name ?? "Power-up";
}

export function powerupDesc(id: string): string {
  return powerupDef(id)?.effect ?? "Um item consumível que concede benefícios temporários durante o estudo.";
}

export { POWERUPS };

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
