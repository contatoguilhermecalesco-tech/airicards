// Cartão de Jogador (slot `player_card`) — no estilo dos player cards de jogos
// competitivos: uma arte vertical única que aparece em dois recortes.
//
// - Alto: vitrine no perfil (com nome, título e liga), com brilho que segue o dedo.
// - Largo: faixa de fundo atrás do jogador no ranking e no duelo.
//
// Cada recorte tem um ponto de foco em % (X: 0 = esquerda, 100 = direita;
// Y: 0 = topo, 100 = base) para escolher a parte da arte que aparece.
import { useRef, useState, type ReactNode } from "react";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
import { useProfilePlayerCard } from "@/lib/profile-avatars";

export type PlayerCardDef = {
  walletKey: string;
  name: string;
  art: string | null;
  accent: string;
  /** ponto vertical do recorte largo, em % */
  focusX: number;
  focusY: number;
  /** ponto vertical do recorte alto, em % */
  tallX: number;
  tallY: number;
};

export const DEFAULT_PLAYER_CARD = { focusX: 50, focusY: 35, tallX: 50, tallY: 50 };
/** Proporção do recorte alto (largura / altura). */
export const PLAYER_CARD_RATIO = 2 / 5;

export function playerCardByKey(walletKey: string | null | undefined): PlayerCardDef | null {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "player_card") return null;
  const c = dyn.config.playerCard ?? DEFAULT_PLAYER_CARD;
  return {
    walletKey: dyn.walletKey,
    name: dyn.name,
    art: dyn.artUrl,
    accent: dyn.config.accent ?? "#a78bfa",
    focusX: c.focusX ?? DEFAULT_PLAYER_CARD.focusX,
    focusY: c.focusY ?? DEFAULT_PLAYER_CARD.focusY,
    tallX: c.tallX ?? DEFAULT_PLAYER_CARD.tallX,
    tallY: c.tallY ?? DEFAULT_PLAYER_CARD.tallY,
  };
}

function hexA(hex: string, a: number) {
  const m = /^#([0-9a-f]{6})/i.exec(hex);
  if (!m) return hex;
  return `#${m[1]}${Math.round(a * 255)
    .toString(16)
    .padStart(2, "0")}`;
}

/* --------------------------------- Alto --------------------------------- */

