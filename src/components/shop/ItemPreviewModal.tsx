import { ProfileLookDemo } from "@/components/cosmetics/ProfileLookDemo";
import { nameStyleByKey } from "@/components/cosmetics/NameStyle";
import { profileFrameByKey } from "@/components/cosmetics/ProfileFrame";
import { playSuccessSound } from "@/lib/notification-sound";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
// Prévia unificada da loja — mostra o cosmético no contexto real onde ele
// aparece (perfil, mesa de revisão, home, arena, duelo) + a arte em alta,
// com compra direta a partir da prévia.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Check,
  Eye,
  Flame,
  Swords,
  Trophy,
  UserRound,
  Sparkles,
  Layers,
  Radio,
  Gem,
  ChevronLeft,
  ChevronRight,
  Gift,
} from "lucide-react";
import { WishlistButton } from "@/components/shop/WishlistButton";
import type { LucideProps } from "lucide-react";


import { buyShopItem, getBundleContents, listChromas, shortLabel, type ShopItem } from "@/lib/shop";
import { useCurrentProfile, useViewerProfile } from "@/lib/profile";
import { getWallet, loadWallet } from "@/lib/wallet-store";
import { confirmAction } from "@/components/ConfirmAction";

import { ArlysIcon } from "@/components/StatChip";
import { AiriShopFundsNotice } from "@/components/shop/AiriShopMascot";
import { slotOf, useWallet } from "@/lib/wallet-store";
import { getShopAssetOverride, getEquippedArt } from "@/lib/shop-asset-overrides";
import { CosmeticThumb } from "@/components/shop/CosmeticThumb";
import { cosmeticArtFor } from "@/lib/cosmetic-art";
import { RarityChip, rarityOfItem, RARITY_META, visualFor, DiscordAvatar } from "@/components/shop/shop-visuals";
import { getCrownArt, AvatarCrown } from "@/components/profile/AvatarCrown";
import { ChristmasSnow } from "@/components/ChristmasSnow";
import { isChristmasSnow } from "@/lib/christmas-bundle";
import { EquippedDynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { DeckFrameDemo, deckFrameByKey } from "@/components/cosmetics/DeckFrame";
import { RadioDemo } from "@/components/cosmetics/RadioDemo";
import { CharmDemo, charmByKey } from "@/components/cosmetics/CardCharm";
import { playerCardByKey } from "@/components/cosmetics/PlayerCard";
import { PlayerCardDemo } from "@/components/cosmetics/PlayerCardShowcase";
import { EmoteStage } from "@/components/duel/DuelEmotes";
import { soundConfigByKey } from "@/lib/cosmetic-sound";
import { getCompanion } from "@/lib/companion-assets";
import { CompanionRender } from "@/components/CompanionRender";
import { tableSkinByKey } from "@/lib/table-skins";
import { TableSkinAmbient, TableSkinFlash } from "@/components/review/TableSkinAmbient";
import { TableSkinCardLayer } from "@/components/review/TableSkinCardLayer";
import { TableSkinImpact } from "@/components/review/TableSkinImpact";
import { CosmeticTitle } from "@/components/profile/CosmeticTitle";
import {
  StreakFlameDemo,
  EnemySealDemo,
  VictorySplashDemo,
} from "@/components/shop/CosmeticSlotPreview";
import {
  STREAK_FLAME_THEMES,
  enemySealByKey,
  titleThemeByKey,
  VICTORY_SPLASH_THEMES,
} from "@/lib/eclipse-cosmetics";

const PASS_FONT = "var(--font-sans)";

type Ctx = {
  id: string;
  label: string;
  hint: string;
  Icon: React.ComponentType<LucideProps>;
  node: React.ReactNode;
};

/** Slot canônico (wallet) a partir do payload do item da loja. */
function resolveSlot(item: ShopItem): string {
  const raw = String(item.payload.slot ?? "").toLowerCase();
  const key = String(item.payload.key ?? item.id);
  return slotOf(raw ? `${raw}:${key}` : key);
}

function itemKeyOf(item: ShopItem): string {
  return String(item.payload.key ?? item.id);
}

const SLOT_LABEL: Record<string, string> = {
  decoration: "Aura de avatar",
  nameplate: "Coroa / moldura",
  badge: "Badge de perfil",
  effect: "Cenário de perfil",
  overlay: "Partículas do perfil",
  veil: "Véu do perfil",
  companion: "Companheiro",
  table: "Mesa de revisão",
  streak_flame: "Chama de streak",
  enemy_seal: "Selo das cartas inimigas",
  title: "Título de perfil",
  victory_splash: "Splash de vitória",
  deck_frame: "Moldura de deck",
  sound: "Rádio da revisão",
  charm: "Pingente de carta",
  player_card: "Cartão de jogador",
  emote: "Emote da Airi",
  profile_frame: "Moldura do perfil",
  name_style: "Estilo do nome",
};

const SLOT_WHERE: Record<string, string> = {
  decoration: "Aparece girando ao redor da sua foto no perfil.",
  nameplate: "Fica apoiada no topo do seu avatar no perfil.",
  badge: "Selo ao lado do seu nome no perfil.",
  effect: "Substitui o fundo do banner do seu perfil.",
  overlay: "Partículas animadas sobre o banner do perfil.",
  veil: "Camada luminosa sobre o banner do perfil.",
  companion: "Criatura animada no canto do seu perfil.",
  table: "Ambiente completo durante as sessões de revisão.",
  streak_flame: "Substitui a chama do card de sequência na home.",
  enemy_seal: "Marca as cartas inimigas na Arena a cada acerto/erro.",
  title: "Título animado abaixo do seu nome no perfil.",
  victory_splash: "Animação em tela cheia ao vencer um duelo.",
  deck_frame: "Borda temática dos seus decks na Biblioteca.",
  sound: "Sons de acerto, erro e sequência durante a revisão.",
  charm: "Pendurado na carta: balança ao virar, acertar e errar. Toque para empurrar.",
  player_card: "Vitrine no seu perfil e faixa atrás do seu nome no ranking e no duelo.",
  emote: "Mande para o adversário durante o duelo. Aparece na hora na tela dele.",
  profile_frame: "Enfeite em volta do cartão do seu perfil.",
  name_style: "Muda a letra, as cores e o brilho do seu nome no perfil, na lista de amigos, no ranking e no duelo.",
};

export function ItemPreviewModal({
  item,
  owned,
  canAfford,
  busy,
  onBuy,
  onClose,
  initialItemId,
  actionLabel,
  priceLabel,
  priceValue,
  blockedLabel,
  wishlistId,
  onGift,
  footerNote,
  variant = "default",
  backdrop,
  eyebrow,
}: {
  item: ShopItem;
  owned: boolean;
  canAfford: boolean;
  busy: boolean;
  busyLabel?: string;
  onBuy: () => void;
  onClose: () => void;
  /** Item do bundle que deve abrir selecionado no provador. */
  initialItemId?: string | null;
  /** Texto do botão principal (padrão: "Comprar agora"). */
  actionLabel?: string;
  /** Legenda do preço (padrão: "Arlys ✦"). */
  priceLabel?: string;
  /** Valor exibido no preço (padrão: preço do item). */
  priceValue?: number;
  /** Texto quando não há Arlys suficientes. */
  blockedLabel?: string;
  /** Mostra o coração da lista de desejos para este item. */
  wishlistId?: string;
  /** Mostra o botão "Presentear". */
  onGift?: () => void;
  /** Troca o preço do rodapé por um texto (ex.: prêmio do Passe da Temporada). */
  footerNote?: string;
  /** "pass": visual do Passe da Temporada (palco escuro, estilo Riot). */
  variant?: "default" | "pass";
  /** Arte de fundo do palco (só no visual do passe). */
  backdrop?: string;
  /** Linha acima do nome (ex.: "Nível 5 | Grátis"). */
  eyebrow?: string;
}) {
  const pass = variant === "pass";

  const wallet = useWallet();

  // Bundles: carrega tudo que vem dentro para o usuário poder provar item por item.
  const [contents, setContents] = useState<ShopItem[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = railRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    checkScroll();
    const el = railRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkScroll, { passive: true });
    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", checkScroll);
      ro.disconnect();
    };
  }, [contents.length]);

  const scrollRail = (dir: "left" | "right") => {
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.75, 120);
    el.scrollBy({ left: dir === "left" ? -step : step, behavior: "smooth" });
  };

  useEffect(() => {
    let alive = true;
    setContents([]);
    setSelId(null);
    if (item.kind !== "bundle") return;
    void getBundleContents(item).then((rows) => {
      if (!alive) return;
      const cosmetics = rows.filter((r) => r.kind === "cosmetic");
      const list = cosmetics.length ? cosmetics : rows;
      setContents(list);
      setSelId(list.find((r) => r.id === initialItemId)?.id ?? list[0]?.id ?? null);
    });
    return () => {
      alive = false;
    };
  }, [item.id, item.kind, initialItemId]);

  const baseActive = useMemo(
    () => contents.find((c) => c.id === selId) ?? (contents[0] || item),
    [contents, selId, item],
  );

  // Cromas (variações de cor) do item em prova.
  const profile = useCurrentProfile();
  const [chromas, setChromas] = useState<ShopItem[]>([]);
  const [chromaId, setChromaId] = useState<string | null>(null);
  const [chromaBusy, setChromaBusy] = useState(false);
  const [chromaMsg, setChromaMsg] = useState<string | null>(null);
  useEffect(() => {
    setChromas([]);
    setChromaId(null);
    setChromaMsg(null);
    if (baseActive.kind !== "cosmetic" || baseActive.payload?.dynamic !== true) return;
    let alive = true;
    listChromas(baseActive.id)
      .then((rows) => alive && setChromas(rows.filter((r) => r.active !== false)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [baseActive.id, baseActive.kind, baseActive.payload?.dynamic]);
  const chroma = chromas.find((c) => c.id === chromaId) ?? null;
  const active = chroma ?? baseActive;
  const keyOfItem = (it: ShopItem) =>
    `${String(it.payload?.slot ?? "cosmetic")}:${String(it.payload?.key ?? it.id)}`;
  const ownsBase = wallet.cosmetics.includes(keyOfItem(baseActive));
  const ownsChroma = chroma ? wallet.cosmetics.includes(keyOfItem(chroma)) : false;

  async function buyChroma() {
    if (!chroma || !profile || chromaBusy) return;
    const okBuy = await confirmAction({
      title: `Comprar a croma ${chroma.name}?`,
      subject: chroma.name,
      thumb: chroma,
      description: "Uma nova cor para este item.",
      cost: chroma.price,
      balance: getWallet().crystals,
      confirmLabel: "Comprar",
      kind: "buy",
    });
    if (!okBuy) return;
    setChromaBusy(true);
    setChromaMsg(null);
    const r = await buyShopItem(profile.id, chroma);
    setChromaBusy(false);
    if (r.ok) {
      setChromaMsg("Croma liberada! Equipe no seu perfil.");
      playSuccessSound();
      void loadWallet(profile.id);
    } else {
      setChromaMsg(
        r.reason === "insufficient"
          ? "Arlys insuficientes."
          : r.reason === "already_owned"
            ? "Você já tem esta croma."
            : "Não foi possível comprar.",
      );
    }
  }

  const slot = resolveSlot(active);
  const key = itemKeyOf(active);
  const walletKey = `${slot}:${key}`;
  const rarity = rarityOfItem(item);
  const art =
    getShopAssetOverride(active.id)?.art ??
    cosmeticArtFor(active.payload as Record<string, unknown>) ??
    getEquippedArt(walletKey) ??
    null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);


  const contexts = useMemo<Ctx[]>(() => {
    const list: Ctx[] = [];

    if (slot === "table" && tableSkinByKey(walletKey)) {
      list.push({
        id: "mesa",
        label: "Mesa de revisão",
        hint: SLOT_WHERE.table,
        Icon: Layers,
        node: <TableStage walletKey={walletKey} />,
      });
    }
    if (slot === "streak_flame" && STREAK_FLAME_THEMES[key]) {
      list.push({
        id: "home",
        label: "Home",
        hint: SLOT_WHERE.streak_flame,
        Icon: Flame,
        node: <StreakFlameDemo itemKey={key} />,
      });
    }
    if (slot === "enemy_seal" && enemySealByKey(key)) {
      list.push({
        id: "arena",
        label: "Arena",
        hint: SLOT_WHERE.enemy_seal,
        Icon: Swords,
        node: <EnemySealDemo itemKey={key} />,
      });
    }
    if (slot === "deck_frame" && deckFrameByKey(walletKey)) {
      list.push({
        id: "biblioteca",
        label: "Biblioteca",
        hint: SLOT_WHERE.deck_frame,
        Icon: Layers,
        node: <DeckFrameDemo walletKey={walletKey} />,
      });
    }
    if (slot === "charm" && charmByKey(walletKey)) {
      list.push({
        id: "carta",
        label: "Revisão",
        hint: SLOT_WHERE.charm,
        Icon: Gem,
        node: <CharmDemo walletKey={walletKey} />,
      });
    }
    if (slot === "player_card" && playerCardByKey(walletKey)) {
      list.push({
        id: "cartao",
        label: "Cartão",
        hint: SLOT_WHERE.player_card,
        Icon: Sparkles,
        node: <PlayerCardDemo walletKey={walletKey} />,
      });
    }
    if (slot === "emote") {
      list.push({
        id: "emote",
        label: "Duelo",
        hint: SLOT_WHERE.emote,
        Icon: Swords,
        node: <EmoteStage art={art ?? null} name={active.name} />,
      });
    }
    if (slot === "sound" && soundConfigByKey(walletKey)) {
      list.push({
        id: "revisao",
        label: "Revisão",
        hint: SLOT_WHERE.sound,
        Icon: Radio,
        node: <RadioDemo walletKey={walletKey} />,
      });
    }
    if (slot === "victory_splash" && VICTORY_SPLASH_THEMES[key]) {
      list.push({
        id: "duelo",
        label: "Duelo",
        hint: SLOT_WHERE.victory_splash,
        Icon: Trophy,
        node: <VictorySplashDemo itemKey={key} />,
      });
    }
    // Slots que vivem no perfil (inclui título, que também tem prévia no perfil)
    if (
      ["decoration", "nameplate", "badge", "effect", "overlay", "veil", "companion", "title"].includes(
        slot,
      )
    ) {
      list.push({
        id: "perfil",
        label: "Perfil",
        hint: SLOT_WHERE[slot] ?? "Aparece no seu perfil.",
        Icon: UserRound,
        node: <ProfileStage item={active} slot={slot} itemKey={key} art={art} />,
      });
    }

    if (slot === "profile_frame" || slot === "name_style") {
      list.push({
        id: "perfil",
        label: "Perfil",
        hint: SLOT_WHERE[slot],
        Icon: UserRound,
        node: <ProfileLookDemo frame={profileFrameByKey(walletKey)} nameStyle={nameStyleByKey(walletKey)} />,
      });
    }

    if (list.length === 0) {
      list.push({
        id: "generico",
        label: "Prévia",
        hint: "Item cosmético exclusivo.",
        Icon: Sparkles,
        node: <ProfileStage item={active} slot={slot} itemKey={key} art={art} />,
      });
    }
    return list;
  }, [slot, key, walletKey, active, art]);

  const [ctxIndex, setCtxIndex] = useState(0);
  useEffect(() => setCtxIndex(0), [active.id]);
  const ctx = contexts[Math.min(ctxIndex, contexts.length - 1)];

  return (
    <div
      className={`fixed inset-0 z-[140] flex items-end justify-center p-0 sm:items-center sm:p-4 ${pass ? "bg-black/90" : "bg-black/85 backdrop-blur-md"}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={
          pass
            ? "relative isolate flex max-h-[94svh] w-full max-w-[720px] flex-col overflow-hidden bg-[#0a090d] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.9)] sm:rounded-md"
            : `relative flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-[28px] border ${rarity && RARITY_META[rarity].border} bg-[oklch(0.13_0.025_300)] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.85)] sm:rounded-[28px]`
        }
        style={pass ? { boxShadow: `0 0 0 1px ${RARITY_META[rarity].ring}55, 0 30px 90px -20px rgba(0,0,0,.9)` } : undefined}
      >
        {pass && (
          <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
            {backdrop && (
              <img src={backdrop} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-55 blur-[3px]" />
            )}
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(70% 50% at 50% 45%, ${RARITY_META[rarity].glow}, transparent 70%), linear-gradient(180deg, rgba(10,9,13,.55) 0%, rgba(10,9,13,.82) 55%, #0a090d 100%)`,
              }}
            />
          </div>
        )}
        {/* grabber mobile */}
        <span
          aria-hidden
          className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/20 sm:hidden"
        />

        <button
          onClick={onClose}
          className={
            pass
              ? "absolute right-3 top-3 z-30 grid h-10 w-10 place-items-center text-white/70 transition hover:text-white"
              : "absolute right-3 top-3 z-30 grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-black/55 text-white/85 backdrop-blur transition hover:bg-black/75"
          }
          aria-label="Fechar"
        >
          <X className="h-4 w-4" strokeWidth={2.5} />
        </button>

        {/* Header */}
        {pass ? (
          <div className="px-5 pb-2 pt-5 sm:px-7 sm:pt-6">
            <p className="text-[11.5px] font-semibold uppercase" style={{ color: "#b9a8f0", letterSpacing: "0.1em", fontFamily: PASS_FONT }}>
              {eyebrow ?? footerNote}
            </p>
            <h3
              className="mt-1.5 pr-10 text-[24px] font-semibold uppercase leading-tight text-[#f3f0fb] sm:text-[28px]"
              style={{ fontFamily: PASS_FONT, letterSpacing: "0.03em" }}
            >
              {active.name}
            </h3>
            <p className="mt-1.5 text-[12px] font-semibold uppercase" style={{ letterSpacing: "0.14em" }}>
              <span style={{ color: RARITY_META[rarity].ring }}>{RARITY_META[rarity].label}</span>
              <span className="mx-2 text-white/25">|</span>
              <span className="text-white/60">{SLOT_LABEL[slot] ?? "Cosmético"}</span>
            </p>
            {(active.description || SLOT_WHERE[slot]) && (
              <p className="mt-2 max-w-[520px] text-[13px] leading-snug text-white/65">{active.description || SLOT_WHERE[slot]}</p>
            )}
          </div>
        ) : (
        <div className="flex items-start gap-3 px-5 pb-3 pt-4">
          {art && (
            <span
              className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10"
              style={{ background: RARITY_META[rarity].gradient }}
            >
              <img
                src={art}
                alt=""
                draggable={false}
                className="h-12 w-12 object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.5)]"
              />
            </span>
          )}
          <div className="min-w-0 flex-1 pr-8">
            <div className="flex flex-wrap items-center gap-1.5">
              <RarityChip rarity={rarity} />
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                {SLOT_LABEL[slot] ?? "Cosmético"}
              </span>
            </div>
            <h3 className="mt-1 truncate text-[19px] font-semibold tracking-tight text-white">
              {active.name}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-white/50">
              {contents.length > 0
                ? `${item.name} · item ${contents.findIndex((c) => c.id === active.id) + 1} de ${contents.length}`
                : active.description || SLOT_WHERE[slot] || "Item cosmético."}
            </p>
          </div>
        </div>
        )}

        {/* Rail de itens do bundle — prova item por item */}
        {contents.length > 1 && (
          <div className="shrink-0 px-5 pb-3">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">
              Todos os itens ({contents.length})
            </p>
            <div className="group/rail relative">
              {/* seta esquerda */}
              <button
                type="button"
                onClick={() => scrollRail("left")}
                disabled={!canScrollLeft}
                aria-label="Itens anteriores"
                className={`absolute left-0 top-1/2 z-10 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/70 text-white/90 shadow-lg backdrop-blur transition sm:h-8 sm:w-8 ${
                  canScrollLeft ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
              </button>

              {/* seta direita */}
              <button
                type="button"
                onClick={() => scrollRail("right")}
                disabled={!canScrollRight}
                aria-label="Próximos itens"
                className={`absolute right-0 top-1/2 z-10 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/70 text-white/90 shadow-lg backdrop-blur transition sm:h-8 sm:w-8 ${
                  canScrollRight ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
              </button>

              <div
                ref={railRef}
                className="flex gap-2 overflow-x-auto px-1 py-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {contents.map((c) => {
                  const cSlot = resolveSlot(c);
                  const cArt =
                    getShopAssetOverride(c.id)?.art ??
                    cosmeticArtFor(c.payload as Record<string, unknown>) ??
                    getEquippedArt(`${cSlot}:${itemKeyOf(c)}`) ??
                    null;
                  const on = c.id === active.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setSelId(c.id)}
                      title={c.name}
                      className={`group relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border transition ${
                        on
                          ? "border-violet-300/70 bg-white/[0.12] shadow-[0_0_0_2px_rgba(196,181,253,0.25)]"
                          : "border-white/10 bg-white/[0.04] hover:bg-white/[0.09]"
                      }`}
                    >
                      {cArt ? (
                        <img src={cArt} alt="" draggable={false} className="h-12 w-12 object-contain" />
                      ) : (
                        <CosmeticThumb item={c} />
                      )}
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/65 px-1 py-[2px] text-[8px] font-semibold uppercase tracking-wide text-white/70">
                        {(SLOT_LABEL[cSlot] ?? "Item").split(" ")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Context tabs */}
        <div
          className={`flex shrink-0 items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${pass ? "gap-5 border-b border-white/10 px-5 sm:px-7" : "gap-1.5 px-5 pb-3"}`}
        >
          {contexts.map((c, i) => {
            const active2 = i === ctxIndex;
            if (pass)
              return (
                <button
                  key={c.id}
                  onClick={() => setCtxIndex(i)}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 py-2.5 text-[11.5px] font-semibold uppercase transition ${active2 ? "text-[#f3f0fb]" : "text-white/45 hover:text-white/75"}`}
                  style={{ letterSpacing: "0.14em", fontFamily: PASS_FONT }}
                >
                  <c.Icon className="h-3.5 w-3.5" strokeWidth={2} />
                  {c.label}
                  {active2 && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5" style={{ background: "#c4b5fd" }} />}
                </button>
              );
            return (
              <button
                key={c.id}
                onClick={() => setCtxIndex(i)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition ${
                  active2
                    ? "border-white/25 bg-white/[0.14] text-white"
                    : "border-white/10 bg-white/[0.04] text-white/60 hover:bg-white/[0.08]"
                }`}
              >
                <c.Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
                {c.label}
              </button>
            );
          })}
        </div>

        {/* Cromas */}
        {chromas.length > 0 && (
          <div className="shrink-0 px-5 pb-3">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">
                Cromas
              </span>
              {[null, ...chromas].map((c) => {
                const on = (c?.id ?? null) === chromaId;
                const meta = (c?.payload?.chroma ?? {}) as { name?: string; swatch?: string };
                const sw = c
                  ? (meta.swatch ?? "#888")
                  : String((baseActive.payload?.config as { accent?: string } | undefined)?.accent ?? "#a78bfa");
                const label = c ? (meta.name ?? c.name) : "Original";
                const owned2 = c ? wallet.cosmetics.includes(keyOfItem(c)) : ownsBase;
                return (
                  <button
                    key={c?.id ?? "base"}
                    type="button"
                    onClick={() => {
                      setChromaId(c?.id ?? null);
                      setChromaMsg(null);
                    }}
                    title={label}
                    aria-label={`Croma ${label}`}
                    aria-pressed={on}
                    className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full transition ${
                      on ? "ring-2 ring-white ring-offset-2 ring-offset-black/60" : "ring-1 ring-white/20 hover:ring-white/50"
                    }`}
                    style={{ background: sw, boxShadow: `0 0 10px ${sw}66` }}
                  >
                    {owned2 && <Check className="h-3.5 w-3.5 text-white drop-shadow" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
            {chroma && (
              <div className="mt-2 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2">
                <p className="min-w-0 text-[12px] leading-snug text-white/70">
                  <span className="font-semibold text-white">
                    {String((chroma.payload?.chroma as { name?: string } | undefined)?.name ?? chroma.name)}
                  </span>
                  {" · "}
                  {chromaMsg ??
                    (ownsChroma
                      ? "Você tem esta croma."
                      : ownsBase
                        ? `${chroma.price} ✦`
                        : "Compre o original para liberar.")}
                </p>
                {!ownsChroma && ownsBase && (
                  <button
                    type="button"
                    onClick={() => void buyChroma()}
                    disabled={chromaBusy || wallet.crystals < chroma.price}
                    className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-[12px] font-semibold text-primary-foreground disabled:opacity-40"
                  >
                    {chromaBusy ? "…" : "Comprar croma"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Stage */}
        <div className={`min-h-0 flex-1 overflow-y-auto ${pass ? "px-5 pb-5 pt-4 sm:px-7" : "px-5 pb-5"}`}>
          <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] text-white/40">
            <Eye className="h-3 w-3" strokeWidth={2.5} />
            {ctx.hint}
          </p>
          {pass ? (
            <div style={{ filter: `drop-shadow(0 24px 40px ${RARITY_META[rarity].glow})` }}>
              {ctx.node}
            </div>
          ) : (
            ctx.node
          )}
          {!pass && active.description && (
            <p className="mt-3 text-[12px] leading-snug text-white/45">{active.description}</p>
          )}
        </div>



        {/* Footer */}
        {!owned && !canAfford && !blockedLabel && !footerNote && (
          <AiriShopFundsNotice balance={wallet.crystals} price={priceValue ?? item.price} />
        )}
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-t px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] ${pass ? "border-white/10 bg-[#0a090d]/80 sm:px-7" : "border-white/[0.07] bg-black/35"}`}
        >
          {pass ? (
            <span className="hidden min-w-0 text-[11.5px] uppercase leading-tight text-white/50 sm:inline" style={{ letterSpacing: "0.1em", fontFamily: PASS_FONT }}>
              {footerNote}
            </span>
          ) : footerNote ? (
            <span className="min-w-0 text-[12.5px] font-medium leading-tight text-white/70">{footerNote}</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-white">
              <ArlysIcon className="h-4 w-4 text-violet-300" strokeWidth={2.25} />
              {priceValue ?? item.price}
              <span className="text-[11px] font-medium text-white/45">
                {priceLabel ?? "Arlys ✦"}
              </span>
            </span>
          )}
          <div className={`flex items-center gap-2 ${pass ? "flex-1 justify-end sm:flex-none" : ""}`}>
          {wishlistId && <WishlistButton itemId={wishlistId} size="md" />}
          {onGift && (
            <button
              type="button"
              onClick={onGift}
              aria-label="Presentear um amigo"
              title="Presentear um amigo"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 text-[13px] font-semibold text-white/85 transition hover:bg-white/[0.1]"
            >
              <Gift className="h-4 w-4" strokeWidth={2.5} />
              <span className="hidden sm:inline">Presentear</span>
            </button>
          )}
          <button
            onClick={owned ? onClose : onBuy}
            disabled={busy || (!owned && !canAfford)}
            className={
              pass
                ? `inline-flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap border px-5 sm:w-auto text-[11.5px] font-semibold uppercase transition active:scale-95 disabled:opacity-45 ${
                    owned || !canAfford ? "border-[#3b3650] text-white/60" : "border-[#c4b5fd] bg-[#c4b5fd]/15 text-[#f3f0fb] hover:bg-[#c4b5fd]/25"
                  }`
                : `inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition disabled:opacity-40 ${
                    owned
                      ? "border border-white/12 bg-white/[0.06] text-white/85"
                      : "bg-primary text-primary-foreground hover:opacity-95"
                  }`
            }
            style={pass ? { letterSpacing: "0.12em", fontFamily: PASS_FONT } : undefined}
          >
            {busy ? (
              <>
                <Sparkles className="h-3.5 w-3.5 animate-pulse" strokeWidth={2.5} />…
              </>
            ) : owned ? (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                Você já tem
              </>
            ) : canAfford ? (
              (actionLabel ?? "Comprar agora")
            ) : (
              (blockedLabel ??
                shortLabel(Math.max(0, (priceValue ?? item.price) - wallet.crystals)))
            )}
          </button>
          </div>
        </div>

      </div>
    </div>
  );
}

/* ---------------- Palco: mesa de revisão ---------------- */

function TableStage({ walletKey }: { walletKey: string }) {
  const skin = tableSkinByKey(walletKey);
  const [flash, setFlash] = useState<"hit" | "miss" | null>(null);
  const [seed, setSeed] = useState(0);

  function simulate(tone: "hit" | "miss") {
    setSeed((s) => s + 1);
    setFlash(tone);
  }

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1500);
    return () => clearTimeout(t);
  }, [flash]);

  if (!skin) return null;

  return (
    <div className="space-y-3">
      <div className="relative h-[300px] overflow-hidden rounded-2xl border border-white/[0.07]">
        <div className="absolute inset-0">
          <TableSkinAmbient skin={skin} />
        </div>
        <div className="relative z-10 flex h-full items-center justify-center px-5">
          <div className="relative w-full max-w-sm overflow-hidden rounded-[26px] border border-white/10 p-7 text-center">
            <TableSkinCardLayer skin={skin} />
            <div className="relative z-10">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/45">
                Prévia
              </p>
              <p className="mt-3 text-lg font-semibold leading-snug text-white">
                it must've felt like a knife in your heart
              </p>
              <p className="mt-3 text-[12.5px] text-white/55">Digite a tradução…</p>
            </div>
          </div>
        </div>
        {flash && (
          <>
            <TableSkinFlash skin={skin} tone={flash} />
            <div className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute left-1/2 top-1/2 h-screen w-screen -translate-x-1/2 -translate-y-1/2 scale-[0.34]">
              <TableSkinImpact skin={skin} tone={flash} seed={seed} />
            </div></div>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => simulate("hit")}
          className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-400/20"
        >
          Simular acerto
        </button>
        <button
          onClick={() => simulate("miss")}
          className="rounded-xl border border-rose-400/25 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-400/20"
        >
          Simular erro
        </button>
      </div>
    </div>
  );
}

/* ---------------- Palco: perfil ---------------- */

function ProfileStage({
  item,
  slot,
  itemKey,
  art,
}: {
  item: ShopItem;
  slot: string;
  itemKey: string;
  art: string | null;
}) {
  const viewer = useViewerProfile();
  const v = visualFor(item);
  const crown = slot === "nameplate" ? getCrownArt(`nameplate:${itemKey}`) : undefined;
  const companion = slot === "companion" ? getCompanion(itemKey) : null;
  const title = slot === "title" ? titleThemeByKey(itemKey) : null;

  const bannerArt = slot === "effect" ? art : null;
  const veilArt = slot === "veil" ? art : null;
  const overlayArt = slot === "overlay" && !getDynamicCosmetic(`overlay:${itemKey}`)?.config.overlay ? art : null;
  // Aura do Admin com arte própria já desenha a arte no anel (AuraRing).
  const auraArt =
    slot === "decoration" && !getDynamicCosmetic(`decoration:${itemKey}`)?.config.aura ? art : null;

  return (
    <div className="overflow-hidden rounded-2xl border border-black/40" style={{ background: "#232428" }}>
      {/* Banner */}
      <div
        className="relative h-[132px] w-full overflow-hidden cosmetic-banner-animated"
        style={{
          background: bannerArt ? "#0b0616" : v.gradient,
        }}
      >
        {bannerArt && (
          <img src={bannerArt} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        )}
        {veilArt && (
          <img
            src={veilArt}
            alt=""
            aria-hidden
            className="cosmetic-veil-float pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60 mix-blend-screen"
          />
        )}
        {overlayArt && (
          <img
            src={overlayArt}
            alt=""
            aria-hidden
            className="cosmetic-veil-float pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
          />
        )}
        {isChristmasSnow(`${slot}:${itemKey}`) && <ChristmasSnow />}
        {slot === "overlay" && <EquippedDynamicOverlay walletKey={`overlay:${itemKey}`} />}
        <span
          aria-hidden
          className="cosmetic-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/3"
          style={{
            background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent)",
          }}
        />
        <span
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
          style={{
            background: "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0.12) 60%, transparent)",
          }}
        />
      </div>

      {/* Avatar + companion */}
      <div className="relative px-4">
        <div
          className={`absolute -top-[46px] left-4 rounded-full ${
            slot === "decoration" ? "cosmetic-avatar-float" : ""
          }`}
          style={{ padding: 5, background: "#232428" }}
        >
          {auraArt && (
            <img
              src={auraArt}
              alt=""
              aria-hidden
              className="pointer-events-none absolute -inset-5 h-[calc(100%+2.5rem)] w-[calc(100%+2.5rem)] max-w-none object-contain opacity-90 mix-blend-screen"
              style={{ animation: "spin 24s linear infinite" }}
            />
          )}
          <DiscordAvatar
            size={88}
            ring={v.ring}
            showDecoration={slot === "decoration"}
            auraKey={slot === "decoration" ? itemKey : undefined}
          />
          {crown && <AvatarCrown crown={crown} size={88} />}
        </div>

        {companion && (
          <div className="pointer-events-none absolute -top-[42px] right-3 z-10 h-[84px] w-[84px]" aria-hidden>
            <div
              className="companion-glow absolute inset-0 rounded-full blur-2xl"
              style={{ background: `radial-gradient(circle, ${companion.glow}80, transparent 70%)` }}
            />
            <div className="companion-hop absolute inset-0">
              <CompanionRender companion={companion} />
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="px-4 pb-4 pt-12">
        <div className="rounded-xl p-3.5" style={{ background: "#111214" }}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[17px] font-bold leading-tight text-white">{viewer.name}</p>
            {slot === "badge" && (
              <span
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white"
                style={{ background: v.gradient }}
              >
                {item.name}
              </span>
            )}
          </div>
          <p className="text-[12.5px] leading-tight text-white/55">
            <span className="text-white/80">{viewer.id}</span>
            <span className="text-white/40">.airi.com.br</span>
          </p>
          {title && (
            <div className="mt-2">
              <CosmeticTitle theme={title} />
            </div>
          )}
          <div className="mt-3 h-px w-full" style={{ background: "#2b2d31" }} />
          <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-white/55">
            Equipado nesta prévia
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-md"
              style={{ background: v.gradient }}
            >
              {art ? (
                <img src={art} alt="" className="h-7 w-7 object-contain" />
              ) : (
                <Sparkles className="h-4 w-4 text-white" strokeWidth={2.5} />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-white">{item.name}</p>
              <p className="truncate text-[11px] text-white/50">{SLOT_LABEL[slot] ?? "Cosmético"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
