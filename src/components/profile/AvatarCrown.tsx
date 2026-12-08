import florescerCrown from "@/assets/shop/florescer/crown.png";
import monarcaCrown from "@/assets/shop/monarca/crown.png";
import eclipseCrown from "@/assets/shop/eclipse/crown.png";
import florescerFrame from "@/assets/shop/florescer/frame.png";
import monarcaFrame from "@/assets/shop/monarca/frame.png";
import eclipseFrame from "@/assets/shop/eclipse/frame.png";
import espiritoCrown from "@/assets/shop/espirito/crown.png";
import espiritoFrame from "@/assets/shop/espirito/frame.png";
import princesaCrown from "@/assets/shop/princesa/crown.png";
import princesaFrame from "@/assets/shop/princesa/frame.png";
import piscinaCrown from "@/assets/shop/piscina/crown.png";
import piscinaRing from "@/assets/shop/piscina/ring.png";
import natalHat from "@/assets/shop/natal/hat.png";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

/**
 * Coroas: arte apoiada no topo do avatar + círculo ornamentado em volta do
 * perfil (a moldura completa do bundle).
 */
/**
 * Encaixe de um adereço de topo (chapéu/gorro, sem aro circular).
 * As medidas são frações da própria imagem, para o mesmo encaixe valer em
 * qualquer tamanho de avatar (28px no topo, 40px no menu, 96/112px no perfil).
 */
export type HatFit = {
  /** altura ÷ largura da imagem */
  aspect: number;
  /** centro horizontal da aba (0–1 da largura da imagem) */
  anchorX: number;
  /** ponto mais baixo da aba no centro (0–1 da altura da imagem) */
  anchorY: number;
  /** largura da aba (0–1 da largura da imagem) */
  brimWidth: number;
  /** largura da aba em relação ao diâmetro do avatar (padrão 1) */
  fit?: number;
  /** quanto a aba desce sobre o avatar, em fração do diâmetro (padrão 0.16) */
  seat?: number;
  /** deslocamento horizontal, em fração do diâmetro (padrão 0; + = direita) */
  offsetX?: number;
  /** inclinação em graus, girando em volta do ponto de apoio (padrão 0) */
  rotate?: number;
  /** espelha a arte na horizontal */
  flip?: boolean;
  /** animação parada: balanço (gira no ponto de apoio) ou flutuação lenta */
  idle?: HatIdle;
};

export type HatIdle = "sway" | "float";

const HAT_IDLE_ANIMATION: Record<HatIdle, string> = {
  sway: "hat-idle-sway 3.6s ease-in-out infinite",
  float: "hat-idle-float 4.2s ease-in-out infinite",
};

/** Aro metálico (Medalhão) em volta do avatar, tingido pela cor do adereço. */
export type MedalStyle = {
  /** cor do aro (#hex ou var(--x)) */
  color: string;
  /** 0 = prata neutra · 1 = cor plena · até 1.5 = cor + brilho forte */
  intensity: number;
};

export type CrownArt = {
  art: string;
  /** halo suave (rgba) usado atrás da coroa/anel */
  glow: string;
  /** cor sólida do bundle — usada no anel/blur dentro do perfil */
  accent: string;
  ring?: string;
  ringScale?: number;
  /** adereço de topo (sem aro): onde a aba encosta na cabeça */
  hat?: HatFit;
  /** aro Medalhão em volta do avatar (só para adereços de topo) */
  medal?: MedalStyle | null;
};

/**
 * Posição absoluta de um adereço de topo, medida a partir do CENTRO do
 * contêiner (o avatar fica centralizado nele, com ou sem margem/moldura):
 * a aba fica centralizada e apoiada no arco superior, sem cobrir o rosto.
 */
export function hatStyle(
  hat: HatFit,
  size: number,
): {
  width: number;
  left: string;
  top: string;
  transform?: string;
  transformOrigin?: string;
  animation?: string;
} {
  const width = (size * (hat.fit ?? 1)) / hat.brimWidth;
  const height = width * hat.aspect;
  const dx = -hat.anchorX * width + (hat.offsetX ?? 0) * size;
  const dy = ((hat.seat ?? 0.16) - 0.5) * size - hat.anchorY * height;
  const rotate = hat.rotate ?? 0;
  const transforms = [rotate ? `rotate(${rotate}deg)` : "", hat.flip ? "scaleX(-1)" : ""].filter(Boolean);
  const idle = hat.idle ? HAT_IDLE_ANIMATION[hat.idle] : undefined;
  return {
    width,
    left: `calc(50% + ${dx.toFixed(2)}px)`,
    top: `calc(50% + ${dy.toFixed(2)}px)`,
    ...(transforms.length ? { transform: transforms.join(" ") } : {}),
    // A animação usa `rotate`/`translate` (propriedades próprias), que somam ao
    // `transform` do encaixe sem apagá-lo, e gira no mesmo ponto de apoio.
    ...(transforms.length || idle
      ? { transformOrigin: `${(hat.anchorX * 100).toFixed(2)}% ${(hat.anchorY * 100).toFixed(2)}%` }
      : {}),
    ...(idle ? { animation: idle } : {}),
  };
}

