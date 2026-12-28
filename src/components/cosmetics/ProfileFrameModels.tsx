// Molduras desenhadas pelo app (sem PNG). Cada modelo combina ramos, fita ou
// corrente com enfeites; a cor principal pinta os enfeites, a segunda os ramos.
import type { FrameModel } from "@/lib/cosmetic-registry";

const LINE = "#241a33";
const tint = (c: string, pct: number, base = "white") => `color-mix(in oklab, ${c} ${pct}%, ${base})`;

type Orn = { x: number; y: number; r: number; color: string; a?: number };
const at = ({ x, y, r, a = 0 }: Orn, unit: number) => `translate(${x} ${y}) rotate(${a}) scale(${r / unit})`;

function Rose(p: Orn) {
  const petal = "M0 0C-13 -3 -14 -19 -5 -21C-2 -22 -1 -20 0 -20C1 -20 2 -22 5 -21C14 -19 13 -3 0 0Z";
  return (
    <g transform={at(p, 20)} stroke={LINE} strokeLinejoin="round" strokeLinecap="round">
      {[36, 108, 180, 252, 324].map((a) => (
        <path key={a} d={petal} transform={`rotate(${a})`} fill={tint(p.color, 46)} strokeWidth={1.5} />
      ))}
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} d={petal} transform={`rotate(${a}) scale(.78)`} fill={tint(p.color, 24)} strokeWidth={1.5} />
      ))}
      <circle r={9.5} fill={tint(p.color, 52)} strokeWidth={1.3} />
      <path
        d="M-8 -3C-6 -10 6 -10 8 -2C9 5 0 9 -5 5C-9 1 -4 -5 1 -4C5 -3 5 2 1 3"
        fill={tint(p.color, 80)}
        strokeWidth={1.3}
      />
    </g>
  );
}

function Blossom(p: Orn) {
  const petal = "M0 -3C-10 -8 -9 -19 -3 -20L0 -17L3 -20C9 -19 10 -8 0 -3Z";
  return (
    <g transform={at(p, 20)} stroke={LINE} strokeLinejoin="round">
      {[0, 72, 144, 216, 288].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d={petal} fill={tint(p.color, 34)} strokeWidth={1.6} />
          <path d="M0 -4C-4 -7 -4 -11 0 -13C4 -11 4 -7 0 -4Z" fill={p.color} stroke="none" opacity={0.6} />
        </g>
      ))}
      <circle r={4} fill="#ffe08a" strokeWidth={1.4} />
    </g>
  );
}

function Berry(p: Orn) {
  return (
    <g transform={at(p, 20)} stroke={LINE} strokeLinejoin="round">
      <path d="M0 20C-12 14 -18 2 -15 -7C-12 -14 -4 -12 0 -10C4 -12 12 -14 15 -7C18 2 12 14 0 20Z" fill={p.color} strokeWidth={1.7} />
      <path d="M-11 -5C-12 0 -11 5 -8 9" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
      {[[-4, -2], [4, -2], [0, 4], [8, 3], [-4, 10], [4, 10]].map(([x, y]) => (
        <ellipse key={`${x},${y}`} cx={x} cy={y} rx={1} ry={1.7} fill="#fff3c4" stroke="none" />
      ))}
      <path d="M0 -8L-11 -5L-7 -11L-13 -16L-5 -15L0 -21L5 -15L13 -16L7 -11L11 -5Z" fill="#8fd694" strokeWidth={1.5} />
    </g>
  );
}

function Bow(p: Orn) {
  return (
    <g transform={at(p, 20)} stroke={LINE} strokeLinejoin="round">
      <path d="M-3 3L-12 20L-6 18L-3 22L1 5Z" fill={tint(p.color, 80)} strokeWidth={1.6} />
      <path d="M3 3L12 20L6 18L3 22L-1 5Z" fill={tint(p.color, 80)} strokeWidth={1.6} />
      {[1, -1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <path d="M0 0C-8 -13 -22 -15 -23 -6C-24 3 -20 12 -14 10C-8 9 -3 5 0 0Z" fill={p.color} strokeWidth={1.7} />
          <path d="M-5 -2C-10 -6 -15 -8 -18 -6" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.75} />
        </g>
      ))}
      <rect x={-4.5} y={-5} width={9} height={10} rx={3.5} fill={tint(p.color, 60)} strokeWidth={1.6} />
    </g>
  );
}

