// Cartão do perfil no estilo Discord, o mesmo no seu perfil e no de quem você
// visita: capa, moldura, foto com cosméticos, balão de status, nome, selos,
// ações, bio e seções.
import { useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { AuraRing } from "@/components/AuraRing";
import { ChristmasSnow } from "@/components/ChristmasSnow";
import { CompanionRender } from "@/components/CompanionRender";
import { SakuraPetals } from "@/components/SakuraPetals";
import { EquippedDynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { StyledName, nameStyleByKey } from "@/components/cosmetics/NameStyle";
import { playerCardByKey, type PlayerCardDef } from "@/components/cosmetics/PlayerCard";
import { PlayerCardCover } from "@/components/cosmetics/PlayerCardShowcase";
import { ProfileFrameArt, ProfileFrameBase, profileFrameByKey } from "@/components/cosmetics/ProfileFrame";
import { AvatarCrown, NameplateTopCrown, getCrownAccent, getCrownArt } from "@/components/profile/AvatarCrown";
import { CosmeticTitle } from "@/components/profile/CosmeticTitle";
import { EmoteBubble } from "@/components/profile/EmoteBubble";
import { MiniRing, ProfileBadgeStrip, type BadgeEntry } from "@/components/profile/ProfileBits";
import { StatusBalloon } from "@/components/profile/StatusBalloon";
import { auraKeyFromEquipped, auraProfileByKey, type AuraProfile } from "@/lib/aura";
import { isChristmasSnow } from "@/lib/christmas-bundle";
import { companionFromEquipped } from "@/lib/companion-assets";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
import { titleFromEquipped } from "@/lib/eclipse-cosmetics";
import type { ShopItem } from "@/lib/shop";
import { getEquippedArt } from "@/lib/shop-asset-overrides";
import type { CosmeticSlot, EquippedMap } from "@/lib/wallet-store";

export type ProfilePalette = { gradient: string; ring: string; tag: string };
type IconType = React.ComponentType<{ className?: string; strokeWidth?: number }>;

const PANEL = "#17161b";
const AVATAR = 96;

// ---------- foto com aura ----------
export function DiscordAvatar({
  size,
  ring,
  showDecoration,
  initial = "G",
  avatarUrl,
  aura,
  online = true,
  fallback = "linear-gradient(135deg,#5865f2 0%,#7c3aed 100%)",
}: {
  size: number;
  ring: string;
  showDecoration: boolean;
  initial?: string;
  avatarUrl?: string;
  /** Aura equipada: desenhada pelo AuraRing (movimento, espessura, brilho e arte). */
  aura?: AuraProfile | null;
  online?: boolean;
  fallback?: string;
}) {
  const inner = size - (showDecoration ? 10 : 0);
  const body = (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      {showDecoration && !aura && (
        <>
          <span
            className="cosmetic-ring-spin absolute inset-0 rounded-full"
            style={{
              background: `conic-gradient(from 0deg, ${ring}, transparent 35%, ${ring} 65%, transparent 100%)`,
              filter: "blur(0.5px)",
            }}
          />
          <span
            className="cosmetic-glow-pulse absolute -inset-1 rounded-full"
            style={{ background: `radial-gradient(circle, ${ring}55, transparent 65%)`, filter: "blur(6px)" }}
          />
          <span className="absolute inset-[3px] rounded-full" style={{ background: "#1e1f22" }} />
        </>
      )}
      <div
        className="relative grid place-items-center overflow-hidden rounded-full font-semibold text-white"
        style={{
          width: inner,
          height: inner,
          background: avatarUrl ? "#000" : fallback,
          fontSize: inner * 0.42,
          boxShadow: showDecoration ? `0 0 12px ${ring}55` : "none",
        }}
      >
        {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" draggable={false} /> : initial}
      </div>
      <span
        className="absolute rounded-full border-2"
        style={{
          width: inner * 0.28,
          height: inner * 0.28,
          right: showDecoration ? 4 : 0,
          bottom: showDecoration ? 4 : 0,
          background: online ? "#23a55a" : "#80848e",
          borderColor: "#1e1f22",
        }}
      />
    </div>
  );
  return showDecoration && aura ? (
    <AuraRing size={size} profile={aura}>
      {body}
    </AuraRing>
  ) : (
    body
  );
}

/** Seção do cartão: rótulo pequeno e o conteúdo, sem caixa. */
export function CardSection({ label, action, children }: { label: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-medium text-white/55">{label}</h2>
        {action}
      </div>
      <div className="mt-1 text-[13.5px] leading-snug text-white/90">{children}</div>
    </section>
  );
}

/** Seções iguais nos dois perfis: rank e domínio. */
export function StudySections({
  accent,
  emblem,
  rankLabel,
  lp,
  cards,
  mastered,
  enemies,
}: {
  accent: string;
  emblem: ReactNode;
  rankLabel: string;
  lp: number | null;
  cards: number;
  mastered: number;
  enemies: number;
}) {
  const pct = cards > 0 ? Math.round((mastered / cards) * 100) : 0;
  return (
    <>
      <CardSection label="Rank">
        <span className="flex items-center gap-2">
          {emblem}
          <span className="font-semibold">{rankLabel}</span>
          {lp !== null && <span className="tabular-nums text-white/55">{lp} LP</span>}
        </span>
      </CardSection>
      <CardSection label="Domínio do baralho">
        <span className="flex items-center gap-2.5">
          <MiniRing pct={pct} accent={accent} />
          <span>
            {mastered} de {cards} cartas
            {enemies > 0 && <span className="text-white/55"> · {enemies} inimigas</span>}
          </span>
        </span>
      </CardSection>
    </>
  );
}

/** Cor do cartão: a do cartão de jogador, da moldura ou nenhuma (painel neutro). */
export function profileTint(look: EquippedMap): string | null {
  return playerCardByKey(look.player_card)?.accent ?? profileFrameByKey(look.profile_frame)?.accent ?? null;
}

export function ProfileCard({
  name,
  handle,
  presence,
  look,
  lookItem,
  paletteFor,
  iconFor,
  avatarUrl,
  avatarFallback,
  emoteKey,
  status,
  onSaveStatus,
  badges,
  preview,
  avatarExtra,
  actions,
  children,
}: {
  name: string;
  handle: string;
  presence: { online: boolean; label: string };
  look: EquippedMap;
  /** Itens do catálogo para cada slot equipado (cor, nome e ícone). */
  lookItem: Partial<Record<CosmeticSlot, ShopItem>>;
  paletteFor: (accent: string) => ProfilePalette;
  iconFor: (icon: string) => IconType | undefined;
  avatarUrl?: string;
  avatarFallback?: string;
  emoteKey: string | null | undefined;
  status: string;
  onSaveStatus?: (t: string) => Promise<void>;
  badges: BadgeEntry[];
  /** Mostra o aviso "Prévia" na capa. */
  preview?: boolean;
  /** Controles por cima da foto (trocar, remover). */
  avatarExtra?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  // No perfil dos outros, tocar na foto faz o emote pular (no seu, a foto abre a troca).
  const [pop, setPop] = useState(0);
  const tapPops = !avatarExtra && !!emoteKey;
  const playerCard: PlayerCardDef | null = playerCardByKey(look.player_card);
  const { decoration, badge, effect, veil } = lookItem;
  const heroItem = effect ?? veil ?? decoration ?? badge;
  const hero = paletteFor(heroItem?.accent ?? "violet");
  const showBanner = !!effect || !!veil;
  const aura = auraProfileByKey(auraKeyFromEquipped(look));
  // Aura com arte própria (Admin) desenha a arte no anel; o halo grande é só
  // para as artes curadas antigas (ex.: Natal).
  const auraArt = aura?.art ? undefined : getEquippedArt(look.decoration);
  const crown = getCrownArt(look.nameplate);
  const nameplateArt = getEquippedArt(look.nameplate);
  const ring = getCrownAccent(look.nameplate) ?? (decoration ? paletteFor(decoration.accent) : hero).ring;
  const badgeArt = getEquippedArt(look.badge);
  const BadgeIcon = (badge && iconFor(badge.icon)) || Sparkles;
  const effectArt = getEquippedArt(look.effect);
  const veilArt = getEquippedArt(look.veil);
  const overlayArt = getEquippedArt(look.overlay);
  const sakura = look.overlay === "overlay:chuva_sakura";
  const crimson = look.overlay === "overlay:rosas_crepusculo";
  const companion = companionFromEquipped(look);
  const title = titleFromEquipped(look);
  const frame = profileFrameByKey(look.profile_frame);
  const tint = profileTint(look);
  const top = tint ? `color-mix(in oklab, ${tint} 24%, ${PANEL})` : PANEL;

  return (
    <section
      className="relative rounded-xl max-lg:rounded-t-none"
      // Respiro para a moldura não cobrir o que está acima do cartão.
      style={{ marginTop: frame ? `${frame.lift}%` : undefined, marginBottom: frame?.base ? `${frame.lift}%` : undefined, background: `linear-gradient(180deg, ${top} 0, ${top} 200px, ${tint ? `color-mix(in oklab, ${tint} 7%, ${PANEL})` : PANEL} 100%)` }}
    >
      {/* No celular a capa e a moldura vão de ponta a ponta da tela */}
      <div className="relative max-lg:mx-[calc(-1*clamp(0.75rem,4vw,1.5rem))]">
        <div
          className={`relative h-[128px] overflow-hidden sm:h-[150px] lg:rounded-t-xl ${showBanner ? "cosmetic-banner-animated" : ""}`}
          style={{ background: showBanner ? hero.gradient : tint ? `color-mix(in oklab, ${tint} 42%, ${PANEL})` : "#232228" }}
        >
          {playerCard && <PlayerCardCover card={playerCard} />}
          {showBanner && (
            <span
              aria-hidden
              className="cosmetic-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2"
              style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)" }}
            />
          )}
          {effect &&
            [
              { top: "22%", left: "70%", d: "0.2s" },
              { top: "55%", left: "18%", d: "0.9s" },
              { top: "35%", left: "45%", d: "1.6s" },
            ].map((p) => (
              <span
                key={p.d}
                aria-hidden
                className="cosmetic-sparkle pointer-events-none absolute h-1 w-1 rounded-full bg-white"
                style={{ top: p.top, left: p.left, animationDelay: p.d }}
              />
            ))}
          {effectArt && <img src={effectArt} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover" />}
          {veilArt && (
            <img src={veilArt} alt="" aria-hidden className="cosmetic-veil-float pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60 mix-blend-screen" />
          )}
          {sakura && <SakuraPetals density="normal" seed={19} withHalo />}
          {isChristmasSnow(look.overlay) && <ChristmasSnow />}
          <EquippedDynamicOverlay walletKey={look.overlay} />
          {crimson && <SakuraPetals density="normal" seed={31} withHalo variant="crimson" />}
          {overlayArt && !getDynamicCosmetic(look.overlay)?.config.overlay && !sakura && !crimson && (
            <img src={overlayArt} alt="" aria-hidden className="cosmetic-veil-float pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80" />
          )}
          {preview && (
            <span className="absolute right-3 top-3 z-10 rounded-md bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">Prévia</span>
          )}
        </div>
        {frame && <ProfileFrameArt frame={frame} className="z-[2] max-lg:!w-full" />}
      </div>

      <div className="relative z-[3] px-5 sm:px-6">
        <div
          className={`group absolute -top-[52px] left-5 w-fit rounded-full sm:left-6 ${decoration ? "cosmetic-avatar-float" : ""} ${tapPops ? "cursor-pointer" : ""}`}
          style={{ padding: 6, background: top }}
          onClick={tapPops ? () => setPop((n) => n + 1) : undefined}
        >
          {auraArt && (
            <img
              src={auraArt}
              alt=""
              aria-hidden
              className="pointer-events-none absolute -inset-6 h-[calc(100%+3rem)] w-[calc(100%+3rem)] max-w-none object-contain opacity-90 mix-blend-screen"
              style={{ animation: "spin 24s linear infinite" }}
            />
          )}
          <DiscordAvatar
            size={AVATAR}
            ring={ring}
            showDecoration={!!decoration}
            initial={name.trim().charAt(0).toUpperCase() || "?"}
            avatarUrl={avatarUrl}
            aura={aura}
            online={presence.online}
            fallback={avatarFallback}
          />
          <EmoteBubble emoteKey={emoteKey} avatar={AVATAR} pop={pop} />
          {avatarExtra}
          {/* Coroa (nameplate): apoiada no topo da foto */}
          {crown ? <AvatarCrown crown={crown} size={AVATAR} /> : nameplateArt ? <NameplateTopCrown art={nameplateArt} size={AVATAR} /> : null}
        </div>

        <div className="absolute left-[146px] right-4 top-3 z-10 flex sm:left-[152px]">
          <StatusBalloon text={status} onSave={onSaveStatus} />
        </div>

        {companion && (
          <div className="pointer-events-none absolute -top-[88px] right-3 h-[82px] w-[82px] sm:right-5" aria-hidden>
            <div
              className="companion-glow absolute inset-0 rounded-full blur-2xl"
              style={{ background: `radial-gradient(circle, ${companion.glow}80, transparent 70%)` }}
            />
            {[
              { sx: "-18px", sy: "-8px", dur: "2.4s", delay: "0s", size: 6 },
              { sx: "16px", sy: "-14px", dur: "2.8s", delay: "0.6s", size: 5 },
              { sx: "22px", sy: "18px", dur: "3.1s", delay: "1.2s", size: 4 },
              { sx: "-20px", sy: "16px", dur: "2.6s", delay: "1.8s", size: 5 },
            ].map((p) => (
              <span
                key={p.delay}
                className="companion-sparkle absolute left-1/2 top-1/2 rounded-full"
                style={
                  {
                    width: p.size,
                    height: p.size,
                    background: companion.glow,
                    boxShadow: `0 0 8px ${companion.glow}`,
                    "--sx": p.sx,
                    "--sy": p.sy,
                    "--dur": p.dur,
                    "--delay": p.delay,
                  } as React.CSSProperties
                }
              />
            ))}
            <div className="companion-hop absolute inset-0">
              <CompanionRender companion={companion} />
            </div>
          </div>
        )}
      </div>

      <div className="px-5 pb-6 pt-[74px] text-left sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 break-words text-[22px] font-bold leading-tight text-white sm:text-[24px]">
            <StyledName name={name} look={nameStyleByKey(look.name_style)} />
          </h1>
          {badge && (
            <span
              className="relative inline-flex items-center gap-1 overflow-hidden rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase text-white"
              style={{ background: paletteFor(badge.accent).gradient }}
            >
              {badgeArt ? <img src={badgeArt} alt="" aria-hidden className="h-4 w-4 object-contain" /> : <BadgeIcon className="h-3 w-3" strokeWidth={2.75} />}
              {badge.name}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2">
          <p className="mt-2 text-[13px] leading-tight text-white/90">
            {handle}
            <span className="text-white/50"> · {presence.label}</span>
          </p>
          <ProfileBadgeStrip badges={badges} />
        </div>
        {title && (
          <div className="mt-2">
            <CosmeticTitle theme={title} />
          </div>
        )}
        {actions && <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
        {children}
      </div>
      {frame && <ProfileFrameBase frame={frame} className="z-[2] max-lg:mx-[calc(-1*clamp(0.75rem,4vw,1.5rem))] max-lg:[&>div]:!ml-0 max-lg:[&>div]:!w-full" />}
    </section>
  );
}
