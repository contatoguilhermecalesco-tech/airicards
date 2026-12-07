// Card compacto da loja (grade): arte em destaque, nome, preço e uma ação.
// Pensado primeiro para o celular — 2 colunas, alvo de toque grande.
import { Check, Eye, Sparkles } from "lucide-react";
import { ArlysIcon } from "@/components/StatChip";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { PromoBadge, PromoStrike } from "@/components/shop/PromoBadge";
import { WishlistButton } from "@/components/shop/WishlistButton";
import { DynamicThumb, hasDynamicThumb } from "@/components/cosmetics/DynamicThumb";
import {
  DeckCover,
  ICONS,
  PackCover,
  PowerupCover,
  RARITY_META,
  RarityChip,
  powerupBadge,
  type Rarity,
} from "@/components/shop/shop-visuals";
import { cosmeticArtFor } from "@/lib/cosmetic-art";
import { getDynamicCosmeticById } from "@/lib/cosmetic-registry";
import { getShopAssetOverride } from "@/lib/shop-asset-overrides";
import { payloadArt } from "@/lib/shop-upload";
import { PROFILES } from "@/lib/profile";
import { shortLabel } from "@/lib/shop";
import type { ShopPromo } from "@/lib/shop-promo";

export type ShopCardItem = {
  id: string;
  kind: "decks" | "pack" | "cosmetic" | "powerup" | "bundle";
  name: string;
  price: number;
  fullPrice?: number;
  promo?: ShopPromo | null;
  rarity: Rarity;
  accent: string;
  icon: string;
  owner?: string;
  bundleItems?: string[];
  raw: unknown;
};

const KIND_LABEL: Record<ShopCardItem["kind"], string> = {
  cosmetic: "Cosmético",
  bundle: "Bundle",
  powerup: "Power-up",
  decks: "Deck",
  pack: "Deck temático",
};

function payloadOf(raw: unknown): Record<string, unknown> {
  return (((raw as { payload?: unknown })?.payload ?? {}) as Record<string, unknown>) || {};
}

function Cover({
  item,
  splashUrl,
  artUrl,
}: {
  item: ShopCardItem;
  splashUrl?: string | null;
  artUrl?: string | null;
}) {
  const rarity = RARITY_META[item.rarity];
  const payload = payloadOf(item.raw);

  if (item.kind === "powerup") {
    return (
      <PowerupCover
        accent={item.accent}
        icon={item.icon}
        height="h-full"
        badge={powerupBadge(payload)}
        effect={String(payload.effect ?? "")}
      />
    );
  }
  if (item.kind === "decks") {
    const deck = item.raw as { color_key?: string; card_count?: number };
    return (
      <DeckCover
        accent={deck.color_key || item.accent}
        height="h-full"
        cardCount={deck.card_count}
        owner={item.owner}
        name={item.name}
      />
    );
  }
  if (item.kind === "pack") {
    return (
      <PackCover
        accent={item.accent}
        height="h-full"
        deckCount={item.bundleItems?.length}
        theme={String(payload.theme ?? "")}
        icon={item.icon}
      />
    );
  }
  if (item.kind === "bundle") {
    const img = splashUrl || artUrl;
    return (
      <div className="absolute inset-0" style={{ background: img ? "#0b0616" : rarity.gradient }}>
        {img && (
          <img
            src={img}
            alt=""
            loading="lazy"
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        )}
      </div>
    );
  }
  // Cosmético
  const dyn = getDynamicCosmeticById(item.id);
  const art =
    getShopAssetOverride(item.id)?.art ??
    payloadArt(payload) ??
    dyn?.artUrl ??
    cosmeticArtFor(payload) ??
    null;
  const Icon = ICONS[item.icon] ?? Sparkles;
  return (
    <div
      className="absolute inset-0"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${rarity.glow}, transparent 68%), linear-gradient(160deg,#17121f 0%,#0b0810 100%)`,
      }}
    >
      {art ? (
        <img
          src={art}
          alt=""
          loading="lazy"
          draggable={false}
          className="absolute left-1/2 top-1/2 h-[82%] w-[82%] -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_8px_22px_rgba(0,0,0,0.55)] transition-transform duration-500 group-hover:scale-[1.06]"
        />
      ) : dyn && hasDynamicThumb(dyn.walletKey) ? (
        <div className="absolute inset-[12%] grid place-items-center">
          <DynamicThumb walletKey={dyn.walletKey} />
        </div>
      ) : (
        <span
          className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl border border-white/20 bg-black/30 text-white"
          style={{ boxShadow: `0 10px 28px -8px ${rarity.glow}` }}
        >
          <Icon className="h-6 w-6" strokeWidth={2.25} />
        </span>
      )}
    </div>
  );
}

