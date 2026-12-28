// Cartaz da faixa "Jogar agora": arte inteira, nome e uma linha de situação.
import { Link, type LinkProps } from "@tanstack/react-router";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

import type { ArtFrame } from "@/lib/battle-pass";

export type GameTileProps = {
  art: string;
  /** Ponto da arte que fica visível e zoom (o cartaz usa os valores do celular). */
  frame: ArtFrame;
  title: string;
  status: ReactNode;
  /** Texto do Admin no lugar da situação automática. */
  note?: string;
  /** Tem algo esperando por você: a situação ganha cor. */
  ready?: boolean;
  done?: boolean;
  /** Fechado por agora (arte apagada, sem clique). */
  off?: boolean;
  /** Prévia no Admin: sempre do tamanho do celular. */
  preview?: boolean;
  to?: LinkProps["to"];
  onClick?: () => void;
};

const BOX =
  "group relative block h-[196px] w-[148px] shrink-0 overflow-hidden rounded-xl bg-[#17151d] text-left outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-[176px] lg:h-[236px] lg:w-full";

export function GameTile({ art, frame, title, status, note, ready, done, off, preview, to, onClick }: GameTileProps) {
  const focus = `${frame.mx}% ${frame.my}%`;
  const body = (
    <>
      <img
        src={art}
        alt=""
        loading="lazy"
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover transition duration-500 motion-safe:group-hover:scale-[1.05] ${off ? "opacity-40 grayscale" : done ? "opacity-60" : ""}`}
        style={{ objectPosition: focus, transformOrigin: focus, transform: frame.mz > 1 ? `scale(${frame.mz})` : undefined }}
      />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#0c0b10] via-[#0c0b10]/75 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 block p-3">
        <span className="block text-[14px] font-semibold leading-tight text-white">{title}</span>
        <span className={`mt-1 flex items-start gap-1 text-[12px] leading-snug ${ready ? "font-medium text-[#d3bfff]" : "text-white/65"}`}>
          {done && <Check aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={2.75} />}
          <span className="line-clamp-2 min-w-0">{note ?? status}</span>
        </span>
      </span>
      {/* Filete por cima da arte, para ela não ganhar borda recortada */}
      <span aria-hidden className={`absolute inset-0 rounded-xl ring-1 ring-inset transition ${ready ? "ring-primary/50 group-hover:ring-primary" : "ring-white/10 group-hover:ring-white/25"}`} />
    </>
  );
  if (to) return <Link to={to} className={BOX}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={BOX}>{body}</button>;
  return <div className={preview ? BOX.replace(/ (sm|lg):\S+/g, "") : BOX}>{body}</div>;
}
