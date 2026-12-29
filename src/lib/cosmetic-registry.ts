// Registro de cosméticos dinâmicos — itens criados pelo Admin (sem código).
//
// Cada item fica em `shop_items` (kind = "cosmetic") com `payload.dynamic = true`
// e tudo que o app precisa para desenhá-lo:
//
//   {
//     slot: "nameplate" | "decoration" | "table" | "overlay" | "enemy_seal" | "title",
//     key: "toquinha_ano_novo",
//     dynamic: true,
//     art_url: "https://…/shop-featured/cosmetics/…png" | null,
//     rarity?: "epic",
//     config: { accent, glow, mode, hatFit, ringScale, aura, table, overlay, seal, title }
//   }
//
// Os renderizadores (avatar, aura, mesa, capa do perfil, selo, título) consultam
// primeiro este registro e, se o item não estiver aqui, caem nos dicionários
// estáticos dos itens antigos. O registro é carregado uma vez por sessão,
// guardado no localStorage para o primeiro desenho ser instantâneo e, ao
// mudar, avisa os componentes (via wallet) para redesenharem.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { HatFit } from "@/components/profile/AvatarCrown";
import type { AuraKind } from "@/lib/aura";
import type { SoundConfig } from "@/lib/cosmetic-sound";

export const DYNAMIC_SLOTS = [
  "nameplate",
  "decoration",
  "table",
  "overlay",
  "enemy_seal",
  "title",
  "deck_frame",
  "sound",
  "charm",
  "player_card",
  "emote",
  "profile_frame",
  "name_style",
] as const;
export type DynamicSlot = (typeof DYNAMIC_SLOTS)[number];

export type OverlayKind = "snow" | "petals" | "paper" | "embers" | "fog" | "bounce";
export type NameFont =
  | "app"
  | "fofa"
  | "bombom"
  | "gotica"
  | "medieval"
  | "corsaria"
  | "pixel"
  | "futurista"
  | "quadrinhos"
  | "terror"
  | "manuscrita"
  | "caligrafia";
export type NameEffect = "solid" | "gradient" | "shine" | "neon" | "outline" | "relief" | "glitch";
/** Molduras de perfil desenhadas pelo app (sem PNG). */
export type FrameModel = "flores" | "rosas" | "morangos" | "lacos" | "estrelas" | "lua";
export type ProfileFrameConfig = {
  /** Largura em relação ao cartão (1 = igual). */
  scale?: number;
  /** Quanto sobe para fora do cartão, em % da largura. */
  lift?: number;
  /** PNG da base: abraça o pé do cartão. Vazio = moldura só no topo. */
  base?: string;
  model?: FrameModel;
  /** Cor dos ramos, da fita ou da corrente (modelos sem PNG). */
  vine?: string;
  /** Força do brilho (0–2). */
  glow?: number;
  /** Brilho pulsando. */
  pulse?: boolean;
  /** Estrelinhas piscando. */
  sparkles?: boolean;
};
export type NameStyleConfig = {
  font: NameFont;
  effect: NameEffect;
  from: string;
  to: string;
  /** Força do brilho (0–2). */
  glow?: number;
  /** Efeito animado. */
  motion?: boolean;
};
export type AuraSpeed = "slow" | "normal" | "fast";

export type DynamicCosmeticConfig = {
  /** Cor sólida principal do item (#hex). */
  accent?: string;
  /** Brilho suave (rgba/#hex com alfa). */
  glow?: string;
  /** nameplate: chapéu apoiado no topo ou moldura circular completa. */
  mode?: "hat" | "ring";
  hatFit?: HatFit;
  /** nameplate (chapéu): aro Medalhão em volta do avatar. Sem valor = ligado na cor do adereço. */
  medal?: { off?: boolean; color?: string; intensity?: number };
  ringScale?: number;
  aura?: {
    ring: string;
    secondary?: string;
    kind: AuraKind;
    speed?: AuraSpeed;
    width?: number;
    glow?: number;
    artMode?: "orbit" | "halo";
    artCount?: number;
    artSize?: number;
  };
  table?: { hitAccent: string; missAccent: string };
  overlay?: {
    kind: OverlayKind;
    color: string;
    /** cor de brilho/destaque das partículas */
    color2?: string;
    renderer?: "css" | "3d";
    speed?: number;
    density?: number;
    size?: number;
  };
  seal?: { color: string; hitLabel: string; missLabel: string };
  title?: { text: string; from: string; to: string };
  /**
   * Moldura de deck (Biblioteca). Com arte, a imagem é fatiada em 9 partes
   * (cantos fixos, bordas esticadas); sem arte, vira uma borda dupla na cor.
   */
  deckFrame?: {
    /** quanto da imagem é canto/borda, em % (10–45) */
    slice: number;
    /** espessura da borda no card, em px */
    width: number;
    /** quanto os enfeites passam para fora do card, em px */
    outset: number;
  };
  /** Rádio: estação de sons sintetizados da revisão. */
  sound?: SoundConfig;
  /** Pingente: chaveiro pendurado na carta de estudo. */
  charm?: { size?: number; cord?: number; side?: "right" | "left"; bounce?: number };
  /** Cartão de Jogador: recortes da arte vertical (em %). */
  playerCard?: { focusX?: number; focusY?: number; tallX?: number; tallY?: number };
  /** Moldura do perfil: encaixe, modelo, brilho e estrelinhas. */
  profileFrame?: ProfileFrameConfig;
  /** Estilo do nome: letra, efeito, cores, brilho e movimento. */
  nameStyle?: NameStyleConfig;
};

