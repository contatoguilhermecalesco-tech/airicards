import { useId } from "react";

/**
 * Chama grande da Central de Streak: cresce e muda de cor conforme a sequência.
 * (Separada de StreakFlame.tsx, que é o medalhão cosmético da loja.)
 *
 * Níveis (acompanham os marcos da Central de Streak):
 *   0        → apagada
 *   1–6      → Brasa
 *   7–29     → Primeira chama
 *   30–99    → Chama incandescente
 *   100–179  → Chama azul
 *   180–364  → Chama violeta
 *   365+     → Chama lendária
 * Sequência perdida → chama congelada.
 */
export type FlameTier = {
  id: string;
  name: string;
  from: number;
  /** cores: borda, meio, miolo, brilho e cor de texto */
  outer: string;
  mid: string;
  core: string;
  glow: string;
  text: string;
  scale: number;
};

export const FLAME_TIERS: FlameTier[] = [
  { id: "out", name: "Chama apagada", from: 0, outer: "#3b3946", mid: "#4b4858", core: "#6b6878", glow: "rgba(120,115,140,.18)", text: "#a8a4b8", scale: 0.62 },
  { id: "ember", name: "Brasa", from: 1, outer: "#c2410c", mid: "#f97316", core: "#fed7aa", glow: "rgba(249,115,22,.35)", text: "#fdba74", scale: 0.74 },
  { id: "fire", name: "Primeira chama", from: 7, outer: "#ea580c", mid: "#fb923c", core: "#fef3c7", glow: "rgba(251,146,60,.42)", text: "#fdba74", scale: 0.86 },
  { id: "blaze", name: "Chama incandescente", from: 30, outer: "#e11d48", mid: "#fb7185", core: "#ffe4e6", glow: "rgba(244,63,94,.45)", text: "#fda4af", scale: 0.95 },
  { id: "blue", name: "Chama azul", from: 100, outer: "#2563eb", mid: "#38bdf8", core: "#e0f2fe", glow: "rgba(56,189,248,.45)", text: "#7dd3fc", scale: 1 },
  { id: "violet", name: "Chama violeta", from: 180, outer: "#7c3aed", mid: "#c084fc", core: "#f5f3ff", glow: "rgba(192,132,252,.5)", text: "#d8b4fe", scale: 1.05 },
  { id: "legend", name: "Chama lendária", from: 365, outer: "#d97706", mid: "#fde047", core: "#ffffff", glow: "rgba(253,224,71,.55)", text: "#fde68a", scale: 1.1 },
];

export const FROZEN_TIER: FlameTier = {
  id: "frozen",
  name: "Chama congelada",
  from: 0,
  outer: "#38bdf8",
  mid: "#bae6fd",
  core: "#f0f9ff",
  glow: "rgba(125,211,252,.35)",
  text: "#7dd3fc",
  scale: 0.8,
};

export function flameTierFor(days: number): FlameTier {
  let tier = FLAME_TIERS[0];
  for (const t of FLAME_TIERS) if (days >= t.from) tier = t;
  return tier;
}

export function nextFlameTier(days: number): FlameTier | null {
  return FLAME_TIERS.find((t) => t.from > days) ?? null;
}

const OUTER = "M60 6 C70 34 98 52 98 96 C98 130 80 152 60 152 C40 152 22 130 22 96 C22 70 36 58 42 40 C46 56 52 62 56 64 C54 44 56 24 60 6 Z";
const MID = "M60 46 C68 68 86 84 86 110 C86 134 73 148 60 148 C47 148 34 134 34 110 C34 92 43 83 47 72 C51 83 55 88 58 89 C57 75 57 60 60 46 Z";
const CORE = "M60 90 C66 103 75 112 75 125 C75 139 68 147 60 147 C52 147 45 139 45 125 C45 114 54 105 60 90 Z";

const CSS = `
@keyframes sbf-a { 0%,100% { transform: scale(1,1) skewX(0) } 25% { transform: scale(1.02,1.05) skewX(-2deg) } 50% { transform: scale(.99,.97) skewX(1.5deg) } 75% { transform: scale(1.01,1.04) skewX(-1deg) } }
@keyframes sbf-b { 0%,100% { transform: scale(1,1) skewX(0) } 33% { transform: scale(.97,1.07) skewX(2.5deg) } 66% { transform: scale(1.03,.96) skewX(-2deg) } }
@keyframes sbf-c { 0%,100% { transform: scale(1,1) } 50% { transform: scale(.94,1.1) } }
@keyframes sbf-glow { 0%,100% { opacity: .75; transform: translate(-50%,-50%) scale(1) } 50% { opacity: 1; transform: translate(-50%,-50%) scale(1.08) } }
@keyframes sbf-ember { 0% { opacity: 0; transform: translate(0,0) } 15% { opacity: 1 } 100% { opacity: 0; transform: translate(var(--dx), -110px) } }
@keyframes sbf-smoke { 0% { opacity: 0; transform: translateY(0) scale(.6) } 30% { opacity: .5 } 100% { opacity: 0; transform: translateY(-60px) scale(1.4) } }
@media (prefers-reduced-motion: reduce) { .sbf, .sbf * { animation: none !important } }
`;

