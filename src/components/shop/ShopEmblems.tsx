// Emblemas ilustrados da loja (power-ups, packs e decks).
// SVG 64×64 no estilo de ícone de jogo: volume com gradiente, contorno escuro,
// brilho claro. As cores vêm da paleta do item (claro / médio / brilho).
import { useId, type ReactNode } from "react";

export type EmblemColors = {
  /** tom mais claro (brilhos) */
  light: string;
  /** cor principal do item */
  mid: string;
  /** halo (rgba) */
  glow: string;
};

const INK = "#0b0716";
const DEEP = "#1a1030";

type GlyphProps = { c: EmblemColors; g: (name: string) => string };
type Glyph = (p: GlyphProps) => ReactNode;

/* --------------------------------- Peças --------------------------------- */

function Badge2x({ c }: { c: EmblemColors }) {
  return (
    <g>
      <circle cx="49" cy="49" r="10" fill={c.light} stroke={INK} strokeWidth="2.5" />
      <text
        x="49"
        y="53"
        textAnchor="middle"
        fontSize="11"
        fontWeight="900"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fill={INK}
      >
        2×
      </text>
    </g>
  );
}

function Gem({ x, y, s, c, g, dim = false }: { x: number; y: number; s: number; dim?: boolean } & GlyphProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={dim ? 0.8 : 1}>
      <path d="M0 -15 L13 -3 L0 17 L-13 -3 Z" fill={`url(#${g("gem")})`} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-13 -3 H13" stroke={INK} strokeWidth="1.6" opacity="0.55" />
      <path d="M0 -15 L-5 -3 L0 17 Z" fill="#fff" opacity="0.35" />
      <path d="M0 -15 L5 -3 L0 17 Z" fill="#000" opacity="0.18" />
      <path d="M-7 -8 L-3 -12" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
    </g>
  );
}

/* -------------------------------- Power-ups ------------------------------- */

