// Moldura de deck — cosmético do slot `deck_frame` (Biblioteca).
//
// Com arte: a imagem é fatiada em 9 partes (border-image). Os 4 cantos ficam
// intactos e as bordas esticam, então a mesma arte serve no card grande, na
// linha da lista e no ícone pequeno. Sem arte: borda dupla na cor do item.
import type { CSSProperties } from "react";
import type { Deck } from "@/lib/flashcards-store";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
import type { WalletState } from "@/lib/wallet-store";

export type DeckFrameDef = {
  walletKey: string;
  name: string;
  art: string | null;
  accent: string;
  glow: string;
  slice: number;
  width: number;
  outset: number;
};

export const DEFAULT_DECK_FRAME_FIT = { slice: 30, width: 22, outset: 6 };

/** Moldura pela chave da carteira (`deck_frame:<key>`). */
export function deckFrameByKey(walletKey: string | null | undefined): DeckFrameDef | null {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "deck_frame") return null;
  const fit = dyn.config.deckFrame ?? DEFAULT_DECK_FRAME_FIT;
  const accent = dyn.config.accent ?? "#a78bfa";
  return {
    walletKey: dyn.walletKey,
    name: dyn.name,
    art: dyn.artUrl,
    accent,
    glow: dyn.config.glow ?? `${accent}4d`,
    slice: fit.slice,
    width: fit.width,
    outset: fit.outset,
  };
}

/**
 * Moldura que vale para um deck: a escolhida no deck ("none" = sem) ou, se
 * nenhuma, a padrão equipada no perfil. Só vale o que está na carteira.
 */
export function effectiveDeckFrame(
  deck: Pick<Deck, "frame">,
  wallet: Pick<WalletState, "cosmetics" | "equipped">,
): DeckFrameDef | null {
  if (deck.frame === "none") return null;
  const key = deck.frame || wallet.equipped.deck_frame;
  if (!key || !wallet.cosmetics.includes(key)) return null;
  return deckFrameByKey(key);
}

/** Escala a moldura para um tamanho menor (ex.: ícone de 40px). */
export function scaleDeckFrame(frame: DeckFrameDef, factor: number): DeckFrameDef {
  return {
    ...frame,
    width: Math.max(4, Math.round(frame.width * factor)),
    outset: Math.round(frame.outset * factor),
  };
}

/** Brilho externo do card emoldurado. */
export function deckFrameGlow(frame: DeckFrameDef | null): CSSProperties | undefined {
  if (!frame) return undefined;
  return { boxShadow: `0 0 0 1px ${frame.accent}33, 0 14px 36px -14px ${frame.glow}` };
}

/**
 * Camada da moldura. Fica por cima do card (posicionada no pai relativo) e
 * não bloqueia toques. `radius` só se aplica à moldura sem arte.
 */
export function DeckFrameOverlay({
  frame,
  radius = 26,
}: {
  frame: DeckFrameDef | null;
  radius?: number;
}) {
  if (!frame) return null;
  if (!frame.art) {
    return (
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-20"
        style={{
          borderRadius: radius,
          boxShadow: `inset 0 0 0 2px ${frame.accent}, inset 0 0 0 4px rgba(0,0,0,0.35), inset 0 0 0 5px ${frame.accent}80, 0 0 18px ${frame.glow}`,
        }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute z-20"
      style={{
        inset: -frame.outset,
        borderStyle: "solid",
        borderWidth: frame.width,
        borderImageSource: `url("${frame.art}")`,
        borderImageSlice: `${frame.slice}%`,
        borderImageRepeat: "stretch",
        filter: `drop-shadow(0 2px 6px ${frame.glow})`,
      }}
    />
  );
}

/** Card de deck de exemplo com a moldura (provador da loja). */
export function DeckFrameDemo({ walletKey }: { walletKey: string }) {
  const frame = deckFrameByKey(walletKey);
  if (!frame) return null;
  return (
    <div className="grid min-h-[230px] place-items-center bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.18),transparent_70%),#0d0b14] px-6 py-8">
      <div className="relative w-full max-w-[280px]">
        <div
          className="relative overflow-hidden rounded-[26px] border border-white/10 bg-white/[0.05] p-4"
          style={deckFrameGlow(frame)}
        >
          <div className="flex items-start gap-3">
            <span className="h-12 w-12 shrink-0 rounded-[16px] bg-gradient-to-br from-violet-500 to-fuchsia-600" />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold text-white">Verbos irregulares</p>
              <p className="text-[12px] text-white/55">42 cartas · 8 revisar</p>
            </div>
          </div>
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10">
            <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-600" />
          </div>
        </div>
        <DeckFrameOverlay frame={frame} radius={26} />
      </div>
    </div>
  );
}
