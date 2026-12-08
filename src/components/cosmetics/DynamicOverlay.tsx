// Partículas da capa do perfil para overlays criados no Admin (slot `overlay`).
//
// Dois modos:
// - "Clássica" (CSS): o mesmo motor das "Rosas do Crepúsculo" — queda que
//   cruza a capa, balanço, profundidade (desfoque) e halo — na cor escolhida.
// - "Profundidade 3D": cena Three.js (ParticleOverlay3D), carregada só no
//   cliente, com a versão CSS como reserva sem WebGL.
//
// Com "reduzir movimento" ligado, os dois continuam se mexendo (como as Rosas),
// só que mais devagar e com menos partículas.
//
// No modo CSS cada partícula fica num trilho da altura da capa; o trilho é que
// se move (translate em % do próprio trilho = altura da capa), então a queda
// cruza a capa inteira só com transform — leve para a GPU.
import { lazy, Suspense, useMemo, useSyncExternalStore } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { motionSettings, type OverlayMotion } from "@/lib/overlay-motion";
import type { OverlayKind } from "@/lib/cosmetic-registry";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

const ParticleOverlay3D = lazy(() => import("./ParticleOverlay3D"));

// Quantidade padrão por tipo quando o item não define "Quantidade".
const COUNT: Record<OverlayKind, number> = {
  petals: 22,
  paper: 18,
  snow: 34,
  embers: 26,
  fog: 5,
  bounce: 8,
};