const EMBERS = [
  { x: 40, d: 0, dur: 2.6, dx: "-14px" },
  { x: 74, d: 0.7, dur: 3.1, dx: "12px" },
  { x: 54, d: 1.4, dur: 2.4, dx: "-6px" },
  { x: 84, d: 2.0, dur: 2.9, dx: "18px" },
  { x: 34, d: 2.5, dur: 3.3, dx: "-20px" },
  { x: 64, d: 0.3, dur: 2.2, dx: "4px" },
];

const shrink = "translate(60 152) scale(.45) translate(-60 -152)";

export function StreakBigFlame({
  tier,
  frozen = false,
  dim = false,
  size = 200,
}: {
  tier: FlameTier;
  /** sequência perdida: chama congelada, parada */
  frozen?: boolean;
  /** ainda não estudou hoje: chama mais fraca */
  dim?: boolean;
  size?: number;
}) {
  const t = frozen ? FROZEN_TIER : tier;
  const out = !frozen && t.id === "out";
  const moving = !frozen && !out;
  const s = t.scale;
  // Cada chama tem os próprios degradês: repetidos, uma chama escondida apaga a outra.
  const uid = `${t.id}-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <div className="sbf relative" style={{ width: size, height: size * 1.25 }} aria-hidden="true">
      <style>{CSS}</style>
      <div
        className="absolute left-1/2 top-[60%] rounded-full blur-2xl"
        style={{
          width: size * 1.05 * s,
          height: size * 1.05 * s,
          transform: "translate(-50%,-50%)",
          background: `radial-gradient(circle, ${t.glow}, transparent 70%)`,
          opacity: dim ? 0.5 : 1,
          animation: moving ? "sbf-glow 2.6s ease-in-out infinite" : undefined,
        }}
      />
      <svg viewBox="0 0 120 160" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`sbf-o-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={t.mid} />
            <stop offset="1" stopColor={t.outer} />
          </linearGradient>
          <linearGradient id={`sbf-m-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={t.core} />
            <stop offset="1" stopColor={t.mid} />
          </linearGradient>
        </defs>
        <g style={{ transformOrigin: "60px 152px", transform: `scale(${s})`, opacity: dim ? 0.72 : 1 }}>
          {moving &&
            EMBERS.map((e, i) => (
              <circle
                key={i}
                cx={e.x}
                cy={118}
                r={1.8}
                fill={t.core}
                style={{ ["--dx" as string]: e.dx, animation: `sbf-ember ${e.dur}s ${e.d}s ease-out infinite`, opacity: 0 }}
              />
            ))}
          {out &&
            [0, 1, 2].map((i) => (
              <circle
                key={i}
                cx={56 + i * 4}
                cy={118}
                r={6}
                fill="#8a879a"
                style={{ animation: `sbf-smoke 3s ${i}s ease-out infinite`, opacity: 0, transformBox: "fill-box", transformOrigin: "center" }}
              />
            ))}
          <g style={{ transformOrigin: "60px 152px", animation: moving ? "sbf-a 1.9s ease-in-out infinite" : undefined }}>
            <path d={OUTER} fill={`url(#sbf-o-${uid})`} transform={out ? shrink : undefined} />
          </g>
          <g style={{ transformOrigin: "60px 150px", animation: moving ? "sbf-b 1.4s ease-in-out infinite" : undefined }}>
            <path d={MID} fill={`url(#sbf-m-${uid})`} transform={out ? shrink : undefined} />
          </g>
          <g style={{ transformOrigin: "60px 147px", animation: moving ? "sbf-c 1.1s ease-in-out infinite" : undefined }}>
            <path d={CORE} fill={t.core} opacity={0.95} transform={out ? shrink : undefined} />
          </g>
          {frozen && (
            <g fill="none" stroke="#f0f9ff" strokeWidth="2" strokeLinecap="round" opacity=".85">
              <path d="M60 70 v26 M49 76 l22 14 M71 76 l-22 14" />
              <path d="M40 110 v12 M35 113 l10 6 M45 113 l-10 6" opacity=".7" />
              <path d="M82 104 v12 M77 107 l10 6 M87 107 l-10 6" opacity=".7" />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}
