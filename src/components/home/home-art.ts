// Artes e nomes padrão do Início. O Admin troca por cima (home-config.ts).
import duelArt from "@/assets/home/duelo.webp";
import lightningArt from "@/assets/home/relampago.webp";
import missionsArt from "@/assets/home/missoes.webp";
import parabelArt from "@/assets/home/parabel.webp";
import passArt from "@/assets/home/passe.webp";
import examArt from "@/assets/home/prova.webp";
import doneArt from "@/assets/desafios/final-splash.webp";
import reviewArt from "@/assets/desafios/review_n-splash.webp";
import studyArt from "@/assets/desafios/study_session-splash.webp";
import { PASS_ART, type ArtFrame } from "@/lib/battle-pass";
import type { HeroState, HomeConfig, HomeTileKey } from "@/lib/home-config";

/** Cartaz em pé: rosto no meio e no alto. */
export const TILE_FRAME: ArtFrame = { mx: 50, my: 18, mz: 1, dx: 50, dy: 18, dz: 1 };
/** Destaque deitado: a Airi fica à direita da arte. */
export const HERO_FRAME: ArtFrame = { mx: 69, my: 30, mz: 1, dx: 50, dy: 32, dz: 1 };

export const TILE_DEFAULTS: Record<HomeTileKey, { art: string; title: string }> = {
  lightning: { art: lightningArt, title: "Desafio relâmpago" },
  pass: { art: passArt, title: "Passe" },
  missions: { art: missionsArt, title: "Missões diárias" },
  parabel: { art: parabelArt, title: "Parabel" },
  duel: { art: duelArt, title: "Duelo" },
  exam: { art: examArt, title: "Prova do mês" },
};

export const HERO_DEFAULTS: Record<HeroState, { art: string; title: string }> = {
  review: { art: reviewArt, title: "Hora de aprender" },
  pending: { art: studyArt, title: "Quase lá" },
  done: { art: doneArt, title: "Tudo em dia!" },
};

export type TileLook = { art: string; frame: ArtFrame; title: string; note?: string };

/** Como o cartaz aparece: Admin → (Passe) fundo da temporada → padrão. */
export function tileLook(cfg: HomeConfig, key: HomeTileKey): TileLook {
  const t = cfg.tiles[key];
  const season = key === "pass" && !t?.art ? PASS_ART.background : undefined;
  return {
    art: t?.art ?? season ?? TILE_DEFAULTS[key].art,
    frame: t?.frame ?? (season ? PASS_ART.backgroundFrame : undefined) ?? TILE_FRAME,
    title: t?.title ?? TILE_DEFAULTS[key].title,
    note: t?.note,
  };
}

export function heroLook(cfg: HomeConfig, state: HeroState) {
  const h = cfg.hero[state];
  return { art: h?.art ?? HERO_DEFAULTS[state].art, frame: h?.frame ?? HERO_FRAME, title: h?.title ?? HERO_DEFAULTS[state].title };
}