export const CROWN_ART_BY_KEY: Record<string, CrownArt> = {
  "nameplate:toquinha_natal": {
    art: natalHat,
    accent: "var(--christmas-red)",
    glow: "var(--christmas-hat-glow)",
    // hat.png é 838×585; a aba felpuda vai de x=72 a 586 (centro em 329),
    // com o arco interno a y=390 no centro. O pompom fica à direita.
    hat: { aspect: 585 / 838, anchorX: 329 / 838, anchorY: 390 / 585, brimWidth: 514 / 838 },
    medal: { color: "var(--christmas-red)", intensity: 1 },
  },
  "nameplate:coroa_guardia": {
    accent: "#c4a0ff",
    art: florescerCrown,
    glow: "rgba(196, 160, 255, 0.22)",
    ring: florescerFrame,
  },
  "nameplate:coroa_soberano": {
    accent: "#8b5cf6",
    art: monarcaCrown,
    glow: "rgba(139, 92, 246, 0.22)",
    ring: monarcaFrame,
  },
  "nameplate:coroa_crepusculo": {
    accent: "#e0435f",
    art: eclipseCrown,
    glow: "rgba(224, 67, 95, 0.22)",
    ring: eclipseFrame,
  },
  "nameplate:coroa_nevoa": {
    accent: "#8fc7f5",
    art: espiritoCrown,
    glow: "rgba(143, 199, 245, 0.22)",
    ring: espiritoFrame,
  },
  "nameplate:coroa_espinho_prata": {
    accent: "#93c5fd",
    art: princesaCrown,
    glow: "rgba(147, 197, 253, 0.24)",
    ring: princesaFrame,
  },
  "nameplate:coroa_piscina": {
    accent: "#22d3ee",
    art: piscinaCrown,
    glow: "rgba(34, 211, 238, 0.24)",
    ring: piscinaRing,
    // O anel da piscina tem o vão interno mais largo que os outros bundles,
    // então usa uma escala menor para abraçar o avatar da mesma forma.
    ringScale: 1.6,
  },
};

export function getCrownArt(walletKey: string | undefined | null): CrownArt | undefined {
  if (!walletKey) return undefined;
  const curated = CROWN_ART_BY_KEY[walletKey];
  if (curated) return curated;
  return dynamicCrownArt(walletKey);
}

/** Adereço de avatar criado pelo Admin (arte + encaixe salvos no banco). */
function dynamicCrownArt(walletKey: string): CrownArt | undefined {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "nameplate" || !dyn.artUrl) return undefined;
  const { accent = "#a78bfa", glow = "rgba(167, 139, 250, 0.28)" } = dyn.config;
  if (dyn.config.mode === "ring") {
    return { art: dyn.artUrl, accent, glow, ring: dyn.artUrl, ringScale: dyn.config.ringScale };
  }
  return {
    art: dyn.artUrl,
    accent,
    glow,
    hat: dyn.config.hatFit ?? { aspect: 0.75, anchorX: 0.5, anchorY: 0.9, brimWidth: 0.9 },
    medal: medalFromConfig(dyn.config.medal, accent),
  };
}

/**
 * Cor sólida do bundle da coroa equipada. Universal: qualquer lugar que
 * desenha o anel/blur em volta do avatar deve preferir esta cor, para que o
 * brilho dentro do perfil combine sempre com a coroa.
 */
export function getCrownAccent(walletKey: string | undefined | null): string | undefined {
  return getCrownArt(walletKey)?.accent;
}

/**
 * Círculo ornamentado em volta do avatar (moldura completa do bundle).
 */
export function AvatarRing({
  art,
  glow,
  size = 112,
  scale = 1.78,
}: {
  art: string;
  glow: string;
  size?: number;
  scale?: number;
}) {
  const width = size * scale;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
      style={{ width, height: width }}
    >
      <div className="absolute inset-[14%] rounded-full blur-lg" style={{ background: glow }} />
      <img
        src={art}
        alt=""
        loading="lazy"
        className="relative block h-full w-full max-w-none object-contain"
        style={{ filter: `drop-shadow(0 3px 10px ${glow})` }}
      />
    </div>
  );
}

/**
 * Coroa apoiada no topo do avatar + círculo em volta. Deve ser renderizada
 * dentro do wrapper relativo do avatar (posicionamento absoluto).
 */
