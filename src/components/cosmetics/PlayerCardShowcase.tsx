// Cartão de Jogador no perfil:
// - a arte vira a capa do topo do perfil (PlayerCardCover);
// - no celular, um botão "Ver cartão" abre o cartão inteiro em tela cheia;
// - no computador, o perfil mostra o cartão ao lado das informações.
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  PLAYER_CARD_RATIO,
  PlayerCardTall,
  PlayerCardWideBg,
  playerCardByKey,
  type PlayerCardDef,
} from "@/components/cosmetics/PlayerCard";

/** Arte do cartão como fundo do topo do perfil (fica atrás dos efeitos). */
export function PlayerCardCover({ card }: { card: PlayerCardDef }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {card.art ? (
        <img
          src={card.art}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full scale-[1.02] object-cover"
          style={{ objectPosition: `${card.focusX}% ${card.focusY}%` }}
        />
      ) : (
        <span
          className="absolute inset-0"
          style={{ background: `linear-gradient(135deg, ${card.accent}66, #0d0b14 75%)` }}
        />
      )}
      {/* Escurece um pouco para o avatar e os efeitos aparecerem por cima */}
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,6,14,0.15)_0%,rgba(8,6,14,0.35)_55%,rgba(8,6,14,0.8)_100%)]" />
      <span
        className="absolute inset-x-0 bottom-0 h-[2px]"
        style={{ background: card.accent, boxShadow: `0 0 12px ${card.accent}` }}
      />
    </span>
  );
}

