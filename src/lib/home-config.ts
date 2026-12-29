// Início: o que o Admin controla (app_settings.home). Só regras, sem banco.
// Tudo é opcional: o que não estiver aqui usa a arte e o texto do código.
import { parseFrame, type ArtFrame } from "@/lib/battle-pass";

export type HomeTileKey = "lightning" | "pass" | "missions" | "parabel" | "duel" | "exam";
export const HOME_TILE_KEYS: HomeTileKey[] = ["lightning", "pass", "missions", "parabel", "duel", "exam"];

/** Situações do destaque: há cartas para revisar, falta outra coisa, dia completo. */
export type HeroState = "review" | "pending" | "done";
export const HERO_STATES: HeroState[] = ["review", "pending", "done"];

export type HomeBlockKey = "friends" | "airi" | "trail";
export const HOME_BLOCK_KEYS: HomeBlockKey[] = ["friends", "airi", "trail"];

export type HomeTileConfig = { art?: string; frame?: ArtFrame; title?: string; note?: string; hidden?: boolean };
export type HomeHeroConfig = { art?: string; frame?: ArtFrame; title?: string };
export type HomeConfig = {
  order: HomeTileKey[];
  tiles: Partial<Record<HomeTileKey, HomeTileConfig>>;
  hero: Partial<Record<HeroState, HomeHeroConfig>>;
  hiddenBlocks: HomeBlockKey[];
};

export const HOME_TITLE_MAX = 28;
export const HOME_NOTE_MAX = 40;

export const defaultHomeConfig = (): HomeConfig => ({ order: [...HOME_TILE_KEYS], tiles: {}, hero: {}, hiddenBlocks: [] });

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const url = (v: unknown) => (typeof v === "string" && /^https:\/\//i.test(v) ? v : undefined);
/** Tira os campos vazios, para "igual ao padrão" ser sempre o mesmo JSON. */
function compact<T extends object>(o: T): T | undefined {
  const entries = Object.entries(o).filter(([, v]) => v !== undefined && v !== false);
  return entries.length ? (Object.fromEntries(entries) as T) : undefined;
}

/** Lê o que veio do banco; qualquer coisa estranha volta para o padrão. */
export function parseHomeConfig(raw: unknown): HomeConfig {
  const o = obj(raw);
  const saved = (Array.isArray(o.order) ? o.order : []).filter((k): k is HomeTileKey => HOME_TILE_KEYS.includes(k as HomeTileKey));
  // Cartaz novo no app entra no fim, mesmo com uma ordem antiga salva.
  const order = [...new Set([...saved, ...HOME_TILE_KEYS])];
  const cfg: HomeConfig = { ...defaultHomeConfig(), order };
  for (const k of HOME_TILE_KEYS) {
    const t = obj(obj(o.tiles)[k]);
    const tile = compact<HomeTileConfig>({
      art: url(t.art),
      frame: parseFrame(t.frame),
      title: text(t.title, HOME_TITLE_MAX),
      note: text(t.note, HOME_NOTE_MAX),
      hidden: t.hidden === true,
    });
    if (tile) cfg.tiles[k] = tile;
  }
  for (const k of HERO_STATES) {
    const h = obj(obj(o.hero)[k]);
    const hero = compact<HomeHeroConfig>({ art: url(h.art), frame: parseFrame(h.frame), title: text(h.title, HOME_TITLE_MAX) });
    if (hero) cfg.hero[k] = hero;
  }
  const hidden = Array.isArray(o.hiddenBlocks) ? o.hiddenBlocks : [];
  cfg.hiddenBlocks = HOME_BLOCK_KEYS.filter((k) => hidden.includes(k));
  return cfg;
}

export const sameHomeConfig = (a: HomeConfig, b: HomeConfig) =>
  JSON.stringify(parseHomeConfig(a)) === JSON.stringify(parseHomeConfig(b));
