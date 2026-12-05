// Pingente (slot `charm`) — chaveiro pendurado no canto da carta de estudo,
// no estilo dos "buddies" de jogos: balança com física de pêndulo quando a
// carta vira, quica no acerto, chacoalha no erro e pode ser empurrado com o dedo.
//
// A física roda num requestAnimationFrame que escreve o transform direto no
// elemento (sem re-render) e para sozinha quando o pingente fica parado.
import { useEffect, useRef, useState } from "react";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

export type CharmSide = "right" | "left";
export type CharmPulseKind = "flip" | "hit" | "miss" | "poke";
export type CharmPulse = { kind: CharmPulseKind; n: number };

export type CharmDef = {
  walletKey: string;
  name: string;
  art: string | null;
  accent: string;
  /** largura do pingente em px */
  size: number;
  /** comprimento do cordão em px */
  cord: number;
  side: CharmSide;
  /** quão solto ele balança (0.5–2) */
  bounce: number;
};

export const DEFAULT_CHARM = { size: 58, cord: 30, side: "right" as CharmSide, bounce: 1 };

export function charmByKey(walletKey: string | null | undefined): CharmDef | null {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "charm") return null;
  const c = dyn.config.charm ?? DEFAULT_CHARM;
  return {
    walletKey: dyn.walletKey,
    name: dyn.name,
    art: dyn.artUrl,
    accent: dyn.config.accent ?? "#a78bfa",
    size: c.size ?? DEFAULT_CHARM.size,
    cord: c.cord ?? DEFAULT_CHARM.cord,
    side: c.side ?? DEFAULT_CHARM.side,
    bounce: c.bounce ?? DEFAULT_CHARM.bounce,
  };
}

/** Impulso (rad/s) de cada evento; o sinal alterna para não ir sempre pro mesmo lado. */
const KICK: Record<CharmPulseKind, number> = { flip: 3.2, hit: 2.2, miss: 6, poke: 4.2 };

