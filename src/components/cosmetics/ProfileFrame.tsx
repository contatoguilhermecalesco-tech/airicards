// Moldura do perfil (slot `profile_frame`): enfeite apoiado no topo do cartão
// do perfil, passando um pouco para fora. Com arte do Admin usa o PNG; sem
// arte, usa um dos modelos desenhados pelo app. Pode ter também uma base
// (ProfileFrameBase), que fecha o pé do cartão.
import { FrameDrawing } from "@/components/cosmetics/ProfileFrameModels";
import { getDynamicCosmetic, type DynamicCosmeticConfig, type FrameModel, type ProfileFrameConfig } from "@/lib/cosmetic-registry";

export type ProfileFrameDef = Required<ProfileFrameConfig> & { art: string | null; accent: string };

export const DEFAULT_PROFILE_FRAME: Required<ProfileFrameConfig> = {
  scale: 1.08,
  lift: 6,
  base: "",
  model: "flores",
  vine: "#f6f1ff",
  glow: 1,
  pulse: false,
  sparkles: false,
};

export const FRAME_MODELS: { id: FrameModel; label: string }[] = [
  { id: "flores", label: "Flores" },
  { id: "rosas", label: "Rosas" },
  { id: "morangos", label: "Morangos" },
  { id: "lacos", label: "Laços" },
  { id: "estrelas", label: "Estrelas" },
  { id: "lua", label: "Lua" },
];

/** Pontos de partida no criador. */
export const FRAME_PRESETS: { label: string; accent: string; style: Pick<ProfileFrameDef, "model" | "vine" | "glow" | "pulse" | "sparkles"> }[] = [
  { label: "Rosas de Luar", accent: "#b9a8f5", style: { model: "rosas", vine: "#fff6e6", glow: 1.2, pulse: true, sparkles: true } },
  { label: "Rosas Rubras", accent: "#e11d48", style: { model: "rosas", vine: "#f7cdd5", glow: 0.9, pulse: false, sparkles: true } },
  { label: "Cerejeira", accent: "#ff8fb8", style: { model: "flores", vine: "#fff1f5", glow: 0.9, pulse: false, sparkles: true } },
  { label: "Moranguinho", accent: "#f43f5e", style: { model: "morangos", vine: "#d9f2d5", glow: 0.7, pulse: false, sparkles: true } },
  { label: "Laço de Fita", accent: "#ff7eb6", style: { model: "lacos", vine: "#ffe3ef", glow: 0.8, pulse: false, sparkles: false } },
  { label: "Lavanda", accent: "#a78bfa", style: { model: "lacos", vine: "#ede9fe", glow: 1, pulse: true, sparkles: true } },
  { label: "Céu Estrelado", accent: "#ffd45e", style: { model: "estrelas", vine: "#fff3cf", glow: 1.1, pulse: true, sparkles: true } },
  { label: "Noite de Lua", accent: "#8fb8ff", style: { model: "lua", vine: "#dbe7ff", glow: 1.3, pulse: true, sparkles: true } },
];

export function profileFrameDef(art: string | null, config: DynamicCosmeticConfig): ProfileFrameDef {
  return { ...DEFAULT_PROFILE_FRAME, ...config.profileFrame, art, accent: config.accent ?? "#c4b5fd" };
}

export function profileFrameByKey(walletKey: string | null | undefined): ProfileFrameDef | null {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "profile_frame") return null;
  return profileFrameDef(dyn.artUrl, dyn.config);
}

/** x% / y% da moldura, tamanho em % da largura, atraso em segundos. */
const SPARKLES = [
  [5, 6, 4, 0],
  [21, 34, 2.6, 1.3],
  [35, -3, 3, 2.1],
  [59, 30, 2.4, 0.7],
  [70, -2, 3.6, 1.7],
  [83, 32, 2.6, 2.6],
  [96, 8, 4, 0.9],
  [1, 58, 2.8, 2.3],
  [98, 62, 2.8, 1.5],
];

/** Quanto a base entra no cartão, em % da largura (os galhos sobem pelos lados). */
const BASE_OVERLAP = 9;

/**
 * Base da moldura. Vai como ÚLTIMO filho do cartão, no fluxo normal: ela mesma
 * reserva a própria altura, então nunca cobre o conteúdo. Sai `lift`% para baixo;
 * quem usa dá essa margem embaixo do cartão.
 */
export function ProfileFrameBase({ frame, className = "" }: { frame: ProfileFrameDef; className?: string }) {
  if (!frame.base) return null;
  const halo = frame.glow > 0 ? `drop-shadow(0 0 ${5 * frame.glow}px ${frame.accent}99)` : undefined;
  const art = <img src={frame.base} alt="" draggable={false} className="block h-auto w-full max-w-none" />;
  return (
    <div aria-hidden className={`pointer-events-none relative flow-root ${className}`}>
      <div
        className="relative"
        style={{ width: `${frame.scale * 100}%`, marginLeft: `${(1 - frame.scale) * 50}%`, marginTop: `-${BASE_OVERLAP}%`, marginBottom: `-${frame.lift}%` }}
      >
        {frame.pulse && frame.glow > 0 && (
          <div className="frame-pulse absolute inset-0" style={{ filter: `blur(${7 * frame.glow}px) brightness(1.3)` }}>{art}</div>
        )}
        <div className="relative" style={{ filter: halo }}>{art}</div>
      </div>
    </div>
  );
}

/** Coloque dentro de um pai `relative` sem overflow-hidden, com a largura do cartão. */
export function ProfileFrameArt({
  frame,
  className = "",
  still = false,
}: {
  frame: ProfileFrameDef;
  className?: string;
  /** Miniaturas: sem animação. */
  still?: boolean;
}) {
  const art = frame.art ? (
    <img src={frame.art} alt="" draggable={false} className="block h-auto w-full max-w-none" />
  ) : (
    <FrameDrawing model={frame.model} color={frame.accent} vine={frame.vine} />
  );
  const halo = frame.glow > 0 ? `drop-shadow(0 0 ${(still ? 2 : 5) * frame.glow}px ${frame.accent}99)` : undefined;
  return (
    // margin-top em % é relativo à largura: a moldura acompanha qualquer tamanho.
    <span
      aria-hidden
      className={`pointer-events-none absolute left-1/2 top-0 block -translate-x-1/2 ${className}`}
      style={{ width: `${frame.scale * 100}%` }}
    >
      <span className="relative block" style={{ marginTop: `-${frame.lift}%` }}>
        {/* O pulso é uma cópia borrada atrás: só a opacidade anima, sem redesenhar a arte. */}
        {frame.pulse && !still && frame.glow > 0 && (
          <span className="frame-pulse absolute inset-0 block" style={{ filter: `blur(${7 * frame.glow}px) brightness(1.3)` }}>
            {art}
          </span>
        )}
        <span className="relative block" style={{ filter: halo }}>
          {art}
        </span>
        {frame.sparkles && !still && (
          <span className="absolute inset-0 block">
            {SPARKLES.map(([x, y, size, delay]) => (
              <svg
                key={`${x},${y}`}
                viewBox="-10 -10 20 20"
                className="frame-sparkle absolute overflow-visible"
                style={{ left: `${x - size / 2}%`, top: `${y}%`, width: `${size}%`, animationDelay: `-${delay}s` }}
              >
                <path
                  d="M0 -10C1 -2 2 -1 10 0C2 1 1 2 0 10C-1 2 -2 1 -10 0C-2 -1 -1 -2 0 -10Z"
                  fill="#fff"
                  style={{ filter: `drop-shadow(0 0 3px ${frame.accent})` }}
                />
              </svg>
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
