/**
 * Artes da aba Desafios diários.
 *
 * Para trocar uma arte, basta colocar o arquivo em `src/assets/desafios/`
 * com o nome certo — não precisa mexer em código. Exemplo:
 *   src/assets/desafios/writing-splash.webp
 *   src/assets/desafios/writing-card.webp
 *
 * Nome = `<missão>-<lugar>.<webp|png|jpg>`
 *
 * Missões: review_n, correct_n, defeat_enemies, writing, study_session, duel, final
 * Lugares e tamanhos: veja ART_SPECS abaixo (ou src/assets/desafios/LEIA-ME.md).
 *
 * Se faltar alguma arte, a página usa a próxima da lista
 * (miniatura → card → destaque) e, sem nenhuma, o emote atual da Airi.
 */
import type { MissionType } from "@/lib/daily-missions";

export type ArtKey = MissionType | "final";
export type ArtSlot = "splash" | "card" | "thumb";

export const ART_SPECS: Record<ArtSlot, { size: string; ratio: string; where: string; safe: string }> = {
  splash: {
    size: "1600 × 1000 px",
    ratio: "16:10",
    where: "Destaque grande no topo (a 'splash').",
    safe: "Personagem nos 60% da direita. Os 40% da esquerda ficam escuros/vazios para o texto. No celular corta as laterais: mantenha o rosto entre 50% e 80% da largura.",
  },
  card: {
    size: "900 × 450 px",
    ratio: "2:1",
    where: "Cards da lista (coluna à direita no computador, embaixo no celular).",
    safe: "Personagem à direita/topo. Deixe os 40% de baixo mais limpos: o nome e a recompensa ficam ali.",
  },
  thumb: {
    size: "400 × 240 px",
    ratio: "5:3",
    where: "Miniaturas do carrossel embaixo do destaque.",
    safe: "Só o rosto/ícone, bem centralizado. Opcional: sem ela, usa o card.",
  },
};

const FILES = import.meta.glob("/src/assets/desafios/*.{webp,png,jpg,jpeg}", {
  eager: true,
  import: "default",
}) as Record<string, string>;

const BY_NAME: Record<string, string> = {};
for (const [path, url] of Object.entries(FILES)) {
  const name = path.split("/").pop()!.replace(/\.(webp|png|jpe?g)$/i, "");
  BY_NAME[name] = url;
}

const FALLBACK: Record<ArtSlot, ArtSlot[]> = {
  splash: ["splash", "card"],
  card: ["card", "splash"],
  thumb: ["thumb", "card", "splash"],
};

/** Arte personalizada para a missão/lugar, ou null se ainda não existir. */
export function desafioArt(key: ArtKey, slot: ArtSlot): string | null {
  for (const s of FALLBACK[slot]) {
    const url = BY_NAME[`${key}-${s}`];
    if (url) return url;
  }
  return null;
}