export function CardCharm({
  charm,
  pulse,
  className = "",
}: {
  charm: CharmDef;
  pulse?: CharmPulse | null;
  className?: string;
}) {
  const swing = useRef<HTMLDivElement>(null);
  const bob = useRef<HTMLDivElement>(null);
  const state = useRef({ a: 0, v: 0, y: 0, vy: 0, raf: 0, last: 0, dir: 1, shake: 0 });
  const [, force] = useState(0);

  function run() {
    const s = state.current;
    if (s.raf) return;
    s.last = 0;
    const step = (now: number) => {
      const dt = s.last ? Math.min(0.033, (now - s.last) / 1000) : 0.016;
      s.last = now;
      // Pêndulo amortecido: mais "solto" = mola mais fraca e menos atrito.
      const k = 26 / charm.bounce;
      const c = 2.3 / Math.sqrt(charm.bounce);
      s.v += (-k * Math.sin(s.a) - c * s.v) * dt;
      s.a += s.v * dt;
      // Quique vertical (acerto) — mola rápida.
      s.vy += (-220 * s.y - 14 * s.vy) * dt;
      s.y += s.vy * dt;
      // Chacoalhada (erro): tremor que some rápido.
      s.shake *= Math.pow(0.02, dt);
      const jitter = s.shake > 0.01 ? Math.sin(now / 22) * s.shake : 0;
      if (swing.current) {
        swing.current.style.transform = `rotate(${((s.a + jitter) * 180) / Math.PI}deg)`;
      }
      if (bob.current) bob.current.style.transform = `translateY(${s.y.toFixed(2)}px)`;
      const still =
        Math.abs(s.a) < 0.002 && Math.abs(s.v) < 0.004 && Math.abs(s.y) < 0.05 && s.shake < 0.01;
      if (still || document.hidden) {
        s.raf = 0;
        return;
      }
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }

  function kick(kind: CharmPulseKind) {
    const s = state.current;
    s.dir *= -1;
    s.v += KICK[kind] * s.dir * Math.sqrt(charm.bounce);
    if (kind === "hit") s.vy -= 70;
    if (kind === "miss") s.shake = 0.35;
    run();
  }

  // Eventos vindos da tela (virar, acertar, errar).
  useEffect(() => {
    if (pulse) kick(pulse.kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulse?.n]);

  // Entrada: cai e balança ao aparecer.
  useEffect(() => {
    const s = state.current;
    s.a = 0.5;
    s.v = 0;
    run();
    force((n) => n + 1);
    return () => {
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charm.walletKey]);

  const sideStyle = charm.side === "left" ? { left: 26 } : { right: 26 };
  const filter = `drop-shadow(0 6px 10px rgba(0,0,0,0.45)) drop-shadow(0 0 8px ${charm.accent}66)`;

  return (
    <div
      className={`pointer-events-none absolute top-0 z-30 ${className}`}
      style={{ ...sideStyle, width: 0, height: 0 }}
    >
      {/* Argola presa na carta */}
      <span
        aria-hidden
        className="absolute -left-[6px] -top-[6px] h-3 w-3 rounded-full border-2"
        style={{ borderColor: charm.accent, boxShadow: `0 0 6px ${charm.accent}` }}
      />
      <div ref={swing} className="absolute left-0 top-0 origin-top" style={{ width: 0 }}>
        {/* Cordão */}
        <span
          aria-hidden
          className="absolute left-[-1px] top-0 w-[2px] rounded-full"
          style={{
            height: charm.cord,
            background: `linear-gradient(${charm.accent}, ${charm.accent}aa)`,
            boxShadow: `0 0 4px ${charm.accent}88`,
          }}
        />
        <div ref={bob} className="absolute" style={{ top: charm.cord - 2, left: -charm.size / 2 }}>
          {charm.art ? (
            <button
              type="button"
              aria-label={`Balançar ${charm.name}`}
              onClick={() => kick("poke")}
              className="pointer-events-auto block cursor-grab select-none"
              style={{ width: charm.size }}
            >
              <img
                src={charm.art}
                alt=""
                draggable={false}
                className="block h-auto w-full"
                style={{ filter }}
              />
            </button>
          ) : (
            <button
              type="button"
              aria-label={`Balançar ${charm.name}`}
              onClick={() => kick("poke")}
              className="pointer-events-auto block rounded-full"
              style={{
                width: charm.size * 0.6,
                height: charm.size * 0.6,
                marginLeft: charm.size * 0.2,
                background: `radial-gradient(circle at 35% 30%, #fff, ${charm.accent} 55%, #0008)`,
                boxShadow: `0 0 14px ${charm.accent}`,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Pingente equipado (`charm:<key>`), ou nada. */
export function EquippedCardCharm({
  walletKey,
  pulse,
}: {
  walletKey: string | null | undefined;
  pulse?: CharmPulse | null;
}) {
  const charm = charmByKey(walletKey);
  if (!charm) return null;
  return <CardCharm charm={charm} pulse={pulse} />;
}

/** Carta de exemplo com o pingente (criador do Admin e provador da loja). */
export function CharmStage({ charm }: { charm: CharmDef }) {
  const [pulse, setPulse] = useState<CharmPulse | null>(null);
  const fire = (kind: CharmPulseKind) => setPulse((p) => ({ kind, n: (p?.n ?? 0) + 1 }));
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="relative w-full max-w-[300px]">
        <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.02] px-5 py-8 text-center">
          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-primary/70">Inglês</p>
          <p className="mt-3 text-[22px] font-semibold text-white">Totally rad</p>
        </div>
        <CardCharm charm={charm} pulse={pulse} />
      </div>
      <div className="mt-10 grid w-full max-w-[300px] grid-cols-3 gap-1.5">
        {(
          [
            ["flip", "Virar"],
            ["hit", "Acertar"],
            ["miss", "Errar"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => fire(k)}
            className="min-h-9 rounded-lg border border-white/10 bg-white/[0.05] text-[11px] font-semibold text-white/85 transition active:scale-95"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Provador da loja: pingente de um item pela chave da carteira. */
export function CharmDemo({ walletKey }: { walletKey: string }) {
  const charm = charmByKey(walletKey);
  if (!charm) return null;
  return (
    <div className="grid min-h-[300px] place-items-center bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.18),transparent_70%),#0d0b14] px-5 pb-6 pt-8">
      <CharmStage charm={charm} />
    </div>
  );
}