function Star(p: Orn) {
  return (
    <g transform={at(p, 20)}>
      <path
        d="M0 -19L5.6 -7.2L18.5 -5.8L9 3L11.6 15.8L0 9.4L-11.6 15.8L-9 3L-18.5 -5.8L-5.6 -7.2Z"
        fill={tint(p.color, 70)}
        stroke={LINE}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <path d="M-3.5 -7L-10 -5" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

function Moon(p: Orn) {
  return (
    <g transform={at(p, 20)}>
      <path d="M7 -19A20 20 0 1 0 19 8A16 16 0 0 1 7 -19Z" fill={tint(p.color, 55)} stroke={LINE} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M-14 -6C-16 2 -13 9 -8 13" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.8} />
    </g>
  );
}

function Leaf(p: Orn) {
  return (
    <g transform={at(p, 19)}>
      <path d="M0 0C5 -8 15 -8 20 0C15 8 5 8 0 0Z" fill={tint(p.color, 60)} stroke={LINE} strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M3 0H15" stroke={LINE} strokeWidth={0.9} strokeLinecap="round" opacity={0.6} />
    </g>
  );
}

const VINES = [
  "M216 24C182 8 150 36 110 22C66 7 20 20 16 66C13 104 27 132 17 168C12 188 0 185 5 172C9 163 19 165 19 173",
  "M216 36C180 52 146 14 104 38C64 58 38 44 31 86C26 114 9 130 18 160",
];
const CURLS = [
  "M176 24C168 2 142 2 144 16C145 25 157 24 156 16",
  "M62 26C54 4 30 2 30 15C30 24 42 23 41 15",
  "M30 92C48 92 52 114 39 114C31 114 32 104 39 104",
];

function Strokes({ paths, color, width }: { paths: string[]; color: string; width: number }) {
  return (
    <g fill="none" strokeLinecap="round">
      {paths.map((d) => (
        <path key={`l${d}`} d={d} stroke={LINE} strokeWidth={width + 3} />
      ))}
      {paths.map((d) => (
        <path key={`c${d}`} d={d} stroke={color} strokeWidth={width} />
      ))}
    </g>
  );
}

/** Ramos (metade esquerda), com folhas. */
function VineHalf({ vine, leaf }: { vine: string; leaf: string }) {
  return (
    <g>
      <Strokes paths={CURLS} color={vine} width={2.4} />
      <Strokes paths={VINES} color={vine} width={4} />
      <Leaf x={190} y={20} r={18} a={-42} color={leaf} />
      <Leaf x={134} y={30} r={17} a={118} color={leaf} />
      <Leaf x={120} y={26} r={17} a={-70} color={leaf} />
      <Leaf x={18} y={118} r={16} a={-158} color={leaf} />
      <Leaf x={22} y={140} r={15} a={18} color={leaf} />
    </g>
  );
}

function RibbonHalf({ color }: { color: string }) {
  return (
    <Strokes
      color={color}
      width={6}
      paths={["M216 24C186 48 156 48 126 26C98 46 68 46 40 26C18 30 14 56 18 84C23 112 9 128 14 160"]}
    />
  );
}

/** Corrente fina com estrelinhas penduradas. */
function ChainHalf({ line, color, drops }: { line: string; color: string; drops: [number, number, number][] }) {
  return (
    <g>
      <Strokes
        color={line}
        width={2.4}
        paths={["M216 22C176 46 140 46 104 22C76 42 48 42 22 26C14 60 24 100 16 150", ...drops.map(([x, y0, y1]) => `M${x} ${y0}V${y1}`)]}
      />
      {drops.map(([x, , y1]) => (
        <Star key={x} x={x} y={y1 + 6} r={7} color={color} />
      ))}
    </g>
  );
}

function Mirror({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <g transform="translate(432 0) scale(-1 1)">{children}</g>
    </>
  );
}

function Scene({ model, color, vine }: { model: FrameModel; color: string; vine: string }) {
  switch (model) {
    case "rosas":
      // Buquê maior de um lado só: o desenho não fica espelhado demais.
      return (
        <>
          <Mirror>
            <VineHalf vine={vine} leaf={vine} />
          </Mirror>
          <Rose x={96} y={16} r={15} color={color} a={20} />
          <Rose x={52} y={36} r={29} color={color} />
          <Rose x={20} y={82} r={13} color={color} a={40} />
          <Rose x={172} y={34} r={14} color={color} a={12} />
          <Rose x={222} y={30} r={17} color={color} a={50} />
          <Rose x={282} y={30} r={16} color={color} a={-18} />
          <Rose x={378} y={30} r={23} color={color} a={30} />
          <Rose x={412} y={70} r={12} color={color} />
        </>
      );
    case "morangos":
      return (
        <>
          <Mirror>
            <VineHalf vine={vine} leaf="#7cc987" />
            <Blossom x={62} y={24} r={15} color="#ffd3e0" a={12} />
            <Berry x={92} y={38} r={17} color={color} a={8} />
            <Berry x={26} y={70} r={14} color={color} a={14} />
            <Blossom x={158} y={26} r={11} color="#ffd3e0" />
          </Mirror>
          <Berry x={198} y={36} r={17} color={color} a={14} />
          <Berry x={234} y={36} r={17} color={color} a={-14} />
          <Blossom x={216} y={18} r={16} color="#ffd3e0" />
        </>
      );
    case "lacos":
      return (
        <>
          <Mirror>
            <RibbonHalf color={vine} />
            <Bow x={34} y={34} r={20} color={color} a={-14} />
            <Bow x={14} y={160} r={9} color={color} />
            <Star x={126} y={28} r={9} color={vine} />
          </Mirror>
          <Bow x={216} y={24} r={27} color={color} />
        </>
      );
    case "estrelas":
      return (
        <>
          <Mirror>
            <ChainHalf line={vine} color={color} drops={[[178, 40, 58], [140, 42, 72], [66, 38, 60]]} />
            <Star x={22} y={28} r={19} color={color} a={-12} />
            <Star x={104} y={22} r={13} color={color} a={10} />
            <Star x={16} y={152} r={8} color={color} />
          </Mirror>
          <Star x={216} y={20} r={25} color={color} />
        </>
      );
    case "lua":
      return (
        <>
          <Mirror>
            <ChainHalf line={vine} color={color} drops={[[166, 44, 64], [66, 38, 66]]} />
            <Star x={104} y={22} r={12} color={color} a={8} />
            <Star x={16} y={152} r={8} color={color} />
            <Blossom x={24} y={30} r={18} color={tint(color, 60)} a={10} />
          </Mirror>
          <Moon x={214} y={18} r={27} color={color} a={12} />
          <Star x={228} y={14} r={9} color={color} a={14} />
        </>
      );
    default:
      return (
        <>
          <Mirror>
            <VineHalf vine={vine} leaf={color} />
            <Blossom x={154} y={29} r={13} color={color} a={16} />
            <Blossom x={88} y={28} r={21} color={color} a={-8} />
            <Blossom x={24} y={66} r={17} color={color} a={20} />
            <Blossom x={18} y={150} r={9} color={color} />
          </Mirror>
          <Blossom x={216} y={26} r={25} color={color} />
        </>
      );
  }
}

export function FrameDrawing({ model, color, vine }: { model: FrameModel; color: string; vine: string }) {
  return (
    <svg viewBox="0 0 432 200" className="block h-auto w-full overflow-visible">
      <Scene model={model} color={color} vine={vine} />
    </svg>
  );
}