// Pseudoaleatório estável (mesma posição a cada render).
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/* --------------------------- Cores a partir de uma --------------------------- */

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Mistura a cor com branco (t>0) ou preto (t<0). */
function shade(hex: string, t: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const target = t >= 0 ? 255 : 0;
  const k = Math.abs(t);
  const [r, g, b] = rgb.map((c) => Math.round(c + (target - c) * k));
  return `rgb(${r}, ${g}, ${b})`;
}
function alpha(hex: string, a: number): string {
  const rgb = parseHex(hex);
  return rgb ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})` : hex;
}
/** 4 degradês da mesma família (claro → cor → escuro), como os das Rosas. */
function tintsFor(color: string, color2: string): string[] {
  return [
    `linear-gradient(135deg, ${shade(color, 0.6)} 0%, ${color} 55%, ${shade(color, -0.45)} 100%)`,
    `linear-gradient(135deg, ${shade(color, 0.45)} 0%, ${shade(color, -0.15)} 60%, ${shade(color, -0.65)} 100%)`,
    `linear-gradient(135deg, ${shade(color2, 0.55)} 0%, ${color2} 55%, ${shade(color2, -0.4)} 100%)`,
    `linear-gradient(135deg, ${shade(color, 0.75)} 0%, ${shade(color, 0.2)} 55%, ${shade(color, -0.3)} 100%)`,
  ];
}

/* ------------------------------- Animações ------------------------------- */

const CSS = `
@keyframes dynoFall { 0% { transform: translate3d(0,-14%,0); opacity: 0 } 8% { opacity: var(--o) } 92% { opacity: var(--o) } 100% { transform: translate3d(var(--dx),104%,0); opacity: 0 } }
@keyframes dynoRise { 0% { transform: translate3d(0,104%,0); opacity: 0 } 12% { opacity: var(--o) } 80% { opacity: var(--o) } 100% { transform: translate3d(var(--dx),-10%,0); opacity: 0 } }
@keyframes dynoSway { 0%,100% { transform: translateX(-7px) rotate(-10deg) } 50% { transform: translateX(7px) rotate(10deg) } }
@keyframes dynoSpin { from { transform: rotate(0deg) } to { transform: rotate(var(--rot)) } }
@keyframes dynoFlutter { 0%,100% { transform: rotate3d(1,.4,0,0deg) } 50% { transform: rotate3d(1,.4,0,160deg) } }
@keyframes dynoPulse { 0%,100% { transform: scale(1); opacity: 1 } 50% { transform: scale(.55); opacity: .55 } }
@keyframes dynoFog { 0%,100% { transform: translate3d(-8%,0,0) scale(1); opacity: .35 } 50% { transform: translate3d(8%,-4%,0) scale(1.12); opacity: .65 } }
@keyframes dynoHalo { 0%,100% { opacity: .4; transform: scale(1) } 50% { opacity: .8; transform: scale(1.08) } }
@keyframes dynoBounce {
  0%   { transform: translate3d(0,-20%,0); opacity: 0; animation-timing-function: cubic-bezier(.5,0,1,.6) }
  4%   { opacity: 1 }
  30%  { transform: translate3d(0,calc(100% - var(--s)),0); animation-timing-function: cubic-bezier(0,.45,.45,1) }
  40%  { transform: translate3d(calc(var(--dx) * .25),calc(100% - var(--s) - 26%),0); animation-timing-function: cubic-bezier(.55,0,1,.55) }
  50%  { transform: translate3d(calc(var(--dx) * .5),calc(100% - var(--s)),0); animation-timing-function: cubic-bezier(0,.45,.45,1) }
  56%  { transform: translate3d(calc(var(--dx) * .62),calc(100% - var(--s) - 9%),0); animation-timing-function: cubic-bezier(.55,0,1,.55) }
  62%, 90% { transform: translate3d(calc(var(--dx) * .75),calc(100% - var(--s)),0); opacity: 1 }
  100% { transform: translate3d(calc(var(--dx) * .75),calc(100% - var(--s)),0); opacity: 0 }
}
@keyframes dynoSquash {
  0%, 22%  { transform: scale(1,1) rotate(0deg) }
  28%      { transform: scale(.86,1.16) rotate(var(--tilt)) }
  30%      { transform: scale(1.38,.62) rotate(0deg) }
  34%      { transform: scale(.88,1.12) }
  38%, 48% { transform: scale(1,1) rotate(calc(var(--tilt) * -1)) }
  50%      { transform: scale(1.22,.78) rotate(0deg) }
  53%      { transform: scale(.95,1.05) }
  56%, 61% { transform: scale(1,1) }
  62%      { transform: scale(1.1,.9) }
  65%, 74% { transform: scale(1,1) rotate(0deg) }
  78%      { transform: scale(1,1) rotate(var(--tilt)) }
  82%      { transform: scale(1,1) rotate(calc(var(--tilt) * -1)) }
  86%, 100% { transform: scale(1,1) rotate(0deg) }
}
@keyframes dynoPuff {
  0%, 27%  { transform: translateX(calc(-50% + var(--dx) * 0)) scale(.2,.2); opacity: 0 }
  30%      { transform: translateX(calc(-50% + var(--dx) * 0)) scale(1,1); opacity: .5 }
  40%      { transform: translateX(calc(-50% + var(--dx) * 0.25)) scale(.55,.55); opacity: .2 }
  50%      { transform: translateX(calc(-50% + var(--dx) * 0.5)) scale(.95,.95); opacity: .45 }
  56%      { transform: translateX(calc(-50% + var(--dx) * 0.62)) scale(.8,.8); opacity: .3 }
  62%, 90% { transform: translateX(calc(-50% + var(--dx) * 0.75)) scale(.9,.9); opacity: .42 }
  100%     { transform: translateX(calc(-50% + var(--dx) * 0.75)) scale(.9,.9); opacity: 0 }
}
`;

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReduce(cb: () => void) {
  const mq = window.matchMedia(REDUCE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE_QUERY).matches,
    () => false,
  );
}

// Recortes do "papel" (fragmentos geométricos tipo jianzhi).
const PAPER_SHAPES = [
  "polygon(50% 0, 100% 38%, 82% 100%, 18% 100%, 0 38%)",
  "polygon(0 0, 100% 20%, 70% 100%)",
  "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)",
  "polygon(10% 0, 100% 10%, 90% 100%, 0 80%)",
];

export type DynamicOverlayProps = OverlayMotion & {
  kind: OverlayKind;
  color: string;
  /** Cor de brilho/destaque (padrão: a própria cor principal). */
  color2?: string;
  /** PNG de uma partícula (opcional): substitui o desenho padrão. */
  artUrl?: string | null;
  /** Halo de luz no topo e na base da capa. */
  halo?: boolean;
};

function CssOverlay({
  kind,
  color,
  color2,
  artUrl,
  speed,
  density,
  size,
  halo = true,
  calm,
}: DynamicOverlayProps & { calm: boolean }) {
  const glow = color2 || color;
  const settings = motionSettings({ speed, density, size });
  // Tempo de cada ciclo: maior = mais lento.
  const slow = (calm ? 1.7 : 1) / settings.speed;
  const base = density === undefined ? COUNT[kind] : settings.density;
  const count = kind === "fog" ? Math.min(base, 8) : base;

  const parts = useMemo(() => {
    const n = Math.max(2, Math.round(count * (calm ? 0.65 : 1)));
    const tints = tintsFor(color, glow);
    return Array.from({ length: n }, (_, i) => ({
      left: rand(i + 1) * 100,
      delay: -rand(i + 7) * 14,
      dur: 7 + rand(i + 13) * 8,
      size: rand(i + 19),
      dx: (rand(i + 23) - 0.5) * 120,
      rot: (rand(i + 29) > 0.5 ? 1 : -1) * (180 + rand(i + 41) * 360),
      o: 0.55 + rand(i + 31) * 0.4,
      blur: rand(i + 37) < 0.22,
      tint: tints[Math.floor(rand(i + 43) * tints.length)],
      shape: PAPER_SHAPES[Math.floor(rand(i + 47) * PAPER_SHAPES.length)],
    }));
  }, [count, calm, color, glow]);

  const anim = (name: string, dur: number, delay: number, easing = "linear") =>
    `${name} ${(dur * slow).toFixed(2)}s ${easing} ${(delay * slow).toFixed(2)}s infinite`;
  const sz = settings.size;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <style>{CSS}</style>

      {halo && (
        <>
          <span
            className="absolute left-[-20%] top-0 h-[60%] w-[140%]"
            style={{
              background: `radial-gradient(ellipse at 50% 0%, ${alpha(color, 0.34)}, ${alpha(glow, 0.16)} 45%, transparent 70%)`,
              filter: "blur(2px)",
              animation: `dynoHalo ${(4.5 * (calm ? 1.7 : 1)).toFixed(2)}s ease-in-out infinite`,
            }}
          />
          <span
            className="absolute inset-x-0 bottom-0 h-[45%]"
            style={{
              background: `linear-gradient(to top, ${alpha(color, kind === "embers" ? 0.3 : 0.2)}, transparent)`,
              animation: `dynoHalo ${(4.5 * (calm ? 1.7 : 1)).toFixed(2)}s ease-in-out 1.2s infinite`,
            }}
          />
        </>
      )}

      {parts.map((p, i) => {
        const vars = {
          "--dx": `${p.dx.toFixed(0)}px`,
          "--rot": `${p.rot.toFixed(0)}deg`,
          "--o": p.o.toFixed(2),
        } as React.CSSProperties;

        if (kind === "fog" && !artUrl) {
          return (
            <span
              key={i}
              className="absolute rounded-full blur-2xl"
              style={{
                left: `${(i / parts.length) * 100 - 20}%`,
                bottom: `${-10 + p.size * 30}%`,
                width: `${70 * sz}%`,
                height: `${55 * sz}%`,
                background: `radial-gradient(closest-side, ${i % 2 ? glow : color}, transparent)`,
                animation: anim("dynoFog", 16 + p.dur, p.delay, "ease-in-out"),
              }}
            />
          );
        }

        // Quicar: cai, bate no fundo da capa achatando ("ploft"), quica duas
        // vezes, se acomoda balançando e some. A sombra fica no chão.
        if (kind === "bounce") {
          const s = (artUrl ? 26 + p.size * 18 : 18 + p.size * 12) * sz;
          const dur = p.dur * 0.62;
          const left = 3 + p.left * 0.88;
          const bvars = {
            ...vars,
            "--s": `${s.toFixed(1)}px`,
            "--dx": `${(p.dx * 0.5).toFixed(0)}px`,
            "--tilt": `${(rand(i + 53) > 0.5 ? 1 : -1) * (6 + rand(i + 59) * 8)}deg`,
          } as React.CSSProperties;
          return (
            <span key={i}>
              <span
                className="absolute bottom-0 rounded-[50%]"
                style={{
                  ...bvars,
                  left: `calc(${left}% + ${(s / 2).toFixed(1)}px)`,
                  width: s * 1.1,
                  height: s * 0.22,
                  marginBottom: -s * 0.08,
                  background: "radial-gradient(closest-side, rgba(0,0,0,.55), transparent)",
                  opacity: 0,
                  animation: anim("dynoPuff", dur, p.delay),
                }}
              />
              <span
                className="absolute top-0 h-full"
                style={{
                  ...bvars,
                  left: `${left}%`,
                  width: s,
                  opacity: 0,
                  animation: anim("dynoBounce", dur, p.delay),
                  filter: p.blur ? "blur(1px)" : undefined,
                }}
              >
                <span
                  className="block"
                  style={{ transformOrigin: "50% 100%", animation: anim("dynoSquash", dur, p.delay) }}
                >
                  {artUrl ? (
                    <img
                      src={artUrl}
                      alt=""
                      draggable={false}
                      className="block object-contain"
                      style={{ width: s, height: s, filter: `drop-shadow(0 0 4px ${alpha(glow, 0.45)})` }}
                    />
                  ) : (
                    <span
                      className="relative block"
                      style={{
                        width: s,
                        height: s * 0.78,
                        background: p.tint,
                        borderRadius: "50% 50% 42% 42% / 62% 62% 38% 38%",
                        boxShadow: `0 0 6px ${alpha(glow, 0.5)}, inset 0 -3px 5px rgba(0,0,0,.22), inset 0 3px 4px rgba(255,255,255,.3)`,
                      }}
                    >
                      <span className="absolute rounded-full bg-black/80" style={{ left: "32%", top: "42%", width: s * 0.09, height: s * 0.12 }} />
                      <span className="absolute rounded-full bg-black/80" style={{ right: "32%", top: "42%", width: s * 0.09, height: s * 0.12 }} />
                    </span>
                  )}
                </span>
              </span>
            </span>
          );
        }

        // Trilho da altura da capa: é ele que cai (ou sobe).
        const rail = (child: React.ReactNode, w: number, rise = false) => (
          <span
            key={i}
            className="absolute top-0 h-full"
            style={{
              ...vars,
              left: `${p.left}%`,
              width: w,
              opacity: 0,
              animation: anim(rise ? "dynoRise" : "dynoFall", rise ? p.dur * 0.75 : p.dur, p.delay),
              filter: p.blur ? "blur(1.5px)" : undefined,
            }}
          >
            {child}
          </span>
        );

        // Partícula com arte própria (PNG enviado no Admin).
        if (artUrl) {
          const s = (14 + p.size * 12) * sz;
          return rail(
            <span
              className="block"
              style={{ animation: anim("dynoSway", p.dur * 0.35, p.delay, "ease-in-out") }}
            >
              <img
                src={artUrl}
                alt=""
                draggable={false}
                className="block object-contain"
                style={{
                  width: s,
                  height: s,
                  filter: `drop-shadow(0 0 5px ${alpha(glow, 0.55)})`,
                  animation: anim("dynoSpin", p.dur, p.delay),
                }}
              />
            </span>,
            s,
            kind === "embers",
          );
        }

        if (kind === "embers") {
          const s = (3 + p.size * 5) * sz;
          return rail(
            <span
              className="block rounded-full"
              style={{
                width: s,
                height: s,
                background: `radial-gradient(circle, ${shade(glow, 0.7)}, ${color} 60%)`,
                boxShadow: `0 0 ${s * 2}px ${color}, 0 0 ${s * 4}px ${alpha(glow, 0.6)}`,
                animation: anim("dynoPulse", 1.4 + p.size * 1.6, p.delay, "ease-in-out"),
              }}
            />,
            s,
            true,
          );
        }

        if (kind === "snow") {
          const s = (3 + p.size * 6) * sz;
          return rail(
            <span
              className="block"
              style={{ animation: anim("dynoSway", p.dur * 0.4, p.delay, "ease-in-out") }}
            >
              <span
                className="block rounded-full"
                style={{
                  width: s,
                  height: s,
                  background: `radial-gradient(circle, #fff 0%, ${shade(color, 0.7)} 45%, ${alpha(color, 0)} 72%)`,
                  boxShadow: `0 0 ${s * 1.5}px ${alpha(glow, 0.7)}`,
                }}
              />
            </span>,
            s,
          );
        }

        if (kind === "paper") {
          const s = (9 + p.size * 12) * sz;
          return rail(
            <span
              className="block"
              style={{ animation: anim("dynoSway", p.dur * 0.35, p.delay, "ease-in-out") }}
            >
              <span className="block" style={{ animation: anim("dynoSpin", p.dur, p.delay) }}>
                <span
                  className="block"
                  style={{
                    width: s,
                    height: s * 0.85,
                    background: p.tint,
                    clipPath: p.shape,
                    filter: `drop-shadow(0 0 5px ${alpha(glow, 0.65)})`,
                    animation: anim("dynoFlutter", 1.6 + p.size * 1.8, p.delay, "ease-in-out"),
                  }}
                />
              </span>
            </span>,
            s,
          );
        }

        // Pétalas — o mesmo desenho das Rosas do Crepúsculo, na cor escolhida.
        const s = (10 + p.size * 16) * sz;
        return rail(
          <span
            className="block"
            style={{
              width: s,
              height: s * 0.7,
              animation: anim("dynoSway", p.dur * 0.35, p.delay, "ease-in-out"),
            }}
          >
            <span
              className="block h-full w-full"
              style={{
                background: p.tint,
                borderRadius: "100% 0 100% 0",
                boxShadow: `0 0 7px ${alpha(glow, 0.55)}, inset 0 0 4px rgba(255,255,255,0.28)`,
              }}
            />
          </span>,
          s,
        );
      })}
    </div>
  );
}

export function DynamicOverlay(props: DynamicOverlayProps) {
  const calm = usePrefersReducedMotion();
  const fallback = <CssOverlay {...props} calm={calm} />;
  // "Quicar" depende do chão da capa: só existe no modo clássico (CSS).
  if (props.renderer !== "3d" || props.kind === "bounce") return fallback;
  // 3D também se move com "reduzir movimento", só que mais devagar.
  const speed = motionSettings(props).speed * (calm ? 0.6 : 1);
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <ParticleOverlay3D {...props} speed={speed} still={false} fallback={fallback} />
      </Suspense>
    </ClientOnly>
  );
}

/** Desenha o overlay dinâmico equipado (ou nada, para itens antigos). */
export function EquippedDynamicOverlay({ walletKey }: { walletKey: string | undefined | null }) {
  const cosmetic = getDynamicCosmetic(walletKey);
  const overlay = cosmetic?.config.overlay;
  if (!overlay) return null;
  return <DynamicOverlay {...overlay} artUrl={cosmetic?.artUrl} />;
}
