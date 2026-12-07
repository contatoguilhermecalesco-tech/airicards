// Navegação da loja: barra fixa (abas + busca + lista de desejos + filtros)
// e a folha de filtros (de baixo para cima no celular, painel no desktop).
import { useEffect, type ComponentType } from "react";
import { Heart, LayoutGrid, List, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { ArlysIcon } from "@/components/StatChip";
import { RARITY_META, type Rarity } from "@/components/shop/shop-visuals";

export type ToolbarCategory<C extends string> = {
  id: C;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  count: number;
};

export function ShopToolbar<C extends string>({
  categories,
  category,
  onCategory,
  q,
  onQ,
  wishOnly,
  onWishOnly,
  wishCount,
  activeFilters,
  onOpenFilters,
}: {
  categories: ToolbarCategory<C>[];
  category: C;
  onCategory: (c: C) => void;
  q: string;
  onQ: (q: string) => void;
  wishOnly: boolean;
  onWishOnly: (v: boolean) => void;
  wishCount: number;
  activeFilters: number;
  onOpenFilters: () => void;
}) {
  return (
    <div className="sticky top-0 z-30 -mx-[clamp(0.75rem,4vw,1.5rem)] mb-4 border-b border-shop-gold/15 bg-[oklch(0.13_0.015_285/0.88)] px-[clamp(0.75rem,4vw,1.5rem)] pb-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-xl sm:top-[84px] sm:rounded-b-2xl sm:pt-2.5">
      {/* Abas */}
      <nav
        aria-label="Categorias da loja"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {categories.map((c) => {
          const active = c.id === category;
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onCategory(c.id)}
              aria-pressed={active}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition active:scale-[0.97] ${
                active
                  ? "border-shop-gold/70 bg-shop-gold/15 text-shop-parchment"
                  : "border-white/[0.08] bg-white/[0.03] text-shop-parchment/60 hover:text-shop-parchment"
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
              {c.label}
              {c.count > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                    active ? "bg-shop-gold/25 text-shop-parchment" : "bg-white/[0.06] text-shop-parchment/55"
                  }`}
                >
                  {c.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Busca + atalhos */}
      <div className="flex items-center gap-2">
        <label className="relative flex min-w-0 flex-1 items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" strokeWidth={2.25} />
          <input
            value={q}
            onChange={(e) => onQ(e.target.value)}
            type="search"
            enterKeyHint="search"
            placeholder="Buscar itens…"
            aria-label="Buscar na loja"
            className="h-10 w-full rounded-full border border-white/10 bg-white/[0.05] pl-9 pr-9 text-[14px] outline-none transition placeholder:text-muted-foreground/70 focus:border-shop-gold/50 focus:bg-white/[0.07]"
          />
          {q && (
            <button
              type="button"
              onClick={() => onQ("")}
              aria-label="Limpar busca"
              className="absolute right-1 grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={() => onWishOnly(!wishOnly)}
          aria-pressed={wishOnly}
          aria-label="Lista de desejos"
          title="Lista de desejos"
          className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full border transition ${
            wishOnly
              ? "border-rose-400/50 bg-rose-500/20 text-rose-200"
              : "border-white/10 bg-white/[0.05] text-muted-foreground hover:text-foreground"
          }`}
        >
          <Heart className="h-[18px] w-[18px]" strokeWidth={2.5} fill={wishOnly ? "currentColor" : "none"} />
          {wishCount > 0 && (
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-400 px-1 text-[9px] font-bold text-black tabular-nums">
              {wishCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenFilters}
          aria-label="Filtros e ordem"
          className={`relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition ${
            activeFilters > 0
              ? "border-shop-gold/60 bg-shop-gold/15 text-shop-parchment"
              : "border-white/10 bg-white/[0.05] text-foreground/85 hover:bg-white/[0.08]"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={2.5} />
          <span className="hidden min-[380px]:inline">Filtros</span>
          {activeFilters > 0 && (
            <span className="grid h-4 min-w-4 place-items-center rounded-full bg-shop-gold px-1 text-[9px] font-bold text-black tabular-nums">
              {activeFilters}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ Folha de filtros ------------------------------ */

const RARITIES: Rarity[] = ["common", "rare", "epic", "legendary", "mythic"];

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition active:scale-[0.97] ${
        active
          ? "border-shop-gold/70 bg-shop-gold/15 text-shop-parchment"
          : "border-white/10 bg-white/[0.04] text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export function ShopFilterSheet<S extends string, V extends string>({
  open,
  onClose,
  sorts,
  sort,
  onSort,
  rarity,
  onRarity,
  showRarity,
  view,
  onView,
  affordableOnly,
  onAffordableOnly,
  resultCount,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  sorts: { id: S; label: string }[];
  sort: S;
  onSort: (s: S) => void;
  rarity: Rarity | "all";
  onRarity: (r: Rarity | "all") => void;
  showRarity: boolean;
  view: V;
  onView: (v: V) => void;
  affordableOnly: boolean;
  onAffordableOnly: (v: boolean) => void;
  resultCount: number;
  onClear: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  const views = [
    { id: "grid", label: "Grade", icon: LayoutGrid },
    { id: "vitrine", label: "Cards grandes", icon: Sparkles },
    { id: "list", label: "Lista", icon: List },
  ] as { id: V; label: string; icon: typeof List }[];

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Filtros da loja"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[oklch(0.15_0.02_285)] shadow-2xl motion-safe:animate-[sheetUp_220ms_cubic-bezier(.2,.9,.3,1)] sm:max-w-lg sm:rounded-3xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20 sm:hidden" aria-hidden />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-[16px] font-bold text-foreground">Filtros</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-4">
          <section className="mb-5">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Ordenar por</h3>
            <div className="flex flex-wrap gap-2">
              {sorts.map((s) => (
                <Chip key={s.id} active={s.id === sort} onClick={() => onSort(s.id)}>
                  {s.label}
                </Chip>
              ))}
            </div>
          </section>

          {showRarity && (
            <section className="mb-5">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Raridade</h3>
              <div className="flex flex-wrap gap-2">
                <Chip active={rarity === "all"} onClick={() => onRarity("all")}>
                  Todas
                </Chip>
                {RARITIES.map((r) => (
                  <Chip key={r} active={rarity === r} onClick={() => onRarity(r)}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: RARITY_META[r].ring }} aria-hidden />
                    {RARITY_META[r].label}
                  </Chip>
                ))}
              </div>
            </section>
          )}

          <section className="mb-5">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Saldo</h3>
            <Chip active={affordableOnly} onClick={() => onAffordableOnly(!affordableOnly)}>
              <ArlysIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
              Só o que posso comprar
            </Chip>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Exibição</h3>
            <div className="grid grid-cols-3 gap-2">
              {views.map((v) => {
                const Icon = v.icon;
                const active = v.id === view;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onView(v.id)}
                    aria-pressed={active}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border text-[12px] font-semibold transition ${
                      active
                        ? "border-shop-gold/70 bg-shop-gold/15 text-shop-parchment"
                        : "border-white/10 bg-white/[0.04] text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.25} />
                    {v.label}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="flex items-center gap-2 border-t border-white/[0.07] bg-black/30 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClear}
            className="min-h-11 rounded-full border border-white/10 bg-white/[0.04] px-4 text-[13px] font-semibold text-foreground/85 hover:bg-white/[0.08]"
          >
            Limpar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="shop-gold-btn min-h-11 flex-1 rounded-full px-4 text-[14px] font-bold"
          >
            Ver {resultCount} {resultCount === 1 ? "item" : "itens"}
          </button>
        </div>
      </div>
    </div>
  );
}