export function ShopCard({
  item,
  owned,
  stack = 0,
  isMineDeck = false,
  canAfford,
  shortBy,
  busy,
  wornBy,
  splashUrl,
  artUrl,
  onOpen,
  onBuy,
}: {
  item: ShopCardItem;
  owned: boolean;
  stack?: number;
  isMineDeck?: boolean;
  canAfford: boolean;
  shortBy: number;
  busy: boolean;
  wornBy?: string[];
  splashUrl?: string | null;
  artUrl?: string | null;
  /** Abre a prévia (cosmético) ou o conteúdo (bundle). */
  onOpen?: () => void;
  onBuy: () => void;
}) {
  const rarity = RARITY_META[item.rarity];
  const wishable = item.kind === "cosmetic" || item.kind === "bundle";
  const showRarity = item.kind === "cosmetic" || item.kind === "bundle";
  const isBundle = item.kind === "bundle";

  const action = busy
    ? { label: "…", disabled: true, tone: "gold" as const }
    : owned
      ? { label: "Adquirido", disabled: true, tone: "owned" as const }
      : isMineDeck
        ? { label: "Importar", disabled: false, tone: "gold" as const }
        : isBundle
          ? { label: "Ver bundle", disabled: false, tone: "gold" as const }
          : canAfford
            ? { label: "Comprar", disabled: false, tone: "gold" as const }
            : { label: shortLabel(shortBy), disabled: true, tone: "short" as const };

  return (
    <li
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-shop-panel transition-[transform,border-color] duration-200 hover:-translate-y-0.5"
      style={{
        borderColor: `${rarity.ring}40`,
        boxShadow: `0 18px 40px -30px ${rarity.glow}`,
      }}
    >
      {/* Arte */}
      <div className="relative aspect-[4/3] w-full overflow-hidden [&_.cover-kind-label]:hidden">
        <button
          type="button"
          onClick={onOpen ?? onBuy}
          aria-label={isBundle ? `Ver o bundle ${item.name}` : onOpen ? `Ver prévia de ${item.name}` : item.name}
          className="absolute inset-0 block h-full w-full text-left"
        >
          <Cover item={item} splashUrl={splashUrl} artUrl={artUrl} />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.35) 0%, transparent 32%, transparent 62%, rgba(0,0,0,0.6) 100%)" }}
          />
        </button>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-1 p-1.5 sm:p-2">
          {showRarity ? <RarityChip rarity={item.rarity} /> : <span />}
          {wishable && !owned && (
            <span className="pointer-events-auto">
              <WishlistButton itemId={item.id} />
            </span>
          )}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-1 p-1.5 sm:p-2">
          {owned ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 backdrop-blur">
              <Check className="h-3 w-3" strokeWidth={2.75} />
              Seu
            </span>
          ) : wornBy && wornBy.length > 0 ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-black/55 py-0.5 pl-0.5 pr-2 text-[10px] font-semibold text-white/90 backdrop-blur"
              title={`${wornBy.map((id) => PROFILES.find((p) => p.id === id)?.name ?? id).join(" e ")} ${wornBy.length > 1 ? "estão" : "está"} usando`}
            >
              <span className="flex -space-x-1.5">
                {wornBy.map((id) => {
                  const p = PROFILES.find((x) => x.id === id);
                  return p ? (
                    <ProfileAvatar key={id} profileId={id} initial={p.initial} gradient={p.gradient} size={16} ring="rgba(0,0,0,0.7)" />
                  ) : null;
                })}
              </span>
              usando
            </span>
          ) : stack > 0 ? (
            <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur">
              Estoque: {stack}
            </span>
          ) : (
            <span />
          )}
          {isBundle && item.bundleItems && item.bundleItems.length > 0 ? (
            <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90 backdrop-blur">
              {item.bundleItems.length} itens
            </span>
          ) : onOpen && item.kind === "cosmetic" ? (
            <span className="hidden items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur sm:inline-flex">
              <Eye className="h-3 w-3" strokeWidth={2.5} />
              Prévia
            </span>
          ) : null}
        </div>
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:p-3">
        <div className="min-w-0">
          <p className="truncate text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:text-[10px]">
            {KIND_LABEL[item.kind]}
            {item.owner ? ` · ${item.owner}` : ""}
          </p>
          <h3 className="mt-0.5 line-clamp-2 min-h-[2.4em] text-[13px] font-semibold leading-tight text-shop-parchment sm:text-[15px]">
            {item.name}
          </h3>
        </div>

        <div className="mt-auto flex min-h-5 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          {!owned && (
            <>
              <ArlysIcon className="h-3.5 w-3.5 text-violet-300" strokeWidth={2.5} />
              {item.promo && <PromoStrike promo={item.promo} />}
              {item.fullPrice !== undefined && (
                <span className="text-[11px] text-muted-foreground line-through tabular-nums">{item.fullPrice}</span>
              )}
              <span className="text-[14px] font-bold tabular-nums text-foreground">{item.price}</span>
              {item.promo && <PromoBadge promo={item.promo} />}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onBuy}
          disabled={action.disabled}
          className={`inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg px-2 text-[12.5px] font-semibold transition active:scale-[0.98] ${
            action.tone === "owned"
              ? "border border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
              : action.tone === "short"
                ? "border border-white/10 bg-white/[0.04] text-muted-foreground"
                : "shop-gold-btn"
          }`}
        >
          {busy ? <Sparkles className="h-3.5 w-3.5 animate-pulse" strokeWidth={2.5} /> : owned ? <Check className="h-3.5 w-3.5" strokeWidth={2.75} /> : null}
          <span className="truncate">{action.label}</span>
        </button>
      </div>
    </li>
  );
}
