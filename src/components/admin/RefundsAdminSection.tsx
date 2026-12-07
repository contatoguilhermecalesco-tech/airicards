import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Check,
  Clock,
  Copy,
  Flame,
  Layers,
  Lightbulb,
  Loader2,
  PackageX,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Undo2,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES } from "@/lib/profile";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ArlysIcon } from "@/components/StatChip";
import { getEquippedArt } from "@/lib/shop-asset-overrides";
import {
  adminListPurchasesFn,
  adminRefundPurchaseFn,
  type AdminPurchaseRow,
} from "@/lib/admin-refunds.functions";
import { loadWallet, currentProfileForWallet } from "@/lib/wallet-store";

// ───────────────────────── tipos e helpers ─────────────────────────

const KIND_LABEL: Record<string, string> = {
  cosmetic: "Cosmético",
  powerup: "Power-up",
  bundle: "Bundle",
  pack: "Pack",
  deck: "Deck",
};

const KIND_ICON: Record<string, typeof Sparkles> = {
  cosmetic: Sparkles,
  powerup: Zap,
  bundle: Boxes,
  pack: Layers,
  deck: Layers,
};

type CatalogItem = {
  id: string;
  kind: string;
  name: string;
  price: number;
  payload: Record<string, unknown>;
};

type WalletSnap = {
  crystals: number;
  cosmetics: Set<string>;
  powerups: Record<string, number>;
};

type Delivered = {
  id: string;
  name: string;
  kind: string;
  /** chave no inventário: "slot:key" para cosméticos, efeito para power-ups */
  key: string | null;
  owned: boolean | null;
  art?: string;
};

type FlagId = "dup" | "gone" | "partial" | "recent" | "high" | "deck";

type Flag = { id: FlagId; label: string; tone: "rose" | "amber" | "sky" | "violet" | "zinc" };

type Mode = "remove" | "arlys" | "partial";

type Analysis = {
  row: AdminPurchaseRow;
  items: Delivered[];
  flags: Flag[];
  /** ação recomendada */
  mode: Mode;
  /** frase curta explicando a recomendação */
  hint: string | null;
  score: number;
};

const HIGH_VALUE = 500;
const DAY = 24 * 60 * 60 * 1000;

const TONE: Record<Flag["tone"], string> = {
  rose: "border-rose-400/30 bg-rose-500/10 text-rose-200",
  amber: "border-amber-400/30 bg-amber-500/10 text-amber-200",
  sky: "border-sky-400/30 bg-sky-500/10 text-sky-200",
  violet: "border-violet-400/30 bg-violet-500/10 text-violet-200",
  zinc: "border-white/10 bg-white/[0.05] text-foreground/60",
};

const FLAG_ICON: Record<FlagId, typeof Sparkles> = {
  dup: Copy,
  gone: PackageX,
  partial: AlertTriangle,
  recent: Clock,
  high: Flame,
  deck: Layers,
};

function profileOf(id: string) {
  return PROFILES.find((p) => p.id === id);
}
function nameFor(id: string) {
  return profileOf(id)?.name ?? id.slice(0, 6);
}

