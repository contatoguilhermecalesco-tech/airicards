import { ArlysIcon } from "@/components/StatChip";
import type { ShopPromo } from "@/lib/shop-promo";
import { PromoBadge, PromoStrike } from "@/components/shop/PromoBadge";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Crown,
  Eye,
  Flame,
  HelpCircle,
  LayoutGrid,
  List,
  Package,
  Palette,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Swords,
  Trophy,
  X,
  Heart,
} from "lucide-react";
import { PROFILES, useCurrentProfile } from "@/lib/profile";
import { useWallet, loadWallet, getWallet } from "@/lib/wallet-store";
import { useFriendInventories } from "@/lib/friend-inventory";
import { WishlistButton } from "@/components/shop/WishlistButton";
import { FriendsWearing } from "@/components/shop/FriendsWearing";
import { ShopGiftDialog } from "@/components/shop/ShopGiftDialog";
import { ShopCard } from "@/components/shop/ShopCard";
import { ShopFilterSheet, ShopToolbar } from "@/components/shop/ShopToolbar";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import {
  buyPublishedDeck,
  buyShopItem,
  listShopItems,
  listShopItemsByIds,
  isChromaItem,
  bundleItemIds,
  cosmeticKeyOfItem,
  quoteBundle,
  shortLabel,
  type ShopItem,
} from "@/lib/shop";
import { listPublishedDecks, type PublishedDeckRow } from "@/lib/marketplace";
import {
  ACCENTS,
  ICONS,
  RARITY_META,
  RARITY_ORDER,
  RarityChip,
  rarityFor,
  rarityOfItem,
  PowerupCover,
  DeckCover,
  PackCover,
  powerupBadge,
  powerupPalette,
  collectionPalette,
  type Rarity,
} from "@/components/shop/shop-visuals";
import { ShopHero, type FeaturedItem } from "@/components/shop/ShopHero";
import { BundleDetailModal } from "@/components/shop/BundleDetailModal";
import {
  PurchaseSuccessOverlay,
  type PurchaseCelebration,
} from "@/components/shop/PurchaseSuccessOverlay";
import {
  listActiveFeaturedSlots,
  type FeaturedSlotRow,
} from "@/lib/featured-slots";
import { SHOP_ASSET_OVERRIDES } from "@/lib/shop-asset-overrides";
import { payloadArt, payloadSplash } from "@/lib/shop-upload";
import { ItemPreviewModal } from "@/components/shop/ItemPreviewModal";
import { AiriShopMascot, AIRI_SHOP_EMOTES } from "@/components/shop/AiriShopMascot";
import { resolveShopMascotVariant } from "@/lib/airi-shop-mood";
import { useAppSettings } from "@/lib/app-settings";

import { cosmeticArtFor } from "@/lib/cosmetic-art";

// Curated visual overrides — keyed by shop item id. Falls back to
// featured_slots assets when admin uploads custom art.
const BUNDLE_ASSET_OVERRIDES = SHOP_ASSET_OVERRIDES;

/**
 * Capa (Splash Art) de um item, em ordem de prioridade:
 * 1) capa enviada no Admin (payload.splash_url), 2) override da vitrine,
 * 3) arte estática do código. null → o modal usa o gradiente da raridade.
 */
function resolveSplash(id: string, raw: unknown, slot?: FeaturedSlotRow | null): string | null {
  return (
    payloadSplash((raw as { payload?: unknown } | undefined)?.payload) ??
    slot?.splash_url ??
    BUNDLE_ASSET_OVERRIDES[id]?.splash ??
    null
  );
}

