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
  UserRound,
  Zap,
  Layers,
  Radio,
  Gem,
  TrendingUp,
  IdCard,
  Smile,
} from "lucide-react";
import { Pencil as PencilIcon, ImagePlus } from "lucide-react";
import { PROFILE_ACCENT, ProfileBadgeStrip, ProfileRows, type BadgeEntry } from "@/components/profile/ProfileBits";
import { useProfileSnapshot } from "@/lib/profile-view";
import { useShowcaseStats } from "@/lib/app-settings";
import { ActivityJournal } from "@/components/profile/ActivityJournal";
import { PlayerCardTall, playerCardByKey } from "@/components/cosmetics/PlayerCard";
import { PlayerCardCover, PlayerCardLightbox, PlayerCardViewButton } from "@/components/cosmetics/PlayerCardShowcase";

import { StatChip, ArlysIcon } from "@/components/StatChip";
import { useCurrentProfile } from "@/lib/profile";
import { PROFILES } from "@/lib/profile";
import {
  useWallet,
  loadWallet,
  equipCosmetic,
  unequipSlot,
  slotOf,
  setBio,
  setAvatarUrl,
  type CosmeticSlot,
} from "@/lib/wallet-store";
import { listCosmeticCatalog, listObtainableCosmeticIds, type ShopItem } from "@/lib/shop";
import { useRank, TIER_LABEL, DIVISION_ROMAN, TIER_COLORS } from "@/lib/rank-store";
import { RankEmblem } from "@/components/RankBadge";
import { useStreak } from "@/lib/flashcards-store";
import { compressAvatarFile } from "@/lib/image-compress";
import { companionFromEquipped } from "@/lib/companion-assets";
import { CompanionRender } from "@/components/CompanionRender";

import { SakuraPetals } from "@/components/SakuraPetals";
import { ChristmasSnow } from "@/components/ChristmasSnow";
import { isChristmasSnow } from "@/lib/christmas-bundle";
import { getEquippedArt } from "@/lib/shop-asset-overrides";
import { auraKeyFromEquipped, auraProfileByKey, type AuraProfile } from "@/lib/aura";
import { AuraRing } from "@/components/AuraRing";
import { AvatarCrown, NameplateTopCrown, getCrownArt, getCrownAccent } from "@/components/profile/AvatarCrown";
import { tableSkinByKey } from "@/lib/table-skins";
import { titleFromEquipped } from "@/lib/eclipse-cosmetics";
import { EquippedDynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { CosmeticTitle } from "@/components/profile/CosmeticTitle";
import { TableSkinPreviewButton } from "@/components/review/TableSkinPreviewModal";
import { CosmeticWardrobe, type SlotGroup } from "@/components/profile/CosmeticWardrobe";
import { Button } from "@/components/ui/button";
import { ProfileActivityFeed } from "@/components/ProfileActivityFeed";
import { FriendsList } from "@/components/profile/FriendsList";
import { EmoteBubble } from "@/components/profile/EmoteBubble";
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
];

