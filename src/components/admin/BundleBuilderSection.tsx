// Admin — construtor de bundles (pacotes estilo Riot/LoL).
// Cria um item de kind='bundle' que agrupa cosméticos/power-ups/packs existentes.
// Também controla a Vitrine da Loja (1 bundle em destaque por vez).
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  Hourglass,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  MoreHorizontal,
  Users,
  ChevronDown,
  ChevronUp,
  Crown,
  Droplets,
  ImageIcon,
  Info,
  Loader2,
  Minus,
  Package,
  Palette,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  bundleItemIds,
  createShopBundle,
  deleteShopItem,
  listAllShopItems,
  updateShopBundle,
  updateShopItem,
  updateBundleChildItem,
  type ShopItem,
} from "@/lib/shop";
import {
  rarityFor,
  rarityOfItem,
  RARITY_META,
  RARITY_ORDER,
  type Rarity,
} from "@/components/shop/shop-visuals";
import { getShopAssetOverride } from "@/lib/shop-asset-overrides";
import {
  isAcceptedImage,
  payloadSplash,
  removeBundleSplashFile,
  uploadBundleSplash,
} from "@/lib/shop-upload";
import { ArlysIcon } from "@/components/StatChip";
import {
  createFeaturedSlot,
  deleteFeaturedSlot,
  listFeaturedSlots,
  type FeaturedSlotRow,
} from "@/lib/featured-slots";
import { BundleVitrineEditor } from "./BundleVitrineEditor";
import { CosmeticCreatorModal } from "./CosmeticCreatorModal";
import { adminBundleOwnersFn } from "@/lib/admin-bundles.functions";
import {
  BUNDLE_RULES,
  BUNDLE_TIERS,
  SLOT_LABELS,
  checkBundle,
  isBundleTier,
  isChromaItem,
  slotOfItem,
  type BundleCheck,
  type BundleTier,
} from "@/lib/bundle-rules";
import { PROFILES } from "@/lib/profile";
import { ChromaManagerModal } from "./ChromaManagerModal";
import { BundleExpiryField } from "./BundleExpiryField";
import { BUNDLE_DEFAULT_DAYS, bundleExpiresAt, deadlineInDays, formatCountdown } from "@/lib/bundle-expiry";

const ICON_CHOICES = [
  "crown",
  "sparkles",
  "star",
  "gift",
  "trophy",
  "flame",
  "heart",
  "swords",
  "shield",
];

const ACCENT_CHOICES = ["lavender", "violet", "pink", "sky", "emerald", "amber"];

