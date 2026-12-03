// Canonical identifiers keep the shop and profile overlays in sync.
export const CHRISTMAS_BUNDLE = {
  id: "bundle.espirito_inverno",
  price: 380,
  items: ["cosmetic.frame.toquinha_natal", "cosmetic.aura.natal", "cosmetic.overlay.neve_natal"],
} as const;

export function isChristmasSnow(key: string | null | undefined): boolean {
  return key === "overlay:neve_natal";
}