const POWERUPS: Record<string, Glyph> = {
  streak_shield: ({ c, g }) => (
    <>
      <path d="M32 5 L53 12.5 V30 C53 44.5 43.5 53.5 32 59 C20.5 53.5 11 44.5 11 30 V12.5 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M32 10.5 L47.5 16 V30 C47.5 41 40.5 48.5 32 53 C23.5 48.5 16.5 41 16.5 30 V16 Z" fill="none" stroke={c.light} strokeWidth="1.6" opacity="0.55" />
      <path d="M32 19 C36.5 25.5 41.5 29 39.5 37.5 C38.5 42.5 35.5 45.5 32 45.5 C26.8 45.5 23.8 41.5 24.8 36.3 C25.6 32.4 28.8 31 28.8 26.6 C31 28.6 32 31 32 33.4 C34.2 30.2 34.4 25 32 19 Z" fill={`url(#${g("fire")})`} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 33 C34 36 35 38 34 41 C33 43 31 43 30 41 C29 39 31 37 32 33 Z" fill="#fff3c4" />
      <path d="M17.5 17.5 L27 14" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  double_arlys: (p) => (
    <>
      <Gem x={23} y={29} s={0.95} dim {...p} />
      <Gem x={36} y={33} s={1.15} {...p} />
      <Badge2x c={p.c} />
    </>
  ),
  double_lp: ({ c, g }) => (
    <>
      <path d="M37 4 L15 36 H29.5 L25 60 L49 25 H34.5 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M34 10 L21 31" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
      <Badge2x c={c} />
    </>
  ),
  time_warp: ({ c, g }) => (
    <>
      <ellipse cx="32" cy="32" rx="29" ry="11" fill="none" stroke={c.light} strokeWidth="2" opacity="0.45" transform="rotate(-22 32 32)" />
      <path d="M20 13 H44 C44 24 35.5 27.5 34 32 C35.5 36.5 44 40 44 51 H20 C20 40 28.5 36.5 30 32 C28.5 27.5 20 24 20 13 Z" fill={c.light} fillOpacity="0.22" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M24 17 H40 C39 22.5 34.5 25.5 32 29 C29.5 25.5 25 22.5 24 17 Z" fill={`url(#${g("main")})`} />
      <path d="M22.5 49 C24.5 42.5 29.5 40 32 38.5 C34.5 40 39.5 42.5 41.5 49 Z" fill={`url(#${g("main")})`} />
      <path d="M32 29 V39" stroke={c.mid} strokeWidth="1.8" strokeDasharray="1.5 2" />
      <rect x="15" y="7" width="34" height="7" rx="2.5" fill={`url(#${g("metal")})`} stroke={INK} strokeWidth="2.4" />
      <rect x="15" y="50" width="34" height="7" rx="2.5" fill={`url(#${g("metal")})`} stroke={INK} strokeWidth="2.4" />
      <path d="M23 18 L27 24" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  second_chance: ({ c, g }) => (
    <>
      <path d="M32 56 C13.5 44 7 33.5 7 22.5 C7 14 13.5 8.5 21 8.5 C26 8.5 30 11.5 32 15.5 C34 11.5 38 8.5 43 8.5 C50.5 8.5 57 14 57 22.5 C57 33.5 50.5 44 32 56 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M41 30 A9 9 0 1 1 32 21" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M30.5 16 L37.5 21 L30.5 26 Z" fill="#fff" />
      <path d="M14 17 C15.5 13.5 18.5 12.5 21 12.5" stroke={c.light} strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
    </>
  ),
  hint_arcana: ({ c, g }) => (
    <>
      <path d="M8 12 L11 14 M56 12 L53 14 M5 26 H9 M59 26 H55" stroke={c.light} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M32 6 C20 6 13 14.5 13 24 C13 31 17 35.5 21 39.5 C23.5 42 24.5 44 24.5 47 H39.5 C39.5 44 40.5 42 43 39.5 C47 35.5 51 31 51 24 C51 14.5 44 6 32 6 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <rect x="24" y="47" width="16" height="5.5" rx="2" fill={`url(#${g("metal")})`} stroke={INK} strokeWidth="2.2" />
      <rect x="26.5" y="52.5" width="11" height="5" rx="2" fill={`url(#${g("metal")})`} stroke={INK} strokeWidth="2.2" />
      <text x="32" y="31" textAnchor="middle" fontSize="15" fontWeight="900" fontFamily="ui-sans-serif, system-ui, sans-serif" fill={INK}>
        A_
      </text>
      <path d="M20 17 C21.5 13.5 24.5 11.5 28 11" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
    </>
  ),
  promo_amulet: ({ c, g }) => (
    <>
      <path d="M20 4 L32 16 L44 4" fill="none" stroke={`url(#${g("metal")})`} strokeWidth="3" strokeLinecap="round" />
      <path d="M32 14 L53 33 L32 60 L11 33 Z" fill={`url(#${g("gem")})`} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M11 33 H53" stroke={INK} strokeWidth="1.6" opacity="0.5" />
      <path d="M32 14 L24 33 L32 60 Z" fill="#fff" opacity="0.3" />
      <path d="M22 45 L22 38 L26.5 41.5 L32 35 L37.5 41.5 L42 38 L42 45 Z" fill={c.light} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="32" cy="16" r="3.4" fill={`url(#${g("metal")})`} stroke={INK} strokeWidth="2" />
      <path d="M22 26 L27 21" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
    </>
  ),
  mission_swap: ({ c, g }) => (
    <>
      <rect x="9" y="12" width="30" height="38" rx="5" fill={c.light} fillOpacity="0.25" stroke={INK} strokeWidth="2.4" transform="rotate(-10 24 31)" />
      <rect x="25" y="14" width="30" height="38" rx="5" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" />
      <path d="M31 25 H49 M31 32 H45 M31 39 H47" stroke={INK} strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <circle cx="17" cy="47" r="10" fill={DEEP} stroke={INK} strokeWidth="2.4" />
      <path d="M12 46 A5.5 5.5 0 0 1 21.5 43" fill="none" stroke={c.light} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M22 48 A5.5 5.5 0 0 1 12.5 51" fill="none" stroke={c.light} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M21.5 39.5 V43.5 H17.5" fill="none" stroke={c.light} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 54.5 V50.5 H16.5" fill="none" stroke={c.light} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  enemy_purge: ({ g }) => {
    const sword = (
      <>
        <path d="M32 3 L35.5 9 V40 H28.5 V9 Z" fill={`url(#${g("blade")})`} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M32 6 V38" stroke="#fff" strokeWidth="1.2" opacity="0.7" />
        <rect x="22.5" y="39.5" width="19" height="5" rx="2" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.2" />
        <rect x="29.5" y="44" width="5" height="10" rx="1.5" fill={DEEP} stroke={INK} strokeWidth="2" />
        <circle cx="32" cy="57" r="3.4" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2" />
      </>
    );
    return (
      <>
        <g transform="rotate(-42 32 32)">{sword}</g>
        <g transform="rotate(42 32 32)">{sword}</g>
        <path d="M32 24 L34 30 L40 32 L34 34 L32 40 L30 34 L24 32 L30 30 Z" fill="#fff" opacity="0.9" />
      </>
    );
  },
};

const POWERUP_BY_ICON: Record<string, string> = {
  shield: "streak_shield",
  sparkles: "double_arlys",
  zap: "double_lp",
  moon: "time_warp",
  heart: "second_chance",
  swords: "enemy_purge",
};

/* --------------------------------- Temas --------------------------------- */

const THEMES: Record<string, Glyph> = {
  cinema: ({ c, g }) => (
    <>
      <rect x="10" y="26" width="44" height="28" rx="3.5" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.6" />
      <g transform="rotate(-14 10 25)">
        <rect x="10" y="15" width="44" height="10" rx="2.5" fill={c.light} stroke={INK} strokeWidth="2.6" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${15 + i * 10} 15 L${21 + i * 10} 15 L${17 + i * 10} 25 L${11 + i * 10} 25 Z`} fill={INK} />
        ))}
      </g>
      <path d="M27 33 L39 40 L27 47 Z" fill="#fff" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
    </>
  ),
  tech: ({ c, g }) => (
    <>
      {[22, 32, 42].map((v) => (
        <g key={v} stroke={c.light} strokeWidth="3" strokeLinecap="round">
          <path d={`M${v} 6 V14`} />
          <path d={`M${v} 50 V58`} />
          <path d={`M6 ${v} H14`} />
          <path d={`M50 ${v} H58`} />
        </g>
      ))}
      <rect x="14" y="14" width="36" height="36" rx="6" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" />
      <rect x="19" y="19" width="26" height="26" rx="3.5" fill={DEEP} stroke={c.light} strokeOpacity="0.5" strokeWidth="1.4" />
      <text x="32" y="36.5" textAnchor="middle" fontSize="12" fontWeight="900" fontFamily="ui-monospace, SFMono-Regular, monospace" fill={c.light}>
        {"</>"}
      </text>
    </>
  ),
  food: ({ c, g }) => (
    <>
      {[22, 32, 42].map((x, i) => (
        <path key={x} d={`M${x} ${24 - i % 2 * 2} C${x - 4} ${19 - i % 2 * 2} ${x + 4} ${15 - i % 2 * 2} ${x} ${9}`} fill="none" stroke={c.light} strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
      ))}
      <path d="M47 14 L36 30" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M47 14 L36 30" stroke={c.light} strokeWidth="2" strokeLinecap="round" />
      <path d="M8 31 H56 C56 45 45.5 54 32 54 C18.5 54 8 45 8 31 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <ellipse cx="32" cy="31" rx="24" ry="4.5" fill={c.light} stroke={INK} strokeWidth="2.4" />
      <path d="M15 38 C17 44 21 47.5 26 49" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
    </>
  ),
  idioms: ({ c, g }) => (
    <>
      <path d="M32 17 C25.5 12.5 17 12 8 14.5 V50 C17 47.5 25.5 48 32 53 Z" fill="#fdf7ff" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M32 17 C38.5 12.5 47 12 56 14.5 V50 C47 47.5 38.5 48 32 53 Z" fill="#f1e9ff" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M8 50 C17 47.5 25.5 48 32 53 C38.5 48 47 47.5 56 50 V55 C47 52.5 38.5 53 32 58 C25.5 53 17 52.5 8 55 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      {[22, 27, 32].map((y) => (
        <path key={y} d={`M13 ${y} C18 ${y - 1.5} 23 ${y - 1.5} 27 ${y}`} stroke={c.mid} strokeWidth="1.6" opacity="0.5" fill="none" />
      ))}
      <text x="44" y="40" textAnchor="middle" fontSize="22" fontWeight="900" fontFamily="Georgia, serif" fill={c.mid} stroke={INK} strokeWidth="0.8">
        ”
      </text>
    </>
  ),
  business: ({ c, g }) => (
    <>
      <path d="M24 19 V14.5 C24 12.5 25.5 11 27.5 11 H36.5 C38.5 11 40 12.5 40 14.5 V19" fill="none" stroke={INK} strokeWidth="5" />
      <path d="M24 19 V14.5 C24 12.5 25.5 11 27.5 11 H36.5 C38.5 11 40 12.5 40 14.5 V19" fill="none" stroke={c.light} strokeWidth="2" />
      <rect x="8" y="18" width="48" height="36" rx="5" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" />
      <path d="M8 32 C20 36 44 36 56 32" fill="none" stroke={INK} strokeWidth="2" opacity="0.6" />
      <rect x="27" y="29" width="10" height="8" rx="1.5" fill={c.light} stroke={INK} strokeWidth="2" />
      <path d="M13 23 H22" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.65" />
    </>
  ),
  travel: ({ c, g }) => (
    <>
      <circle cx="32" cy="32" r="25" fill={c.light} fillOpacity="0.12" stroke={c.light} strokeOpacity="0.45" strokeWidth="1.8" />
      <ellipse cx="32" cy="32" rx="11" ry="25" fill="none" stroke={c.light} strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M7 32 H57" stroke={c.light} strokeOpacity="0.35" strokeWidth="1.5" />
      <g transform="rotate(45 32 32)">
        <path d="M32 5 C34.2 5 35.4 7.5 35.4 11.5 V25.5 L55 36 V41.5 L35.4 35 V48 L41.5 53 V57.5 L32 54.5 L22.5 57.5 V53 L28.6 48 V35 L9 41.5 V36 L28.6 25.5 V11.5 C28.6 7.5 29.8 5 32 5 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M32 9 V30" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
      </g>
    </>
  ),
  slang: ({ c, g }) => (
    <>
      <path d="M11 11 H53 C56 11 58 13 58 16 V39 C58 42 56 44 53 44 H29 L17 55 V44 H11 C8 44 6 42 6 39 V16 C6 13 8 11 11 11 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
      <text x="32" y="36" textAnchor="middle" fontSize="21" fontWeight="900" fontFamily="ui-sans-serif, system-ui, sans-serif" fill="#fff" stroke={INK} strokeWidth="1.2">
        !?
      </text>
      <path d="M11 17 H20" stroke={c.light} strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
      <path d="M54 4 L55.5 8 L59.5 9.5 L55.5 11 L54 15 L52.5 11 L48.5 9.5 L52.5 8 Z" fill="#fff" />
    </>
  ),
  conversation: ({ c, g }) => (
    <>
      <path d="M9 10 H39 C42 10 44 12 44 15 V31 C44 34 42 36 39 36 H22 L13 44 V36 H9 C6 36 4 34 4 31 V15 C4 12 6 10 9 10 Z" fill={c.light} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M25 24 H55 C58 24 60 26 60 29 V45 C60 48 58 50 55 50 H51 V58 L42 50 H25 C22 50 20 48 20 45 V29 C20 26 22 24 25 24 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      {[32, 40, 48].map((x) => (
        <circle key={x} cx={x} cy="37" r="2.6" fill="#fff" />
      ))}
    </>
  ),
  interview: ({ c, g }) => (
    <>
      <path d="M22 8 H42 L37 16 H27 Z" fill={c.light} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M27 16 H37 L40 22 L35 54 L32 58 L29 54 L24 22 Z" fill={`url(#${g("main")})`} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M26.5 30 L38 24 M25.5 40 L38.5 33 M27 49 L37 43" stroke={INK} strokeWidth="2" opacity="0.45" />
      <path d="M30 20 L29 30" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  generic: (p) => (
    <>
      <Gem x={32} y={32} s={1.6} {...p} />
    </>
  ),
};

const THEME_BY_ICON: Record<string, string> = {
  film: "cinema",
  cpu: "tech",
  utensils: "food",
  briefcase: "business",
  plane: "travel",
  book: "idioms",
  sparkles: "slang",
  message: "conversation",
};

/** Tema de um deck a partir do nome (os decks são criados por pessoas). */
export function themeFromName(name: string | undefined): string {
  const n = (name ?? "").toLowerCase();
  if (/viage|travel|turis|aeropor/.test(n)) return "travel";
  if (/neg[óo]cio|business|trabalho|empresa/.test(n)) return "business";
  if (/entrevista|interview|emprego|carreira/.test(n)) return "interview";
  if (/convers|dia a dia|di[áa]logo|fala/.test(n)) return "conversation";
  if (/g[íi]ria|slang/.test(n)) return "slang";
  if (/cinema|filme|s[ée]rie|movie/.test(n)) return "cinema";
  if (/tech|dev|program|c[óo]digo|tecnolog/.test(n)) return "tech";
  if (/comida|culin|food|cozinha|restaurante/.test(n)) return "food";
  if (/idiom|phrasal|verbo|express|gram[áa]tica|vocab/.test(n)) return "idioms";
  return "generic";
}

/* --------------------------------- Render --------------------------------- */

function Defs({ c, g }: GlyphProps) {
  // Sombra na própria cor do item (mais rica que escurecer para o roxo fixo).
  const shade = `color-mix(in srgb, ${c.mid} 50%, #120a20)`;
  return (
    <defs>
      <linearGradient id={g("main")} x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stopColor="#fff" />
        <stop offset="0.12" stopColor={c.light} />
        <stop offset="0.42" stopColor={c.mid} />
        <stop offset="0.9" stopColor={shade} />
      </linearGradient>
      <linearGradient id={g("gem")} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" />
        <stop offset="0.25" stopColor={c.light} />
        <stop offset="0.6" stopColor={c.mid} />
        <stop offset="1" stopColor={shade} />
      </linearGradient>
      <linearGradient id={g("blade")} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#f8fafc" />
        <stop offset="0.5" stopColor="#cbd5e1" />
        <stop offset="1" stopColor="#64748b" />
      </linearGradient>
      <linearGradient id={g("metal")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fde68a" />
        <stop offset="1" stopColor="#b45309" />
      </linearGradient>
      <linearGradient id={g("fire")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe08a" />
        <stop offset="0.5" stopColor="#ff9a3c" />
        <stop offset="1" stopColor="#e8471c" />
      </linearGradient>
      <linearGradient id={g("foil")} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={c.mid} />
        <stop offset="0.5" stopColor={shade} />
        <stop offset="1" stopColor={c.mid} />
      </linearGradient>
      <radialGradient id={g("window")} cx="0.5" cy="0.45" r="0.6">
        <stop offset="0" stopColor="#120a20" stopOpacity="0.35" />
        <stop offset="1" stopColor="#120a20" stopOpacity="0.85" />
      </radialGradient>
    </defs>
  );
}

function useGradientIds() {
  const base = useId().replace(/:/g, "");
  return (name: string) => `em-${base}-${name}`;
}

function shadow(c: EmblemColors) {
  return { filter: `drop-shadow(0 6px 14px ${c.glow}) drop-shadow(0 2px 2px rgba(0,0,0,0.55))` };
}

/** Emblema de um power-up (pelo efeito; cai para o ícone do item). */
export function PowerupEmblem({
  effect,
  icon,
  c,
  size = 64,
}: {
  effect?: string;
  icon?: string;
  c: EmblemColors;
  size?: number;
}) {
  const g = useGradientIds();
  const key = effect && POWERUPS[effect] ? effect : POWERUP_BY_ICON[icon ?? ""];
  const Glyph = key ? POWERUPS[key] : null;
  if (!Glyph) return null;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden style={shadow(c)}>
      <Defs c={c} g={g} />
      <Glyph c={c} g={g} />
    </svg>
  );
}

export function hasPowerupEmblem(effect?: string, icon?: string): boolean {
  return Boolean((effect && POWERUPS[effect]) || POWERUP_BY_ICON[icon ?? ""]);
}

function themeGlyph(theme?: string, icon?: string): Glyph {
  return THEMES[theme ?? ""] ?? THEMES[THEME_BY_ICON[icon ?? ""] ?? ""] ?? THEMES.generic;
}

/** Pack: pacote laminado (booster) com o emblema do tema na frente. */
export function PackEmblem({
  theme,
  icon,
  c,
  size = 96,
}: {
  theme?: string;
  icon?: string;
  c: EmblemColors;
  size?: number;
}) {
  const g = useGradientIds();
  const Glyph = themeGlyph(theme, icon);
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden style={shadow(c)}>
      <Defs c={c} g={g} />
      {/* pacote */}
      <path d="M12 4 H52 L54 8 L52 12 V52 L54 56 L52 60 H12 L10 56 L12 52 V12 L10 8 Z" fill={`url(#${g("foil")})`} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M12 12 H52 M12 52 H52" stroke={c.light} strokeWidth="1.4" opacity="0.7" />
      <rect x="16" y="16" width="32" height="32" rx="7" fill={`url(#${g("window")})`} stroke={c.light} strokeOpacity="0.55" strokeWidth="1.2" />
      {[15, 19, 23, 27, 31, 35, 39, 43, 47].map((x) => (
        <g key={x} stroke={c.light} strokeOpacity="0.35" strokeWidth="1">
          <path d={`M${x} 6 V11`} />
          <path d={`M${x} 53 V58`} />
        </g>
      ))}
      {/* brilho laminado */}
      <path d="M16 12 L25 12 L12 33 L12 19 Z" fill="#fff" opacity="0.18" />
      <path d="M43 52 L52 39 L52 46 L47 52 Z" fill="#fff" opacity="0.12" />
      {/* emblema do tema */}
      <g transform="translate(32 32) scale(0.6) translate(-32 -32)">
        <Glyph c={c} g={g} />
      </g>
    </svg>
  );
}

/** Deck: cartas em leque com o emblema do tema na carta da frente. */
export function DeckEmblem({
  name,
  c,
  size = 96,
}: {
  name?: string;
  c: EmblemColors;
  size?: number;
}) {
  const g = useGradientIds();
  const Glyph = THEMES[themeFromName(name)] ?? THEMES.generic;
  const card = "M-13 -18 H13 C15 -18 16 -17 16 -15 V15 C16 17 15 18 13 18 H-13 C-15 18 -16 17 -16 15 V-15 C-16 -17 -15 -18 -13 -18 Z";
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden style={shadow(c)}>
      <Defs c={c} g={g} />
      <g transform="translate(24 34) rotate(-16)">
        <path d={card} fill={DEEP} stroke={INK} strokeWidth="2.2" />
        <path d={card} fill="none" stroke={c.mid} strokeOpacity="0.6" strokeWidth="1.2" transform="scale(0.86)" />
      </g>
      <g transform="translate(40 34) rotate(16)">
        <path d={card} fill={DEEP} stroke={INK} strokeWidth="2.2" />
        <path d={card} fill="none" stroke={c.mid} strokeOpacity="0.6" strokeWidth="1.2" transform="scale(0.86)" />
      </g>
      <g transform="translate(32 32) scale(1.12)">
        <path d={card} fill={`url(#${g("foil")})`} stroke={INK} strokeWidth="2.2" />
        <path d="M-12 -14 H12 V14 H-12 Z" fill={`url(#${g("window")})`} />
        <path d={card} fill="none" stroke={c.light} strokeOpacity="0.7" strokeWidth="1.2" transform="scale(0.86)" />
      </g>
      <g transform="translate(32 31) scale(0.5) translate(-32 -32)">
        <Glyph c={c} g={g} />
      </g>
    </svg>
  );
}
