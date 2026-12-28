// Estilo do nome (slot `name_style`): letra, cores e efeito do nome no perfil,
// na lista de amigos, no ranking e no duelo.
import { useEffect } from "react";
import { getDynamicCosmetic, type NameEffect, type NameFont, type NameStyleConfig } from "@/lib/cosmetic-registry";

export const NAME_FONTS: { id: NameFont; label: string; family: string; google?: string }[] = [
  { id: "app", label: "Do app", family: "inherit" },
  { id: "fofa", label: "Fofa", family: '"Baloo 2", sans-serif', google: "Baloo+2:wght@700" },
  { id: "bombom", label: "Bombom", family: '"Cherry Bomb One", sans-serif', google: "Cherry+Bomb+One" },
  { id: "gotica", label: "Gótica", family: '"Grenze Gotisch", serif', google: "Grenze+Gotisch:wght@700" },
  { id: "medieval", label: "Medieval", family: '"Jacquard 24", serif', google: "Jacquard+24" },
  { id: "corsaria", label: "Corsária", family: '"Pirata One", serif', google: "Pirata+One" },
  { id: "pixel", label: "Pixel", family: '"Pixelify Sans", monospace', google: "Pixelify+Sans:wght@700" },
  { id: "futurista", label: "Futurista", family: '"Orbitron", sans-serif', google: "Orbitron:wght@700" },
  { id: "quadrinhos", label: "Quadrinhos", family: '"Bangers", sans-serif', google: "Bangers" },
  { id: "terror", label: "Terror", family: '"Creepster", sans-serif', google: "Creepster" },
  { id: "manuscrita", label: "Manuscrita", family: '"Pacifico", cursive', google: "Pacifico" },
  { id: "caligrafia", label: "Caligrafia", family: '"Dancing Script", cursive', google: "Dancing+Script:wght@700" },
];

/** `labels`: o que cada cor faz naquele efeito (null = não usa a segunda cor). */
export const NAME_EFFECTS: { id: NameEffect; label: string; labels: [string, string | null]; glow?: boolean; motion?: boolean }[] = [
  { id: "neon", label: "Neon", labels: ["Cor do brilho", "Cor da letra"], glow: true, motion: true },
  { id: "gradient", label: "Degradê", labels: ["Primeira cor", "Segunda cor"], glow: true, motion: true },
  { id: "shine", label: "Reflexo", labels: ["Cor da letra", "Cor do reflexo"], glow: true, motion: true },
  { id: "outline", label: "Contorno", labels: ["Cor do contorno", "Cor da letra"] },
  { id: "relief", label: "Relevo 3D", labels: ["Cor da sombra", "Cor da letra"] },
  { id: "glitch", label: "Glitch", labels: ["Cor da esquerda", "Cor da direita"], motion: true },
  { id: "solid", label: "Cor lisa", labels: ["Cor da letra", null], glow: true },
];

export type NameStyleDef = NameStyleConfig;

/** Pontos de partida no criador: preenchem letra, efeito e cores. */
export const NAME_PRESETS: { label: string; style: NameStyleDef }[] = [
  { label: "Capela Rubra", style: { font: "gotica", effect: "neon", from: "#ff3b5c", to: "#fff1f2", glow: 1.1 } },
  { label: "Lua Gótica", style: { font: "medieval", effect: "neon", from: "#8b7cf6", to: "#f3f0ff", glow: 1 } },
  { label: "Algodão-doce", style: { font: "bombom", effect: "gradient", from: "#ff8fc7", to: "#8fd3ff", motion: true } },
  { label: "Moranguinho", style: { font: "bombom", effect: "outline", from: "#d6295b", to: "#ffe4ee" } },
  { label: "Fliperama", style: { font: "pixel", effect: "relief", from: "#2563eb", to: "#fde047" } },
  { label: "Cidade Neon", style: { font: "futurista", effect: "neon", from: "#22d3ee", to: "#ecfeff", glow: 1.2, motion: true } },
  { label: "Tesouro", style: { font: "corsaria", effect: "shine", from: "#e0a526", to: "#fff7d6", motion: true } },
  { label: "Herói", style: { font: "quadrinhos", effect: "relief", from: "#b91c1c", to: "#fef08a" } },
  { label: "Assombrado", style: { font: "terror", effect: "neon", from: "#65d30f", to: "#f0fdd4", glow: 0.9, motion: true } },
  { label: "Falha no Sistema", style: { font: "pixel", effect: "glitch", from: "#ff2e63", to: "#08d9d6", motion: true } },
  { label: "Carta de Amor", style: { font: "caligrafia", effect: "gradient", from: "#fda4af", to: "#fef3c7" } },
  { label: "Pérola", style: { font: "fofa", effect: "shine", from: "#cbb8e8", to: "#ffffff", motion: true } },
];