/** Slots agrupados por onde o cosmético aparece. */
const SLOT_GROUPS: SlotGroup[] = [
  {
    id: "perfil",
    label: "Perfil",
    where: "Aparece no seu perfil, no ranking, na lista de amigos e nos duelos.",
    slots: ["nameplate", "decoration", "effect", "overlay", "veil", "title", "player_card", "companion", "emote", "badge"],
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


// ---------- avatar with optional decoration ring ----------
function DiscordAvatar({
  size,
  ring,
  showDecoration,
  initial = "G",
  avatarUrl,
  aura,
}: {
  size: number;
  ring: string;
  showDecoration: boolean;
  initial?: string;
  avatarUrl?: string;
  /** Aura equipada: desenhada pelo AuraRing (movimento, espessura, brilho e arte). */
  aura?: AuraProfile | null;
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
            style={{
              background: `radial-gradient(circle, ${ring}55, transparent 65%)`,
              filter: "blur(6px)",
            }}
          />
          <span className="absolute inset-[3px] rounded-full" style={{ background: "#1e1f22" }} />
        </>
      )}
      <div
        className="relative grid place-items-center overflow-hidden rounded-full text-white font-semibold"
        style={{
          width: inner,
          height: inner,
          background: avatarUrl ? "#000" : "linear-gradient(135deg,#5865f2 0%,#7c3aed 100%)",
          fontSize: inner * 0.42,
          boxShadow: showDecoration ? `0 0 12px ${ring}55` : "none",
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          initial
        )}
      </div>
      <span
        className="absolute rounded-full border-2"
        style={{
          width: inner * 0.28,
          height: inner * 0.28,
          right: showDecoration ? 4 : 0,
          bottom: showDecoration ? 4 : 0,
          background: "#23a55a",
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
}: {
  onViewCard?: () => void;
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
    <div className="overflow-hidden rounded-xl border border-border bg-profile-base">
      <div
        className="relative h-[86px] overflow-hidden"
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
      <div className={`relative flex gap-3 px-3 pb-3 ${playerCard ? "items-start" : "items-end"}`}>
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
          <p className="max-w-full truncate text-[15px] font-bold text-white">{name}</p>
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
    setInvParam(new URLSearchParams(window.location.search).get("inv"));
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
  const [tab, setTab] = useState<"perfil" | "atividade" | "desempenho">("perfil");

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
  const nameplate = lookItem.nameplate;
  const decoration = lookItem.decoration;
  const badge = lookItem.badge;
  const effect = lookItem.effect;
  const companion = companionFromEquipped(look);

  // Curated art for each equipped slot (bundle-specific PNGs override the generic icon).
  const nameplateArt = getEquippedArt(look.nameplate);
  const crownArt = getCrownArt(look.nameplate);
  const crownAccent = getCrownAccent(look.nameplate);
  const auraProfile = auraProfileByKey(auraKeyFromEquipped(look));
  // Aura com arte própria (Admin) desenha a arte no anel; o halo grande é só
  // para as artes curadas antigas (ex.: Natal).
  const decorationArt = auraProfile?.art ? undefined : getEquippedArt(look.decoration);
  const badgeArt = getEquippedArt(look.badge);
  const effectArt = getEquippedArt(look.effect);
  const veilArt = getEquippedArt(look.veil);
  const overlayArt = getEquippedArt(look.overlay);
  const veil = lookItem.veil;
  // Chuva de Sakura vive no slot "overlay" — cai por cima da capa (effect).
  const showSakura = look.overlay === "overlay:chuva_sakura";
  // Rosas do Crepúsculo — mesma mecânica, pétalas rubras (bundle Crepúsculo Carmesim).
  const showCrimsonPetals = look.overlay === "overlay:rosas_crepusculo";
  // A capa (effect) usa a imagem de fundo em cover, sem mix-blend.
  const hasCoverArt = !!effectArt;

  // Hero palette: prioritize effect → veil → decoration → badge → default.
  // Nameplate is NOT included — it only decorates the avatar (frame), not the banner.
  const heroItem = effect ?? veil ?? decoration ?? badge;
  const heroPalette = heroItem ? paletteFor(heroItem.accent) : DISCORD_PALETTE.violet;
  const showBanner = !!effect || !!veil;
  const showDecoration = !!decoration;
  const decorationPalette = decoration ? paletteFor(decoration.accent) : heroPalette;
  const badgePalette = badge ? paletteFor(badge.accent) : heroPalette;
  // A cor do anel/blur em volta do avatar segue sempre a coroa equipada.
  const avatarRing = crownAccent ?? decorationPalette.ring;
  const BadgeIcon = badge ? (ICONS[badge.icon] ?? Sparkles) : Sparkles;

  const initial = (profile?.name ?? "?").trim().charAt(0).toUpperCase() || "?";
  const handleUser = profile ? profile.name.toLowerCase().replace(/\s+/g, "") : "";
  const handleSuffix = ".airi.com.br";

  const statusLabel = useMemo(() => {
    const hour = new Date().getHours();
    if (streak?.current && streak.current >= 1) {
      return `Streak ${streak.current}d 🔥`;
    }
    if (hour >= 6 && hour < 12) return "Bom dia — pronto pra estudar";
    if (hour >= 12 && hour < 18) return "Aprendendo airi ✨";
    if (hour >= 18 && hour < 23) return "Foco da noite";
    return "Modo coruja 🌙";
  }, [streak?.current]);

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

  const totalOwned = wallet.cosmetics.length;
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
  const totalEquipped = Object.keys(wallet.equipped).length;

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
      {/* ============ PROFILE PREVIEW ============ */}
      <section
        className="relative rounded-b-lg bg-profile-panel shadow-[0_24px_60px_-32px_var(--profile-shadow)] max-lg:overflow-visible lg:sticky lg:top-24 lg:overflow-hidden"
      >
        {/* A capa vai de borda a borda: a moldura começa abaixo dela */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 top-[128px] z-[1] rounded-b-lg border border-t-0 border-border sm:top-[144px]"
        />
        <div
          className={`relative h-[128px] overflow-hidden sm:h-[144px] ${
            "max-lg:mx-[calc(-1*clamp(0.75rem,4vw,1.5rem))] lg:w-full"
          } ${
            showBanner ? "cosmetic-banner-animated" : ""
          }`}
          style={{ background: "var(--profile-base)" }}
        >
          <div
            aria-hidden
            className="absolute inset-0 will-change-transform"
            style={{
              background: showBanner
                ? heroPalette.gradient
                : "linear-gradient(135deg,#16121d 0%,#0d0a12 100%)",
               transform: "scale(1.01)",
            }}
          />
          {playerCard && <PlayerCardCover card={playerCard} />}
          {showBanner && (
            <span
              aria-hidden
              className="cosmetic-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2"
              style={{
                background:
                  "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)",
              }}
            />
          )}
          {effect && (
            <>
              <span
                aria-hidden
                className="cosmetic-sparkle pointer-events-none absolute h-1.5 w-1.5 rounded-full bg-white"
                style={{ top: "22%", left: "70%", animationDelay: "0.2s" }}
              />
              <span
                aria-hidden
                className="cosmetic-sparkle pointer-events-none absolute h-1 w-1 rounded-full bg-white"
                style={{ top: "55%", left: "18%", animationDelay: "0.9s" }}
              />
              <span
                aria-hidden
                className="cosmetic-sparkle pointer-events-none absolute h-1 w-1 rounded-full bg-white"
                style={{ top: "35%", left: "45%", animationDelay: "1.6s" }}
              />
            </>
          )}
        {effectArt && (
            <img
              src={effectArt}
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          )}
          {veilArt && (
            <>
              <img
                src={veilArt}
                alt=""
                aria-hidden
                className="cosmetic-veil-float pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60 mix-blend-screen"
              />
              <span
                aria-hidden
                className="cosmetic-shimmer pointer-events-none absolute inset-y-0 -left-1/2 w-1/2"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent)",
                }}
              />
            </>
          )}
          {showSakura && <SakuraPetals density="normal" seed={19} withHalo />}
          {isChristmasSnow(look.overlay) && <ChristmasSnow />}
          <EquippedDynamicOverlay walletKey={look.overlay} />
          {showCrimsonPetals && (
            <SakuraPetals density="normal" seed={31} withHalo variant="crimson" />
          )}
          {overlayArt && !getDynamicCosmetic(look.overlay)?.config.overlay && !showSakura && !showCrimsonPetals && (
            <img
              src={overlayArt}
              alt=""
              aria-hidden
              className="cosmetic-veil-float pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
            />
          )}
          <span
            className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
            style={{
              background:
                "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0.15) 60%, transparent)",
            }}
          />

          {tryOn && (
            <div className="absolute left-4 top-4 z-10 flex items-center gap-1.5 rounded-md border border-violet-400/40 bg-violet-500/25 px-2.5 py-1 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-300" aria-hidden />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-100">Prévia</span>
            </div>
          )}

        </div>

        {/* Avatar + upload */}
        <div className="relative px-5 sm:px-6">
          <div
             className={`group absolute -top-[52px] left-5 w-fit rounded-full sm:left-6 ${
              showDecoration ? "cosmetic-avatar-float" : ""
            }`}
            style={{
              padding: 6,
               background: "var(--profile-panel)",
              boxShadow: `0 12px 30px -8px ${avatarRing}55`,
            }}
          >
            {/* Aura art (decoration) — glow around avatar (screen blend keeps face visible) */}
            {decorationArt && (
              <img
                src={decorationArt}
                alt=""
                aria-hidden
                className="pointer-events-none absolute -inset-6 h-[calc(100%+3rem)] w-[calc(100%+3rem)] max-w-none object-contain mix-blend-screen opacity-90"
                style={{ animation: "spin 24s linear infinite" }}
              />
            )}
            <DiscordAvatar
              size={96}
              ring={avatarRing}
              showDecoration={showDecoration}
              initial={initial}
              avatarUrl={wallet.avatarUrl || undefined}
              aura={auraProfile}
            />
            <EmoteBubble emoteKey={emoteForSpot(wallet, "profile")} avatar={96} />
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
            {/* Coroa (nameplate) — apoiada no topo do avatar */}
            {crownArt ? (
               <AvatarCrown crown={crownArt} size={96} />
            ) : nameplateArt ? (
               <NameplateTopCrown art={nameplateArt} size={96} />
            ) : null}
          </div>

          {companion && (
           <div
               className="pointer-events-none absolute -top-[44px] right-3 z-10 h-[82px] w-[82px] sm:right-5 sm:h-[92px] sm:w-[92px]"
              aria-hidden
            >
              <div
                className="companion-glow absolute inset-0 rounded-full blur-2xl"
                style={{ background: `radial-gradient(circle, ${companion.glow}80, transparent 70%)` }}
              />
              {/* Sparkle particles */}
              {[
                { sx: "-18px", sy: "-8px", dur: "2.4s", delay: "0s", size: 6 },
                { sx: "16px", sy: "-14px", dur: "2.8s", delay: "0.6s", size: 5 },
                { sx: "22px", sy: "18px", dur: "3.1s", delay: "1.2s", size: 4 },
                { sx: "-20px", sy: "16px", dur: "2.6s", delay: "1.8s", size: 5 },
              ].map((p, i) => (
                <span
                  key={i}
                  className="companion-sparkle absolute left-1/2 top-1/2 rounded-full"
                  style={{
                    width: p.size,
                    height: p.size,
                    background: companion.glow,
                    boxShadow: `0 0 8px ${companion.glow}`,
                    ["--sx" as any]: p.sx,
                    ["--sy" as any]: p.sy,
                    ["--dur" as any]: p.dur,
                    ["--delay" as any]: p.delay,
                  }}
                />
              ))}
              <div className="companion-hop absolute inset-0">
                <CompanionRender companion={companion} />
              </div>

            </div>
          )}
        </div>


        {/* Info */}
         <div className="px-5 pb-6 pt-16 sm:px-6">
           <div>
            <div className="text-left">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[20px] font-bold leading-tight text-white sm:text-[22px]">
                {profile?.name ?? "…"}
              </p>
              {badge && (
                <span
                  className="relative inline-flex items-center gap-1 overflow-hidden rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white"
                  style={{ background: badgePalette.gradient }}
                >
                  <span
                    aria-hidden
                    className="cosmetic-shimmer pointer-events-none absolute inset-y-0 -left-1/2 w-1/2"
                    style={{
                      background:
                        "linear-gradient(90deg, transparent, rgba(255,255,255,0.6), transparent)",
                    }}
                  />
                  {badgeArt ? (
                    <img
                      src={badgeArt}
                      alt=""
                      aria-hidden
                      className="relative h-4 w-4 object-contain"
                    />
                  ) : (
                    <BadgeIcon className="relative h-3 w-3" strokeWidth={2.75} />
                  )}
                  <span className="relative">{badge.name.toUpperCase()}</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] leading-tight text-white/60">
              <span>
                <span className="text-white/85">{handleUser}</span>
                <span className="text-white/40">{handleSuffix}</span>
              </span>
              <span className="text-white/30">•</span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                online agora
              </span>
            </p>
            <ProfileBadgeStrip badges={badges} />
            {cosmeticTitle && (
              <div className="mt-1.5">
                <CosmeticTitle theme={cosmeticTitle} />
              </div>
            )}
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

            <div className="mt-3 flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">
                Sobre mim
              </p>
              {!editingBio && (
                <button
                  onClick={() => setEditingBio(true)}
                  className="text-[11px] font-semibold transition hover:opacity-80"
                  style={{ color: accent }}
                >
                  Editar
                </button>
              )}
            </div>
            {editingBio ? (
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
            ) : (
              <p className="mt-1 whitespace-pre-wrap text-[13px] leading-snug text-white/80">
                {wallet.bio?.trim() || "Toque em editar para adicionar sua bio."}
              </p>
            )}


            <div className="mt-4">
              <ProfileRows
                accent={accent}
                emblem={rank ? <RankEmblem tier={rank.tier} division={rank.division} size={30} /> : null}
                rankLabel={myRankLabel}
                lp={rank ? rank.lp : null}
                cards={mySnap?.cardsTotal ?? 0}
                mastered={mySnap?.mastered ?? 0}
                enemies={mySnap?.enemies ?? 0}
                items={myEquippedItems}
                card={playerCard}
                onViewCard={() => setCardOpen(true)}
              />
            </div>
          </div>
        </div>
      </section>

       <div className="min-w-0">
       <div className="mb-5 border-b border-border">
         <div className="flex min-w-0 items-center gap-6 overflow-x-auto">
           {(["perfil", "atividade", "desempenho"] as const).map((t) => (
             <button
               key={t}
               type="button"
               onClick={() => setTab(t)}
               className={`relative shrink-0 pb-3 text-[13px] font-semibold transition ${
                 tab === t
                   ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary"
                   : "text-muted-foreground hover:text-foreground"
               }`}
             >
               {t === "perfil" ? "Perfil" : t === "atividade" ? "Atividade" : <span className="inline-flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5" /> Desempenho</span>}
             </button>
           ))}
         </div>
       </div>
       {tab === "atividade" ? (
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
              onViewCard={() => setCardOpen(true)}
            />
          }
          profileId={profile?.id ?? null}
          initialSlot={invParam}
          onInitialHandled={clearInvParam}
        />
      </section>


       <aside className="mt-6 grid gap-3 sm:grid-cols-2">


      {friends.length > 0 && <FriendsList friends={friends} />}



      {/* ============ HELP FOOTER ============ */}
       <section className="border-t border-border px-1 pt-4">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
            <UserRound className="h-4 w-4" strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-foreground">Onde meu perfil aparece?</p>
            <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
               Seus cosméticos equipados aparecem no perfil, nas interações sociais e ao compartilhar conquistas.
            </p>
          </div>
        </div>
       </section>
       </aside>
       </>
       )}
       </div>
       </div>
    </main>
  );
}



