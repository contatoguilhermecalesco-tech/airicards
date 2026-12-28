// Miniatura de cosméticos criados no Admin que não têm imagem própria
// (partículas, aura, moldura sem arte, título). Fica atrás do ícone, dentro
// do quadrado da miniatura (pai relativo com overflow-hidden).
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
import { DynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { DeckFrameOverlay, deckFrameByKey, scaleDeckFrame } from "@/components/cosmetics/DeckFrame";
import { StyledName, nameStyleByKey } from "@/components/cosmetics/NameStyle";
import { ProfileFrameArt, profileFrameByKey } from "@/components/cosmetics/ProfileFrame";
import { RadioThumb } from "@/components/cosmetics/RadioDemo";

/** true quando há miniatura própria (e o ícone genérico deve sumir). */
export function hasDynamicThumb(walletKey: string | null | undefined): boolean {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.artUrl) return false;
  return Boolean(
    dyn.config.overlay ||
      dyn.config.aura ||
      dyn.config.title ||
      dyn.config.sound ||
      dyn.slot === "profile_frame" ||
      dyn.slot === "name_style" ||
      dyn.slot === "deck_frame",
  );
}

export function DynamicThumb({ walletKey }: { walletKey: string | null | undefined }) {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.artUrl) return null;
  const { overlay, aura, title, sound } = dyn.config;
  if (sound) return <RadioThumb walletKey={walletKey} />;

  const profileFrame = profileFrameByKey(walletKey);
  if (profileFrame)
    return (
      <span aria-hidden className="absolute inset-0 grid place-items-center">
        <span className="relative block h-[52%] w-[74%] rounded-[8%] bg-white/[0.08]">
          <ProfileFrameArt frame={profileFrame} still />
        </span>
      </span>
    );
  const nameStyle = nameStyleByKey(walletKey);
  if (nameStyle)
    return (
      <span aria-hidden className="absolute inset-0 grid place-items-center font-bold leading-none text-white [container-type:inline-size]">
        <span style={{ fontSize: "min(32cqw, 34px)" }}>
          <StyledName name="Airi" look={nameStyle} />
        </span>
      </span>
    );

  if (overlay) {
    return (
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,#2a1f4a,#0d0b14)]">
        {/* Miniatura: sempre CSS (várias cenas 3D no inventário pesariam). */}
        <DynamicOverlay {...overlay} renderer="css" halo={false} density={14} size={Math.min(overlay.size ?? 1, 0.8)} />
      </span>
    );
  }
  if (aura) {
    return (
      <span aria-hidden className="absolute inset-0 grid place-items-center">
        <span
          className="h-[62%] w-[62%] rounded-full"
          style={{
            background: `conic-gradient(${aura.ring}, ${aura.secondary ?? aura.ring}, ${aura.ring})`,
            boxShadow: `0 0 14px ${aura.ring}`,
            WebkitMask: "radial-gradient(closest-side, transparent 72%, #000 74%)",
            mask: "radial-gradient(closest-side, transparent 72%, #000 74%)",
          }}
        />
      </span>
    );
  }
  if (title) {
    return (
      <span aria-hidden className="absolute inset-0 grid place-items-center px-[10%] [container-type:inline-size]">
        <span
          className="line-clamp-3 bg-clip-text text-center font-black uppercase leading-tight tracking-wider text-transparent"
          style={{ backgroundImage: `linear-gradient(90deg, ${title.from}, ${title.to})`, fontSize: thumbTitleSize(title.text) }}
        >
          {title.text}
        </span>
      </span>
    );
  }
  const frame = deckFrameByKey(walletKey);
  if (frame) {
    return (
      <span aria-hidden className="absolute inset-0 grid place-items-center">
        <span className="relative h-[58%] w-[58%] rounded-[10px] bg-gradient-to-br from-violet-500 to-fuchsia-600">
          <DeckFrameOverlay frame={scaleDeckFrame(frame, 0.4)} radius={10} />
        </span>
      </span>
    );
  }
  return null;
}

/** Fonte do título na miniatura: a palavra mais longa cabe inteira na largura. */
export function thumbTitleSize(t: string): string {
  const longest = Math.max(4, ...t.split(/\s+/).map((w) => w.length));
  return `min(15px, ${(100 / (longest * 0.78)).toFixed(1)}cqw)`;
}
