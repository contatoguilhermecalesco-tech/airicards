import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Camera,
  Check,
  Crown,
  Flame,
  
  Gift,
  Heart,
  Moon,
  Palette,
  Plane,
  Plus,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Swords,
  Target,
  Trash2,
  Trophy,
  Zap,
  Layers,
  Radio,
  Gem,
  IdCard,
  Smile,
  Frame,
  CaseSensitive,
} from "lucide-react";
import { Pencil as PencilIcon, ImagePlus } from "lucide-react";
import { PROFILE_ACCENT, type BadgeEntry } from "@/components/profile/ProfileBits";
import { CardSection, DiscordAvatar, ProfileCard, StudySections } from "@/components/profile/ProfileCard";
import { ProfileTabs, ProfileWall, WishlistTab } from "@/components/profile/ProfileWall";
import { StyledName, nameStyleByKey, type NameStyleDef } from "@/components/cosmetics/NameStyle";
import { ProfileFrameArt, profileFrameByKey, type ProfileFrameDef } from "@/components/cosmetics/ProfileFrame";
import { useProfileSnapshot } from "@/lib/profile-view";
import { useShowcaseStats } from "@/lib/app-settings";
import { ActivityJournal } from "@/components/profile/ActivityJournal";
import { PlayerCardTall, playerCardByKey } from "@/components/cosmetics/PlayerCard";
import { PlayerCardCover, PlayerCardLightbox, PlayerCardViewButton } from "@/components/cosmetics/PlayerCardShowcase";

import { useCurrentProfile } from "@/lib/profile";
import { PROFILES } from "@/lib/profile";
import {
  useWallet,
  loadWallet,
  equipCosmetic,
  unequipSlot,
  slotOf,
  setBio,
  setStatus,
  setAvatarUrl,
  type CosmeticSlot,
} from "@/lib/wallet-store";
import { listCosmeticCatalog, listObtainableCosmeticIds, type ShopItem } from "@/lib/shop";
import { useRank, TIER_LABEL, DIVISION_ROMAN, TIER_COLORS } from "@/lib/rank-store";
import { RankEmblem } from "@/components/RankBadge";
import { useStreak } from "@/lib/flashcards-store";
import { compressAvatarFile } from "@/lib/image-compress";