function resolveArt(id: string, raw: unknown, slot?: FeaturedSlotRow | null): string | null {
  return (
    payloadArt((raw as { payload?: unknown } | undefined)?.payload) ??
    slot?.art_url ??
    BUNDLE_ASSET_OVERRIDES[id]?.art ??
    null
  );
}

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>) => ({
    b: typeof search.b === "string" ? search.b : undefined as string | undefined,
  }),
  head: () => ({
    meta: [
      { title: "Loja airi — Arlys ✦" },
      {
        name: "description",
        content:
          "Troque Arlys por decks premium, packs temáticos, cosméticos, power-ups e bundles exclusivos.",
      },
      { property: "og:title", content: "Loja airi — Arlys ✦" },
      {
        property: "og:description",
        content: "A loja airi — vitrine de coleções e cosméticos raros.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ShopPage,
});

/* ---------------------- Unified item model ---------------------- */

type Category = "all" | "decks" | "pack" | "cosmetic" | "powerup" | "bundle";
type ViewMode = "vitrine" | "grid" | "list";
type SortMode = "featured" | "price_asc" | "price_desc" | "recent";

type UnifiedItem = {
  id: string;
  kind: Exclude<Category, "all">;
  name: string;
  description: string;
  price: number;
  accent: string;
  icon: string;
  rarity: Rarity;
  createdAt: number;
  raw: ShopItem | PublishedDeckRow;
  promo?: ShopPromo | null;
  /** Preço cheio quando o bundle sai mais barato por já ter parte dos itens. */
  fullPrice?: number;
  /** Itens do bundle que a pessoa já tem. */
  ownedInBundle?: number;
  bundleItems?: string[]; // for future bundle payloads
  owner?: string; // decks
  isBundled?: boolean; // Se pertence a algum bundle e deve ser omitido da listagem geral
};

const CATEGORIES: { id: Category; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: "all", label: "Todos", icon: Sparkles },
  { id: "decks", label: "Decks", icon: BookOpen },
  { id: "cosmetic", label: "Cosméticos", icon: Palette },
  { id: "powerup", label: "Power-ups", icon: Shield },
  { id: "bundle", label: "Bundles", icon: Crown },
];

/** Packs temáticos viram decks na biblioteca, então ficam na aba Decks. */
function inCategory(u: { kind: string }, c: Category): boolean {
  if (c === "decks") return u.kind === "decks" || u.kind === "pack";
  return u.kind === c;
}

const SORTS: { id: SortMode; label: string }[] = [
  { id: "featured", label: "Destaques" },
  { id: "price_desc", label: "Mais caros" },
  { id: "price_asc", label: "Mais baratos" },
  { id: "recent", label: "Recentes" },
];

/* ---------------------- Page ---------------------- */

function ShopPage() {
  const profile = useCurrentProfile();
  const wallet = useWallet();
  const appSettings = useAppSettings();
  const router = useRouter();

  const [items, setItems] = useState<ShopItem[] | null>(null);
  // Itens que só existem dentro de bundles costumam estar inativos e não vêm
  // em listShopItems — sem eles a loja não sabe o que você já tem do bundle.
  const [bundleKids, setBundleKids] = useState<ShopItem[]>([]);
  const [decks, setDecks] = useState<PublishedDeckRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [preview, setPreview] = useState<UnifiedItem | null>(null);

  const [bundleOpen, setBundleOpen] = useState<ShopItem | null>(null);
  const [tryOn, setTryOn] = useState<{ root: ShopItem; focusId: string | null } | null>(null);
  const [featuredSlots, setFeaturedSlots] = useState<FeaturedSlotRow[]>([]);
  const [celebration, setCelebration] = useState<PurchaseCelebration | null>(null);

  // Toolbar state
  const [category, setCategory] = useState<Category>("all");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "all">("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortMode>("featured");
  const [view, setViewState] = useState<ViewMode>(() => {
    if (typeof window === "undefined") return "grid";
    const saved = localStorage.getItem("airi.shop.view");
    return saved === "grid" || saved === "list" || saved === "vitrine" ? saved : "grid";
  });
  const setView = (v: ViewMode) => {
    setViewState(v);
    try {
      localStorage.setItem("airi.shop.view", v);
    } catch {
      /* ignore */
    }
  };
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [affordableOnly, setAffordableOnly] = useState(false);
  const [wishOnly, setWishOnly] = useState(false);
  const [giftItem, setGiftItem] = useState<ShopItem | null>(null);
  const friendInvs = useFriendInventories(profile?.id);

  useEffect(() => {
    if (profile) void loadWallet(profile.id);
  }, [profile?.id]);

  useEffect(() => {
    listShopItems().then(setItems);
    listPublishedDecks().then(setDecks);
    listActiveFeaturedSlots().then(setFeaturedSlots).catch(() => setFeaturedSlots([]));
  }, []);

  useEffect(() => {
    if (!items) return;
    const have = new Set(items.map((it) => it.id));
    const missing = [
      ...new Set(items.filter((it) => it.kind === "bundle").flatMap((it) => bundleItemIds(it))),
    ].filter((id) => !have.has(id));
    let alive = true;
    void listShopItemsByIds(missing).then((r) => alive && setBundleKids(r));
    return () => {
      alive = false;
    };
  }, [items]);

  /** Todos os itens conhecidos (ativos + itens internos de bundles). */
  const allItems = useMemo(() => [...(items ?? []), ...bundleKids], [items, bundleKids]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("airi.shop.helpSeen")) {
      setHelpOpen(true);
      localStorage.setItem("airi.shop.helpSeen", "1");
    }
  }, []);

  // Deep-link: /shop?b=<itemId> — abre o bundle (ou a prévia do item) quando os itens carregam.
  const search = Route.useSearch();
  useEffect(() => {
    if (!search.b || !items) return;
    const target = items.find((it) => it.id === search.b);
    if (target?.kind === "bundle") setBundleOpen(target);
    else if (target) {
      const u = unified.find((x) => x.id === target.id);
      if (u) setPreview(u);
    }
    // Clear the query param so refresh/close doesn't re-open.
    router.navigate({ to: "/shop", search: (prev: any) => ({ ...prev, b: undefined }), replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.b, items, router]);

  const handlePreview = (u: UnifiedItem) => setPreview(u);


  /* ---------------------- Unified list ---------------------- */

  const unified: UnifiedItem[] = useMemo(() => {
    // IDs contidos em algum bundle — mesmo que o bundle esteja inativo/oculto,
    // seus itens nunca aparecem soltos na loja (só via "ver conteúdo do bundle").
    const bundledIds = new Set<string>();
    (items ?? []).forEach((it) => {
      if (it.kind !== "bundle") return;
      const arr = (it.payload as { items?: unknown })?.items;
      if (Array.isArray(arr)) arr.forEach((x) => typeof x === "string" && bundledIds.add(x));
    });

    const byId = new Map(allItems.map((it) => [it.id, it]));
    const ownsKey = new Set(wallet.cosmetics);
    const list: UnifiedItem[] = [];
    (items ?? []).forEach((it) => {
      const kind = (it.kind as UnifiedItem["kind"]) ?? "pack";
      // Bundle: paga só pelos itens que ainda faltam.
      let price = it.price;
      let fullPrice: number | undefined;
      let ownedInBundle: number | undefined;
      if (it.kind === "bundle") {
        const children = bundleItemIds(it)
          .map((id) => byId.get(id))
          .filter((x): x is ShopItem => Boolean(x));
        const q = quoteBundle(it, children, (c) =>
          c.kind === "pack" ? wallet.packs.includes(c.id) : ownsKey.has(cosmeticKeyOfItem(c)),
        );
        if (q.owned > 0 && q.missing > 0) {
          price = q.price;
          fullPrice = q.full;
          ownedInBundle = q.owned;
        }
      }
      if (it.active === false) return; // bundles ocultos vêm só para o filtro acima
      // Cromas aparecem só dentro da prévia do item original.
      if (isChromaItem(it)) return;
      // IMPORTANTE: Removemos a trava que impedia itens de bundles de aparecerem na lista 'unified'
      // para que handleBuyUnified encontre o item ao ser chamado pelo BundleDetailModal.
      // A filtragem visual da 'Vitrine' continuará escondendo-os se o usuário preferir,
      // mas eles precisam existir no mapeamento.
      list.push({
        id: it.id,
        kind,
        name: it.name,
        description: it.description,
        price,
        fullPrice,
        ownedInBundle,
        accent: it.accent,
        icon: it.icon,
        rarity: rarityOfItem(it),
        createdAt: 0,
        raw: it,
        promo: ((it.payload as { promoResolved?: ShopPromo })?.promoResolved) ?? null,
        bundleItems: Array.isArray((it.payload as { items?: unknown })?.items)
          ? ((it.payload as { items: string[] }).items ?? [])
          : undefined,
        isBundled: bundledIds.has(it.id),
      });
    });
    (decks ?? [])
      .filter((d) => (d.price ?? 0) > 0)
      .forEach((d) => {
        list.push({
          id: d.id,
          kind: "decks",
          name: d.name,
          description: d.description || `Deck com ${d.card_count} cartas por ${d.owner_name}.`,
          price: d.price,
          accent: "violet",
          icon: "book",
          rarity: rarityFor(d.price),
          createdAt: +new Date(d.created_at),
          owner: d.owner_name,
          raw: d,
        });
      });
    return list;
  }, [items, decks, wallet.cosmetics, wallet.packs, allItems]);

  /* ---------------------- Filter + sort ---------------------- */

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = unified.filter((u) => {
      // Itens que pertencem a bundles não aparecem soltos na loja, a menos que
      // o usuário esteja filtrando especificamente por essa categoria ou pesquisando.
      if (!needle && category === "all" && u.isBundled && !wishOnly) return false;
      if (wishOnly && !wallet.wishlist.includes(u.id)) return false;

      if (category !== "all" && !inCategory(u, category)) return false;
      // Raridade só se aplica a cosméticos e bundles.
      if (
        rarityFilter !== "all" &&
        (u.kind === "cosmetic" || u.kind === "bundle") &&
        u.rarity !== rarityFilter
      )
        return false;
      if (affordableOnly && u.price > wallet.crystals) return false;
      if (!needle) return true;
      return (
        u.name.toLowerCase().includes(needle) ||
        u.description.toLowerCase().includes(needle) ||
        (u.owner ?? "").toLowerCase().includes(needle)
      );
    });
    switch (sort) {
      case "price_asc":
        list = [...list].sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        list = [...list].sort((a, b) => b.price - a.price);
        break;
      case "recent":
        list = [...list].sort((a, b) => b.createdAt - a.createdAt);
        break;
      case "featured":
      default:
        list = [...list].sort((a, b) => {
          const wa = RARITY_META[a.rarity].weight;
          const wb = RARITY_META[b.rarity].weight;
          if (wb !== wa) return wb - wa;
          return b.price - a.price;
        });
    }
    return list;
  }, [unified, category, rarityFilter, affordableOnly, wishOnly, q, sort, wallet.crystals, wallet.wishlist]);

  /** Abas com a quantidade de itens de cada categoria. */
  const categoryTabs = useMemo(
    () =>
      CATEGORIES.map((c) => ({
        ...c,
        count:
          c.id === "all"
            ? 0
            : unified.filter((u) => inCategory(u, c.id) && (!u.isBundled || c.id === "bundle")).length,
      })).filter((c) => c.id === "all" || c.count > 0 || c.id === category),
    [unified, category],
  );

  const activeFilterCount =
    (rarityFilter !== "all" ? 1 : 0) + (affordableOnly ? 1 : 0) + (sort !== "featured" ? 1 : 0);

  /* ---------------------- Featured for hero ---------------------- */

  const featured: FeaturedItem[] = useMemo(() => {
    // Prefer admin-curated slots when present.
    if (featuredSlots.length > 0) {
      const byId = new Map(unified.map((u) => [u.id, u]));
      const curated: FeaturedItem[] = [];
      for (const slot of featuredSlots) {
        const u = byId.get(slot.item_id);
        if (!u) continue;
        curated.push({
          id: u.id,
          kind: u.kind === "decks" ? "deck" : u.kind,
          name: u.name,
          description: slot.description_override || u.description,
          price: u.price,
          rarity: slot.rarity_override ?? u.rarity,
          icon: u.icon,
          tagline:
            slot.tagline ||
            (u.kind === "decks"
              ? `Por ${u.owner ?? "airi"}`
              : u.kind === "bundle"
                ? `Contém ${u.bundleItems?.length ?? "vários"} itens`
                : undefined),
          raw: u.raw,
          splashUrl: resolveSplash(u.id, u.raw, slot) ?? undefined,
          artUrl: resolveArt(u.id, u.raw, slot) ?? undefined,
        });
      }
      // Auto-append any bundles not already curated so all bundles are always in the vitrine
      const curatedIds = new Set(curated.map((c) => c.id));
      for (const u of unified) {
        if (u.kind !== "bundle" || curatedIds.has(u.id)) continue;
        curated.push({
          id: u.id,
          kind: "bundle",
          name: u.name,
          description: u.description,
          price: u.price,
          rarity: u.rarity,
          icon: u.icon,
          tagline: `Contém ${u.bundleItems?.length ?? "vários"} itens`,
          raw: u.raw,
          splashUrl: resolveSplash(u.id, u.raw) ?? undefined,
          artUrl: resolveArt(u.id, u.raw) ?? undefined,
        });
      }
      if (curated.length > 0) return curated.slice(0, 6);
    }
    // Fallback: auto-pick top items by rarity weight + price
    const pool = unified
      .slice()
      .sort((a, b) => {
        const wa = RARITY_META[a.rarity].weight + (a.kind === "bundle" ? 2 : 0);
        const wb = RARITY_META[b.rarity].weight + (b.kind === "bundle" ? 2 : 0);
        if (wb !== wa) return wb - wa;
        return b.price - a.price;
      })
      .slice(0, 5);
    return pool.map<FeaturedItem>((u) => ({
      id: u.id,
      kind: u.kind === "decks" ? "deck" : u.kind,
      name: u.name,
      description: u.description,
      price: u.price,
      rarity: u.rarity,
      icon: u.icon,
      tagline:
        u.kind === "decks"
          ? `Por ${u.owner ?? "airi"}`
          : u.kind === "bundle"
            ? `Contém ${u.bundleItems?.length ?? "vários"} itens`
            : undefined,
      raw: u.raw,
      splashUrl: resolveSplash(u.id, u.raw) ?? undefined,
      artUrl: resolveArt(u.id, u.raw) ?? undefined,
    }));
  }, [unified, featuredSlots]);

  /* ---------------------- Owned set (cosmetics + decks bought) ---------------------- */

  const ownedIds = useMemo(() => {
    const s = new Set<string>();
    for (const it of allItems) {
      if (it.kind === "pack") {
        if (wallet.packs.includes(it.id)) s.add(it.id);
        continue;
      }
      if (it.kind !== "cosmetic") continue;
      const key = `${String(it.payload.slot ?? "cosmetic")}:${String(it.payload.key ?? it.id)}`;
      if (wallet.cosmetics.includes(key)) s.add(it.id);
    }
    return s;
  }, [allItems, wallet.cosmetics, wallet.packs]);

  /* ---------------------- Amigos + lista de desejos ---------------------- */

  /** Quem (dos amigos) está usando cada item da loja agora. */
  const wornBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const it of allItems) {
      if (it.kind !== "cosmetic") continue;
      const key = cosmeticKeyOfItem(it);
      const ids = Object.entries(friendInvs)
        .filter(([, inv]) => Object.values(inv.equipped).includes(key))
        .map(([id]) => id);
      if (ids.length) m.set(it.id, ids);
    }
    return m;
  }, [allItems, friendInvs]);

  /** Itens da lista de desejos que já cabem no saldo. */
  const wishReady = useMemo(
    () =>
      unified.filter(
        (u) =>
          wallet.wishlist.includes(u.id) &&
          !ownedIds.has(u.id) &&
          u.price > 0 &&
          u.price <= wallet.crystals,
      ),
    [unified, wallet.wishlist, wallet.crystals, ownedIds],
  );

  /* ---------------------- Handlers ---------------------- */

  function toast(kind: "ok" | "err", msg: string) {
    setFlash({ kind, msg });
    setTimeout(() => setFlash(null), 2000);
  }

  function celebrate(u: UnifiedItem, message: string) {
    const override = SHOP_ASSET_OVERRIDES[u.id] ?? BUNDLE_ASSET_OVERRIDES[u.id];
    setCelebration({
      name: u.name,
      kindLabel:
        u.kind === "bundle"
          ? "Bundle desbloqueado"
          : u.kind === "cosmetic"
            ? "Cosmético"
            : u.kind === "powerup"
              ? "Power-up"
              : "Deck",
      price: u.price,
      balance: Math.max(0, getWallet().crystals),
      art: override?.art ?? null,
      accent: RARITY_META[u.rarity]?.ring,
      message,
    });
  }

  async function handleBuyUnified(u: UnifiedItem) {
    if (!profile || busy) return;
    // Bundles show a detail modal first — never buy silently.
    if (u.kind === "bundle" && !u.isBundled) {
      setBundleOpen(u.raw as ShopItem);
      return;
    }
    setBusy(u.id);
    if (u.kind === "decks") {
      const r = await buyPublishedDeck(profile.id, u.raw as PublishedDeckRow);
      setBusy(null);
      if (r.ok) {
        celebrate(u, r.message);
        if (r.deckId) setTimeout(() => router.navigate({ to: `/library/${r.deckId}` }), 700);
      } else {
        toast(
          "err",
          r.reason === "insufficient" ? "Arlys insuficientes." : "Não foi possível comprar.",
        );
      }
      return;
    }
    const r = await buyShopItem(profile.id, u.raw as ShopItem);
    setBusy(null);
    if (r.ok) {
      celebrate(u, r.message);
      // Recarregar carteira para atualizar visualmente
      void loadWallet(profile.id);
      // Pack vira deck: leva direto para ele na biblioteca.
      if (r.deckId) {
        const id = r.deckId;
        setTimeout(() => router.navigate({ to: `/library/${id}` }), 700);
      }
    } else {
      toast(
        "err",
        r.reason === "insufficient"
          ? "Arlys insuficientes."
          : r.reason === "already_owned"
            ? "Você já tem este item."
            : "Não foi possível comprar.",
      );
    }
  }

  /** Item interno de bundle (não listado sozinho) no formato da loja. */
  function toUnified(item: ShopItem): UnifiedItem {
    return {
      id: item.id,
      kind: (item.kind as UnifiedItem["kind"]) ?? "cosmetic",
      name: item.name,
      description: item.description,
      price: item.price,
      accent: item.accent,
      icon: item.icon,
      rarity: rarityOfItem(item),
      createdAt: 0,
      raw: item,
      isBundled: true,
    };
  }

  async function handleBuyItemFromBundle(item: ShopItem) {
    if (!profile || busy) return;
    setBusy(item.id);
    const r = await buyShopItem(profile.id, item);
    setBusy(null);
    if (r.ok) {
      const u = toUnified(item);
      celebrate(u, r.message);
      void loadWallet(profile.id);
    } else {
      toast(
        "err",
        r.reason === "insufficient"
          ? "Arlys insuficientes."
          : r.reason === "already_owned"
            ? "Você já tem este item."
            : "Não foi possível comprar.",
      );
    }
  }

  async function confirmBuyBundle(item: ShopItem) {
    if (!profile || busy) return;
    setBusy(item.id);
    const r = await buyShopItem(profile.id, item);
    setBusy(null);
    if (r.ok) {
      const u = unified.find((x) => x.id === item.id);
      if (u) celebrate(u, r.message);
      setBundleOpen(null);
      void loadWallet(profile.id);
    } else {
      toast(
        "err",
        r.reason === "insufficient"
          ? "Arlys insuficientes."
          : r.reason === "already_owned"
            ? "Você já tem este item."
            : "Não foi possível comprar.",
      );
    }
  }

  function handleBuyFeatured(f: FeaturedItem) {
    const u = unified.find((x) => x.id === f.id);
    if (u) void handleBuyUnified(u);
  }

  /* ---------------------- Render ---------------------- */

  const loading = items === null || decks === null;

  return (
    <main className="mx-auto max-w-6xl px-[clamp(0.75rem,4vw,1.5rem)] py-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
        Início
      </Link>

      {/* Top bar: title + balance + help */}
      <header className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.28em] text-shop-gold">
            <ShoppingBag className="h-3.5 w-3.5" strokeWidth={2.5} />
            Loja airi
          </p>
          <h1 className="shop-title mt-1 text-[28px] font-bold uppercase leading-none text-shop-parchment sm:text-4xl">
            Vitrine
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 border border-shop-gold/40 bg-shop-ink/80 px-3 py-2">
            <ArlysIcon className="h-4 w-4 text-shop-gold-bright" strokeWidth={2.25} />
            <span className="text-base font-bold tabular-nums text-shop-parchment">
              {wallet.crystals}
            </span>
            <span className="text-[10px] font-medium text-shop-parchment/60">✦</span>
          </div>
          <button
            onClick={() => setHelpOpen(true)}
            aria-label="Como funciona"
            className="grid h-9 w-9 place-items-center rounded-full border border-shop-gold/30 bg-shop-ink/60 text-shop-parchment/85 transition hover:border-shop-gold hover:text-shop-parchment sm:h-auto sm:w-auto sm:grid-flow-col sm:gap-1.5 sm:px-3 sm:py-2 sm:text-xs sm:font-semibold"
          >
            <HelpCircle className="h-4 w-4" strokeWidth={2.25} />
            <span className="hidden sm:inline">Como funciona</span>
          </button>
        </div>
      </header>

      {profile && wallet.loaded && wallet.profileId === profile.id && (
        <AiriShopMascot balance={wallet.crystals} blackFriday={resolveShopMascotVariant(appSettings.shop_mascot, unified.some((u) => u.promo?.type === "black")) === "black"} />
      )}

      {/* Navegação fixa: abas + busca + desejos + filtros */}
      <ShopToolbar
        categories={categoryTabs}
        category={category}
        onCategory={(c) => {
          setCategory(c);
          if (c !== "all" && c !== "cosmetic" && c !== "bundle") setRarityFilter("all");
        }}
        q={q}
        onQ={setQ}
        wishOnly={wishOnly}
        onWishOnly={setWishOnly}
        wishCount={wallet.wishlist.length}
        activeFilters={activeFilterCount}
        onOpenFilters={() => setFiltersOpen(true)}
      />

      {/* Vitrine hero */}
      {!loading && featured.length > 0 && category === "all" && (
        <ShopHero
          featured={featured}
          wallet={wallet.crystals}
          onBuy={handleBuyFeatured}
          busyId={busy}
          ownedIds={ownedIds}
        />
      )}

      {/* Abaixo da vitrine: o que os amigos estão usando */}
      {!loading && category === "all" && items && (
        <FriendsWearing
          items={allItems}
          invs={friendInvs}
          onOpen={(it) => handlePreview(unified.find((x) => x.id === it.id) ?? toUnified(it))}
        />
      )}

      {/* Resumo: quantos itens + filtros ativos (toque para limpar) */}
      {!loading && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <p className="mr-1 text-[12px] font-medium text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? "item" : "itens"}
          </p>
          {wishOnly && (
            <FilterTag onClear={() => setWishOnly(false)}>Lista de desejos</FilterTag>
          )}
          {rarityFilter !== "all" && (
            <FilterTag onClear={() => setRarityFilter("all")}>{RARITY_META[rarityFilter].label}</FilterTag>
          )}
          {affordableOnly && (
            <FilterTag onClear={() => setAffordableOnly(false)}>Posso comprar</FilterTag>
          )}
          {sort !== "featured" && (
            <FilterTag onClear={() => setSort("featured")}>
              {SORTS.find((x) => x.id === sort)?.label}
            </FilterTag>
          )}
          {q && <FilterTag onClear={() => setQ("")}>“{q}”</FilterTag>}
        </div>
      )}

      {wishReady.length > 0 && !wishOnly && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-rose-400/25 bg-rose-500/[0.08] px-4 py-3"
        >
          <Heart className="h-4 w-4 shrink-0 text-rose-300" strokeWidth={2.5} fill="currentColor" />
          <p className="min-w-0 flex-1 text-[13px] text-rose-100">
            Já dá pra comprar da sua lista:{" "}
            <span className="font-semibold">
              {wishReady
                .slice(0, 3)
                .map((u) => u.name)
                .join(", ")}
              {wishReady.length > 3 ? ` e mais ${wishReady.length - 3}` : ""}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setWishOnly(true)}
            className="shrink-0 rounded-full border border-rose-300/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
          >
            Ver lista
          </button>
        </div>
      )}

      <PurchaseSuccessOverlay data={celebration} onClose={() => setCelebration(null)} />

      {/* Toast */}
      {flash && (
        <div
          className={`fixed inset-x-0 top-24 z-40 mx-auto w-max max-w-[90%] rounded-full px-4 py-2 text-sm font-medium shadow-2xl backdrop-blur ${
            flash.kind === "ok"
              ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30"
              : "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/30"
          }`}
        >
          {flash.msg === "Arlys insuficientes." && (
            <img src={AIRI_SHOP_EMOTES.broke} alt="Airi com os bolsos vazios" className="mx-auto h-24 w-24 object-contain" />
          )}
          {flash.msg}
        </div>
      )}

      {/* Results */}
      <section>
        {loading ? (
          <SkeletonGrid view={view} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={
              wishOnly ? "Sua lista de desejos está vazia" : q ? "Nada encontrado" : "Nenhum item por aqui"
            }
            hint={
              wishOnly
                ? "Toque no coração de um item para guardar aqui."
                : q
                  ? "Tente ajustar a busca, categoria ou raridade."
                  : "Volte em breve — a loja é atualizada com frequência."
            }
          />
        ) : view === "list" ? (
          <ul className="flex flex-col gap-2">
            {filtered.map((u) => (
              <ListRow
                key={`${u.kind}-${u.id}`}
                item={u}
                owned={ownedIds.has(u.id)}
                canAfford={wallet.crystals >= u.price}
                shortBy={Math.max(0, u.price - wallet.crystals)}
                busy={busy === u.id}
                onBuy={() => handleBuyUnified(u)}
                onPreview={
                  u.kind === "cosmetic" ? () => handlePreview(u) : undefined
                }
              />
            ))}
          </ul>
        ) : (
          <ul
            className={
              view === "vitrine"
                ? "grid items-start gap-4 sm:grid-cols-2"
                : "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4"
            }
          >
            {filtered.map((u) => {
              const slot = featuredSlots.find((s) => s.item_id === u.id);
              const splashUrl =
                u.kind === "bundle"
                  ? resolveSplash(u.id, u.raw, slot)
                  : null;
              const artUrl =
                u.kind === "bundle"
                  ? resolveArt(u.id, u.raw, slot)
                  : null;
              const stack =
                u.kind === "powerup"
                  ? (wallet.powerups[String((u.raw as ShopItem).payload.effect ?? u.id)] ?? 0)
                  : 0;
              const isMineDeck =
                u.kind === "decks" && profile?.id === (u.raw as PublishedDeckRow).owner_profile_id;
              if (view === "grid") {
                return (
                  <ShopCard
                    key={`${u.kind}-${u.id}`}
                    item={u}
                    owned={ownedIds.has(u.id)}
                    stack={stack}
                    isMineDeck={isMineDeck}
                    canAfford={wallet.crystals >= u.price}
                    shortBy={Math.max(0, u.price - wallet.crystals)}
                    wornBy={wornBy.get(u.id)}
                    busy={busy === u.id}
                    splashUrl={splashUrl}
                    artUrl={artUrl}
                    onOpen={
                      u.kind === "cosmetic"
                        ? () => handlePreview(u)
                        : u.kind === "bundle"
                          ? () => setBundleOpen(u.raw as ShopItem)
                          : undefined
                    }
                    onBuy={() => handleBuyUnified(u)}
                  />
                );
              }
              return (
                <UnifiedCard
                  key={`${u.kind}-${u.id}`}
                  item={u}
                  view={view}
                  owned={ownedIds.has(u.id)}
                  stack={
                    u.kind === "powerup"
                      ? (wallet.powerups[String((u.raw as ShopItem).payload.effect ?? u.id)] ?? 0)
                      : 0
                  }
                  isMineDeck={
                    u.kind === "decks" && profile?.id === (u.raw as PublishedDeckRow).owner_profile_id
                  }
                  canAfford={wallet.crystals >= u.price}
                  shortBy={Math.max(0, u.price - wallet.crystals)}
                  wornBy={wornBy.get(u.id)}
                  busy={busy === u.id}
                  onBuy={() => handleBuyUnified(u)}
                  onPreview={
                    u.kind === "cosmetic" ? () => handlePreview(u) : undefined
                  }
                  splashUrl={splashUrl}
                  artUrl={artUrl}
                />
              );
            })}
          </ul>
        )}
      </section>

      <p className="mt-8 text-center text-[11px] text-muted-foreground">
        Como ganhar Arlys? Streak diário, subir de rank, vencer duelos, tirar boas notas na prova mensal.
      </p>

      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
      <ShopFilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        sorts={SORTS}
        sort={sort}
        onSort={setSort}
        rarity={rarityFilter}
        onRarity={setRarityFilter}
        showRarity={category === "all" || category === "cosmetic" || category === "bundle"}
        view={view}
        onView={setView}
        affordableOnly={affordableOnly}
        onAffordableOnly={setAffordableOnly}
        resultCount={filtered.length}
        onClear={() => {
          setRarityFilter("all");
          setAffordableOnly(false);
          setSort("featured");
          setWishOnly(false);
        }}
      />
      {preview && (
        <ItemPreviewModal
          item={preview.raw as ShopItem}
          owned={ownedIds.has(preview.id)}
          canAfford={wallet.crystals >= preview.price}
          wishlistId={preview.id}
          onGift={() => setGiftItem(preview.raw as ShopItem)}
          busy={busy === preview.id}
          onBuy={() => {
            const target = preview;
            setPreview(null);
            void handleBuyUnified(target);
          }}
          onClose={() => setPreview(null)}
        />
      )}

      {bundleOpen && (
        <BundleDetailModal
          bundle={bundleOpen}
          wallet={wallet.crystals}
          ownedIds={ownedIds}
          busy={busy === bundleOpen.id}
          onClose={() => setBundleOpen(null)}
          onBuy={() => void confirmBuyBundle(bundleOpen)}
          onGift={() => setGiftItem(bundleOpen)}
          onPreview={(it) => setTryOn({ root: bundleOpen, focusId: it?.id ?? null })}
          splashUrl={resolveSplash(bundleOpen.id, bundleOpen, featuredSlots.find((s) => s.item_id === bundleOpen.id))}
          artUrl={resolveArt(bundleOpen.id, bundleOpen, featuredSlots.find((s) => s.item_id === bundleOpen.id))}
          onBuyItem={async (it) => {
            const u = unified.find((x) => x.id === it.id);
            if (u) await handleBuyUnified(u);
            else await handleBuyItemFromBundle(it);
          }}
        />
      )}

      {giftItem && profile && (
        <ShopGiftDialog
          item={giftItem}
          meId={profile.id}
          onClose={() => setGiftItem(null)}
          onSent={(name) => toast("ok", `Presente enviado para ${name}! 🎁`)}
        />
      )}

      {tryOn && (
        <ItemPreviewModal
          item={tryOn.root}
          initialItemId={tryOn.focusId}
          owned={ownedIds.has(tryOn.root.id)}
          canAfford={wallet.crystals >= (unified.find((x) => x.id === tryOn.root.id)?.price ?? tryOn.root.price)}
          priceValue={unified.find((x) => x.id === tryOn.root.id)?.price}
          wishlistId={tryOn.root.id}
          onGift={() => setGiftItem(tryOn.root)}
          busy={busy === tryOn.root.id}
          onBuy={() => {
            const root = tryOn.root;
            setTryOn(null);
            void confirmBuyBundle(root);
          }}
          onClose={() => setTryOn(null)}
        />
      )}

    </main>
  );
}

