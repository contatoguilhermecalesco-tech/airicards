// Partículas da capa do perfil para overlays criados no Admin (slot `overlay`).
// Um único componente leve, só com CSS: neve, pétalas, brasas subindo e névoa.
import { useMemo, useSyncExternalStore } from "react";
import type { OverlayKind } from "@/lib/cosmetic-registry";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

const COUNT: Record<OverlayKind, number> = { snow: 26, petals: 16, embers: 18, fog: 4 };

// Pseudoaleatório estável (mesma posição a cada render).
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const CSS = `
@keyframes dynFall { 0% { top: -8%; transform: translate3d(0,0,0) rotate(0deg); opacity: 0 } 10% { opacity: var(--o) } 90% { opacity: var(--o) } 100% { top: 106%; transform: translate3d(var(--dx),0,0) rotate(var(--rot)); opacity: 0 } }
@keyframes dynRise { 0% { bottom: -4%; transform: translate3d(0,0,0) scale(1); opacity: 0 } 15% { opacity: var(--o) } 100% { bottom: 104%; transform: translate3d(var(--dx),0,0) scale(.4); opacity: 0 } }
@keyframes dynFog { 0%,100% { transform: translate3d(-8%,0,0) scale(1); opacity: .35 } 50% { transform: translate3d(8%,-4%,0) scale(1.12); opacity: .6 } }
`;

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReduce(cb: () => void) {
  const mq = window.matchMedia(REDUCE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** Com "reduzir movimento" ligado, as partículas aparecem paradas (não somem). */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE_QUERY).matches,
    () => false,
  );
}

export function DynamicOverlay({ kind, color }: { kind: OverlayKind; color: string }) {
  const still = usePrefersReducedMotion();
  const parts = useMemo(
    () =>
      Array.from({ length: COUNT[kind] }, (_, i) => ({
        left: rand(i + 1) * 100,
        delay: -rand(i + 7) * 12,
        dur: 7 + rand(i + 13) * 7,
        size: rand(i + 19),
        dx: (rand(i + 23) - 0.5) * 60,
        rot: (rand(i + 29) - 0.5) * 720,
        o: 0.55 + rand(i + 31) * 0.4,
        y: 4 + rand(i + 37) * 88,
      })),
    [kind],
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <style>{CSS}</style>
      {parts.map((p, i) => {
        const vars = {
          "--dx": `${p.dx}px`,
          "--rot": `${p.rot}deg`,
          "--o": p.o,
        } as React.CSSProperties;
        if (kind === "fog") {
          return (
            <span
              key={i}
              className="absolute rounded-full blur-2xl"
              style={{
                ...vars,
                left: `${(i / COUNT.fog) * 100 - 20}%`,
                bottom: `${-10 + p.size * 30}%`,
                width: "70%",
                height: "55%",
                background: `radial-gradient(closest-side, ${color}, transparent)`,
                opacity: still ? 0.45 : undefined,
                animation: still ? undefined : `dynFog ${16 + p.dur}s ease-in-out ${p.delay}s infinite`,
              }}
            />
          );
        }
        if (kind === "embers") {
          const s = 2 + p.size * 3;
          return (
            <span
              key={i}
              className="absolute rounded-full"
              style={{
                ...vars,
                left: `${p.left}%`,
                width: s,
                height: s,
                background: color,
                boxShadow: `0 0 ${s * 3}px ${color}`,
                ...(still ? { bottom: `${p.y}%`, opacity: p.o } : {}),
                animation: still ? undefined : `dynRise ${p.dur * 0.7}s ease-out ${p.delay}s infinite`,
              }}
            />
          );
        }
        if (kind === "petals") {
          const s = 7 + p.size * 7;
          return (
            <span
              key={i}
              className="absolute"
              style={{
                ...vars,
                left: `${p.left}%`,
                width: s,
                height: s * 0.7,
                background: color,
                borderRadius: "80% 0 80% 0",
                filter: `drop-shadow(0 0 4px ${color})`,
                ...(still ? { top: `${p.y}%`, opacity: p.o, transform: `rotate(${p.rot}deg)` } : {}),
                animation: still ? undefined : `dynFall ${p.dur}s linear ${p.delay}s infinite`,
              }}
            />
          );
        }
        const s = 2 + p.size * 4;
        return (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              ...vars,
              left: `${p.left}%`,
              width: s,
              height: s,
              background: color,
              boxShadow: `0 0 ${s * 2}px ${color}`,
              ...(still ? { top: `${p.y}%`, opacity: p.o } : {}),
              animation: still ? undefined : `dynFall ${p.dur * 1.3}s linear ${p.delay}s infinite`,
            }}
          />
        );
      })}
    </div>
  );
}

/** Desenha o overlay dinâmico equipado (ou nada, para itens antigos). */
export function EquippedDynamicOverlay({ walletKey }: { walletKey: string | undefined | null }) {
  const overlay = getDynamicCosmetic(walletKey)?.config.overlay;
  if (!overlay) return null;
  return <DynamicOverlay kind={overlay.kind} color={overlay.color} />;
}