export function PlayerCardTall({
  card,
  name,
  subtitle,
  footer,
  width = 150,
}: {
  card: PlayerCardDef;
  name?: string;
  subtitle?: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false);
  const [pt, setPt] = useState({ x: 0.5, y: 0.3 });

  function move(e: React.PointerEvent) {
    const r = el.current?.getBoundingClientRect();
    if (!r) return;
    setPt({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  }

  const rx = hover ? (0.5 - pt.y) * 10 : 0;
  const ry = hover ? (pt.x - 0.5) * 12 : 0;

  return (
    <div style={{ perspective: 700, width }} className="shrink-0">
      <div
        ref={el}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onPointerMove={move}
        className="relative overflow-hidden rounded-[10px] transition-transform duration-200 ease-out"
        style={{
          width,
          height: width / PLAYER_CARD_RATIO,
          transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
          background: "#0d0b14",
          boxShadow: `0 0 0 1px ${hexA(card.accent, 0.7)}, 0 18px 40px -16px ${hexA(card.accent, 0.6)}`,
        }}
      >
        {card.art ? (
          <img
            src={card.art}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: `${card.tallX}% ${card.tallY}%` }}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(170deg, ${hexA(card.accent, 0.55)}, #0d0b14 70%)`,
            }}
          />
        )}
        {/* Brilho que acompanha o ponteiro */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: hover ? 1 : 0.35,
            background: `radial-gradient(circle at ${pt.x * 100}% ${pt.y * 100}%, rgba(255,255,255,0.28), transparent 55%)`,
            mixBlendMode: "overlay",
          }}
        />
        {/* Cantos no estilo de carta de jogo */}
        <span
          aria-hidden
          className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 border-l-2 border-t-2"
          style={{ borderColor: card.accent }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 border-r-2 border-t-2"
          style={{ borderColor: card.accent }}
        />
        {(name || subtitle || footer) && (
          <div
            className="absolute inset-x-0 bottom-0 px-2.5 pb-2.5 pt-10 text-center"
            style={{
              background: `linear-gradient(to top, rgba(8,6,14,0.95), rgba(8,6,14,0.7) 55%, transparent)`,
            }}
          >
            <div
              className="mx-auto mb-1.5 h-[2px] w-8 rounded-full"
              style={{ background: card.accent, boxShadow: `0 0 8px ${card.accent}` }}
            />
            {name && (
              <p className="truncate text-[13px] font-bold uppercase tracking-[0.08em] text-white">
                {name}
              </p>
            )}
            {subtitle && <div className="mt-0.5 text-[10px] text-white/65">{subtitle}</div>}
            {footer && <div className="mt-1.5 flex justify-center">{footer}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- Largo -------------------------------- */

/**
 * Faixa de fundo. Fica `absolute inset-0` dentro de um pai `relative
 * overflow-hidden`; o conteúdo do pai continua por cima.
 */
export function PlayerCardWideBg({ card, fade = 0.82 }: { card: PlayerCardDef; fade?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {card.art ? (
        <img
          src={card.art}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: `${card.focusX}% ${card.focusY}%` }}
        />
      ) : (
        <span
          className="absolute inset-0"
          style={{ background: `linear-gradient(90deg, ${hexA(card.accent, 0.4)}, transparent)` }}
        />
      )}
      <span
        className="absolute inset-0"
        style={{
          background: `linear-gradient(90deg, rgba(8,6,14,${fade}) 0%, rgba(8,6,14,${fade * 0.5}) 50%, rgba(8,6,14,${fade * 0.6}) 100%)`,
        }}
      />
      <span
        className="absolute inset-y-0 left-0 w-[3px]"
        style={{ background: card.accent, boxShadow: `0 0 10px ${card.accent}` }}
      />
    </span>
  );
}

/** Faixa do cartão equipado por um perfil (o próprio ou outro), ou nada. */
export function ProfilePlayerCardBg({
  profileId,
  fade,
}: {
  profileId: string | undefined;
  fade?: number;
}) {
  const key = useProfilePlayerCard(profileId);
  const card = playerCardByKey(key);
  if (!card) return null;
  return <PlayerCardWideBg card={card} fade={fade} />;
}

/* ------------------------------- Provador ------------------------------- */

/** Cartão alto + exemplos dos recortes largos (criador do Admin e loja). */
export function PlayerCardStage({ card, name = "Você" }: { card: PlayerCardDef; name?: string }) {
  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-5">
      <PlayerCardTall card={card} name={name} subtitle="Liga Ouro II" width={128} />
      <div className="flex min-w-[200px] flex-1 flex-col gap-2">
        <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">
          Ranking
        </p>
        <div className="relative flex items-center gap-2 overflow-hidden rounded-lg border border-white/10 px-3 py-2.5">
          <PlayerCardWideBg card={card} />
          <span className="relative text-[10px] font-bold text-[#d7b879]">1</span>
          <span className="relative h-6 w-6 rounded-full bg-gradient-to-br from-[#6d5bd0] to-[#2a2350]" />
          <span className="relative truncate text-[11px] font-semibold text-white">{name}</span>
          <span className="relative ml-auto text-[9px] font-semibold text-amber-200">
            Ouro II · 64 LP
          </span>
        </div>
        <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">
          Duelo
        </p>
        <div className="relative overflow-hidden rounded-xl border border-white/10 p-3">
          <PlayerCardWideBg card={card} />
          <p className="relative text-[12px] font-semibold text-white">{name}</p>
          <p className="relative mt-1 text-[18px] font-semibold tabular-nums text-white">92%</p>
          <p className="relative text-[10px] text-white/60">23/25 · 48s</p>
        </div>
      </div>
    </div>
  );
}

export function PlayerCardDemo({ walletKey }: { walletKey: string }) {
  const card = playerCardByKey(walletKey);
  if (!card) return null;
  return (
    <div className="grid min-h-[300px] place-items-center bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.18),transparent_70%),#0d0b14] px-5 py-6">
      <PlayerCardStage card={card} />
    </div>
  );
}