/* ---------------------- Filtro ativo (removível) ---------------------- */

function FilterTag({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-shop-gold/40 bg-shop-gold/10 py-1 pl-2.5 pr-2 text-[11.5px] font-semibold text-shop-parchment transition hover:bg-shop-gold/20"
    >
      {children}
      <X className="h-3 w-3 opacity-70" strokeWidth={2.75} />
    </button>
  );
}

/* ---------------------- Rarity filter row ---------------------- */

function RarityFilter({
  value,
  onChange,
}: {
  value: Rarity | "all";
  onChange: (r: Rarity | "all") => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
      <button
        onClick={() => onChange("all")}
        className={`rounded-full border px-3 py-1.5 uppercase tracking-wider transition ${
          value === "all"
            ? "border-white/30 bg-white/[0.1] text-foreground"
            : "border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground"
        }`}
      >
        Todas raridades
      </button>
      {RARITY_ORDER.map((r) => {
        const meta = RARITY_META[r];
        const active = value === r;
        return (
          <button
            key={r}
            onClick={() => onChange(r)}
            className={`rounded-full border px-3 py-1.5 uppercase tracking-wider transition ${
              active ? meta.chip : "border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground"
            }`}
          >
            {meta.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------- Unified Card (grid + vitrine) ---------------------- */

function UnifiedCard({
  item,
  view,
  owned,
  stack,
  isMineDeck,
  canAfford,
  shortBy,
  wornBy,
  busy,
  onBuy,
  onPreview,
  splashUrl,
  artUrl,
}: {
  item: UnifiedItem;
  view: ViewMode;
  owned: boolean;
  stack: number;
  isMineDeck: boolean;
  canAfford: boolean;
  /** Quantos Arlys faltam para comprar. */
  shortBy: number;
  /** Amigos que estão usando este item. */
  wornBy?: string[];
  busy: boolean;
  onBuy: () => void;
  onPreview?: () => void;
  splashUrl?: string | null;
  artUrl?: string | null;
}) {
  const rarity = RARITY_META[item.rarity];
  const Icon = ICONS[item.icon] ?? Sparkles;
  const cosmeticArt = cosmeticArtFor(
    ((item.raw as ShopItem).payload ?? null) as Record<string, unknown> | null,
  );
  const isVitrine = view === "vitrine";
  const isPowerup = item.kind === "powerup";
  const puPal = isPowerup ? powerupPalette(item.accent) : null;
  const puBadge = isPowerup
    ? powerupBadge(((item.raw as ShopItem).payload ?? {}) as Record<string, unknown>)
    : undefined;

  return (
    <li
      className="relative isolate overflow-hidden rounded-md border border-shop-gold/20 bg-shop-panel transition-all hover:-translate-y-0.5 hover:border-shop-gold/60"
      style={{
        boxShadow: isPowerup
          ? `0 20px 45px -30px ${puPal!.halo}`
          : `0 20px 45px -30px ${rarity.glow}`,
      }}
    >
      {isPowerup ? (
        <div className="relative">
          <PowerupCover
            accent={item.accent}
            icon={item.icon}
            height={isVitrine ? "h-32" : "h-28"}
            badge={puBadge}
            effect={String(((item.raw as ShopItem).payload ?? {}).effect ?? "")}
          />
          {owned && (
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 backdrop-blur">
              <Check className="h-3 w-3" strokeWidth={2.75} />
              Em estoque
            </span>
          )}
          {stack > 0 && !owned && (
            <span className="absolute right-3 bottom-3 inline-flex items-center rounded-full border border-white/25 bg-black/40 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
              Estoque: {stack}
            </span>
          )}
        </div>
      ) : item.kind === "decks" ? (
        <div className="relative">
          <DeckCover
            accent={((item.raw as PublishedDeckRow).color_key as string) || item.accent}
            height={isVitrine ? "h-32" : "h-28"}
            cardCount={(item.raw as PublishedDeckRow).card_count}
            owner={item.owner}
            name={item.name}
          />
          {owned && (
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/40 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
              <Check className="h-3 w-3" strokeWidth={2.75} />
              Adquirido
            </span>
          )}
        </div>
      ) : item.kind === "pack" ? (
        <div className="relative">
          <PackCover
            accent={item.accent}
            height={isVitrine ? "h-32" : "h-28"}
            deckCount={item.bundleItems?.length}
            theme={String(((item.raw as ShopItem).payload ?? {}).theme ?? "")}
            icon={item.icon}
          />
          {owned && (
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/40 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
              <Check className="h-3 w-3" strokeWidth={2.75} />
              Adquirido
            </span>
          )}
        </div>
      ) : item.kind === "bundle" ? (
        <div
          className={`relative w-full overflow-hidden ${isVitrine ? "aspect-video" : "h-32"}`}
          style={{
            background: splashUrl || artUrl
              ? "#0b0616"
              : rarity.gradient,
          }}
        >
          {(splashUrl || artUrl) && (
            <img
              src={(splashUrl || artUrl) as string}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          {/* dark scrim for legibility */}
          <span
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.55) 100%)",
            }}
          />
          <span
            aria-hidden
            className="cosmetic-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 opacity-70"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)",
            }}
          />
          <div className="absolute inset-0 flex items-start justify-between p-3">
            <RarityChip rarity={item.rarity} />
            {owned && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/40 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                <Check className="h-3 w-3" strokeWidth={2.75} />
                Adquirido
              </span>
            )}
          </div>
          <span className="absolute bottom-3 left-3 rounded-full border border-white/25 bg-black/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/90 backdrop-blur">
            Bundle
            {item.bundleItems?.length ? ` · ${item.bundleItems.length} itens` : ""}
          </span>
        </div>
      ) : (
        <div
          role={onPreview ? "button" : undefined}
          tabIndex={onPreview ? 0 : undefined}
          onClick={onPreview}
          onKeyDown={(e) => {
            if (!onPreview) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onPreview();
            }
          }}
          className={`group/cover relative w-full overflow-hidden ${
            isVitrine ? "h-40" : "h-24"
          } ${onPreview ? "cursor-pointer" : ""}`}
          style={{
            background: cosmeticArt
              ? "radial-gradient(circle at 78% 55%, rgba(244,63,94,0.28), transparent 62%), linear-gradient(135deg,#1a0710 0%,#0b0409 100%)"
              : rarity.gradient,
          }}
        >

          <span
            aria-hidden
            className="cosmetic-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 opacity-70"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent)",
            }}
          />
          {cosmeticArt && (
            <img
              src={cosmeticArt}
              alt=""
              loading="lazy"
              draggable={false}
              className="pointer-events-none absolute left-1/2 top-1/2 h-[125%] -translate-x-1/2 -translate-y-1/2 object-contain opacity-95 drop-shadow-[0_10px_28px_rgba(244,63,94,0.45)] transition-transform duration-500 group-hover/cover:scale-[1.06]"
            />
          )}
          <div className="pointer-events-none absolute inset-0 flex items-start justify-between p-3">
            <RarityChip rarity={item.rarity} />
            {owned && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/40 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                <Check className="h-3 w-3" strokeWidth={2.75} />
                Adquirido
              </span>
            )}
            {stack > 0 && !owned && (
              <span className="inline-flex items-center rounded-full border border-white/25 bg-black/40 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                Estoque: {stack}
              </span>
            )}
          </div>
          {!cosmeticArt && (
            <div className="pointer-events-none absolute bottom-3 left-3">
              <span
                className="grid h-11 w-11 place-items-center rounded-2xl border border-white/25 bg-black/30 text-white backdrop-blur"
                style={{ boxShadow: `0 6px 20px -6px ${rarity.glow}` }}
              >
                <Icon className="h-5 w-5" strokeWidth={2.25} />
              </span>
            </div>
          )}
          {onPreview && (
            <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[10px] font-semibold text-white/90 backdrop-blur transition group-hover/cover:bg-black/70">
              <Eye className="h-3 w-3" strokeWidth={2.5} />
              Ver prévia
            </span>
          )}
        </div>

      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {kindLabelBR(item.kind)}
              {item.owner ? ` · por ${item.owner}` : ""}
            </p>
            <h3 className="mt-0.5 truncate shop-title text-[19px] font-semibold text-shop-parchment">
              {item.name}
            </h3>
          </div>
          {(item.kind === "cosmetic" || item.kind === "bundle") && (
            <WishlistButton itemId={item.id} />
          )}
        </div>

        {wornBy && wornBy.length > 0 && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="flex -space-x-1.5">
              {wornBy.map((id) => {
                const p = PROFILES.find((x) => x.id === id);
                return p ? (
                  <ProfileAvatar
                    key={id}
                    profileId={id}
                    initial={p.initial}
                    gradient={p.gradient}
                    size={18}
                    ring="rgba(0,0,0,0.6)"
                  />
                ) : null;
              })}
            </span>
            {wornBy
              .map((id) => PROFILES.find((x) => x.id === id)?.name ?? id)
              .join(" e ")}{" "}
            {wornBy.length > 1 ? "estão usando" : "está usando"}
          </p>
        )}

        {item.kind === "bundle" && item.bundleItems && item.bundleItems.length > 0 && (
          <p className="mt-1 text-[11px] font-medium text-muted-foreground">
            Contém {item.bundleItems.length} itens
          </p>
        )}

        <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-[13px] text-muted-foreground">
          {item.description || "Sem descrição."}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/5 pt-3">
          <span className="inline-flex items-center gap-1 text-sm font-semibold">
            <ArlysIcon className="h-3.5 w-3.5 text-violet-300" strokeWidth={2.5} />
            {item.promo && <PromoStrike promo={item.promo} />}
            {item.fullPrice !== undefined && (
              <span className="text-[11px] font-medium text-muted-foreground line-through tabular-nums">
                {item.fullPrice}
              </span>
            )}
            {item.price}
            <span className="text-[10px] font-medium text-muted-foreground">✦</span>
            {item.promo && <PromoBadge promo={item.promo} />}
          </span>
          <div className="flex items-center gap-1.5">
            {onPreview && (
              <button
                onClick={onPreview}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-foreground/85 transition hover:bg-white/[0.08]"
              >
                <Eye className="h-3 w-3" strokeWidth={2.5} />
                Ver prévia
              </button>
            )}
            <button
              onClick={onBuy}
              disabled={busy || owned || (!isMineDeck && item.kind !== "bundle" && !canAfford)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:opacity-95 disabled:opacity-40 ${
                item.kind === 'powerup' && owned ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'shop-gold-btn'
              }`}
            >
              {busy ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" strokeWidth={2.5} />
                  …
                </>
              ) : owned ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                  {item.kind === 'powerup' ? 'Adquirido' : 'Adquirido'}
                </>
              ) : isMineDeck ? (
                "Importar"
              ) : item.kind === "bundle" ? (
                "Ver conteúdo"
              ) : canAfford ? (
                "Comprar"
              ) : (
                shortLabel(shortBy)
              )}
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

/* ---------------------- List row ---------------------- */

function ListRow({
  item,
  owned,
  canAfford,
  shortBy,
  busy,
  onBuy,
  onPreview,
}: {
  item: UnifiedItem;
  owned: boolean;
  canAfford: boolean;
  shortBy: number;
  busy: boolean;
  onBuy: () => void;
  onPreview?: () => void;
}) {
  const rarity = RARITY_META[item.rarity];
  const Icon = ICONS[item.icon] ?? Sparkles;
  const cosmeticArt = cosmeticArtFor(
    ((item.raw as ShopItem).payload ?? null) as Record<string, unknown> | null,
  );
  const isPowerup = item.kind === "powerup";
  const isDeck = item.kind === "decks";
  const isPack = item.kind === "pack";
  const puPal = isPowerup ? powerupPalette(item.accent) : null;
  const colPal =
    isDeck
      ? collectionPalette(((item.raw as PublishedDeckRow).color_key as string) || item.accent)
      : isPack
        ? collectionPalette(item.accent)
        : null;
  const thumbBg = isPowerup
    ? `radial-gradient(circle at 30% 20%, ${puPal!.ring}, transparent 65%), linear-gradient(135deg, rgba(0,0,0,0.4), rgba(0,0,0,0.7))`
    : colPal
      ? `radial-gradient(circle at 30% 20%, ${colPal.edge}, transparent 65%), linear-gradient(135deg, rgba(0,0,0,0.4), rgba(0,0,0,0.7))`
      : rarity.gradient;
  const thumbGlow = isPowerup ? puPal!.halo : colPal ? colPal.glow : rarity.glow;
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl border ${
        isPowerup ? "border-white/10" : rarity.border
      } bg-white/[0.03] p-3 transition hover:bg-white/[0.06]`}
    >
      <span
        className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl text-white"
        style={{ background: thumbBg, boxShadow: `0 6px 20px -8px ${thumbGlow}` }}
      >
        {cosmeticArt ? (
          <img
            src={cosmeticArt}
            alt=""
            loading="lazy"
            draggable={false}
            className="h-9 w-9 object-contain"
          />
        ) : (
          <Icon className="h-5 w-5" strokeWidth={2.25} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold">{item.name}</p>
          {!isPowerup && !isDeck && !isPack && <RarityChip rarity={item.rarity} />}
        </div>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {kindLabelBR(item.kind)}
          {item.owner ? ` · por ${item.owner}` : ""}
          {item.description ? ` — ${item.description}` : ""}
        </p>
      </div>
      <div className="hidden shrink-0 items-center gap-1 text-sm font-semibold sm:inline-flex">
        <ArlysIcon className="h-3.5 w-3.5 text-violet-300" strokeWidth={2.5} />
        {item.promo && <PromoStrike promo={item.promo} />}
        {item.fullPrice !== undefined && (
          <span className="text-[11px] font-medium text-muted-foreground line-through tabular-nums">
            {item.fullPrice}
          </span>
        )}
        {item.price}
        {item.promo && <PromoBadge promo={item.promo} />}
      </div>
      {onPreview && (
        <button
          onClick={onPreview}
          className="hidden shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-foreground/85 transition hover:bg-white/[0.08] sm:inline-flex"
        >
          <Eye className="h-3 w-3" strokeWidth={2.5} />
        </button>
      )}
      {(item.kind === "cosmetic" || item.kind === "bundle") && <WishlistButton itemId={item.id} />}
      <button
        onClick={onBuy}
        disabled={busy || owned || !canAfford}
        className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-95 disabled:opacity-40"
      >
        {busy ? "…" : owned ? "Adquirido" : canAfford ? `${item.price} ✦` : shortLabel(shortBy)}
      </button>
    </li>
  );
}