export function BundleBuilderSection() {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [slots, setSlots] = useState<FeaturedSlotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ShopItem | null>(null);
  const [vitrineFor, setVitrineFor] = useState<{ bundle: ShopItem; slot: FeaturedSlotRow } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function reload() {
    setLoading(true);
    try {
      const [it, sl] = await Promise.all([listAllShopItems(), listFeaturedSlots()]);
      setItems(it);
      setSlots(sl);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void reload();
  }, []);

  const bundles = useMemo(() => items.filter((i) => i.kind === "bundle"), [items]);
  const candidates = useMemo(
    () => items.filter((i) => i.kind !== "bundle"),
    [items],
  );

  // Featured slot for a bundle (item_kind='shop_item', item_id=bundle.id)
  const slotForBundle = useMemo(() => {
    const map = new Map<string, FeaturedSlotRow>();
    for (const s of slots) {
      if (s.item_kind === "shop_item") map.set(s.item_id, s);
    }
    return map;
  }, [slots]);

  async function toggleActive(b: ShopItem) {
    setBusy(b.id);
    try {
      await updateShopItem(b.id, { active: !b.active });
      setItems((prev) =>
        prev.map((x) => (x.id === b.id ? { ...x, active: !x.active } : x)),
      );
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove(b: ShopItem) {
    setBusy(b.id);
    try {
      // If featured, remove the slot too
      const s = slotForBundle.get(b.id);
      if (s) await deleteFeaturedSlot(s).catch(() => undefined);
      await deleteShopItem(b.id);
      await reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function feature(b: ShopItem) {
    setBusy(b.id);
    setErr(null);
    try {
      // Only one featured slot allowed — remove all existing first
      for (const s of slots) {
        await deleteFeaturedSlot(s).catch(() => undefined);
      }
      await createFeaturedSlot({ item_kind: "shop_item", item_id: b.id, position: 0 });
      await reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function unfeature(b: ShopItem) {
    const s = slotForBundle.get(b.id);
    if (!s) return;
    setBusy(b.id);
    setErr(null);
    try {
      await deleteFeaturedSlot(s);
      await reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const ownersFn = useServerFn(adminBundleOwnersFn);
  const [owners, setOwners] = useState<Record<string, string[]> | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "inactive" | "issues">("all");
  const [sort, setSort] = useState<"order" | "name" | "price" | "items">("order");
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ShopItem | null>(null);

  useEffect(() => {
    ownersFn()
      .then(setOwners)
      .catch(() => setOwners(null));
  }, [ownersFn]);

  useEffect(() => {
    if (!menuFor) return;
    const close = () => setMenuFor(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuFor]);

  const candidateById = useMemo(() => new Map(candidates.map((c) => [c.id, c])), [candidates]);

  function splashOf(b: ShopItem): string | null {
    const s = slotForBundle.get(b.id);
    return (
      payloadSplash(b.payload) ??
      s?.splash_url ??
      getShopAssetOverride(b.id)?.splash ??
      getShopAssetOverride(b.id)?.art ??
      null
    );
  }

  /** Capas usadas por cada bundle: protege a capa de uma cópia ao editar o original. */
  const splashUsers = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const b of bundles) {
      const s = payloadSplash(b.payload);
      if (s) m.set(s, [...(m.get(s) ?? []), b.id]);
    }
    return m;
  }, [bundles]);

  function infoOf(b: ShopItem) {
    const ids = bundleItemIds(b);
    const present = ids.map((id) => candidateById.get(id)).filter((x): x is ShopItem => Boolean(x));
    const value = present.reduce((sum, it) => sum + (it.price || 0), 0);
    const discount = value > 0 && b.price > 0 && b.price < value ? Math.round((1 - b.price / value) * 100) : 0;
    const issues: string[] = [];
    if (b.price <= 0) issues.push("Preço 0 ✦");
    if (!splashOf(b)) issues.push("Sem capa");
    if (ids.length < 2) issues.push(ids.length === 0 ? "Sem itens" : "Só 1 item");
    if (present.length < ids.length) issues.push(`${ids.length - present.length} item(ns) apagado(s)`);
    if (value > 0 && b.price >= value) issues.push("Sem desconto");
    const tier = isBundleTier(b.payload?.rarity) ? b.payload.rarity : null;
    const rc = checkBundle(tier, present, b.price, ids.length - present.length);
    if (!rc.ok) issues.push(rc.onlyPrice ? "Preço especial" : "Fora da régua");
    return { ids, value, discount, issues };
  }

  const featuredBundle = useMemo(
    () => bundles.find((b) => slotForBundle.has(b.id)) ?? null,
    [bundles, slotForBundle],
  );

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = bundles.filter((b) => b.id !== featuredBundle?.id);
    if (term) list = list.filter((b) => `${b.name} ${b.description}`.toLowerCase().includes(term));
    if (filter === "active") list = list.filter((b) => b.active);
    if (filter === "inactive") list = list.filter((b) => !b.active);
    if (filter === "issues") list = list.filter((b) => infoOf(b).issues.length > 0);
    const sorted = [...list];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (sort === "price") sorted.sort((a, b) => b.price - a.price);
    if (sort === "items") sorted.sort((a, b) => bundleItemIds(b).length - bundleItemIds(a).length);
    return sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundles, featuredBundle, q, filter, sort, candidateById, slots]);

  const counts = useMemo(
    () => ({
      all: bundles.length - (featuredBundle ? 1 : 0),
      active: bundles.filter((b) => b.active && b.id !== featuredBundle?.id).length,
      inactive: bundles.filter((b) => !b.active && b.id !== featuredBundle?.id).length,
      issues: bundles.filter((b) => b.id !== featuredBundle?.id && infoOf(b).issues.length > 0).length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bundles, featuredBundle, candidateById, slots],
  );

  async function duplicate(b: ShopItem) {
    setBusy(b.id);
    setErr(null);
    try {
      await createShopBundle({
        id: `bundle-${slug(b.name)}-${Date.now().toString(36)}`,
        name: `${b.name} (cópia)`,
        description: b.description,
        price: b.price,
        items: bundleItemIds(b),
        icon: b.icon,
        accent: b.accent,
        sort_order: b.sort_order,
        rarity: typeof b.payload?.rarity === "string" ? b.payload.rarity : null,
        active: false,
        splash_url: payloadSplash(b.payload),
      });
      await reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function previewInShop(b: ShopItem) {
    window.open(`/shop?b=${encodeURIComponent(b.id)}`, "_blank", "noopener");
  }

  function ownersLabel(id: string) {
    if (!owners) return null;
    const list = owners[id] ?? [];
    if (list.length === 0) return "ninguém tem";
    const names = list.map((p) => PROFILES.find((x) => x.id === p)?.name ?? p);
    return `${list.length === 1 ? "1 pessoa tem" : `${list.length} pessoas têm`} (${names.join(", ")})`;
  }

  return (
    <section className="ios-card rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Bundles &amp; Vitrine</h3>
          <p className="mt-0.5 text-[11.5px] text-foreground/50">
            {bundles.length} bundles · {bundles.filter((b) => b.active).length} ativos na loja
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-glow"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          Novo bundle
        </button>
      </div>

      {err && (
        <p className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11.5px] text-red-200">
          {err}
        </p>
      )}

      {loading ? (
        <p className="py-6 text-center text-xs text-foreground/50">Carregando…</p>
      ) : bundles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-10 text-center">
          <Crown className="mx-auto h-6 w-6 text-foreground/30" strokeWidth={2} />
          <p className="mt-2 text-xs text-foreground/50">
            Nenhum bundle ainda. Crie o primeiro pacote de coleção.
          </p>
        </div>
      ) : (
        <>
          {/* ===== Vitrine (destaque) ===== */}
          {featuredBundle ? (
            <VitrineHero
              bundle={featuredBundle}
              slot={slotForBundle.get(featuredBundle.id)!}
              splash={splashOf(featuredBundle)}
              info={infoOf(featuredBundle)}
              owners={ownersLabel(featuredBundle.id)}
              busy={busy === featuredBundle.id}
              onEditVitrine={() =>
                setVitrineFor({ bundle: featuredBundle, slot: slotForBundle.get(featuredBundle.id)! })
              }
              onEditBundle={() => setEditing(featuredBundle)}
              onPreview={() => previewInShop(featuredBundle)}
              onUnfeature={() => void unfeature(featuredBundle)}
              onToggleActive={() => void toggleActive(featuredBundle)}
            />
          ) : (
            <div className="mb-3 flex items-center gap-3 rounded-2xl border border-dashed border-amber-400/30 bg-amber-500/[0.04] p-4">
              <Star className="h-5 w-5 shrink-0 text-amber-300" strokeWidth={2.25} />
              <p className="text-xs text-foreground/70">
                <strong className="text-foreground">Vitrine vazia.</strong> Escolha um bundle na lista abaixo (menu ⋯ →
                Destacar na vitrine).
              </p>
            </div>
          )}

          {/* ===== Filtros ===== */}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-foreground/40" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar bundle"
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-primary/50"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ["all", "Todos"],
                  ["active", "Ativos"],
                  ["inactive", "Inativos"],
                  ["issues", "Com aviso"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                    filter === k
                      ? "border-primary/50 bg-primary/15 text-primary"
                      : "border-white/10 text-foreground/60 hover:text-foreground"
                  }`}
                >
                  {l} <span className="opacity-60">{counts[k]}</span>
                </button>
              ))}
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5 text-[11px] outline-none"
              aria-label="Ordenar"
            >
              <option value="order">Ordem da loja</option>
              <option value="name">Nome</option>
              <option value="price">Maior preço</option>
              <option value="items">Mais itens</option>
            </select>
          </div>

          {/* ===== Lista compacta ===== */}
          {visible.length === 0 ? (
            <p className="py-6 text-center text-xs text-foreground/50">Nenhum bundle com esse filtro.</p>
          ) : (
            <ul className="divide-y divide-white/5 overflow-visible rounded-2xl border border-white/10 bg-white/[0.02]">
              {visible.map((b) => {
                const info = infoOf(b);
                const splash = splashOf(b);
                const rarity = RARITY_META[rarityOfItem(b)];
                const ownerText = ownersLabel(b.id);
                return (
                  <li key={b.id} className="flex items-center gap-3 px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => setEditing(b)}
                      className="relative h-11 w-20 shrink-0 overflow-hidden rounded-lg border border-white/10"
                      style={{ background: rarity.gradient }}
                      title="Editar bundle"
                    >
                      {splash ? (
                        <img src={splash} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-white/70">
                          <ImageIcon className="h-4 w-4" strokeWidth={2} />
                        </span>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[13px] font-semibold ${b.active ? "" : "text-foreground/60"}`}>
                        {b.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-foreground/50">
                        <PriceLine count={info.ids.length} value={info.value} price={b.price} discount={info.discount} />
                        {ownerText && <span title={ownerText}> · {ownerText.split(" (")[0]}</span>}
                      </p>
                      <ExpiryTag payload={b.payload} />
                      {info.issues.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {info.issues.map((issue) => (
                            <span
                              key={issue}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-200"
                            >
                              <AlertTriangle className="h-2.5 w-2.5" strokeWidth={2.5} />
                              {issue}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <ActiveSwitch on={b.active} disabled={busy === b.id} onToggle={() => void toggleActive(b)} />
                    <button
                      type="button"
                      onClick={() => setEditing(b)}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-foreground/60 transition hover:bg-white/[0.06] hover:text-foreground"
                      aria-label={`Editar ${b.name}`}
                      title="Editar bundle"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={2.25} />
                    </button>
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuFor(menuFor === b.id ? null : b.id);
                        }}
                        className="grid h-8 w-8 place-items-center rounded-lg text-foreground/60 transition hover:bg-white/[0.06] hover:text-foreground"
                        aria-label={`Mais ações para ${b.name}`}
                      >
                        {busy === b.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <MoreHorizontal className="h-4 w-4" strokeWidth={2.25} />
                        )}
                      </button>
                      {menuFor === b.id && (
                        <div
                          className="absolute right-0 top-9 z-20 w-52 overflow-hidden rounded-xl border border-white/10 bg-[oklch(0.2_0.02_290)] p-1 shadow-2xl"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MenuItem
                            icon={Star}
                            label={slots.length > 0 ? "Substituir destaque" : "Destacar na vitrine"}
                            onClick={() => {
                              setMenuFor(null);
                              void feature(b);
                            }}
                          />
                          <MenuItem
                            icon={ExternalLink}
                            label="Ver na loja"
                            onClick={() => {
                              setMenuFor(null);
                              previewInShop(b);
                            }}
                          />
                          <MenuItem
                            icon={Copy}
                            label="Duplicar (fica inativo)"
                            onClick={() => {
                              setMenuFor(null);
                              void duplicate(b);
                            }}
                          />
                          <div className="my-1 h-px bg-white/10" />
                          <MenuItem
                            icon={Trash2}
                            label="Excluir…"
                            danger
                            onClick={() => {
                              setMenuFor(null);
                              setConfirmDelete(b);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-3 flex gap-1.5 text-[11px] text-foreground/45">
            <Info className="mt-px h-3 w-3 shrink-0" strokeWidth={2.5} />
            Vitrine: 1 bundle por vez. Splash 2400 × 1200 · Art 1024 × 1024. Personagem à direita, zona segura de texto à
            esquerda.
          </p>
        </>
      )}

      {confirmDelete && (
        <ConfirmDelete
          bundle={confirmDelete}
          itemCount={bundleItemIds(confirmDelete).length}
          owners={ownersLabel(confirmDelete.id)}
          featured={slotForBundle.has(confirmDelete.id)}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const b = confirmDelete;
            setConfirmDelete(null);
            void remove(b);
          }}
        />
      )}

      {creating && (
        <BundleEditor
          candidates={candidates}
          protectedSplashes={new Set(splashUsers.keys())}
          onClose={() => setCreating(false)}
          onSaved={async () => {
            setCreating(false);
            await reload();
          }}
        />
      )}

      {editing && (
        <BundleEditor
          candidates={candidates}
          protectedSplashes={
            new Set([...splashUsers].filter(([, ids]) => ids.some((id) => id !== editing.id)).map(([url]) => url))
          }
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await reload();
          }}
        />
      )}

      {vitrineFor && (
        <BundleVitrineEditor
          slot={vitrineFor.slot}
          bundleName={vitrineFor.bundle.name}
          onClose={() => setVitrineFor(null)}
          onSaved={async () => {
            setVitrineFor(null);
            await reload();
          }}
        />
      )}
    </section>
  );
}

/* -------------------- Editor modal -------------------- */

type ChildPatch = { name?: string; price?: number; rarity?: string | null; uses?: number | null };

function BundleEditor({
  candidates,
  protectedSplashes,
  initial,
  onClose: closeEditor,
  onSaved,
}: {
  candidates: ShopItem[];
  /** Capas usadas por outros bundles (ex.: uma cópia): nunca apagar do storage. */
  protectedSplashes: Set<string>;
  initial?: ShopItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(initial);
  // Fechar sem salvar descarta as capas enviadas nesta edição.
  function onClose() {
    void Promise.all(uploadedNow.map((url) => removeBundleSplashFile(url)));
    // Cosméticos criados nesta edição só existem para este bundle: sem salvar,
    // saem do banco (senão apareceriam à venda soltos na loja).
    void Promise.all(
      created.map(async (it) => {
        await deleteShopItem(it.id).catch(() => undefined);
        await removeBundleSplashFile(String(it.payload?.art_url ?? ""));
      }),
    );
    closeEditor();
  }

  const [created, setCreated] = useState<ShopItem[]>([]);
  const [creatorOpen, setCreatorOpen] = useState(false);
  // Cosmético do Admin aberto no criador para edição (já salvo no banco).
  const [editingCosmetic, setEditingCosmetic] = useState<ShopItem | null>(null);
  const [editedItems, setEditedItems] = useState<Record<string, ShopItem>>({});
  const [chromaFor, setChromaFor] = useState<ShopItem | null>(null);
  const allCandidates = useMemo(
    () => [...created, ...candidates].map((c) => editedItems[c.id] ?? c),
    [created, candidates, editedItems],
  );
  const [tab, setTab] = useState<"info" | "visual" | "items" | "price">("info");
  const initialSplash = payloadSplash(initial?.payload);
  const [splash, setSplash] = useState<string | null>(initialSplash);
  // Capas enviadas nesta edição — apagadas se não forem usadas no fim.
  const [uploadedNow, setUploadedNow] = useState<string[]>([]);
  const [name, setName] = useState(initial?.name ?? "");
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [price, setPrice] = useState<string>(String(initial?.price ?? 0));
  const [icon, setIcon] = useState(initial?.icon ?? "crown");
  const [accent, setAccent] = useState(initial?.accent ?? "lavender");
  const [rarity, setRarity] = useState<string>(
    typeof initial?.payload?.rarity === "string" ? String(initial.payload.rarity) : "",
  );
  const [active, setActive] = useState(initial?.active ?? true);
  // Prazo na loja: bundle novo já nasce com o padrão (14 dias).
  const [expiresAt, setExpiresAt] = useState<string | null>(() => {
    if (!initial) return deadlineInDays(BUNDLE_DEFAULT_DAYS).toISOString();
    const raw = (initial.payload as { expires_at?: unknown } | null)?.expires_at;
    return typeof raw === "string" && raw ? raw : null;
  });
  const [sortOrder, setSortOrder] = useState<string>(String(initial?.sort_order ?? 0));
  const [picked, setPicked] = useState<string[]>(initial ? bundleItemIds(initial) : []);
  const [patches, setPatches] = useState<Record<string, ChildPatch>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const candidateMap = useMemo(
    () => new Map(allCandidates.map((c) => [c.id, c])),
    [allCandidates],
  );

  // Item já com o patch local aplicado (para o resumo de preços refletir edições).
  function withPatch(it: ShopItem): ShopItem {
    const p = patches[it.id];
    if (!p) return it;
    const payload = { ...(it.payload ?? {}) } as Record<string, unknown>;
    if (p.rarity !== undefined) {
      if (p.rarity) payload.rarity = p.rarity;
      else delete payload.rarity;
    }
    if (p.uses !== undefined) {
      if (p.uses && p.uses > 0) payload.uses = p.uses;
      else delete payload.uses;
    }
    return {
      ...it,
      name: p.name ?? it.name,
      price: p.price ?? it.price,
      payload,
    };
  }

  const pickedItems = picked
    .map((id) => candidateMap.get(id))
    .filter((x): x is ShopItem => Boolean(x))
    .map(withPatch);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return allCandidates.filter((c) => {
      if (picked.includes(c.id)) return false;
      if (!needle) return true;
      return (
        c.name.toLowerCase().includes(needle) ||
        c.id.toLowerCase().includes(needle) ||
        c.kind.toLowerCase().includes(needle)
      );
    });
  }, [allCandidates, q, picked]);

  const totalValue = pickedItems.reduce((s, x) => s + (x.price ?? 0), 0);
  const priceN = Number(price) || 0;
  const savings = Math.max(0, totalValue - priceN);
  const savingsPct = totalValue > 0 ? Math.round((savings / totalValue) * 100) : 0;
  const effRarity = (rarity || rarityFor(priceN)) as Rarity;
  const dirtyChildren = Object.keys(patches).length;
  const tier: BundleTier | null = isBundleTier(rarity) ? rarity : null;
  const rule = tier ? BUNDLE_RULES[tier] : null;
  const missingCount = picked.filter((id) => !candidateMap.has(id)).length;
  const check: BundleCheck = checkBundle(tier, pickedItems, priceN, missingCount);
  const [priceAsk, setPriceAsk] = useState(false);
  /** Slots que a raridade escolhida aceita e quantos já estão ocupados. */
  const filledSlots = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of pickedItems) {
      if (isChromaItem(it)) continue;
      const sl = slotOfItem(it);
      if (sl) m.set(sl, (m.get(sl) ?? 0) + 1);
    }
    return m;
  }, [pickedItems]);
  function candidateBlock(c: ShopItem): string | null {
    if (!rule) return "Escolha a raridade primeiro";
    const sl = slotOfItem(c);
    if (isChromaItem(c)) {
      return picked.includes(String(c.payload?.chroma_of)) ? null : "Variação de cor: adicione o item base antes";
    }
    return null;
  }
  /** Dica (não bloqueia): o item cumpre um mínimo que falta ou entra como bônus. */
  function candidateHint(c: ShopItem): string | null {
    if (!rule || isChromaItem(c)) return null;
    const sl = slotOfItem(c);
    const req = sl ? rule.reqs.find((r) => r.slots.includes(sl)) : undefined;
    if (req && !req.slots.some((x) => (filledSlots.get(x) ?? 0) > 0)) return `completa: ${req.label.toLowerCase()}`;
    return "bônus";
  }
  function chooseTier(t: BundleTier) {
    const r = BUNDLE_RULES[t];
    setRarity(t);
    // Preço fora da nova faixa: leva para o meio da faixa.
    if (priceN < r.min || priceN > r.max) setPrice(String(Math.round((r.min + r.max) / 2 / 10) * 10));
  }

  function toggle(id: string) {
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function move(id: string, dir: -1 | 1) {
    setPicked((prev) => {
      const i = prev.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function patchChild(id: string, patch: ChildPatch) {
    setPatches((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  function applyDiscount(pct: number) {
    setPrice(String(Math.max(0, Math.round((totalValue * (100 - pct)) / 100))));
  }

  async function save(priceApproved = false) {
    setErr(null);
    if (!name.trim()) {
      setErr("Dê um nome ao bundle.");
      setTab("info");
      return;
    }
    if (priceN <= 0) {
      setErr("Defina um preço maior que 0 ✦.");
      setTab("price");
      return;
    }
    // Preço fora da faixa da raridade: pergunta em vez de recusar.
    if (check.onlyPrice && !priceApproved) {
      setPriceAsk(true);
      return;
    }
    if (!check.ok && !check.onlyPrice) {
      setErr(`Fora da régua — ${check.problems.join(" ")}`);
      setTab(!tier ? "info" : check.problems.every((p) => p.startsWith("Preço")) ? "price" : "items");
      return;
    }
    setSaving(true);
    try {
      // 1) salva as edições dos itens que estão dentro do bundle
      for (const [id, patch] of Object.entries(patches)) {
        const base = candidateMap.get(id);
        if (!base) continue;
        await updateBundleChildItem(base, patch);
      }
      // 2) salva o bundle
      const common = {
        name: name.trim(),
        description: desc.trim(),
        price: priceN,
        items: picked,
        icon,
        accent,
        rarity: rarity || null,
        sort_order: Number(sortOrder) || 0,
        active,
        splash_url: splash,
        expires_at: expiresAt,
      };
      if (isEdit && initial) {
        await updateShopBundle(initial.id, { ...common, basePayload: initial.payload ?? {} });
      } else {
        await createShopBundle({
          id: `bundle-${slug(name)}-${Date.now().toString(36)}`,
          ...common,
        });
      }
      // Limpa do storage as capas que deixaram de ser usadas.
      const unused = [...uploadedNow, initialSplash].filter(
        (url): url is string => Boolean(url) && url !== splash && !protectedSplashes.has(url as string),
      );
      void Promise.all(unused.map((url) => removeBundleSplashFile(url)));
      // Cosméticos criados agora mas tirados do bundle antes de salvar.
      void Promise.all(
        created
          .filter((it) => !picked.includes(it.id))
          .map(async (it) => {
            await deleteShopItem(it.id).catch(() => undefined);
            await removeBundleSplashFile(String(it.payload?.art_url ?? ""));
          }),
      );
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: typeof tab; label: string; hint?: string }[] = [
    { id: "info", label: "Detalhes" },
    { id: "visual", label: "Capa & Visual" },
    { id: "items", label: `Itens · ${picked.length}` },
    { id: "price", label: "Preço" },
  ];

  return (
    <div className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <div className="flex h-full w-full items-stretch justify-center sm:items-center sm:p-6">
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex h-full w-full flex-col overflow-hidden border-white/10 bg-[oklch(0.14_0.02_285)] shadow-2xl sm:h-auto sm:max-h-[88vh] sm:max-w-4xl sm:rounded-3xl sm:border"
        >
          {/* Header */}
          <div className="shrink-0 border-b border-white/10 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold">
                  {isEdit ? name || "Editar bundle" : "Novo bundle"}
                </h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-foreground/50">
                  <span
                    className={`inline-flex rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider ${RARITY_META[effRarity].chip}`}
                  >
                    {RARITY_META[effRarity].label}
                  </span>
                  {picked.length} itens · {priceN} ✦
                </p>
              </div>
              <button
                onClick={onClose}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-foreground/70 transition hover:bg-white/[0.1]"
              >
                <X className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>

            <div className="mt-3 flex gap-1 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                    tab === t.id
                      ? "bg-primary text-primary-foreground shadow-glow"
                      : "bg-white/[0.05] text-foreground/60 hover:bg-white/10"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            {tab === "info" && (
              <div className="space-y-3">
                <label className="block">
                  <span className={LBL}>Nome</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Coleção Nêmesis — Bundle Épico"
                    className={INPUT}
                  />
                </label>
                <label className="block">
                  <span className={LBL}>Descrição</span>
                  <textarea
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    rows={3}
                    placeholder="Descreva o pacote — o que torna esta coleção especial."
                    className={`${INPUT} resize-none`}
                  />
                </label>

                <div>
                  <span className={LBL}>Raridade (régua de bundles)</span>
                  <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                    {BUNDLE_TIERS.map((t) => {
                      const r = BUNDLE_RULES[t];
                      const on = rarity === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => chooseTier(t)}
                          className={`rounded-2xl border p-2.5 text-left transition ${
                            on ? RARITY_META[t].chip : "border-white/10 bg-white/[0.03] text-foreground/60 hover:border-white/20"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold uppercase tracking-wider">{r.label}</span>
                            <span className="font-mono text-[10.5px] opacity-80">
                              {r.count} itens · {r.min}–{r.max} ✦
                            </span>
                          </span>
                          <span className="mt-1 block text-[10.5px] leading-snug opacity-75">
                            {r.reqs.map((q) => q.label).join(" · ")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {!tier && (
                    <p className="mt-1.5 text-[11px] text-amber-300">
                      Escolha uma raridade da régua para liberar os itens e o salvar.
                    </p>
                  )}
                </div>
                {tier && <RulePanel check={check} tier={tier} onUpgrade={chooseTier} />}

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label className="block">
                    <span className={LBL}>Ícone</span>
                    <select value={icon} onChange={(e) => setIcon(e.target.value)} className={INPUT}>
                      {ICON_CHOICES.map((i) => (
                        <option key={i} value={i}>
                          {i}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className={LBL}>Cor</span>
                    <select value={accent} onChange={(e) => setAccent(e.target.value)} className={INPUT}>
                      {ACCENT_CHOICES.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className={LBL}>Ordem</span>
                    <input
                      type="number"
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value)}
                      className={INPUT}
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => setActive((v) => !v)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 text-left transition ${
                    active
                      ? "border-emerald-400/30 bg-emerald-500/10"
                      : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <span className="text-[12.5px] font-semibold">
                    {active ? "Ativo na loja" : "Oculto da loja"}
                  </span>
                  <span
                    className={`relative h-6 w-11 rounded-full transition ${active ? "bg-emerald-400" : "bg-white/15"}`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${active ? "left-[1.375rem]" : "left-0.5"}`}
                    />
                  </span>
                </button>

                <BundleExpiryField value={expiresAt} onChange={setExpiresAt} />
              </div>
            )}

            {tab === "visual" && (
              <SplashUploader
                bundleKey={initial?.id ?? (slug(name) || "novo")}
                value={splash}
                fallback={
                  initial
                    ? (getShopAssetOverride(initial.id)?.splash ??
                      getShopAssetOverride(initial.id)?.art ??
                      null)
                    : null
                }
                fallbackGradient={RARITY_META[effRarity].gradient}
                onChange={(url, uploaded) => {
                  setSplash(url);
                  if (uploaded) setUploadedNow((prev) => [...prev, uploaded]);
                }}
              />
            )}

            {tab === "items" && (
              <div className="space-y-2">
                {tier ? (
                  <RulePanel check={check} tier={tier} compact onUpgrade={chooseTier} />
                ) : (
                  <p className="rounded-xl border border-amber-400/30 bg-amber-500/[0.06] px-3 py-2 text-[11.5px] text-amber-200">
                    Escolha a raridade na aba Detalhes: ela define quais itens entram.
                  </p>
                )}
                <div className="flex items-center justify-between gap-2">
                  <p className={LBL}>No bundle ({picked.length})</p>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <button
                    onClick={() => setCreatorOpen(true)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/30"
                  >
                    <Sparkles className="h-3 w-3" strokeWidth={2.5} />
                    Novo cosmético
                  </button>
                  <button
                    onClick={() => setAdding((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-3 py-1.5 text-[11px] font-semibold text-primary transition hover:bg-primary/30"
                  >
                    <Plus className="h-3 w-3" strokeWidth={3} />
                    Adicionar item
                  </button>
                  </div>
                </div>

                {adding && (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-2.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-foreground/40" />
                      <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Buscar por nome, id ou tipo…"
                        className="w-full rounded-xl border border-white/10 bg-black/40 py-2 pl-8 pr-3 text-sm outline-none placeholder:text-foreground/40 focus:border-primary"
                      />
                    </div>
                    <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
                      {filtered.length === 0 ? (
                        <p className="py-5 text-center text-[11px] text-foreground/50">
                          Nenhum item disponível.
                        </p>
                      ) : (
                        [...filtered]
                          .sort((a, b) => Number(Boolean(candidateBlock(a))) - Number(Boolean(candidateBlock(b))))
                          .map((c) => {
                          const block = candidateBlock(c);
                          const hint = block ? null : candidateHint(c);
                          const sl = slotOfItem(c);
                          return (
                          <li key={c.id}>
                            <button
                              type="button"
                              onClick={() => !block && toggle(c.id)}
                              disabled={Boolean(block)}
                              title={block ?? undefined}
                              className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-left transition hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white/[0.02]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <KindBadge kind={c.kind} />
                                  {sl && <SlotBadge slot={sl} chroma={isChromaItem(c)} />}
                                  <p className="truncate text-[12.5px] font-semibold">{c.name}</p>
                                </div>
                                <p className="mt-0.5 text-[10.5px] text-foreground/50">
                                  {c.price} ✦{block ? ` · ${block}` : ""}
                                  {hint && (
                                    <span className={hint === "bônus" ? "text-sky-300/80" : "text-emerald-300/90"}> · {hint}</span>
                                  )}
                                </p>
                              </div>
                              {!block && <Plus className="h-4 w-4 shrink-0 text-primary" strokeWidth={3} />}
                            </button>
                          </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                )}

                {pickedItems.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-white/10 py-8 text-center text-[11.5px] text-foreground/40">
                    {rule ? `Nenhum item ainda — o ${rule.label} pede pelo menos ${rule.count}.` : "Nenhum item ainda."}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {pickedItems.map((it, idx) => {
                      const open = expanded === it.id;
                      const r = rarityOfItem(it);
                      const uses = Number(it.payload?.uses ?? 0) || 0;
                      const changed = Boolean(patches[it.id]);
                      const offender = check.offenders.has(it.id);
                      const itemSlot = slotOfItem(it);
                      return (
                        <li
                          key={it.id}
                          className={`overflow-hidden rounded-2xl border ${
                            offender
                              ? "border-red-500/50 bg-red-500/[0.06]"
                              : changed
                                ? "border-primary/40 bg-primary/[0.06]"
                                : "border-white/10 bg-white/[0.03]"
                          }`}
                          title={offender ? "Este item não cabe na régua: remova ou troque" : undefined}
                        >
                          <div className="flex items-center gap-2 p-2.5">
                            <div className="flex flex-col gap-0.5">
                              <button
                                onClick={() => move(it.id, -1)}
                                disabled={idx === 0}
                                className="grid h-5 w-5 place-items-center rounded bg-white/[0.06] text-foreground/60 disabled:opacity-25"
                              >
                                <ChevronUp className="h-3 w-3" strokeWidth={3} />
                              </button>
                              <button
                                onClick={() => move(it.id, 1)}
                                disabled={idx === pickedItems.length - 1}
                                className="grid h-5 w-5 place-items-center rounded bg-white/[0.06] text-foreground/60 disabled:opacity-25"
                              >
                                <ChevronDown className="h-3 w-3" strokeWidth={3} />
                              </button>
                            </div>

                            <button
                              onClick={() => setExpanded(open ? null : it.id)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <KindBadge kind={it.kind} />
                                {itemSlot && <SlotBadge slot={itemSlot} chroma={isChromaItem(it)} />}
                                {offender && (
                                  <span className="rounded-full bg-red-500/25 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-red-200">
                                    fora da régua
                                  </span>
                                )}
                                <span
                                  className={`inline-flex rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${RARITY_META[r].chip}`}
                                >
                                  {RARITY_META[r].label}
                                </span>
                                {changed && (
                                  <span className="rounded-full bg-primary/25 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">
                                    editado
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[12.5px] font-semibold">{it.name}</p>
                              <p className="text-[10.5px] text-foreground/50">
                                {it.price} ✦{it.kind === "powerup" && uses ? ` · ${uses} usos` : ""}
                              </p>
                            </button>

                            {it.payload?.dynamic === true && (
                              <button
                                onClick={() => setEditingCosmetic(candidateMap.get(it.id) ?? it)}
                                title="Editar arte, cores e efeito"
                                aria-label={`Editar cosmético ${it.name}`}
                                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/15 text-primary"
                              >
                                <Palette className="h-3.5 w-3.5" strokeWidth={2.5} />
                              </button>
                            )}
                            {it.payload?.dynamic === true && !it.payload?.chroma_of && (
                              <button
                                onClick={() => setChromaFor(candidateMap.get(it.id) ?? it)}
                                title="Cromas (variações de cor)"
                                aria-label={`Cromas de ${it.name}`}
                                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-sky-400/30 bg-sky-400/10 text-sky-200"
                              >
                                <Droplets className="h-3.5 w-3.5" strokeWidth={2.5} />
                              </button>
                            )}
                            <button
                              onClick={() => setExpanded(open ? null : it.id)}
                              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-foreground/70"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} />
                            </button>
                            <button
                              onClick={() => toggle(it.id)}
                              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-red-500/20 bg-red-500/10 text-red-200"
                            >
                              <Minus className="h-3.5 w-3.5" strokeWidth={3} />
                            </button>
                          </div>

                          {open && (
                            <div className="space-y-2.5 border-t border-white/10 bg-black/25 p-3">
                              <label className="block">
                                <span className={LBL}>Nome do item</span>
                                <input
                                  value={it.name}
                                  onChange={(e) => patchChild(it.id, { name: e.target.value })}
                                  className={INPUT}
                                />
                              </label>
                              <div className="grid grid-cols-2 gap-2">
                                <label className="block">
                                  <span className={LBL}>Preço ✦</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={it.price}
                                    onChange={(e) =>
                                      patchChild(it.id, { price: Number(e.target.value) || 0 })
                                    }
                                    className={INPUT}
                                  />
                                </label>
                                {it.kind === "powerup" && (
                                  <label className="block">
                                    <span className={LBL}>Quantidade (usos)</span>
                                    <input
                                      type="number"
                                      min={1}
                                      value={uses || 1}
                                      onChange={(e) =>
                                        patchChild(it.id, { uses: Number(e.target.value) || 1 })
                                      }
                                      className={INPUT}
                                    />
                                  </label>
                                )}
                              </div>
                              <div>
                                <span className={LBL}>Raridade do item</span>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => patchChild(it.id, { rarity: null })}
                                    className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition ${
                                      !it.payload?.rarity
                                        ? "border-primary/60 bg-primary/20 text-primary"
                                        : "border-white/10 bg-white/[0.03] text-foreground/60"
                                    }`}
                                  >
                                    Auto
                                  </button>
                                  {RARITY_ORDER.map((rr) => (
                                    <button
                                      key={rr}
                                      type="button"
                                      onClick={() => patchChild(it.id, { rarity: rr })}
                                      className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider transition ${
                                        it.payload?.rarity === rr
                                          ? RARITY_META[rr].chip
                                          : "border-white/10 bg-white/[0.03] text-foreground/50"
                                      }`}
                                    >
                                      {RARITY_META[rr].label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <p className="text-[10.5px] text-foreground/40">
                                id: <span className="font-mono">{it.id}</span>
                              </p>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {tab === "price" && (
              <div className="space-y-3">
                {rule && (
                  <div
                    className={`rounded-2xl border p-3 ${
                      priceN >= rule.min && priceN <= rule.max
                        ? "border-emerald-400/30 bg-emerald-500/[0.05]"
                        : "border-amber-400/40 bg-amber-500/[0.06]"
                    }`}
                  >
                    <p className="text-[12px] font-semibold">
                      Faixa {rule.label}: {rule.min}–{rule.max} ✦
                    </p>
                    {priceN > 0 && (priceN < rule.min || priceN > rule.max) ? (
                      <p className="mt-1 text-[11px] text-amber-200/80">
                        {priceN < rule.min ? "Abaixo da faixa" : "Acima da faixa"}: ao salvar eu pergunto se pode
                        {priceN < rule.min ? " dar esse desconto." : " ficar com esse preço."}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[rule.min, Math.round((rule.min + rule.max) / 2 / 10) * 10, rule.max].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setPrice(String(v))}
                          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                            priceN === v ? "bg-primary text-primary-foreground" : "bg-white/[0.06] text-foreground/70 hover:bg-white/[0.12]"
                          }`}
                        >
                          {v} ✦
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="block">
                  <span className={LBL}>Preço do bundle ✦</span>
                  <input
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className={`${INPUT} text-lg font-semibold tabular-nums`}
                  />
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {[20, 30, 40, 50, 60].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => applyDiscount(pct)}
                      disabled={totalValue === 0}
                      className="rounded-full bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-foreground/70 transition hover:bg-white/[0.12] disabled:opacity-40"
                    >
                      −{pct}%
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
                  <Row label="Valor separado" value={`${totalValue} ✦`} />
                  <Row label="Preço do bundle" value={`${priceN} ✦`} />
                  <Row
                    label="Desconto"
                    value={`${savings} ✦ (${savingsPct}%)`}
                    accent="text-emerald-200"
                  />
                  <Row
                    label="Raridade final"
                    value={RARITY_META[effRarity].label}
                  />
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
                  <p className={LBL}>Preço por item</p>
                  <ul className="mt-1.5 space-y-1">
                    {pickedItems.map((it) => (
                      <li
                        key={it.id}
                        className="flex items-center justify-between gap-2 text-[11.5px]"
                      >
                        <span className="truncate text-foreground/70">{it.name}</span>
                        <span className="shrink-0 tabular-nums text-foreground/50">{it.price} ✦</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t border-white/10 bg-black/30 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">
            {err && (
              <p className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11.5px] text-red-200">
                {err}
              </p>
            )}
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[11px] text-foreground/50">
                <span className={check.ok ? "text-emerald-300" : "text-amber-300"}>
                  {check.ok ? "✓ Dentro da régua" : check.onlyPrice ? "Preço especial (vai pedir confirmação)" : `${check.problems.length} pendência(s) da régua`}
                </span>
                {" · "}
                {picked.length} itens · {priceN} ✦
                {dirtyChildren > 0 ? ` · ${dirtyChildren} item(ns) editado(s)` : ""}
              </p>
              <button
                onClick={onClose}
                className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-semibold text-foreground/80 transition hover:bg-white/[0.08]"
              >
                Cancelar
              </button>
              <button
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.5} />
                ) : (
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                )}
                Salvar
              </button>
            </div>
          </div>
        </div>
      </div>
      {priceAsk && rule && (
        <div
          className="fixed inset-0 z-[200] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setPriceAsk(false)}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="bundle-price-ask-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-amber-400/30 bg-[#16131d] p-5 shadow-2xl"
          >
            <p id="bundle-price-ask-title" className="text-[16px] font-semibold text-foreground">
              {priceN < rule.min ? "Dar desconto neste bundle?" : "Preço acima da faixa?"}
            </p>
            <p className="mt-2 text-[13px] leading-snug text-foreground/70">
              A faixa padrão do {rule.label} é{" "}
              <span className="font-semibold text-foreground">
                {rule.min}–{rule.max} ✦
              </span>
              . Você definiu <span className="font-semibold text-amber-300">{priceN} ✦</span>
              {priceN < rule.min
                ? ` (${rule.min - priceN} ✦ abaixo do mínimo).`
                : ` (${priceN - rule.max} ✦ acima do máximo).`}
            </p>
            {totalValue > 0 && priceN < totalValue ? (
              <p className="mt-1.5 text-[12px] text-foreground/55">
                Os itens separados valem {totalValue} ✦ — o jogador economiza {savingsPct}%.
              </p>
            ) : null}
            <p className="mt-3 text-[13px] text-foreground/80">
              {priceN < rule.min ? "Posso salvar com esse desconto?" : "Posso salvar com esse preço?"}
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setPriceAsk(false);
                  void save(true);
                }}
                className="h-10 flex-1 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                {priceN < rule.min ? "Sim, dar desconto" : "Sim, salvar assim"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPriceAsk(false);
                  setTab("price");
                }}
                className="h-10 flex-1 rounded-full border border-white/10 bg-white/[0.03] px-4 text-sm font-semibold text-foreground/80 hover:bg-white/[0.08]"
              >
                Voltar e ajustar
              </button>
            </div>
          </div>
        </div>
      )}
      {creatorOpen && (
        <CosmeticCreatorModal
          onClose={() => setCreatorOpen(false)}
          onCreated={(item) => {
            setCreated((prev) => [item, ...prev]);
            setPicked((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
            setCreatorOpen(false);
          }}
        />
      )}
      {chromaFor && (
        <ChromaManagerModal base={chromaFor} onClose={() => setChromaFor(null)} />
      )}
      {editingCosmetic && (
        <CosmeticCreatorModal
          initial={editingCosmetic}
          onClose={() => setEditingCosmetic(null)}
          onCreated={(item) => {
            // Já salvo no banco: atualiza a lista e descarta o patch antigo do item.
            setEditedItems((prev) => ({ ...prev, [item.id]: item }));
            setCreated((prev) => prev.map((x) => (x.id === item.id ? item : x)));
            setPatches((prev) => {
              if (!prev[item.id]) return prev;
              const next = { ...prev };
              delete next[item.id];
              return next;
            });
            setEditingCosmetic(null);
          }}
        />
      )}
    </div>
  );
}

const LBL = "text-[11px] font-semibold uppercase tracking-wider text-foreground/60";
const INPUT =
  "mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none placeholder:text-foreground/40 focus:border-primary";

function Row({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="flex items-baseline justify-between py-0.5">
      <span className={`${LBL} ${accent ?? ""}`}>{label}</span>
      <span className={`text-sm font-semibold tabular-nums ${accent ?? ""}`}>{value}</span>
    </div>
  );
}


function KindBadge({ kind }: { kind: string }) {
  const styles =
    kind === "pack"
      ? "bg-fuchsia-500/20 text-fuchsia-200"
      : kind === "cosmetic"
        ? "bg-sky-500/20 text-sky-200"
        : kind === "powerup"
          ? "bg-amber-500/20 text-amber-200"
          : "bg-white/10 text-foreground/70";
  const Icon =
    kind === "pack" ? Package : kind === "cosmetic" ? Sparkles : Crown;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider ${styles}`}
    >
      <Icon className="h-2.5 w-2.5" strokeWidth={2.75} />
      {kind}
    </span>
  );
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 32) || "bundle";
}

/* -------------------- Splash Art (capa 16:9) -------------------- */

function SplashUploader({
  bundleKey,
  value,
  fallback,
  fallbackGradient,
  onChange,
}: {
  bundleKey: string;
  value: string | null;
  fallback: string | null;
  fallbackGradient: string;
  /** url = capa atual (null remove); uploaded = arquivo recém-enviado */
  onChange: (url: string | null, uploaded?: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputId = "bundle-splash-input";
  const shown = value ?? fallback;

  async function handleFile(file: File | undefined) {
    if (!file || uploading) return;
    setError(null);
    if (!isAcceptedImage(file)) {
      setError("Use uma imagem JPG, PNG ou WebP.");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadBundleSplash(bundleKey, file);
      onChange(url, url);
    } catch (e) {
      setError((e as Error).message || "Não foi possível enviar a imagem.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <p className={LBL}>Splash Art (capa 16:9)</p>
        <p className="mt-1 text-[11.5px] text-foreground/50">
          Aparece no topo do bundle na Loja e nos destaques. Ideal: 2400×1200. Imagens acima de 1 MB
          são reduzidas antes do envio.
        </p>
      </div>

      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`relative block aspect-video w-full cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed transition ${
          dragOver ? "border-primary bg-primary/10" : "border-white/15 hover:border-white/30"
        }`}
        style={shown ? undefined : { background: fallbackGradient }}
      >
        {shown ? (
          <img src={shown} alt="Prévia da capa" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-center ${
            shown ? "bg-black/0 opacity-0 transition hover:bg-black/50 hover:opacity-100" : "bg-black/35"
          } ${uploading ? "!bg-black/60 !opacity-100" : ""}`}
        >
          {uploading ? (
            <>
              <Loader2 className="h-7 w-7 animate-spin text-white" />
              <span className="text-[12px] font-semibold text-white">Enviando…</span>
            </>
          ) : (
            <>
              <Upload className="h-7 w-7 text-white" />
              <span className="px-4 text-[12px] font-semibold text-white">
                {shown ? "Trocar imagem" : "Arraste uma imagem ou toque para escolher"}
              </span>
            </>
          )}
        </div>
        {!value && shown ? (
          <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/80">
            Arte padrão
          </span>
        ) : null}
        {value ? (
          <span className="absolute left-2 top-2 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
            Personalizada
          </span>
        ) : null}
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={uploading}
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div className="flex gap-2">
        <label
          htmlFor={inputId}
          className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-[13px] font-semibold text-primary-foreground transition active:scale-[0.98] ${
            uploading ? "pointer-events-none opacity-60" : ""
          }`}
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
          {value ? "Trocar capa" : "Escolher imagem"}
        </label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            disabled={uploading}
            aria-label="Remover capa personalizada"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-foreground/70 transition hover:border-red-400/40 hover:text-red-300 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {error ? <p className="text-[12px] text-red-300">{error}</p> : null}
      <p className="text-[11px] text-foreground/45">
        {value
          ? "A capa é aplicada quando você salvar o bundle."
          : fallback
            ? "Sem capa personalizada: a Loja usa a arte padrão deste bundle."
            : "Sem capa: a Loja usa o gradiente da raridade."}
      </p>
    </div>
  );
}

/* -------------------- Lista: peças -------------------- */

type BundleInfo = { ids: string[]; value: number; discount: number; issues: string[] };

function PriceLine({ count, value, price, discount }: { count: number; value: number; price: number; discount: number }) {
  return (
    <>
      {count} {count === 1 ? "item" : "itens"}
      {value > 0 && <> · vale {value.toLocaleString("pt-BR")} ✦</>} ·{" "}
      <span className={price <= 0 ? "text-amber-300" : "text-foreground/80"}>
        {value > 0 ? "sai por " : ""}
        {price.toLocaleString("pt-BR")} ✦
      </span>
      {discount > 0 && <span className="text-emerald-300"> (−{discount}%)</span>}
    </>
  );
}

function ActiveSwitch({ on, disabled, onToggle }: { on: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      disabled={disabled}
      title={on ? "Ativo na loja — clique para esconder" : "Inativo — clique para ativar na loja"}
      className="flex shrink-0 items-center gap-1.5 disabled:opacity-50"
    >
      <span className={`hidden text-[10.5px] font-medium sm:inline ${on ? "text-emerald-300" : "text-foreground/45"}`}>
        {on ? "Na loja" : "Inativo"}
      </span>
      <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-emerald-500" : "bg-white/15"}`}>
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
        danger ? "text-red-300 hover:bg-red-500/10" : "text-foreground/80 hover:bg-white/[0.06]"
      }`}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
      {label}
    </button>
  );
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function scheduleText(slot: FeaturedSlotRow): { text: string; tone: "ok" | "wait" | "over" } | null {
  const now = Date.now();
  const start = slot.starts_at ? new Date(slot.starts_at).getTime() : null;
  const end = slot.ends_at ? new Date(slot.ends_at).getTime() : null;
  if (start && start > now) return { text: `Agendado: entra na vitrine ${formatDay(slot.starts_at!)}`, tone: "wait" };
  if (end && end <= now) return { text: `Prazo acabou em ${formatDay(slot.ends_at!)} — não aparece mais`, tone: "over" };
  if (end) return { text: `No ar · sai da vitrine ${formatDay(slot.ends_at!)}`, tone: "ok" };
  if (start) return { text: `No ar desde ${formatDay(slot.starts_at!)} · sem data para sair`, tone: "ok" };
  return { text: "No ar · sem data para sair", tone: "ok" };
}

function VitrineHero({
  bundle,
  slot,
  splash,
  info,
  owners,
  busy,
  onEditVitrine,
  onEditBundle,
  onPreview,
  onUnfeature,
  onToggleActive,
}: {
  bundle: ShopItem;
  slot: FeaturedSlotRow;
  splash: string | null;
  info: BundleInfo;
  owners: string | null;
  busy: boolean;
  onEditVitrine: () => void;
  onEditBundle: () => void;
  onPreview: () => void;
  onUnfeature: () => void;
  onToggleActive: () => void;
}) {
  const rarity = RARITY_META[(slot.rarity_override as Rarity | undefined) ?? rarityOfItem(bundle)];
  const schedule = scheduleText(slot);
  const toneClass =
    schedule?.tone === "wait" ? "text-sky-300" : schedule?.tone === "over" ? "text-red-300" : "text-emerald-300";
  return (
    <div className="mb-3 overflow-hidden rounded-2xl border border-amber-400/40 bg-amber-500/[0.04]">
      <div className="relative aspect-[2/1] max-h-56 w-full overflow-hidden sm:aspect-[3/1]" style={{ background: rarity.gradient }}>
        {splash ? (
          <img src={splash} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full w-full place-items-center text-white/60">
            <ImageIcon className="h-6 w-6" strokeWidth={2} />
          </span>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
        <div className="absolute inset-y-0 left-0 flex max-w-[65%] flex-col justify-end gap-1 p-4">
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
            <Star className="h-3 w-3" strokeWidth={2.75} />
            Na vitrine
          </span>
          <p className="text-lg font-bold leading-tight text-white drop-shadow sm:text-xl">{bundle.name}</p>
          {slot.tagline && <p className="line-clamp-1 text-xs text-white/80">{slot.tagline}</p>}
          <p className="text-[11px] text-white/70">
            <PriceLine count={info.ids.length} value={info.value} price={bundle.price} discount={info.discount} />
          </p>
        </div>
      </div>
      <div className="space-y-2 p-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
          {schedule && (
            <span className={`inline-flex items-center gap-1 ${toneClass}`}>
              <Calendar className="h-3 w-3" strokeWidth={2.5} />
              {schedule.text}
            </span>
          )}
          {owners && (
            <span className="inline-flex items-center gap-1 text-foreground/55">
              <Users className="h-3 w-3" strokeWidth={2.5} />
              {owners}
            </span>
          )}
          {!bundle.active && (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <AlertTriangle className="h-3 w-3" strokeWidth={2.5} />
              Está na vitrine, mas inativo na loja
            </span>
          )}
          {info.issues.map((issue) => (
            <span key={issue} className="inline-flex items-center gap-1 text-amber-300">
              <AlertTriangle className="h-3 w-3" strokeWidth={2.5} />
              {issue}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={onEditVitrine}
            className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/30"
          >
            <Star className="h-3 w-3" strokeWidth={2.75} />
            Editar vitrine
          </button>
          <button
            onClick={onEditBundle}
            className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-3 py-1.5 text-[11px] font-semibold text-primary transition hover:bg-primary/30"
          >
            <Pencil className="h-3 w-3" strokeWidth={2.5} />
            Editar bundle
          </button>
          <button
            onClick={onPreview}
            className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-foreground/70 transition hover:bg-white/10"
          >
            <ExternalLink className="h-3 w-3" strokeWidth={2.5} />
            Ver na loja
          </button>
          <button
            onClick={onUnfeature}
            disabled={busy}
            className="rounded-full px-3 py-1.5 text-[11px] font-medium text-foreground/50 transition hover:bg-white/[0.06] hover:text-foreground disabled:opacity-50"
          >
            Tirar do destaque
          </button>
          <span className="ml-auto">
            <ActiveSwitch on={bundle.active} disabled={busy} onToggle={onToggleActive} />
          </span>
        </div>
      </div>
    </div>
  );
}

function ConfirmDelete({
  bundle,
  itemCount,
  owners,
  featured,
  onCancel,
  onConfirm,
}: {
  bundle: ShopItem;
  itemCount: number;
  owners: string | null;
  featured: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-3xl border border-white/10 bg-[oklch(0.2_0.02_290)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-red-500/15 text-red-300">
          <Trash2 className="h-5 w-5" strokeWidth={2.25} />
        </div>
        <h4 className="text-sm font-semibold">Excluir “{bundle.name}”?</h4>
        <ul className="mt-2 space-y-1 text-xs text-foreground/65">
          <li>• O pacote some da loja. Os {itemCount} itens dentro dele não são apagados.</li>
          {owners && <li>• {owners[0].toUpperCase() + owners.slice(1)}.</li>}
          {featured && <li className="text-amber-300">• Ele está na vitrine: a vitrine fica vazia.</li>}
          <li>• Não dá para desfazer. Se for só esconder, use o interruptor “Na loja”.</li>
        </ul>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-4 py-2 text-xs font-medium text-foreground/70 transition hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-red-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-500/90"
          >
            Excluir bundle
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------- Régua de bundles -------------------- */

function SlotBadge({ slot, chroma }: { slot: string; chroma?: boolean }) {
  return (
    <span className="inline-flex rounded-full border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-foreground/70">
      {chroma ? "Cor · " : ""}
      {SLOT_LABELS[slot] ?? slot}
    </span>
  );
}

function RulePanel({
  check,
  tier,
  compact,
  onUpgrade,
}: {
  check: BundleCheck;
  tier: BundleTier;
  compact?: boolean;
  onUpgrade?: (t: BundleTier) => void;
}) {
  const rule = BUNDLE_RULES[tier];
  return (
    <div
      className={`rounded-2xl border p-3 ${
        check.ok ? "border-emerald-400/30 bg-emerald-500/[0.05]" : "border-amber-400/30 bg-amber-500/[0.05]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold">
          Régua {rule.label} · mín. {rule.count} itens · {rule.min}–{rule.max} ✦
        </p>
        <span className={`text-[11px] font-semibold ${check.ok ? "text-emerald-300" : "text-amber-300"}`}>
          {check.ok ? "✓ OK" : `${check.problems.length} pendência(s)`}
        </span>
      </div>
      {!compact && <p className="mt-0.5 text-[11px] text-foreground/55">{rule.concept}</p>}
      <ul className={`mt-2 grid gap-1 ${compact ? "sm:grid-cols-2" : ""}`}>
        {check.checks.map((c) => (
          <li key={c.label} className="flex items-start gap-1.5 text-[11px]">
            <span className={c.bonus ? "text-sky-300" : c.ok ? "text-emerald-300" : "text-red-300"}>
              {c.bonus ? "+" : c.ok ? "✓" : "✕"}
            </span>
            <span className="min-w-0">
              <span className={c.bonus ? "text-sky-200" : c.ok ? "text-foreground/80" : "text-foreground"}>{c.label}</span>
              {c.detail && <span className="text-foreground/45"> · {c.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
      {check.chromas > 0 && (
        <p className="mt-1.5 text-[10.5px] text-foreground/45">Variações de cor acompanham o item base e não contam.</p>
      )}
      {check.upgrade && (
        <div
          className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-[11px] ${
            check.upgrade.ready ? "border-amber-300/40 bg-amber-400/[0.08]" : "border-white/10 bg-white/[0.03]"
          }`}
        >
          <span className="min-w-0 text-foreground/80">
            {check.upgrade.ready ? (
              <>
                ⬆ Esse bundle já tem conteúdo de <b>{BUNDLE_RULES[check.upgrade.tier].label}</b>.
              </>
            ) : (
              <>
                Com esse tamanho, ele já chega perto de <b>{BUNDLE_RULES[check.upgrade.tier].label}</b> · falta{" "}
                {check.upgrade.missing.join(", ").toLowerCase()}.
              </>
            )}
          </span>
          {check.upgrade.ready && onUpgrade && (
            <button
              type="button"
              onClick={() => onUpgrade(check.upgrade!.tier)}
              className="shrink-0 rounded-full bg-amber-300 px-2.5 py-1 text-[11px] font-semibold text-black transition hover:bg-amber-200"
            >
              Subir para {BUNDLE_RULES[check.upgrade.tier].label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Lista do Admin: quanto tempo o bundle ainda fica na loja. */
function ExpiryTag({ payload }: { payload: unknown }) {
  const end = bundleExpiresAt(payload);
  const left = end === null ? null : end - Date.now();
  return (
    <span
      className={`mt-1 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
        left === null
          ? "bg-white/[0.05] text-foreground/45"
          : left <= 0
            ? "bg-rose-500/15 text-rose-200"
            : "bg-amber-400/15 text-amber-100"
      }`}
    >
      <Hourglass className="h-2.5 w-2.5" strokeWidth={2.5} />
      {left === null ? "Sem prazo" : left <= 0 ? "Saiu da loja" : `Sai em ${formatCountdown(left)}`}
    </span>
  );
}