export type DynamicCosmetic = {
  /** id em shop_items (ex.: cosmetic.nameplate.toquinha_ano_novo) */
  id: string;
  /** chave da carteira (ex.: nameplate:toquinha_ano_novo) */
  walletKey: string;
  slot: DynamicSlot;
  key: string;
  name: string;
  description: string;
  artUrl: string | null;
  config: DynamicCosmeticConfig;
  /** Raridade escolhida no Admin (common, rare, epic, legendary, mythic). */
  rarity?: string;
  /** Croma: id do item original (variação de cor). */
  chromaOf?: string;
  chromaName?: string;
  /** cor da bolinha da croma no seletor */
  swatch?: string;
};

const CACHE_KEY = "airi.dynamicCosmetics.v1";

let byWalletKey = new Map<string, DynamicCosmetic>();
let byItemId = new Map<string, DynamicCosmetic>();
let version = 0;
const listeners = new Set<() => void>();

function isBrowser() {
  return typeof window !== "undefined";
}

function isDynamicSlot(v: unknown): v is DynamicSlot {
  return typeof v === "string" && (DYNAMIC_SLOTS as readonly string[]).includes(v);
}

/** Converte uma linha de shop_items em cosmético dinâmico (ou null se não for). */
export function toDynamicCosmetic(row: {
  id: string;
  name: string;
  description?: string | null;
  payload: unknown;
}): DynamicCosmetic | null {
  const p = (row.payload ?? {}) as Record<string, unknown>;
  if (p.dynamic !== true || !isDynamicSlot(p.slot)) return null;
  const key = typeof p.key === "string" && p.key ? p.key : row.id;
  const art = typeof p.art_url === "string" && p.art_url ? p.art_url : null;
  const config = (
    p.config && typeof p.config === "object" ? p.config : {}
  ) as DynamicCosmeticConfig;
  return {
    id: row.id,
    walletKey: `${p.slot}:${key}`,
    slot: p.slot,
    key,
    name: row.name,
    description: row.description ?? "",
    artUrl: art,
    config,
    ...(typeof p.rarity === "string" ? { rarity: p.rarity } : {}),
    ...chromaInfo(p),
  };
}

function chromaInfo(p: Record<string, unknown>): Pick<DynamicCosmetic, "chromaOf" | "chromaName" | "swatch"> {
  if (typeof p.chroma_of !== "string" || !p.chroma_of) return {};
  const c = (p.chroma ?? {}) as { name?: unknown; swatch?: unknown };
  return {
    chromaOf: p.chroma_of,
    chromaName: typeof c.name === "string" ? c.name : undefined,
    swatch: typeof c.swatch === "string" ? c.swatch : undefined,
  };
}

function setAll(list: DynamicCosmetic[], persist: boolean) {
  byWalletKey = new Map(list.map((c) => [c.walletKey, c]));
  byItemId = new Map(list.map((c) => [c.id, c]));
  version += 1;
  if (persist && isBrowser()) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(list));
    } catch {
      /* cota cheia — segue só em memória */
    }
  }
  listeners.forEach((l) => l());
  // Os renderizadores leem o registro dentro de componentes que já assinam a
  // carteira; avisar a carteira faz todos redesenharem com a arte nova.
  void import("@/lib/wallet-store").then((m) => m.notifyWalletSubscribers());
}

/** Cosmético dinâmico pela chave da carteira (`slot:key`). */
export function getDynamicCosmetic(
  walletKey: string | undefined | null,
): DynamicCosmetic | undefined {
  if (!walletKey) return undefined;
  return byWalletKey.get(walletKey);
}

/** Cosmético dinâmico pelo id do item da loja. */
export function getDynamicCosmeticById(
  itemId: string | undefined | null,
): DynamicCosmetic | undefined {
  if (!itemId) return undefined;
  return byItemId.get(itemId);
}

/** Todos os cosméticos criados no Admin (ativos ou não). */
export function listDynamicCosmetics(): DynamicCosmetic[] {
  return Array.from(byItemId.values());
}

/** Admin: registra/atualiza um item recém-criado sem esperar o recarregamento. */
export function upsertDynamicCosmetic(item: DynamicCosmetic) {
  const list = Array.from(byItemId.values()).filter((c) => c.id !== item.id);
  list.push(item);
  setAll(list, true);
}

export async function refreshCosmeticRegistry(): Promise<void> {
  const { data, error } = await supabase
    .from("shop_items")
    .select("id, name, description, payload")
    .eq("kind", "cosmetic")
    .eq("payload->>dynamic", "true");
  // Sem sessão (visitante) a leitura falha — mantém o cache local.
  if (error || !data) return;
  const list = (
    data as Array<{ id: string; name: string; description: string | null; payload: unknown }>
  )
    .map(toDynamicCosmetic)
    .filter((c): c is DynamicCosmetic => Boolean(c));
  setAll(list, true);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Faz o componente redesenhar quando o registro muda. */
export function useCosmeticRegistryVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

if (isBrowser()) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const list = JSON.parse(raw) as DynamicCosmetic[];
      if (Array.isArray(list)) {
        byWalletKey = new Map(list.map((c) => [c.walletKey, c]));
        byItemId = new Map(list.map((c) => [c.id, c]));
      }
    }
  } catch {
    /* cache inválido — ignora */
  }
  void refreshCosmeticRegistry();
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
      void refreshCosmeticRegistry();
    }
  });
}