/* ---------------------- Skeleton + empty ---------------------- */

function SkeletonGrid({ view }: { view: ViewMode }) {
  if (view === "list") {
    return (
      <ul className="flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <li
            key={i}
            className="h-16 animate-pulse rounded-2xl border border-white/10 bg-white/[0.03]"
          />
        ))}
      </ul>
    );
  }
  return (
    <ul className={view === "vitrine" ? "grid items-start gap-4 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>
      {Array.from({ length: 6 }).map((_, i) => (
        <li
          key={i}
          className="h-56 animate-pulse rounded-3xl border border-white/10 bg-white/[0.03]"
        />
      ))}
    </ul>
  );
}

function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="ios-card grid place-items-center rounded-3xl px-6 py-14 text-center">
      <ShoppingBag className="h-8 w-8 text-muted-foreground" strokeWidth={2} />
      <h2 className="mt-3 text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

/* ---------------------- Kind label ---------------------- */

function kindLabelBR(k: UnifiedItem["kind"]) {
  switch (k) {
    case "decks":
      return "Deck premium";
    case "pack":
      return "Pack de decks";
    case "cosmetic":
      return "Cosmético";
    case "powerup":
      return "Power-up";
    case "bundle":
      return "Bundle";
  }
}

/* ---------------------- Help dialog ---------------------- */