export function nameStyleByKey(walletKey: string | null | undefined): NameStyleDef | null {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "name_style") return null;
  return { font: "app", effect: "gradient", from: dyn.config.accent ?? "#c4b5fd", to: "#ffffff", ...dyn.config.nameStyle };
}

/** Baixa a letra só quando alguém usa. */
function loadNameFont(google: string | undefined) {
  if (!google || typeof document === "undefined") return;
  const id = `name-font-${google.replace(/\W+/g, "-")}`;
  if (document.getElementById(id)) return;
  const l = document.createElement("link");
  l.id = id;
  l.rel = "stylesheet";
  l.href = `https://fonts.googleapis.com/css2?family=${google}&display=swap`;
  document.head.appendChild(l);
}

/** Medidas em `em`: o efeito acompanha o tamanho do nome em cada lugar. */
function lookCss(s: NameStyleDef): { className: string; style: React.CSSProperties } {
  const g = s.glow ?? 1;
  const halo = (c: string) => `0 0 ${0.12 * g}em ${c}, 0 0 ${0.4 * g}em ${c}, 0 0 ${0.8 * g}em ${c}`;
  // Letra recortada do fundo: text-shadow apareceria por cima, então o brilho vai em filter.
  const clipGlow = s.glow ? { filter: `drop-shadow(0 0 ${0.28 * g}em ${s.from})` } : {};
  switch (s.effect) {
    case "neon":
      return {
        className: s.motion ? "name-neon-pulse" : "",
        style: { color: s.to, textShadow: g > 0 ? halo(s.from) : undefined },
      };
    case "outline": {
      const w = 0.075;
      const dirs = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
        const r = (a * Math.PI) / 180;
        return `${(Math.cos(r) * w).toFixed(3)}em ${(Math.sin(r) * w).toFixed(3)}em 0 ${s.from}`;
      });
      return { className: "", style: { color: s.to, textShadow: dirs.join(", ") } };
    }
    case "relief":
      return {
        className: "",
        style: { color: s.to, textShadow: [1, 2, 3].map((n) => `${n * 0.035}em ${n * 0.035}em 0 ${s.from}`).join(", ") },
      };
    case "glitch":
      return {
        className: s.motion ? "name-glitch" : "",
        style: {
          color: "#fff",
          textShadow: `-0.06em 0 0 ${s.from}, 0.06em 0 0 ${s.to}`,
          ["--na" as string]: s.from,
          ["--nb" as string]: s.to,
        },
      };
    case "solid":
      return { className: "", style: { color: s.from, textShadow: s.glow ? `0 0 ${0.5 * g}em ${s.from}` : undefined } };
    default: {
      const image =
        s.effect === "shine"
          ? `linear-gradient(105deg, ${s.from} 0 38%, ${s.to} 50%, ${s.from} 62% 100%)`
          : `linear-gradient(90deg, ${s.from}, ${s.to}, ${s.from})`;
      return {
        className: `name-clip ${s.motion ? "name-flow" : ""}`,
        style: {
          backgroundImage: image,
          backgroundSize: s.motion || s.effect === "shine" ? "200% 100%" : "100% 100%",
          backgroundPosition: s.effect === "shine" ? "50% 0" : undefined,
          ...clipGlow,
        },
      };
    }
  }
}

export function StyledName({
  name,
  look,
  compact = false,
}: {
  name: string;
  look: NameStyleDef | null;
  /** Letra miúda (ranking): menos brilho e letra um pouco maior, para dar para ler. */
  compact?: boolean;
}) {
  const font = NAME_FONTS.find((f) => f.id === look?.font);
  useEffect(() => loadNameFont(font?.google), [font?.google]);
  if (!look) return <>{name}</>;
  const { className, style } = lookCss(compact ? { ...look, glow: (look.glow ?? 1) * 0.35 } : look);
  return (
    <span className={className} style={{ fontFamily: font?.family, ...(compact ? { fontSize: "1.3em", lineHeight: 1.1 } : {}), ...style }}>
      {name}
    </span>
  );
}