/** "cosmetic.table.mesa_monarca" → "Mesa monarca" (itens que saíram do catálogo) */
function prettyId(id: string) {
  const last = id.split(/[.:]/).pop() ?? id;
  const t = last.replace(/[_-]+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : id;
}

function cosmeticKey(payload: Record<string, unknown>, id: string) {
  return `${String(payload.slot ?? "cosmetic")}:${String(payload.key ?? id)}`;
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / DAY);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Ontem";
  if (diff < 7) return d.toLocaleDateString("pt-BR", { weekday: "long" });
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function relative(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.round(h / 24)} d`;
}

function analyze(
  rows: AdminPurchaseRow[],
  catalog: Map<string, CatalogItem>,
  wallets: Map<string, WalletSnap>,
): Analysis[] {
  // Compras repetidas: mesmo comprador + mesmo item. A mais antiga é a "legítima".
  const seen = new Map<string, number>();
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const dupIds = new Set<string>();
  for (const r of sorted) {
    if (!r.item_id || r.item_kind === "pack" || r.item_kind === "powerup") continue;
    const k = `${r.buyer_profile_id}|${r.item_id}`;
    const n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    if (n > 1) dupIds.add(r.id);
  }

  return rows.map((row) => {
    const w = wallets.get(row.buyer_profile_id);
    const deliver = (
      c: CatalogItem | undefined,
      id: string,
      payload: Record<string, unknown>,
      kind: string,
      name: string,
    ): Delivered => {
      const p = c?.payload ?? payload;
      if (kind === "cosmetic") {
        const key = cosmeticKey(p, id);
        return { id, name, kind, key, owned: w ? w.cosmetics.has(key) : null, art: getEquippedArt(key) };
      }
      if (kind === "powerup") {
        const key = String(p.effect ?? id);
        return { id, name, kind, key, owned: w ? (w.powerups[key] ?? 0) > 0 : null };
      }
      return { id, name, kind, key: null, owned: null };
    };

    let items: Delivered[] = [];
    if (row.item_kind === "bundle") {
      const ids = Array.isArray((row.payload as { items?: unknown }).items)
        ? (row.payload as { items: unknown[] }).items.map(String)
        : [];
      items = ids.map((id) => {
        const c = catalog.get(id);
        return deliver(c, id, c?.payload ?? {}, c?.kind ?? "cosmetic", c?.name ?? prettyId(id));
      });
    } else if (row.item_id) {
      items = [
        deliver(
          catalog.get(row.item_id),
          row.item_id,
          (row.payload ?? {}) as Record<string, unknown>,
          row.item_kind,
          row.item_name ?? row.item_id,
        ),
      ];
    }

    const trackable = items.filter((i) => i.owned !== null);
    const ownedCount = trackable.filter((i) => i.owned).length;
    const flags: Flag[] = [];
    let score = 0;
    let mode: Mode = "remove";
    let hint: string | null = null;

    if (dupIds.has(row.id)) {
      flags.push({ id: "dup", label: "Compra repetida", tone: "rose" });
      score += 50;
      mode = "arlys";
      hint = "Já tinha comprado este item antes — devolva só os Arlys para não tirar o original.";
    }
    if (trackable.length > 0 && ownedCount === 0) {
      flags.push({ id: "gone", label: "Fora do inventário", tone: "amber" });
      score += 30;
      mode = "arlys";
      hint ??= "O item já não está no inventário — nada a remover, só devolver os Arlys.";
    } else if (trackable.length > 1 && ownedCount < trackable.length) {
      flags.push({ id: "partial", label: `${ownedCount}/${trackable.length} no inventário`, tone: "amber" });
      score += 15;
      hint ??= `Só ${ownedCount} de ${trackable.length} itens ainda estão com o jogador; os outros serão ignorados.`;
    }
    if (Date.now() - new Date(row.created_at).getTime() < DAY) {
      flags.push({ id: "recent", label: relative(row.created_at), tone: "sky" });
      score += 10;
    }
    if (row.price_paid >= HIGH_VALUE) {
      flags.push({ id: "high", label: "Valor alto", tone: "violet" });
      score += 8;
    }
    if (row.item_kind === "deck" || row.item_kind === "pack") {
      flags.push({ id: "deck", label: "Sem item para remover", tone: "zinc" });
      mode = "arlys";
    }
    if (!hint && score >= 10) hint = "Compra recente — se foi engano, o reembolso completo desfaz tudo.";

    return { row, items, flags, mode, hint, score };
  });
}

// ───────────────────────── componente ─────────────────────────

type KindFilter = "all" | "cosmetic" | "bundle" | "powerup" | "other";
type Period = "all" | "24h" | "7d" | "30d";

export function RefundsAdminSection() {
  const [rows, setRows] = useState<AdminPurchaseRow[] | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [catalog, setCatalog] = useState<Map<string, CatalogItem>>(new Map());
  const [wallets, setWallets] = useState<Map<string, WalletSnap>>(new Map());
  const [loading, setLoading] = useState(false);

  const [profile, setProfile] = useState<string>("all");
  const [kind, setKind] = useState<KindFilter>("all");
  const [period, setPeriod] = useState<Period>("all");
  const [q, setQ] = useState("");
  const [onlySuggested, setOnlySuggested] = useState(false);

  const [open, setOpen] = useState<Analysis | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadErr(false);
    const [purchases, items, ws] = await Promise.all([
      adminListPurchasesFn().then(
        (r) => r,
        () => null,
      ),
      supabase.from("shop_items").select("id, kind, name, price, payload"),
      supabase.from("wallets").select("profile_id, crystals, inventory"),
    ]);
    if (purchases === null) setLoadErr(true);
    setRows(purchases ?? []);
    setCatalog(
      new Map(
        ((items.data ?? []) as unknown as CatalogItem[]).map((i) => [i.id, { ...i, payload: i.payload ?? {} }]),
      ),
    );
    const wm = new Map<string, WalletSnap>();
    for (const w of (ws.data ?? []) as unknown as Array<{
      profile_id: string;
      crystals: number | null;
      inventory: { cosmetics?: string[]; powerups?: Record<string, number> } | null;
    }>) {
      wm.set(w.profile_id, {
        crystals: w.crystals ?? 0,
        cosmetics: new Set(w.inventory?.cosmetics ?? []),
        powerups: w.inventory?.powerups ?? {},
      });
    }
    setWallets(wm);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const analyzed = useMemo(() => analyze(rows ?? [], catalog, wallets), [rows, catalog, wallets]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const maxAge =
      period === "24h" ? DAY : period === "7d" ? 7 * DAY : period === "30d" ? 30 * DAY : Infinity;
    const needle = q.trim().toLowerCase();
    return analyzed.filter((a) => {
      const r = a.row;
      if (profile !== "all" && r.buyer_profile_id !== profile) return false;
      if (kind !== "all") {
        const k = r.item_kind;
        if (kind === "other" ? ["cosmetic", "bundle", "powerup"].includes(k) : k !== kind) return false;
      }
      if (now - new Date(r.created_at).getTime() > maxAge) return false;
      if (onlySuggested && a.score < 15) return false;
      if (needle) {
        const hay =
          `${r.item_name ?? ""} ${nameFor(r.buyer_profile_id)} ${a.items.map((i) => i.name).join(" ")}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [analyzed, profile, kind, period, q, onlySuggested]);

  const suggestions = useMemo(
    () =>
      analyzed
        .filter((a) => a.score >= 15)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3),
    [analyzed],
  );

  const stats = useMemo(() => {
    const total = filtered.reduce((s, a) => s + a.row.price_paid, 0);
    const week = filtered.filter((a) => Date.now() - new Date(a.row.created_at).getTime() < 7 * DAY).length;
    const flagged = filtered.filter((a) => a.score >= 15).length;
    const buyers = new Set(filtered.map((a) => a.row.buyer_profile_id)).size;
    return { total, count: filtered.length, week, flagged, buyers };
  }, [filtered]);

  const groups = useMemo(() => {
    const out: Array<{ label: string; total: number; items: Analysis[] }> = [];
    for (const a of filtered) {
      const label = dayLabel(a.row.created_at);
      const last = out[out.length - 1];
      if (last && last.label === label) {
        last.items.push(a);
        last.total += a.row.price_paid;
      } else out.push({ label, total: a.row.price_paid, items: [a] });
    }
    return out;
  }, [filtered]);

  const perProfileCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of analyzed) m.set(a.row.buyer_profile_id, (m.get(a.row.buyer_profile_id) ?? 0) + 1);
    return m;
  }, [analyzed]);

  const anyFilter = profile !== "all" || kind !== "all" || period !== "all" || q !== "" || onlySuggested;

  return (
    <section className="ios-card overflow-hidden rounded-3xl">
      {/* Cabeçalho */}
      <div className="relative border-b border-white/[0.06] bg-gradient-to-br from-rose-500/[0.12] via-fuchsia-500/[0.05] to-transparent p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/30">
              <Undo2 className="h-5 w-5" strokeWidth={2.25} />
            </span>
            <div>
              <h2 className="text-base font-semibold">Reembolsos</h2>
              <p className="text-xs text-foreground/55">Compras da loja com sugestões do que devolver</p>
            </div>
          </div>
          <button
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-foreground/80 transition hover:bg-white/[0.1] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} strokeWidth={2.5} />
            Atualizar
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Compras"
            value={stats.count}
            sub={`${stats.buyers} jogador${stats.buyers === 1 ? "" : "es"}`}
          />
          <Stat
            label="Arlys gastos"
            value={
              <span className="inline-flex items-center gap-1 text-violet-200">
                <ArlysIcon className="h-4 w-4" strokeWidth={2.5} />
                {stats.total.toLocaleString("pt-BR")}
              </span>
            }
          />
          <Stat label="Últimos 7 dias" value={stats.week} sub="compras" />
          <Stat
            label="Para revisar"
            value={<span className={stats.flagged ? "text-amber-200" : ""}>{stats.flagged}</span>}
            sub={stats.flagged ? "com alerta" : "tudo limpo"}
          />
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {loadErr && (
          <p className="flex items-center gap-2 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2.25} />
            Não foi possível carregar as compras agora (só funciona na versão publicada).
          </p>
        )}

        {/* Sugestões */}
        {suggestions.length > 0 && (
          <div className="rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-500/[0.09] to-transparent p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-200/90">
              <Lightbulb className="h-3.5 w-3.5" strokeWidth={2.5} />
              Sugestões de reembolso
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {suggestions.map((a) => (
                <button
                  key={a.row.id}
                  onClick={() => setOpen(a)}
                  className="group flex min-w-0 flex-col gap-1.5 rounded-xl border border-white/[0.07] bg-black/20 p-2.5 text-left transition hover:border-amber-300/30 hover:bg-black/30"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Thumb a={a} size={28} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{a.row.item_name ?? "Compra"}</p>
                      <p className="truncate text-[10px] text-foreground/50">
                        {nameFor(a.row.buyer_profile_id)} · {a.row.price_paid} ✦
                      </p>
                    </div>
                  </div>
                  <p className="line-clamp-2 text-[11px] leading-snug text-foreground/65">{a.hint}</p>
                  <span className="mt-auto inline-flex items-center gap-1 text-[11px] font-medium text-amber-200 transition-all group-hover:gap-1.5">
                    Revisar <ArrowRight className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filtros */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar item ou jogador…"
              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] py-2 pl-9 pr-9 text-sm outline-none transition placeholder:text-foreground/35 focus:border-white/25"
            />
            {q && (
              <button
                onClick={() => setQ("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-foreground/50 hover:text-foreground"
                aria-label="Limpar busca"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            <Chip active={profile === "all"} onClick={() => setProfile("all")}>
              Todos
            </Chip>
            {PROFILES.map((p) => (
              <Chip key={p.id} active={profile === p.id} onClick={() => setProfile(p.id)}>
                <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={16} />
                {p.name}
                {perProfileCount.get(p.id) ? (
                  <span className="tabular-nums text-foreground/40">{perProfileCount.get(p.id)}</span>
                ) : null}
              </Chip>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Segmented
              value={kind}
              onChange={setKind}
              options={[
                ["all", "Tudo"],
                ["cosmetic", "Cosméticos"],
                ["bundle", "Bundles"],
                ["powerup", "Power-ups"],
                ["other", "Outros"],
              ]}
            />
            <Segmented
              value={period}
              onChange={setPeriod}
              options={[
                ["all", "Sempre"],
                ["24h", "24h"],
                ["7d", "7 dias"],
                ["30d", "30 dias"],
              ]}
            />
            <button
              onClick={() => setOnlySuggested((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                onlySuggested
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-100"
                  : "border-white/10 text-foreground/60 hover:bg-white/[0.06]"
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" strokeWidth={2.5} />
              Só com alerta
            </button>
            {anyFilter && (
              <button
                onClick={() => {
                  setProfile("all");
                  setKind("all");
                  setPeriod("all");
                  setQ("");
                  setOnlySuggested(false);
                }}
                className="ml-auto text-xs text-foreground/50 underline-offset-2 hover:text-foreground hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        {/* Lista */}
        {rows === null ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/[0.04]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-white/10 py-10 text-center">
            <ShoppingBag className="h-6 w-6 text-foreground/30" strokeWidth={2} />
            <p className="text-sm font-medium text-foreground/70">
              {anyFilter ? "Nada com esses filtros" : "Nenhuma compra registrada"}
            </p>
            <p className="text-xs text-foreground/45">
              {anyFilter ? "Tente afrouxar a busca ou o período." : "As compras da loja aparecem aqui."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.label}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/45">{g.label}</p>
                  <p className="inline-flex items-center gap-1 text-[11px] tabular-nums text-foreground/40">
                    {g.items.length} · <ArlysIcon className="h-3 w-3" strokeWidth={2.5} />
                    {g.total.toLocaleString("pt-BR")}
                  </p>
                </div>
                <ul className="space-y-1.5">
                  {g.items.map((a) => (
                    <PurchaseRow key={a.row.id} a={a} onOpen={() => setOpen(a)} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {open && (
        <RefundDialog
          a={open}
          wallet={wallets.get(open.row.buyer_profile_id)}
          onClose={() => setOpen(null)}
          onDone={async () => {
            setOpen(null);
            await load();
          }}
        />
      )}
    </section>
  );
}

// ───────────────────────── peças ─────────────────────────

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-black/20 px-3 py-2.5">
      <p className="text-[10px] font-medium uppercase tracking-wider text-foreground/45">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums leading-tight">{value}</p>
      {sub && <p className="text-[10px] text-foreground/40">{sub}</p>}
    </div>
  );
}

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
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
        active
          ? "bg-white/15 text-foreground ring-1 ring-white/20"
          : "border border-white/10 text-foreground/60 hover:bg-white/[0.06]"
      }`}
    >
      {children}
    </button>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<[T, string]>;
}) {
  return (
    <div className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-0.5">
      {options.map(([v, label]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
            value === v ? "bg-white/15 text-foreground" : "text-foreground/55 hover:text-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Thumb({ a, size = 40 }: { a: Analysis; size?: number }) {
  const art = a.items.find((i) => i.art)?.art;
  const Icon = KIND_ICON[a.row.item_kind] ?? ShoppingBag;
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.02]"
      style={{ width: size, height: size }}
    >
      {art ? (
        <img src={art} alt="" className="h-full w-full object-contain p-0.5" loading="lazy" />
      ) : (
        <Icon className="text-foreground/55" style={{ width: size * 0.45, height: size * 0.45 }} strokeWidth={2} />
      )}
      {a.row.item_kind === "bundle" && a.items.length > 1 && (
        <span className="absolute bottom-0 right-0 rounded-tl-md bg-black/70 px-1 text-[9px] font-semibold tabular-nums text-white">
          {a.items.length}
        </span>
      )}
    </span>
  );
}

function FlagPill({ f }: { f: Flag }) {
  const Icon = FLAG_ICON[f.id];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${TONE[f.tone]}`}
    >
      <Icon className="h-2.5 w-2.5" strokeWidth={2.5} />
      {f.label}
    </span>
  );
}

function PurchaseRow({ a, onOpen }: { a: Analysis; onOpen: () => void }) {
  const r = a.row;
  const p = profileOf(r.buyer_profile_id);
  const flagged = a.score >= 15;
  return (
    <li
      className={`rounded-2xl border p-2.5 transition sm:p-3 ${
        flagged
          ? "border-amber-400/20 bg-amber-500/[0.04] hover:bg-amber-500/[0.07]"
          : "border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.05]"
      }`}
    >
      <div className="flex items-center gap-3">
        <Thumb a={a} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-sm font-medium">{r.item_name ?? (r.deck_id ? "Deck publicado" : "Item")}</p>
            <span className="hidden shrink-0 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-foreground/50 sm:inline">
              {KIND_LABEL[r.item_kind] ?? r.item_kind}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-foreground/55">
            <span className="inline-flex items-center gap-1">
              {p && <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={14} />}
              {nameFor(r.buyer_profile_id)}
            </span>
            <span className="text-foreground/30">·</span>
            <span className="tabular-nums">{timeLabel(r.created_at)}</span>
            {a.flags.map((f) => (
              <FlagPill key={f.id} f={f} />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-violet-200">
            <ArlysIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
            {r.price_paid}
          </span>
          <button
            onClick={onOpen}
            className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/20"
          >
            <Undo2 className="h-3 w-3" strokeWidth={2.5} />
            Reembolsar
          </button>
        </div>
      </div>
    </li>
  );
}

function RefundDialog({
  a,
  wallet,
  onClose,
  onDone,
}: {
  a: Analysis;
  wallet: WalletSnap | undefined;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const r = a.row;
  const canRemove = a.items.some((i) => i.owned !== false && i.key);
  const [mode, setMode] = useState<Mode>(canRemove ? a.mode : "arlys");
  const [partial, setPartial] = useState<string>(String(Math.round(r.price_paid / 2)));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Fecha só este diálogo, não o painel do admin por trás.
      e.stopPropagation();
      e.preventDefault();
      if (!busy) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [busy, onClose]);

  const partialN = Math.max(0, Math.min(r.price_paid, Math.floor(Number(partial) || 0)));
  const amount = mode === "partial" ? partialN : r.price_paid;
  const removeItems = mode === "remove";
  const before = wallet?.crystals;
  const after = before !== undefined ? before + amount : undefined;
  const toRemove = a.items.filter((i) => i.key && i.owned !== false);
  const p = profileOf(r.buyer_profile_id);
  const valid = mode !== "partial" || partialN > 0;

  async function submit() {
    if (!valid) return;
    setBusy(true);
    try {
      const res = await adminRefundPurchaseFn({
        data: {
          purchaseId: r.id,
          refundArlys: true,
          removeItems,
          ...(mode === "partial" ? { amount: partialN } : {}),
        },
      });
      const cur = currentProfileForWallet();
      if (cur && cur === res.profileId) await loadWallet(cur, true);
      toast.success(`${res.refunded} ✦ devolvidos para ${nameFor(res.profileId)}`, {
        description:
          removeItems && res.removed > 0
            ? `${res.removed} ${res.removed === 1 ? "item removido" : "itens removidos"} do inventário · saldo ${res.newBalance} ✦`
            : `Saldo agora: ${res.newBalance} ✦`,
      });
      await onDone();
    } catch (e) {
      toast.error("Não foi possível reembolsar", {
        description: e instanceof Error ? e.message : undefined,
      });
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-end bg-black/70 backdrop-blur-sm sm:place-items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Reembolsar compra"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[oklch(0.16_0.03_290)] shadow-2xl sm:max-w-md sm:rounded-3xl"
      >
        {/* Topo */}
        <div className="flex items-start gap-3 border-b border-white/[0.06] p-4 sm:p-5">
          <Thumb a={a} size={52} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-200/80">Reembolsar compra</p>
            <h3 className="truncate text-base font-semibold">{r.item_name ?? "Item"}</h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-foreground/55">
              {p && <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={14} />}
              {nameFor(r.buyer_profile_id)} · {dayLabel(r.created_at)} {timeLabel(r.created_at)} ·
              <span className="font-medium text-violet-200">{r.price_paid} ✦</span>
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="rounded-full p-1.5 text-foreground/50 transition hover:bg-white/[0.08] hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {a.hint && (
            <div className="flex gap-2 rounded-2xl border border-amber-400/25 bg-amber-500/[0.08] px-3 py-2.5 text-xs leading-relaxed text-amber-100/90">
              <Wand2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" strokeWidth={2.5} />
              <span>{a.hint}</span>
            </div>
          )}

          {/* Opções */}
          <div role="radiogroup" className="space-y-2">
            <Option
              active={mode === "remove"}
              disabled={!canRemove}
              onClick={() => setMode("remove")}
              title="Devolver tudo e remover o item"
              desc={canRemove ? "Desfaz a compra por completo." : "Nada para remover do inventário."}
              recommended={a.mode === "remove" && canRemove}
            />
            <Option
              active={mode === "arlys"}
              onClick={() => setMode("arlys")}
              title="Só devolver os Arlys"
              desc="O jogador fica com o item."
              recommended={a.mode === "arlys"}
            />
            <Option
              active={mode === "partial"}
              onClick={() => setMode("partial")}
              title="Valor parcial"
              desc="Compensação menor, o item fica."
            >
              {mode === "partial" && (
                <div className="mt-2.5 space-y-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <ArlysIcon
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-violet-300"
                        strokeWidth={2.5}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={r.price_paid}
                        value={partial}
                        onChange={(e) => setPartial(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="w-full rounded-xl border border-white/10 bg-black/30 py-1.5 pl-8 pr-2 text-sm tabular-nums outline-none focus:border-violet-300/40"
                      />
                    </div>
                    <span className="text-xs text-foreground/45">de {r.price_paid}</span>
                  </div>
                  <div className="flex gap-1.5">
                    {[25, 50, 75].map((pct) => (
                      <button
                        key={pct}
                        onClick={() => setPartial(String(Math.round((r.price_paid * pct) / 100)))}
                        className="rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] text-foreground/65 transition hover:bg-white/[0.08]"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Option>
          </div>

          {/* Resumo */}
          <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-foreground/45">
              O que vai acontecer
            </p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-foreground/65">Saldo de {nameFor(r.buyer_profile_id)}</span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="text-foreground/50">{before ?? "—"}</span>
                <ArrowRight className="h-3 w-3 text-foreground/40" />
                <span className="font-semibold text-emerald-300">{after ?? `+${amount}`}</span>
                <ArlysIcon className="h-3.5 w-3.5 text-violet-300" strokeWidth={2.5} />
              </span>
            </div>
            {a.items.length > 0 && (
              <ul className="mt-2.5 space-y-1 border-t border-white/[0.06] pt-2.5">
                {a.items.map((i) => {
                  const removing = removeItems && !!i.key && i.owned !== false;
                  return (
                    <li key={i.id} className="flex items-center gap-2 text-xs">
                      {i.art ? (
                        <img src={i.art} alt="" className="h-5 w-5 rounded object-contain" />
                      ) : (
                        <span className="h-5 w-5 rounded bg-white/[0.06]" />
                      )}
                      <span
                        className={`min-w-0 flex-1 truncate ${
                          removing ? "text-rose-200 line-through decoration-rose-400/60" : "text-foreground/70"
                        }`}
                      >
                        {i.name}
                      </span>
                      <span className="shrink-0 text-[10px] text-foreground/45">
                        {removing
                          ? "será removido"
                          : i.owned === false
                            ? "já não tem"
                            : i.owned
                              ? "fica no inventário"
                              : "—"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {removeItems && toRemove.length === 0 && (
              <p className="mt-2 text-[11px] text-foreground/45">Nenhum item para remover.</p>
            )}
            <p className="mt-2.5 text-[10px] text-foreground/40">O registro da compra sai desta lista.</p>
          </div>
        </div>

        <div className="flex gap-2 border-t border-white/[0.06] p-4 sm:p-5">
          <button
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-foreground/80 transition hover:bg-white/[0.09]"
          >
            Cancelar
          </button>
          <button
            onClick={() => void submit()}
            disabled={busy || !valid}
            className="flex flex-[1.4] items-center justify-center gap-2 rounded-2xl bg-rose-500/90 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
            ) : (
              <Undo2 className="h-4 w-4" strokeWidth={2.5} />
            )}
            Devolver {amount} ✦
          </button>
        </div>
      </div>
    </div>
  );
}

function Option({
  active,
  disabled,
  onClick,
  title,
  desc,
  recommended,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  desc: string;
  recommended?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div
      role="radio"
      aria-checked={active}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={() => !disabled && onClick()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`rounded-2xl border p-3 transition ${
        disabled
          ? "cursor-not-allowed border-white/[0.05] opacity-45"
          : active
            ? "cursor-pointer border-rose-400/45 bg-rose-500/[0.09]"
            : "cursor-pointer border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
            active ? "border-rose-300 bg-rose-400 text-black" : "border-white/25"
          }`}
        >
          {active && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
            {title}
            {recommended && (
              <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-200">
                Sugerido
              </span>
            )}
          </p>
          <p className="text-[11px] text-foreground/50">{desc}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
