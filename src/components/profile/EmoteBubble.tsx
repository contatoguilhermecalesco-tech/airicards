// Emote equipado no perfil: um balãozinho ao lado da foto, que todo mundo vê.
// Tocar no balão (ou no avatar, onde a tela permitir) faz o emote pular grande.
import { useEffect, useState } from "react";
import { emoteByKey } from "@/lib/duel-emotes";
import { useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";

const POP_MS = 1500;

/**
 * Coloque dentro do mesmo `relative` do avatar.
 * - `avatar`: tamanho do avatar em px (o balão se ajusta a ele).
 * - `pop`: aumente o número para fazer o emote pular (ex.: ao tocar no avatar).
 * - `interactive`: falso dentro de outro botão (ex.: linha da lista de amigos).
 */
export function EmoteBubble({
  emoteKey,
  avatar,
  pop = 0,
  interactive = true,
}: {
  emoteKey: string | null | undefined;
  avatar: number;
  pop?: number;
  interactive?: boolean;
}) {
  useCosmeticRegistryVersion();
  const emote = emoteByKey(emoteKey);
  const [popping, setPopping] = useState(0);

  // Pulo pedido de fora (toque no avatar).
  useEffect(() => {
    if (pop > 0) setPopping((n) => n + 1);
  }, [pop]);
  useEffect(() => {
    if (!popping) return;
    const t = window.setTimeout(() => setPopping(0), POP_MS);
    return () => window.clearTimeout(t);
  }, [popping]);

  if (!emote) return null;
  const size = Math.max(26, Math.round(avatar * 0.46));
  const big = Math.round(Math.max(avatar * 1.35, 88));
  const style: React.CSSProperties = {
    width: size,
    height: size,
    top: -Math.round(avatar * 0.1),
    right: -Math.round(size * 0.55),
  };
  const face = (
    <>
      <span className="emote-bubble-tail" aria-hidden />
      <img src={emote.art} alt="" draggable={false} className="relative h-[86%] w-[86%] object-contain" />
    </>
  );

  return (
    <>
      {interactive ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPopping((n) => n + 1);
          }}
          aria-label={`Emote equipado: ${emote.name}. Toque para reagir`}
          title={emote.name}
          className="emote-bubble absolute z-30 grid place-items-center transition-transform hover:scale-110 active:scale-95"
          style={style}
        >
          {face}
        </button>
      ) : (
        <span className="emote-bubble absolute z-30 grid place-items-center" style={style} role="img" aria-label={`Emote: ${emote.name}`}>
          {face}
        </span>
      )}
      {popping > 0 && (
        <span
          key={popping}
          aria-hidden
          className="emote-pop pointer-events-none absolute z-40"
          style={{ width: big, height: big, left: "50%", bottom: "35%", marginLeft: -big / 2 }}
        >
          <img src={emote.art} alt="" className="h-full w-full object-contain" draggable={false} />
        </span>
      )}
    </>
  );
}
