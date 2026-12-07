import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
// Aura profiles equipped in the "decoration" slot. Each aura has a ring color,
// optional secondary color for dual-tone rings, and a "kind" that AuraAvatar
// uses to dispatch to a distinct animated look.
//
// kind:
//  - "spin"      : classic conic ring rotating (default)
//  - "dual"      : two counter-rotating rings (secondary color arcs)
//  - "hueshift"  : rainbow/hologram — spin + hue rotation
//  - "flicker"   : phoenix-like pulse with warm flames
//  - "pulseRay"  : solar ray burst radial pulse
//  - "sparkle"   : orbiting sparkle particles + soft ring
//  - "glitch"    : neon RGB shift, chromatic aberration
//  - "crystal"   : slow shimmer, icy crystalline
//  - "cosmic"    : multi-color conic + sparkles

export type AuraKind =
  | "spin"
  | "dual"
  | "hueshift"
  | "flicker"
  | "pulseRay"
  | "sparkle"
  | "glitch"
  | "crystal"
  | "cosmic";

export type AuraArtMode = "orbit" | "halo";

export type AuraProfile = {
  ring: string;
  secondary?: string;
  kind: AuraKind;
  speed?: "slow" | "normal" | "fast";
  /** Espessura do anel (1 = padrão; 0.5 fino … 3 grosso). */
  width?: number;
  /** Intensidade do brilho em volta (1 = padrão; 0 apagado … 2 forte). */
  glow?: number;
  /** Arte própria (PNG) desenhada junto com o anel. */
  art?: string | null;
  /** "orbit": cópias pequenas girando no anel; "halo": uma arte grande girando atrás. */
  artMode?: AuraArtMode;
  /** Quantas cópias orbitam (modo orbit). */
  artCount?: number;
  /** Tamanho da arte (1 = padrão). */
  artSize?: number;
};

export const AURA_PROFILES: Record<string, AuraProfile> = {
  natal: { ring: "var(--christmas-pine)", secondary: "var(--christmas-star)", kind: "sparkle", speed: "slow" },
  // classic set (kept for compatibility)
  violet:  { ring: "#a78bfa", kind: "spin" },
  ember:   { ring: "#fb923c", kind: "spin" },
  arctic:  { ring: "#7dd3fc", kind: "spin" },
  sakura:  { ring: "#f9a8d4", kind: "spin" },
  emerald: { ring: "#6ee7b7", kind: "spin" },
  prism:   { ring: "#c4b5fd", secondary: "#fca5f5", kind: "hueshift" },

  // new epic set
  nebula:    { ring: "#c084fc", secondary: "#f472b6", kind: "dual", speed: "slow" },
  phoenix:   { ring: "#f97316", secondary: "#fbbf24", kind: "flicker", speed: "fast" },
  void:      { ring: "#7c3aed", secondary: "#1e1b4b", kind: "dual", speed: "slow" },
  solar:     { ring: "#fbbf24", secondary: "#fde68a", kind: "pulseRay" },
  glacier:   { ring: "#93c5fd", secondary: "#e0f2fe", kind: "crystal", speed: "slow" },
  bloom:     { ring: "#f9a8d4", secondary: "#fbcfe8", kind: "sparkle" },
  hologram:  { ring: "#67e8f9", secondary: "#f0abfc", kind: "hueshift", speed: "fast" },
  neon:      { ring: "#f0abfc", secondary: "#22d3ee", kind: "glitch", speed: "fast" },
  abyss:     { ring: "#14b8a6", secondary: "#0f172a", kind: "dual", speed: "slow" },
  cosmic:    { ring: "#a78bfa", secondary: "#22d3ee", kind: "cosmic" },

  // Névoa Espiritual (bundle) — gelo azul com brasa carmesim
  nevoa_espiritual: { ring: "#8fc7f5", secondary: "#8e1b2b", kind: "crystal", speed: "slow" },

  // Princesa Espinho de Prata — safira glacial e prata ritual
  espinho_prata: { ring: "#7db8ff", secondary: "#dbe9ff", kind: "crystal", speed: "slow" },

  // Corte das Marionetes — carmim e porcelana
  corte_marionetes: { ring: "#d9445f", secondary: "#f8e8ec", kind: "dual", speed: "slow" },

  // Piscina Infinita — água azul-piscina e ouro
  piscina_infinita: { ring: "#22d3ee", secondary: "#fbbf24", kind: "dual", speed: "normal" },
  // Catedral de Sombras — roxo catedral e azul profundo
  catedral_sombras: { ring: "#af95df", secondary: "#1a1a2e", kind: "sparkle", speed: "slow" },
};


export const AURA_RING: Record<string, string> = Object.fromEntries(
  Object.entries(AURA_PROFILES).map(([k, v]) => [k, v.ring]),
);

export function auraKeyFromEquipped(
  equipped: Record<string, string | undefined> | undefined | null,
): string | null {
  const key = equipped?.decoration;
  if (!key) return null;
  return key.split(":")[1]?.toLowerCase() ?? null;
}

export function auraProfileFromEquipped(
  equipped: Record<string, string | undefined> | undefined | null,
): AuraProfile | null {
  const id = auraKeyFromEquipped(equipped);
  if (!id) return null;
  return auraProfileByKey(id) ?? { ring: "#a78bfa", kind: "spin" };
}

/** Perfil da aura pela chave curta (ex.: "natal"), incluindo as criadas no Admin. */
export function auraProfileByKey(key: string | null | undefined): AuraProfile | null {
  if (!key) return null;
  const curated = AURA_PROFILES[key];
  if (curated) return curated;
  const dyn = getDynamicCosmetic(`decoration:${key}`);
  const aura = dyn?.config.aura;
  return aura ? { ...aura, art: dyn?.artUrl ?? null } : null;
}

export function auraRingFromEquipped(
  equipped: Record<string, string | undefined> | undefined | null,
): string | null {
  return auraProfileFromEquipped(equipped)?.ring ?? null;
}