function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/10 bg-[oklch(0.14_0.02_285)] shadow-2xl"
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-violet-500/25 via-fuchsia-500/15 to-indigo-500/25 px-6 pt-6 pb-5">
          <button
            onClick={onClose}
            className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-foreground/70 hover:bg-white/10 hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-violet-200">
            <ArlysIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
            Arlys ✦
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Como funciona a Loja</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sua consistência em inglês vira Arlys. Gaste em decks, cosméticos, packs e bundles.
          </p>
        </div>

        <div className="max-h-[65vh] space-y-5 overflow-y-auto px-6 py-5">
          <Section title="1 · Como ganhar Arlys" tone="violet">
            <RewardRow icon={<Flame className="h-4 w-4" strokeWidth={2.5} />} label="Streak diário" value="+20 base + 5 por dia" accent="amber" />
            <RewardRow icon={<Trophy className="h-4 w-4" strokeWidth={2.5} />} label="Subir divisão" value="+60 ✦" accent="sky" />
            <RewardRow icon={<Crown className="h-4 w-4" strokeWidth={2.5} />} label="Subir de tier" value="+200 ✦" accent="violet" />
            <RewardRow icon={<Swords className="h-4 w-4" strokeWidth={2.5} />} label="Vitória em duelo" value="+40 ✦" accent="pink" />
            <RewardRow icon={<Star className="h-4 w-4" strokeWidth={2.5} />} label="Prova mensal" value="+120 a +160 ✦" accent="emerald" />
          </Section>

          <Section title="2 · Raridades" tone="pink">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {RARITY_ORDER.map((r) => {
                const meta = RARITY_META[r];
                return (
                  <div
                    key={r}
                    className="relative overflow-hidden rounded-2xl border border-white/10 p-3"
                    style={{ background: meta.gradient }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white">
                      {meta.label}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/80">
                      {r === "common" && "0–100 ✦"}
                      {r === "rare" && "101–200 ✦"}
                      {r === "epic" && "201–350 ✦"}
                      {r === "legendary" && "351–500 ✦"}
                      {r === "mythic" && "501+ ✦"}
                    </p>
                  </div>
                );
              })}
            </div>
          </Section>

          <Section title="3 · O que existe na loja" tone="emerald">
            <Tile icon={<BookOpen className="h-4 w-4" strokeWidth={2.5} />} title="Decks premium" text="Decks curados por outros perfis, prontos pra estudar." />
            <Tile icon={<Package className="h-4 w-4" strokeWidth={2.5} />} title="Packs temáticos" text="Coleções por tema: viagem, negócios, tech, gírias, etc." />
            <Tile icon={<Palette className="h-4 w-4" strokeWidth={2.5} />} title="Cosméticos" text="Nameplates, auras, badges — puro estilo, sem afetar aprendizado." />
            <Tile icon={<Shield className="h-4 w-4" strokeWidth={2.5} />} title="Power-ups" text="Escudo de streak, dobrador de LP, revisão extra e mais." />
            <Tile icon={<Crown className="h-4 w-4" strokeWidth={2.5} />} title="Bundles" text="Pacotes especiais com várias coisas juntas — estilo skin bundle da Riot." />
          </Section>
        </div>

        <div className="border-t border-white/10 bg-black/20 px-6 py-4">
          <button
            onClick={onClose}
            className="w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95"
          >
            Entendi, bora comprar
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  tone,
  children,
}: {
  title: string;
  tone: "violet" | "pink" | "emerald";
  children: React.ReactNode;
}) {
  const dot =
    tone === "violet" ? "bg-violet-400" : tone === "pink" ? "bg-pink-400" : "bg-emerald-400";
  return (
    <div>
      <h3 className="mb-2 inline-flex items-center gap-2 text-[13px] font-semibold text-foreground">
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
        {title}
      </h3>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function RewardRow({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: keyof typeof ACCENTS;
}) {
  const acc = ACCENTS[accent] ?? ACCENTS.lavender;
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-2xl border bg-gradient-to-br p-3 ${acc}`}
    >
      <div className="flex items-start gap-2.5">
        <div className="grid h-8 w-8 place-items-center rounded-xl bg-white/10 ring-1 ring-white/10">
          {icon}
        </div>
        <p className="text-sm font-semibold text-foreground">{label}</p>
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function Tile({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/10">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-[12px] text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