import { SakuraPetals } from "@/components/SakuraPetals";
import { ChristmasSnow } from "@/components/ChristmasSnow";
import { isChristmasSnow } from "@/lib/christmas-bundle";
import { getEquippedArt } from "@/lib/shop-asset-overrides";
import { auraKeyFromEquipped, auraProfileByKey, type AuraProfile } from "@/lib/aura";
import { AvatarCrown, NameplateTopCrown, getCrownArt, getCrownAccent } from "@/components/profile/AvatarCrown";
import { titleFromEquipped } from "@/lib/eclipse-cosmetics";
import { EquippedDynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { CosmeticTitle } from "@/components/profile/CosmeticTitle";
import { CosmeticWardrobe, type SlotGroup } from "@/components/profile/CosmeticWardrobe";
import { FriendsList } from "@/components/profile/FriendsList";
import { emoteForSpot } from "@/lib/emote-spots";
import { PerformancePage } from "@/routes/study.desempenho";




export const Route = createFileRoute("/perfil")({
  head: () => ({
    meta: [
      { title: "Meu perfil — airi" },
      {
        name: "description",
        content:
          "Seu perfil airi no estilo Discord: equipe cosméticos, veja seu streak, rank e Arlys ✦.",
      },
      { property: "og:title", content: "Meu perfil — airi" },
      {
        property: "og:description",
        content: "Vitrine dos seus cosméticos e conquistas no airi.",
      },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PerfilPage,
});

// ---------- palette (Discord-inspired) ----------
const DISCORD_PALETTE: Record<
  string,
  { gradient: string; ring: string; tag: string }
> = {
  sky: {
    gradient: "linear-gradient(135deg,#38bdf8 0%,#0ea5e9 45%,#1e3a8a 100%)",
    ring: "#38bdf8",
    tag: "Ártico",
  },
  amber: {
    gradient: "linear-gradient(135deg,#fde68a 0%,#f59e0b 45%,#b45309 100%)",
    ring: "#f59e0b",
    tag: "Solar",
  },
  pink: {
    gradient: "linear-gradient(135deg,#fbcfe8 0%,#ec4899 40%,#831843 100%)",
    ring: "#f472b6",
    tag: "Blossom",
  },
  violet: {
    gradient: "linear-gradient(135deg,#c4b5fd 0%,#8b5cf6 40%,#4c1d95 100%)",
    ring: "#a78bfa",
    tag: "Nebulosa",
  },
  emerald: {
    gradient: "linear-gradient(135deg,#a7f3d0 0%,#10b981 40%,#065f46 100%)",
    ring: "#34d399",
    tag: "Bosque",
  },
  lavender: {
    gradient: "linear-gradient(135deg,#e0e7ff 0%,#818cf8 40%,#3730a3 100%)",
    ring: "#a5b4fc",
    tag: "Lilás",
  },
};

const ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  plane: Plane,
  briefcase: Briefcase,
  sparkles: Sparkles,
  crown: Crown,
  shield: Shield,
  zap: Zap,
  plus: Plus,
  palette: Palette,
  flame: Flame,
  moon: Moon,
  sun: Sun,
  book: BookOpen,
  swords: Swords,
  star: Star,
  target: Target,
  trophy: Trophy,
  heart: Heart,
  gift: Gift,
};

function paletteFor(accent: string) {
  return DISCORD_PALETTE[accent] ?? DISCORD_PALETTE.violet;
}

function keyOf(item: ShopItem) {
  return `${String(item.payload.slot ?? "cosmetic")}:${String(item.payload.key ?? item.id)}`;
}

const SLOT_META: Record<
  CosmeticSlot,
  { label: string; hint: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }
> = {
  nameplate: {
    label: "Coroa do avatar",
    hint: "Enfeite em volta e no topo da sua foto.",
    icon: Palette,
  },
  decoration: {
    label: "Aura",
    hint: "Aura animada em volta da sua foto.",
    icon: Sparkles,
  },
  badge: {
    label: "Badge de perfil",
    hint: "Selo brilhante ao lado do seu nome.",
    icon: Star,
  },
  effect: {
    label: "Capa de perfil",
    hint: "Imagem de fundo do banner do seu perfil.",
    icon: Zap,
  },
  overlay: {
    label: "Efeito na capa",
    hint: "Efeito animado que aparece por cima da capa.",
    icon: Sparkles,
  },
  companion: {
    label: "Companheiro",
    hint: "Um espírito que acompanha seu perfil.",
    icon: Heart,
  },
  veil: {
    label: "Véu de perfil",
    hint: "Camada translúcida com brilhos por cima do banner.",
    icon: Sparkles,
  },
  table: {
    label: "Mesa de revisão",
    hint: "Tematiza a tela de revisão: brasão, moldura e efeitos.",
    icon: Layers,
  },
  streak_flame: {
    label: "Chama de streak",
    hint: "Troca a chama da sua sequência na Home.",
    icon: Flame,
  },
  enemy_seal: {
    label: "Selo inimigo",
    hint: "Marca temática nas cartas inimigas durante a revisão.",
    icon: Swords,
  },
  title: {
    label: "Título",
    hint: "Título animado exibido abaixo do seu nome.",
    icon: Crown,
  },
  victory_splash: {
    label: "Splash de vitória",
    hint: "Animação em tela cheia ao vencer um duelo.",
    icon: Trophy,
  },
  deck_frame: {
    label: "Moldura de deck",
    hint: "Borda temática dos decks na Biblioteca (padrão para todos).",
    icon: Layers,
  },
  sound: {
    label: "Rádio",
    hint: "Sons de acerto, erro e sequência durante a revisão.",
    icon: Radio,
  },
  charm: {
    label: "Pingente",
    hint: "Chaveiro pendurado na carta durante a revisão.",
    icon: Gem,
  },
  player_card: {
    label: "Cartão de jogador",
    hint: "Vitrine no perfil e faixa atrás do seu nome no ranking e no duelo.",
    icon: IdCard,
  },
  emote: {
    label: "Emote",
    hint: "Reações da Airi. Equipe um diferente no perfil, na lista de amigos e no duelo.",
    icon: Smile,
  },
  profile_frame: {
    label: "Moldura do perfil",
    hint: "Enfeite em volta do cartão do seu perfil.",
    icon: Frame,
  },
  name_style: {
    label: "Estilo do nome",
    hint: "Letra, cores e brilho do seu nome no perfil, na lista de amigos, no ranking e no duelo.",
    icon: CaseSensitive,
  },
};

const SLOT_ORDER: CosmeticSlot[] = [
  "nameplate",
  "decoration",
  "badge",
  "effect",
  "overlay",
  "veil",
  "companion",
  "table",
  "streak_flame",
  "enemy_seal",
  "title",
  "victory_splash",
  "deck_frame",
  "sound",
  "charm",
  "player_card",
  "emote",
  "profile_frame",
  "name_style",
];

/** Slots agrupados por onde o cosmético aparece. */
const SLOT_GROUPS: SlotGroup[] = [
  {
    id: "perfil",
    label: "Perfil",
    where: "Aparece no seu perfil, no ranking, na lista de amigos e nos duelos.",
    slots: ["profile_frame", "name_style", "nameplate", "decoration", "effect", "overlay", "veil", "title", "player_card", "companion", "emote", "badge"],
    previewable: true,
  },
  {
    id: "revisao",
    label: "Revisão",
    where: "Aparece enquanto você estuda e revisa cartas.",
    slots: ["table", "enemy_seal", "deck_frame", "charm", "sound"],
  },
  {
    id: "conquistas",
    label: "Conquistas",
    where: "Aparece nos duelos e quando você mantém a sequência.",
    slots: ["victory_splash", "streak_flame"],
  },
];

/** Slots aposentados: não voltam mais em bundles. Só aparecem se você ainda tiver item neles. */
const RETIRED_SLOTS = new Set<CosmeticSlot>(["streak_flame", "badge"]);


/** Mini perfil do provador no celular (no computador o cartão do perfil fica ao lado). */
function MiniProfilePreview({
  name,
  initial,
  avatarUrl,
  banner,
  effectArt,
  veilArt,
  overlayKey,
  overlayArt,
  showSakura,
  showCrimsonPetals,
  showDecoration,
  ring,
  aura,
  crownArt,
  nameplateArt,
  title,
  playerCard,
  onViewCard,
  frame,
  nameStyle,
}: {
  onViewCard?: () => void;
  frame: ProfileFrameDef | null;
  nameStyle: NameStyleDef | null;
  name: string;
  initial: string;
  avatarUrl?: string;
  banner?: string;
  effectArt?: string;
  veilArt?: string;
  overlayKey?: string;
  overlayArt?: string;
  showSakura: boolean;
  showCrimsonPetals: boolean;
  showDecoration: boolean;
  ring: string;
  aura: AuraProfile | null | undefined;
  crownArt: ReturnType<typeof getCrownArt>;
  nameplateArt?: string;
  title: ReturnType<typeof titleFromEquipped>;
  playerCard: ReturnType<typeof playerCardByKey> | null;
}) {
  return (
    <div className={`relative rounded-xl border border-border bg-profile-base ${frame ? "mx-3 mt-6" : ""}`}>
      {frame && <ProfileFrameArt frame={frame} className="z-[1]" />}
      <div
        className="relative h-[86px] overflow-hidden rounded-t-xl"
        style={{ background: banner ?? "linear-gradient(135deg,#16121d 0%,#0d0a12 100%)" }}
      >
        {effectArt && <img src={effectArt} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />}
        {veilArt && (
          <img src={veilArt} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-60 mix-blend-screen" />
        )}
        {playerCard && <PlayerCardCover card={playerCard} />}
        {showSakura && <SakuraPetals density="normal" seed={19} withHalo />}
        {isChristmasSnow(overlayKey) && <ChristmasSnow />}
        <EquippedDynamicOverlay walletKey={overlayKey} />
        {showCrimsonPetals && <SakuraPetals density="normal" seed={31} withHalo variant="crimson" />}
        {overlayArt && <img src={overlayArt} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-80" />}
        <span className="absolute right-2 top-2 z-[2] rounded-md bg-black/45 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-white/80">
          Prévia
        </span>
      </div>
      <div className={`relative z-[2] flex gap-3 px-3 pb-3 ${playerCard ? "items-start" : "items-end"}`}>
        {!playerCard && (
          <div className="relative -mt-8 shrink-0 rounded-full p-1" style={{ background: "var(--profile-base)" }}>
            <DiscordAvatar size={64} ring={ring} showDecoration={showDecoration} initial={initial} avatarUrl={avatarUrl} aura={aura} />
            {crownArt ? <AvatarCrown crown={crownArt} size={64} /> : nameplateArt ? <NameplateTopCrown art={nameplateArt} size={64} /> : null}
          </div>
        )}
        <div className={`min-w-0 flex-1 pb-0.5 ${playerCard ? "flex flex-col items-center pt-0 text-center" : ""}`}>
          {playerCard && (
            <div className="relative z-[2] -mt-8 rounded-full p-1" style={{ background: "var(--profile-base)" }}>
              <DiscordAvatar size={56} ring={ring} showDecoration={showDecoration} initial={initial} avatarUrl={avatarUrl} aura={aura} />
              {crownArt ? <AvatarCrown crown={crownArt} size={56} /> : nameplateArt ? <NameplateTopCrown art={nameplateArt} size={56} /> : null}
            </div>
          )}
          <p className="max-w-full truncate text-[15px] font-bold text-white">
            <StyledName name={name} look={nameStyle} />
          </p>
          {title && (
            <div className={`mt-1 scale-90 ${playerCard ? "origin-center" : "origin-left"}`}>
              <CosmeticTitle theme={title} />
            </div>
          )}
          {playerCard && (
            <div className="mt-2">
              <PlayerCardViewButton card={playerCard} onClick={onViewCard ?? (() => {})} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type ProfileTab = "mural" | "cosmeticos" | "atividade" | "desejos" | "amigos" | "desempenho";

// ---------- page ----------
function PerfilPage() {
  const profile = useCurrentProfile();
  const wallet = useWallet();
  // Link vindo da loja ("Ver no inventário"): /perfil?inv=<slot> ou ?inv=novo.
  const [invParam, setInvParam] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [photoMenu, setPhotoMenu] = useState(false);
  const { snapshot: realSnap } = useProfileSnapshot(profile?.id);
  const showcase = useShowcaseStats(profile?.id);
  const mySnap = realSnap && showcase ? { ...realSnap, ...showcase } : realSnap;
  useEffect(() => {
    if (typeof window === "undefined") return;
    const inv = new URLSearchParams(window.location.search).get("inv");
    setInvParam(inv);
    if (inv) setTab("cosmeticos");
  }, []);
  const clearInvParam = useCallback(() => {
    setInvParam(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("inv");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);
  const rank = useRank();
  const streak = useStreak();
  const [items, setItems] = useState<ShopItem[] | null>(null);
  const [obtainable, setObtainable] = useState<Set<string> | null>(null);
  /** Item sendo provado no provador — o cartão do perfil mostra a prévia. */
  const [tryOn, setTryOn] = useState<{ slot: CosmeticSlot; key: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState("");
  const [editingBio, setEditingBio] = useState(false);
  const [savingBio, setSavingBio] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [tab, setTab] = useState<ProfileTab>("mural");
  const tabsRef = useRef<HTMLDivElement>(null);

  function changeTab(t: ProfileTab) {
    // A prova só faz sentido com o provador aberto.
    if (t !== "cosmeticos") setTryOn(null);
    setTab(t);
  }
  /** Botões do cartão: no celular as abas ficam abaixo dele, então rola até lá. */
  function openTab(t: ProfileTab) {
    changeTab(t);
    if (window.innerWidth < 1024) tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const dataUrl = await compressAvatarFile(file);
      await setAvatarUrl(dataUrl);
      setFlash("Foto atualizada.");
      setTimeout(() => setFlash(null), 1600);
    } catch (err) {
      setFlash(err instanceof Error ? err.message : "Não foi possível ler a imagem.");
      setTimeout(() => setFlash(null), 2000);
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function onRemoveAvatar() {
    if (!wallet.avatarUrl) return;
    setUploadingAvatar(true);
    try {
      await setAvatarUrl("");
      setFlash("Foto removida.");
      setTimeout(() => setFlash(null), 1400);
    } finally {
      setUploadingAvatar(false);
    }
  }

  useEffect(() => {
    setBioDraft(wallet.bio ?? "");
  }, [wallet.bio, wallet.profileId]);

  const friends = profile ? PROFILES.filter((p) => p.id !== profile.id) : [];


  useEffect(() => {
    if (profile) void loadWallet(profile.id);
  }, [profile?.id]);

  useEffect(() => {
    listCosmeticCatalog().then(setItems);
    listObtainableCosmeticIds().then(setObtainable);
  }, []);

  // Map key → ShopItem for lookups (accent, name, icon, price).
  const byKey = useMemo(() => {
    const m = new Map<string, ShopItem>();
    (items ?? [])
      .filter((i) => i.kind === "cosmetic")
      .forEach((i) => m.set(keyOf(i), i));
    return m;
  }, [items]);

  // Owned cosmetics as ShopItems, grouped by slot.
  const ownedBySlot = useMemo(() => {
    const groups: Record<CosmeticSlot, ShopItem[]> = {
      nameplate: [],
      decoration: [],
      badge: [],
      effect: [],
      overlay: [],
      companion: [],
      veil: [],
      table: [],
      streak_flame: [],
      enemy_seal: [],
      title: [],
      victory_splash: [],
      deck_frame: [],
      sound: [],
      charm: [],
      player_card: [],
      emote: [],
      profile_frame: [],
      name_style: [],


    };
    wallet.cosmetics.forEach((k) => {
      const it = byKey.get(k);
      if (!it) return;
      const s = slotOf(k);
      groups[s].push(it);
    });
    return groups;
  }, [wallet.cosmetics, byKey]);

  // Currently equipped items
  const equippedItem: Partial<Record<CosmeticSlot, ShopItem>> = {};
  for (const s of SLOT_ORDER) {
    const key = wallet.equipped[s];
    if (key) {
      const it = byKey.get(key);
      if (it) equippedItem[s] = it;
    }
  }

  // Visual mostrado no cartão do perfil: o equipado + o item em prova.
  const look = useMemo<Partial<Record<CosmeticSlot, string>>>(
    () => (tryOn ? { ...wallet.equipped, [tryOn.slot]: tryOn.key } : wallet.equipped),
    [wallet.equipped, tryOn],
  );
  const lookItem: Partial<Record<CosmeticSlot, ShopItem>> = {};
  for (const s of SLOT_ORDER) {
    const key = look[s];
    if (key) {
      const it = byKey.get(key);
      if (it) lookItem[s] = it;
    }
  }

  // Slots que aparecem no provador: os que ainda vêm em bundles (ou à venda),
  // mais qualquer um em que você ainda tenha item.
  const wardrobeGroups = useMemo(() => {
    const live = new Set<CosmeticSlot>();
    if (obtainable && items) {
      for (const it of items) if (obtainable.has(it.id)) live.add(slotOf(keyOf(it)));
    }
    return SLOT_GROUPS.map((g) => ({
      ...g,
      slots: g.slots.filter((sl) =>
        // Emote: todo mundo tem os grátis, então a aba aparece sempre.
        sl === "emote" ||
        ownedBySlot[sl].length > 0 || (!RETIRED_SLOTS.has(sl) && (!obtainable || !items || live.has(sl))),
      ),
    })).filter((g) => g.slots.length > 0);
  }, [obtainable, items, ownedBySlot]);

  const cosmeticTitle = titleFromEquipped(look);
  const playerCard = playerCardByKey(look.player_card);
  const accent = playerCard?.accent ?? PROFILE_ACCENT;
  const decoration = lookItem.decoration;
  const badge = lookItem.badge;
  const effect = lookItem.effect;

  // Curated art for each equipped slot (bundle-specific PNGs override the generic icon).
  const nameplateArt = getEquippedArt(look.nameplate);
  const crownArt = getCrownArt(look.nameplate);
  const crownAccent = getCrownAccent(look.nameplate);
  const auraProfile = auraProfileByKey(auraKeyFromEquipped(look));
  const effectArt = getEquippedArt(look.effect);
  const veilArt = getEquippedArt(look.veil);
  const overlayArt = getEquippedArt(look.overlay);
  const veil = lookItem.veil;
  // Chuva de Sakura vive no slot "overlay" — cai por cima da capa (effect).
  const showSakura = look.overlay === "overlay:chuva_sakura";
  // Rosas do Crepúsculo — mesma mecânica, pétalas rubras (bundle Crepúsculo Carmesim).
  const showCrimsonPetals = look.overlay === "overlay:rosas_crepusculo";
  // Hero palette: prioritize effect → veil → decoration → badge → default.
  // Nameplate is NOT included — it only decorates the avatar (frame), not the banner.
  const heroItem = effect ?? veil ?? decoration ?? badge;
  const heroPalette = heroItem ? paletteFor(heroItem.accent) : DISCORD_PALETTE.violet;
  const showBanner = !!effect || !!veil;
  const showDecoration = !!decoration;
  const decorationPalette = decoration ? paletteFor(decoration.accent) : heroPalette;
  // A cor do anel/blur em volta do avatar segue sempre a coroa equipada.
  const avatarRing = crownAccent ?? decorationPalette.ring;

  const initial = (profile?.name ?? "?").trim().charAt(0).toUpperCase() || "?";
  const handleUser = profile ? profile.name.toLowerCase().replace(/\s+/g, "") : "";

  async function handleEquip(item: ShopItem) {
    if (busy) return;
    const k = keyOf(item);
    setBusy(k);
    await equipCosmetic(k);
    setBusy(null);
    setFlash(`${item.name} equipado.`);
    setTimeout(() => setFlash(null), 1600);
  }
  async function handleUnequip(slot: CosmeticSlot) {
    if (busy) return;
    setBusy(slot);
    await unequipSlot(slot);
    setBusy(null);
    setFlash("Slot liberado.");
    setTimeout(() => setFlash(null), 1400);
  }

  const myRankLabel = rank
    ? `${TIER_LABEL[rank.tier]}${rank.division !== null ? ` ${DIVISION_ROMAN[rank.division]}` : ""}`
    : "Sem rank";
  const myEquippedItems = Object.values(wallet.equipped)
    .map((k) => (k ? byKey.get(k) : undefined))
    .filter((it): it is ShopItem => !!it);
  const badges: BadgeEntry[] = [
    ...(rank ? [{ key: "rank", title: myRankLabel, node: <RankEmblem tier={rank.tier} division={rank.division} size={22} /> }] : []),
    ...(streak?.current
      ? [{ key: "streak", title: `${streak.current} dias seguidos`, node: <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-orange-300"><Flame className="h-3.5 w-3.5" strokeWidth={2.5} />{streak.current}</span> }]
      : []),
    { key: "arlys", title: "Arlys ✦", node: <span className="text-[11px] font-bold text-violet-200">✦{wallet.crystals}</span> },
    ...((mySnap?.mastered ?? 0) >= 50 ? [{ key: "mastery", title: "50+ cartas dominadas", node: <Star className="h-4 w-4 text-emerald-300" strokeWidth={2.5} /> }] : []),
  ];

  return (
    <main className="profile-page mx-auto max-w-6xl px-[clamp(0.75rem,4vw,1.5rem)] py-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
        Início
      </Link>

      {flash && (
        <div className="fixed inset-x-0 top-24 z-40 mx-auto w-max max-w-[90%] rounded-full bg-emerald-500/20 px-4 py-2 text-sm font-medium text-emerald-200 ring-1 ring-emerald-400/30 backdrop-blur">
          {flash}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
      <div className="min-w-0 lg:sticky lg:top-24">
      <ProfileCard
        name={profile?.name ?? "…"}
        handle={handleUser}
        presence={{ online: true, label: "online agora" }}
        look={look}
        lookItem={lookItem}
        paletteFor={paletteFor}
        iconFor={(i) => ICONS[i]}
        avatarUrl={wallet.avatarUrl || undefined}
        emoteKey={emoteForSpot(wallet, "profile")}
        status={wallet.status}
        onSaveStatus={setStatus}
        badges={badges}
        preview={!!tryOn}
        avatarExtra={
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              aria-label="Trocar foto de perfil"
              className="absolute inset-[6px] grid place-items-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100 focus:opacity-100 disabled:opacity-40"
            >
              <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-white/20">
                <Camera className="h-3 w-3" strokeWidth={2.5} />
                {uploadingAvatar ? "Enviando…" : wallet.avatarUrl ? "Trocar" : "Foto"}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onPickAvatar}
            />
            <button
              type="button"
              onClick={() => setPhotoMenu((v) => !v)}
              disabled={uploadingAvatar}
              aria-label="Editar foto de perfil"
              aria-expanded={photoMenu}
              className="absolute bottom-1 right-1 z-20 grid h-7 w-7 place-items-center rounded-full border border-white/20 bg-black/70 text-white/85 shadow-lg backdrop-blur transition hover:text-white disabled:opacity-40"
            >
              <PencilIcon className="h-3 w-3" strokeWidth={2.5} />
            </button>
            {photoMenu && (
              <>
                <button type="button" aria-label="Fechar" className="fixed inset-0 z-30 cursor-default" onClick={() => setPhotoMenu(false)} />
                <div className="absolute left-[calc(100%-18px)] top-[calc(100%-10px)] z-40 w-40 overflow-hidden rounded-xl border border-white/10 bg-[#18171c] p-1 text-left shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoMenu(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-semibold text-white/85 transition hover:bg-white/[0.06]"
                  >
                    <ImagePlus className="h-3.5 w-3.5" strokeWidth={2.25} />
                    {wallet.avatarUrl ? "Trocar foto" : "Enviar foto"}
                  </button>
                  {wallet.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoMenu(false);
                        onRemoveAvatar();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-semibold text-rose-300 transition hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2.25} />
                      Remover foto
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => openTab("cosmeticos")}
              className="inline-flex h-10 items-center gap-2 rounded-lg px-4 text-[14px] font-semibold text-white transition hover:brightness-125 active:scale-[0.98]"
              style={{ background: playerCard ? `color-mix(in oklab, ${accent} 48%, #2a2830)` : "#3a3842" }}
            >
              <PencilIcon className="h-4 w-4" strokeWidth={2.25} /> Personalizar
            </button>
            {playerCard && (
              <button
                type="button"
                onClick={() => setCardOpen(true)}
                aria-label="Ver cartão de jogador"
                title="Ver cartão de jogador"
                className="grid h-10 w-10 place-items-center rounded-lg bg-white/[0.09] text-white/85 transition hover:bg-white/[0.16]"
              >
                <IdCard className="h-[18px] w-[18px]" />
              </button>
            )}
            <Link
              to="/shop"
              search={{ b: undefined }}
              aria-label="Abrir a loja"
              title="Loja"
              className="grid h-10 w-10 place-items-center rounded-lg bg-white/[0.09] text-white/85 transition hover:bg-white/[0.16]"
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
            </Link>
          </>
        }
      >
        {editingBio ? (
          <CardSection label="Sobre mim">
              <div className="mt-1.5 space-y-2">
                <textarea
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value.slice(0, 180))}
                  rows={3}
                  placeholder="Conte algo sobre você — estudando, metas, curiosidades…"
                  className="w-full resize-none rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-[13px] leading-snug text-white outline-none focus:border-violet-400/50"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-white/40">{bioDraft.length}/180</span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => {
                        setBioDraft(wallet.bio ?? "");
                        setEditingBio(false);
                      }}
                      disabled={savingBio}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-white/80 transition hover:bg-white/[0.1] disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={async () => {
                        setSavingBio(true);
                        await setBio(bioDraft);
                        setSavingBio(false);
                        setEditingBio(false);
                        setFlash("Bio atualizada.");
                        setTimeout(() => setFlash(null), 1400);
                      }}
                      disabled={savingBio}
                      className="rounded-lg bg-violet-500 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50"
                    >
                      {savingBio ? "Salvando…" : "Salvar"}
                    </button>
                  </div>
                </div>
              </div>
          </CardSection>
        ) : (
          <button
            type="button"
            onClick={() => setEditingBio(true)}
            aria-label="Editar sua bio"
            className="group mt-4 flex w-full items-start gap-2 text-left text-[13.5px] leading-snug text-white/90"
          >
            <span className={`min-w-0 whitespace-pre-wrap break-words ${wallet.bio?.trim() ? "" : "text-white/50"}`}>
              {wallet.bio?.trim() || "Escreva algo sobre você"}
            </span>
            <PencilIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/40 transition group-hover:text-white" />
          </button>
        )}
        <StudySections
          accent={accent}
          emblem={rank ? <RankEmblem tier={rank.tier} division={rank.division} size={28} /> : null}
          rankLabel={myRankLabel}
          lp={rank ? rank.lp : null}
          cards={mySnap?.cardsTotal ?? 0}
          mastered={mySnap?.mastered ?? 0}
          enemies={mySnap?.enemies ?? 0}
        />
      </ProfileCard>
            <PlayerCardLightbox
              open={cardOpen && !!playerCard}
              onClose={() => setCardOpen(false)}
              render={(width) =>
                playerCard ? (
                  <PlayerCardTall
                    card={playerCard}
                    name={profile?.name}
                    subtitle={
                      rank
                        ? `${TIER_LABEL[rank.tier]}${rank.division !== null ? ` ${DIVISION_ROMAN[rank.division]}` : ""}`
                        : "Sem rank"
                    }
                    footer={rank ? <RankEmblem tier={rank.tier} division={rank.division} size={width > 200 ? 40 : 30} /> : null}
                    width={width}
                  />
                ) : null
              }
            />
      </div>

       <div className="min-w-0">
       <div ref={tabsRef} className="scroll-mt-24">
         <ProfileTabs
           tabs={[
             { id: "mural", label: "Mural" },
             { id: "cosmeticos", label: "Cosméticos" },
             { id: "atividade", label: "Atividade" },
             { id: "desejos", label: "Lista de desejos" },
             { id: "amigos", label: `${friends.length} ${friends.length === 1 ? "amigo" : "amigos"}` },
             { id: "desempenho", label: "Desempenho" },
           ]}
           value={tab}
           onChange={changeTab}
         />
       </div>
       {tab === "mural" ? (
         <ProfileWall
           card={playerCard}
           onViewCard={() => setCardOpen(true)}
           items={myEquippedItems}
           emptyAction={
             <button type="button" onClick={() => openTab("cosmeticos")} className="text-[13px] font-semibold text-white/85 hover:text-white">
               Escolher cosméticos
             </button>
           }
         />
       ) : tab === "desejos" ? (
         <WishlistTab ids={wallet.wishlist} />
       ) : tab === "amigos" ? (
         <FriendsList friends={friends} />
       ) : tab === "atividade" ? (
         <section className="min-w-0">
           <h2 className="text-[18px] font-semibold tracking-tight text-foreground sm:text-[20px]">
             Seu diário de estudo
           </h2>
           <p className="mt-0.5 mb-4 text-[12px] text-muted-foreground">
             Como foi sua semana, quando você estudou e o que vem a seguir.
           </p>
           <ActivityJournal profileId={profile?.id} streak={streak} mastered={mySnap?.mastered ?? 0} accent={accent} />
         </section>
       ) : tab === "desempenho" ? (
         <PerformancePage embedded />
       ) : (
       <>
       {/* ============ SLOTS ============ */}
       <section className="min-w-0">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-[18px] font-semibold tracking-tight text-foreground sm:text-[20px]">
              Meus cosméticos
            </h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Toque num item para provar e veja como fica antes de equipar.
            </p>
          </div>
          <Link
            to="/shop"
            search={{ b: undefined }}
            className="hidden shrink-0 items-center gap-1.5 rounded-md border border-border bg-profile-panel px-3 py-1.5 text-[11px] font-semibold text-foreground/90 transition hover:bg-profile-raised sm:inline-flex"
          >
            <ShoppingBag className="h-3.5 w-3.5" strokeWidth={2.5} />
            Loja
          </Link>
        </div>

        <CosmeticWardrobe
          groups={wardrobeGroups}
          slotMeta={SLOT_META}
          ownedBySlot={ownedBySlot}
          equippedItem={equippedItem}
          equippedKeys={wallet.equipped}
          keyOf={keyOf}
          paletteFor={paletteFor}
          iconFor={(it: ShopItem) => ICONS[it.icon] ?? Sparkles}
          busy={busy}
          onEquip={handleEquip}
          onUnequip={handleUnequip}
          tryOnKey={tryOn?.key ?? null}
          onTryOn={(slot, key) => setTryOn(key ? { slot, key } : null)}
          preview={
            <MiniProfilePreview
              name={profile?.name ?? "…"}
              initial={initial}
              avatarUrl={wallet.avatarUrl || undefined}
              banner={showBanner ? heroPalette.gradient : undefined}
              effectArt={effectArt}
              veilArt={veilArt}
              overlayKey={look.overlay}
              overlayArt={
                overlayArt && !getDynamicCosmetic(look.overlay)?.config.overlay && !showSakura && !showCrimsonPetals
                  ? overlayArt
                  : undefined
              }
              showSakura={showSakura}
              showCrimsonPetals={showCrimsonPetals}
              showDecoration={showDecoration}
              ring={avatarRing}
              aura={auraProfile}
              crownArt={crownArt}
              nameplateArt={nameplateArt}
              title={cosmeticTitle}
              playerCard={playerCard}
              frame={profileFrameByKey(look.profile_frame)}
              nameStyle={nameStyleByKey(look.name_style)}
              onViewCard={() => setCardOpen(true)}
            />
          }
          profileId={profile?.id ?? null}
          initialSlot={invParam}
          onInitialHandled={clearInvParam}
        />
      </section>


       </>
       )}
       </div>
       </div>
    </main>
  );
}