/** Botão compacto com a miniatura do cartão. */
export function PlayerCardViewButton({
  card,
  onClick,
  className = "",
}: {
  card: PlayerCardDef;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] py-1 pl-1 pr-3 text-[12px] font-semibold text-white/85 transition hover:bg-white/[0.1] active:scale-[0.97] ${className}`}
      style={{ boxShadow: `0 6px 18px -10px ${card.accent}` }}
    >
      <span
        className="relative h-7 w-[18px] overflow-hidden rounded-[3px]"
        style={{ boxShadow: `0 0 0 1px ${card.accent}` }}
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
          <span className="absolute inset-0" style={{ background: card.accent }} />
        )}
      </span>
      Ver cartão
    </button>
  );
}

/** Largura do cartão em tela cheia, cabendo na tela. */
function lightboxWidth() {
  if (typeof window === "undefined") return 260;
  return Math.round(Math.min(300, window.innerWidth * 0.74, (window.innerHeight - 140) * PLAYER_CARD_RATIO));
}

/** Tela cheia com o cartão. `render` recebe a largura a usar. */
export function PlayerCardLightbox({
  open,
  onClose,
  render,
}: {
  open: boolean;
  onClose: () => void;
  render: (width: number) => ReactNode;
}) {
  const [width, setWidth] = useState(lightboxWidth);
  useEffect(() => {
    if (!open) return;
    setWidth(lightboxWidth());
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onResize = () => setWidth(lightboxWidth());
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cartão de jogador"
      className="fixed inset-0 z-[140] grid place-items-center bg-black/80 p-6 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/[0.06] text-white/80 transition hover:bg-white/[0.12]"
      >
        <X className="h-5 w-5" strokeWidth={2.25} />
      </button>
      <div className="animate-in zoom-in-95 duration-300" onClick={(e) => e.stopPropagation()}>
        {render(width)}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------- Provador ------------------------------- */

const MOCK_LABEL = "text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40";

/** Miniatura do perfil no modo novo: capa de borda a borda + cartão ao lado. */
function ProfileMock({ card, name }: { card: PlayerCardDef; name: string }) {
  return (
    <div className="relative w-full">
      <div className="relative h-20 overflow-hidden">
        <PlayerCardCover card={card} />
        <span className="absolute right-2 top-2 rounded-md border border-white/15 bg-black/50 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-white/85">
          Streak 12d
        </span>
      </div>
      <div className="relative mx-3 flex gap-3 rounded-b-xl border border-t-0 border-white/10 bg-[#1e1f22] px-3 pb-3">
        <div className="relative z-10 -mt-14 shrink-0">
          <PlayerCardTall card={card} name={name} subtitle="Ouro II" width={84} />
        </div>
        <div className="min-w-0 flex-1 pt-1 text-center">
          <span className="relative mx-auto -mt-7 block h-12 w-12 rounded-full border-[3px] border-[#1e1f22] bg-gradient-to-br from-[#6d5bd0] to-[#2a2350]" />
          <p className="mt-1 truncate text-[12px] font-semibold text-white">{name}</p>
          <p className="text-[9px] text-white/45">online agora</p>
          <div className="mt-2 grid grid-cols-2 gap-1">
            {["Ouro II", "128 ✦", "12d", "6"].map((v) => (
              <span key={v} className="rounded-md border border-white/10 bg-white/[0.04] py-1 text-[9px] font-semibold text-white/70">
                {v}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Prévia do cartão: perfil (capa + cartão), celular, ranking e duelo. */
export function PlayerCardStage({ card, name = "Você" }: { card: PlayerCardDef; name?: string }) {
  return (
    <div className="flex w-full flex-col gap-3">
      <div>
        <p className={`${MOCK_LABEL} mb-1.5`}>Perfil · capa e cartão ao lado</p>
        <ProfileMock card={card} name={name} />
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <div className="shrink-0">
          <p className={`${MOCK_LABEL} mb-1.5`}>Celular</p>
          <div className="w-[110px] overflow-hidden rounded-lg border border-white/10 bg-[#1e1f22]">
            <div className="relative h-12 overflow-hidden">
              <PlayerCardCover card={card} />
            </div>
            <span className="relative mx-auto -mt-4 block h-8 w-8 rounded-full border-2 border-[#1e1f22] bg-gradient-to-br from-[#6d5bd0] to-[#2a2350]" />
            <p className="mt-0.5 text-center text-[9px] font-semibold text-white">{name}</p>
            <div className="my-1.5 flex justify-center">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] py-0.5 pl-0.5 pr-1.5 text-[8px] font-semibold text-white/80">
                <span className="relative h-3.5 w-[9px] overflow-hidden rounded-[2px]" style={{ boxShadow: `0 0 0 1px ${card.accent}` }}>
                  {card.art && (
                    <img src={card.art} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${card.tallX}% ${card.tallY}%` }} />
                  )}
                </span>
                Ver cartão
              </span>
            </div>
          </div>
        </div>
        <div className="flex min-w-[180px] flex-1 flex-col gap-2">
          <p className={MOCK_LABEL}>Ranking</p>
          <div className="relative flex items-center gap-2 overflow-hidden rounded-lg border border-white/10 px-3 py-2.5">
            <PlayerCardWideBg card={card} />
            <span className="relative text-[10px] font-bold text-[#d7b879]">1</span>
            <span className="relative h-6 w-6 rounded-full bg-gradient-to-br from-[#6d5bd0] to-[#2a2350]" />
            <span className="relative truncate text-[11px] font-semibold text-white">{name}</span>
            <span className="relative ml-auto text-[9px] font-semibold text-amber-200">Ouro II · 64 LP</span>
          </div>
          <p className={MOCK_LABEL}>Duelo</p>
          <div className="relative overflow-hidden rounded-xl border border-white/10 p-3">
            <PlayerCardWideBg card={card} />
            <p className="relative text-[12px] font-semibold text-white">{name}</p>
            <p className="relative mt-1 text-[18px] font-semibold tabular-nums text-white">92%</p>
            <p className="relative text-[10px] text-white/60">23/25 · 48s</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlayerCardDemo({ walletKey }: { walletKey: string }) {
  const card = playerCardByKey(walletKey);
  if (!card) return null;
  return (
    <div className="grid min-h-[300px] place-items-center bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.18),transparent_70%),#0d0b14] px-4 py-5">
      <PlayerCardStage card={card} />
    </div>
  );
}
