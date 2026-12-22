// Topo da prévia de um amigo: capa, efeito, aura, adereço e título que ele
// está usando, nas mesmas proporções do perfil (foto 88 · adereço 112).
import { useState } from "react";
import { AuraRing } from "@/components/AuraRing";
import { ChristmasSnow } from "@/components/ChristmasSnow";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { SakuraPetals } from "@/components/SakuraPetals";
import { EquippedDynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { playerCardByKey } from "@/components/cosmetics/PlayerCard";
import { PlayerCardCover } from "@/components/cosmetics/PlayerCardShowcase";
import { AvatarCrown, getCrownArt } from "@/components/profile/AvatarCrown";
import { EmoteBubble } from "@/components/profile/EmoteBubble";
import { auraKeyFromEquipped, auraProfileByKey } from "@/lib/aura";
import { isChristmasSnow } from "@/lib/christmas-bundle";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
import type { Profile } from "@/lib/profile";
import { getEquippedArt } from "@/lib/shop-asset-overrides";
import type { EquippedMap } from "@/lib/wallet-store";

const FRAME = 72;
const CROWN = Math.round((FRAME * 112) / 88);

export function friendAccent(equipped: EquippedMap | undefined): string | null {
  return playerCardByKey(equipped?.player_card)?.accent ?? null;
}

export function FriendPreviewHero({
  friend,
  equipped,
  avatarUrl,
  emoteKey,
  right,
}: {
  friend: Profile;
  equipped: EquippedMap;
  avatarUrl?: string | null;
  /** Emote que a pessoa escolheu para o perfil. */
  emoteKey?: string | null;
  /** Conteúdo à direita do avatar (ex.: presença). */
  right?: React.ReactNode;
}) {
  const card = playerCardByKey(equipped.player_card);
  const crownArt = getCrownArt(equipped.nameplate);
  const aura = equipped.decoration ? auraProfileByKey(auraKeyFromEquipped(equipped)) : null;
  const effectArt = getEquippedArt(equipped.effect);
  const veilArt = getEquippedArt(equipped.veil);
  const overlayArt = getEquippedArt(equipped.overlay);
  const sakura = equipped.overlay === "overlay:chuva_sakura";
  const crimson = equipped.overlay === "overlay:rosas_crepusculo";
  const face = aura ? FRAME - 10 : FRAME;
  const [emotePop, setEmotePop] = useState(0);

  return (
    <>
      <div className="relative h-24 overflow-hidden" style={{ background: "linear-gradient(135deg,#1b1626 0%,#0d0a12 100%)" }}>
        {card && <PlayerCardCover card={card} />}
        {effectArt && <img src={effectArt} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover" />}
        {veilArt && (
          <img src={veilArt} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60 mix-blend-screen" />
        )}
        {sakura && <SakuraPetals density="normal" seed={19} withHalo />}
        {isChristmasSnow(equipped.overlay) && <ChristmasSnow />}
        <EquippedDynamicOverlay walletKey={equipped.overlay} />
        {crimson && <SakuraPetals density="normal" seed={31} withHalo variant="crimson" />}
        {overlayArt && !getDynamicCosmetic(equipped.overlay)?.config.overlay && !sakura && !crimson && (
          <img src={overlayArt} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80" />
        )}
      </div>
      <div className="relative px-5">
        <div className="-mt-9 flex items-end justify-between">
          <div
            className={`relative grid place-items-center ${emoteKey ? "cursor-pointer" : ""}`}
            style={{ width: FRAME, height: FRAME }}
            onClick={() => emoteKey && setEmotePop((n) => n + 1)}
          >
            {aura && (
              <span className="absolute inset-0">
                <AuraRing size={FRAME} profile={aura}>
                  <span className="block" style={{ width: face, height: face }} />
                </AuraRing>
              </span>
            )}
            <span className="relative rounded-full" style={{ boxShadow: "0 0 0 4px var(--profile-base)" }}>
              <ProfileAvatar
                profileId={friend.id}
                avatarUrl={avatarUrl}
                initial={friend.initial}
                gradient={friend.gradient}
                size={face}
                fontScale={0.36}
              />
            </span>
            {crownArt && <AvatarCrown crown={crownArt} size={CROWN} />}
            <EmoteBubble emoteKey={emoteKey} avatar={FRAME} pop={emotePop} />
          </div>
          {right}
        </div>
      </div>
    </>
  );
}

/** Fundo de uma linha de amigo: capa do cartão + efeito equipado, escurecidos. */
export function FriendRowBackdrop({ equipped }: { equipped: EquippedMap }) {
  const card = playerCardByKey(equipped.player_card);
  const effectArt = getEquippedArt(equipped.effect);
  const sakura = equipped.overlay === "overlay:chuva_sakura";
  const crimson = equipped.overlay === "overlay:rosas_crepusculo";
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {card && <PlayerCardCover card={card} />}
      {effectArt && <img src={effectArt} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {sakura && <SakuraPetals density="normal" seed={19} />}
      {isChristmasSnow(equipped.overlay) && <ChristmasSnow />}
      <EquippedDynamicOverlay walletKey={equipped.overlay} />
      {crimson && <SakuraPetals density="normal" seed={31} variant="crimson" />}
      {/* Leitura do texto: escurece da esquerda para a direita */}
      <span className="absolute inset-0 bg-gradient-to-r from-[#141318f2] via-[#141318c4] to-[#14131866]" />
    </span>
  );
}

/** Avatar pequeno com aura e adereço (mesmas proporções do perfil). */
export function FriendAvatarDressed({
  friend,
  equipped,
  avatarUrl,
  size = 48,
  online,
}: {
  friend: Profile;
  equipped: EquippedMap;
  avatarUrl?: string | null;
  size?: number;
  online?: boolean;
}) {
  const crownArt = getCrownArt(equipped.nameplate);
  const aura = equipped.decoration ? auraProfileByKey(auraKeyFromEquipped(equipped)) : null;
  const face = aura ? Math.round(size * 0.86) : size;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {aura && (
        <span className="absolute inset-0">
          <AuraRing size={size} profile={aura}>
            <span className="block" style={{ width: face, height: face }} />
          </AuraRing>
        </span>
      )}
      <ProfileAvatar profileId={friend.id} avatarUrl={avatarUrl} initial={friend.initial} gradient={friend.gradient} size={face} fontScale={0.36} />
      {crownArt && <AvatarCrown crown={crownArt} size={Math.round((size * 112) / 88)} />}
      {online !== undefined && (
        <span
          className={`absolute bottom-0 right-0 z-30 h-3 w-3 rounded-full border-2 border-[#141318] ${online ? "bg-emerald-400" : "bg-white/40"}`}
        />
      )}
    </span>
  );
}