export function AvatarCrown({ crown, size = 112 }: { crown: CrownArt; size?: number }) {
  const width = size * 0.98;
  // Molduras circulares já trazem o brasão no topo — nesse caso o círculo
  // sozinho é o visual correto (estilo League of Legends).
  if (crown.ring) {
    return (
      <AvatarRing art={crown.ring} glow={crown.glow} size={size} scale={crown.ringScale ?? 1.78} />
    );
  }
  if (crown.hat) {
    const pos = hatStyle(crown.hat, size);
    return (
      <>
        {crown.medal && <AvatarMedal size={size} medal={crown.medal} />}
        <img
          src={crown.art}
          alt=""
          aria-hidden
          loading="lazy"
          className="pointer-events-none absolute z-20 block max-w-none object-contain"
          style={{ ...pos, filter: `drop-shadow(0 4px 10px ${crown.glow})` }}
        />
      </>
    );
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2"
      style={{ width, top: -size * 0.42 }}
    >
      <div
        className="absolute inset-x-4 bottom-1 h-5 rounded-full blur-lg"
        style={{ background: crown.glow }}
      />
      <img
        src={crown.art}
        alt=""
        loading="lazy"
        className="crown-float relative block w-full object-contain"
        style={{ filter: `drop-shadow(0 4px 10px ${crown.glow})` }}
      />
    </div>
  );
}

/**
 * Moldura circular completa em volta do avatar (estilo League of Legends).
 */
export function NameplateTopCrown({ art, size = 112 }: { art: string; size?: number }) {
  return <AvatarRing art={art} glow="rgba(192,132,252,0.18)" size={size} />;
}

/**
 * Escala do anel para uma arte de moldura específica. Usada por previews da
 * loja (bundle/provador) para desenhar o círculo no mesmo encaixe do perfil.
 */
export const DEFAULT_RING_SCALE = 1.78;

export function getRingScaleForArt(art: string | undefined | null): number {
  if (!art) return DEFAULT_RING_SCALE;
  for (const crown of Object.values(CROWN_ART_BY_KEY)) {
    if (crown.ring === art) return crown.ringScale ?? DEFAULT_RING_SCALE;
  }
  return DEFAULT_RING_SCALE;
}

/* ------------------------------ Medalhão ------------------------------ */

/** Config salva no adereço → estilo do aro (null = sem aro). */
export function medalFromConfig(
  cfg: { off?: boolean; color?: string; intensity?: number } | undefined,
  accent: string,
): MedalStyle | null {
  if (cfg?.off) return null;
  return { color: cfg?.color || accent, intensity: typeof cfg?.intensity === "number" ? cfg.intensity : 1 };
}

/**
 * Aro metálico em volta do avatar. Fica centralizado no contêiner do avatar,
 * com um furo do tamanho da foto (não cobre o rosto).
 */
export function AvatarMedal({ size, medal }: { size: number; medal: MedalStyle }) {
  const t = Math.max(0, Math.min(1.5, medal.intensity));
  const mix = Math.round(Math.min(1, t) * 100);
  const tint = `color-mix(in oklab, ${medal.color} ${mix}%, #a7adb8)`;
  const band = Math.max(2, size * 0.075);
  const outer = size + band * 2;
  const hole = size / 2 - 0.5;
  const line = Math.max(0.75, size * 0.012);
  const edge = outer / 2;
  const glow = t > 0 ? Math.max(2, size * 0.09 * t) : 0;
  const glowColor = `color-mix(in oklab, ${medal.color} ${Math.round(Math.min(1, t) * 70)}%, transparent)`;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/2 z-[15] -translate-x-1/2 -translate-y-1/2"
      style={{
        width: outer,
        height: outer,
        filter: `${glow ? `drop-shadow(0 0 ${glow.toFixed(1)}px ${glowColor}) ` : ""}drop-shadow(0 ${(size * 0.04).toFixed(1)}px ${(size * 0.07).toFixed(1)}px rgba(0,0,0,0.5))`,
      }}
    >
      <div
        className="h-full w-full rounded-full"
        style={{
          background: [
            // linha escura na borda interna e na externa (profundidade)
            `radial-gradient(circle closest-side, transparent ${hole}px, rgba(0,0,0,0.6) ${hole}px, rgba(0,0,0,0.6) ${hole + line}px, transparent ${hole + line + 0.5}px, transparent ${edge - line - 0.5}px, rgba(0,0,0,0.5) ${edge - line}px)`,
            // metal: brilhos e sombras girando em volta, tingidos pela cor
            `conic-gradient(from 210deg, ${tint}, #ffffffcc, ${tint} 22%, #00000099 38%, ${tint} 52%, #ffffffaa 68%, ${tint} 82%, #00000080 92%, ${tint})`,
          ].join(", "),
          WebkitMask: `radial-gradient(circle closest-side, transparent ${hole}px, #000 ${hole + 0.75}px)`,
          mask: `radial-gradient(circle closest-side, transparent ${hole}px, #000 ${hole + 0.75}px)`,
        }}
      />
    </div>
  );
}
