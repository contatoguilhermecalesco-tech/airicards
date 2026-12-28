// Moldura do perfil (slot `profile_frame`): enfeite apoiado no topo do cartão
// do perfil, passando um pouco para fora. Com arte do Admin usa o PNG; sem
// arte, desenha ramos com flores na cor do item.
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

export type ProfileFrameDef = {
  art: string | null;
  accent: string;
  /** Largura em relação ao cartão (1 = igual). */
  scale: number;
  /** Quanto sobe para fora do cartão, em % da largura. */
  lift: number;
};

export const DEFAULT_PROFILE_FRAME = { scale: 1.08, lift: 6 };

export function profileFrameByKey(walletKey: string | null | undefined): ProfileFrameDef | null {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "profile_frame") return null;
  return {
    art: dyn.artUrl,
    accent: dyn.config.accent ?? "#c4b5fd",
    scale: dyn.config.profileFrame?.scale ?? DEFAULT_PROFILE_FRAME.scale,
    lift: dyn.config.profileFrame?.lift ?? DEFAULT_PROFILE_FRAME.lift,
  };
}

/** Coloque dentro de um pai `relative` sem overflow-hidden, com a largura do cartão. */
export function ProfileFrameArt({ frame, className = "" }: { frame: ProfileFrameDef; className?: string }) {
  return (
    // margin-top em % é relativo à largura: a moldura acompanha qualquer tamanho.
    <span
      aria-hidden
      className={`pointer-events-none absolute left-1/2 top-0 block -translate-x-1/2 ${className}`}
      style={{ width: `${frame.scale * 100}%` }}
    >
      <span className="block" style={{ marginTop: `-${frame.lift}%`, filter: `drop-shadow(0 0 7px ${frame.accent}66)` }}>
        {frame.art ? (
          <img src={frame.art} alt="" draggable={false} className="block h-auto w-full max-w-none" />
        ) : (
          <FlowerVines color={frame.accent} />
        )}
      </span>
    </span>
  );
}

const LINE = "#241a33";

function Flower({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={0} cy={-r * 0.62} r={r * 0.5} transform={`rotate(${a})`} fill="#fff" stroke={LINE} strokeWidth={1.6} />
      ))}
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={0} cy={-r * 0.56} r={r * 0.3} transform={`rotate(${a})`} fill={color} opacity={0.55} />
      ))}
      <circle r={r * 0.3} fill={color} stroke={LINE} strokeWidth={1.4} />
    </g>
  );
}

function Leaf({ x, y, a, color }: { x: number; y: number; a: number; color: string }) {
  return (
    <path
      d="M0 0 C5 -7 15 -7 19 0 C15 7 5 7 0 0Z"
      transform={`translate(${x} ${y}) rotate(${a})`}
      fill={color}
      stroke={LINE}
      strokeWidth={1.5}
    />
  );
}

function FlowerVines({ color }: { color: string }) {
  const vines = [
    "M216 26 C178 6 140 44 98 26 C58 10 24 26 18 68 C13 108 30 136 18 184",
    "M216 40 C180 56 146 18 106 42 C66 64 40 44 32 88 C26 120 10 138 24 172",
  ];
  const half = (
    <g>
      {vines.map((d) => (
        <path key={d} d={d} fill="none" stroke={LINE} strokeWidth={7} strokeLinecap="round" />
      ))}
      {vines.map((d) => (
        <path key={d} d={d} fill="none" stroke="#f6f1ff" strokeWidth={3.6} strokeLinecap="round" />
      ))}
      <Leaf x={178} y={20} a={-38} color={color} />
      <Leaf x={134} y={40} a={150} color={color} />
      <Leaf x={66} y={24} a={-150} color={color} />
      <Leaf x={24} y={116} a={20} color={color} />
      <Leaf x={20} y={150} a={150} color={color} />
      <Flower x={154} y={31} r={11} color={color} />
      <Flower x={92} y={31} r={18} color={color} />
      <Flower x={24} y={70} r={14} color={color} />
      <Flower x={20} y={184} r={8} color={color} />
    </g>
  );
  return (
    <svg viewBox="0 0 432 200" className="block h-auto w-full overflow-visible">
      {half}
      <g transform="translate(432 0) scale(-1 1)">{half}</g>
      <Flower x={216} y={30} r={22} color={color} />
    </svg>
  );
}
