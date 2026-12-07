import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck,
  Check,
  ChevronRight,
  Crosshair,
  Crown,
  Flame,
  Gift,
  GraduationCap,
  Heart,
  Package,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { ArlysIcon } from "@/components/StatChip";
import { BuyArlysButton } from "@/components/wallet/BuyArlys";
import { supabase } from "@/integrations/supabase/client";
import { useAppSettings } from "@/lib/app-settings";
import { CHEST_REWARD, dailyMissionsTotals, useDailyMissions } from "@/lib/daily-missions";
import {
  nextStreakMilestone,
  useCardsReviewedToday,
  useStore,
  useStreak,
} from "@/lib/flashcards-store";
import { GRADE_TABLE, LIGHTNING_MIN_CARDS, lightningAccess, lightningKey } from "@/lib/lightning-challenge";
import { useCurrentProfile } from "@/lib/profile";
import {
  cosmeticKeyOfItem,
  getBundleContents,
  listShopItemsByIds,
  quoteBundle,
  type ShopItem,
} from "@/lib/shop";
import { payloadArt } from "@/lib/shop-upload";
import { amountFor, useWallet, type WalletState } from "@/lib/wallet-store";
import {
  CATEGORY_META,
  categoryOf,
  mergeLedger,
  monthBounds,
  percentChange,
  reasonLabel,
  summarize,
  type LedgerCategory,
  type LedgerRow,
} from "@/lib/wallet-ledger";

export const Route = createFileRoute("/carteira")({
  head: () => ({
    meta: [
      { title: "Carteira — airi" },
      { name: "description", content: "Seu saldo de Arlys ✦, ganhos, gastos, metas e como ganhar mais." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WalletPage,
});

const DAY = 86_400_000;
const num = (n: number) => Math.abs(Math.round(n)).toLocaleString("pt-BR");
const timeFmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

const CATEGORY_ICON: Record<LedgerCategory, LucideIcon> = {
  shop: ShoppingBag,
  gift: Gift,
  duel: Swords,
  streak: Flame,
  lightning: Zap,
  missions: Target,
  rank: Trophy,
  exam: GraduationCap,
  forge: Sparkles,
  enemies: Crosshair,
  admin: ShieldCheck,
  other: Wallet,
};

function dayLabel(at: number): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - new Date(at).setHours(0, 0, 0, 0)) / DAY);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Ontem";
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(at);
}

/* ------------------------------------------------------------------ */
/* Dados                                                               */
/* ------------------------------------------------------------------ */

/** Número que sobe/desce suavemente até o valor novo. */
function useCountUp(target: number, ms = 900): number {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(a + (target - a) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}

/** Extrato completo: banco + cópia local + compras antigas da loja. */
function useLedgerRows(profileId: string | undefined, wallet: WalletState): LedgerRow[] {
  const [remote, setRemote] = useState<LedgerRow[]>([]);
  const [older, setOlder] = useState<LedgerRow[]>([]);
  const lastLocal = wallet.ledger[0]?.at ?? 0;

  useEffect(() => {
    if (!profileId) return;
    let alive = true;
    void (async () => {
      const { data, error } = await supabase
        .from("arlys_ledger" as never)
        .select("id,amount,reason,balance,created_at")
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .limit(300);
      if (!alive || error || !data) return;
      setRemote(
        (data as Array<{ id: string; amount: number; reason: string; balance: number | null; created_at: string }>).map(
          (r) => ({
            key: `r-${r.id}`,
            at: new Date(r.created_at).getTime(),
            amount: r.amount,
            reason: r.reason,
            balance: r.balance ?? Number.NaN,
          }),
        ),
      );
    })();
    return () => {
      alive = false;
    };
    // Recarrega quando entra uma movimentação nova neste aparelho.
  }, [profileId, lastLocal]);

  useEffect(() => {
    if (!profileId) return;
    let alive = true;
    void (async () => {
      const { data } = await supabase
        .from("shop_purchases")
        .select("id,item_kind,item_id,price_paid,payload,created_at")
        .eq("buyer_profile_id", profileId)
        .gt("price_paid", 0)
        .order("created_at", { ascending: false })
        .limit(80);
      if (!alive || !data) return;
      const list = data as Array<{
        id: string;
        item_kind: string;
        item_id: string | null;
        price_paid: number;
        payload: Record<string, unknown> | null;
        created_at: string;
      }>;
      const ids = [...new Set(list.map((p) => p.item_id).filter(Boolean) as string[])];
      const names = new Map<string, string>();
      if (ids.length) {
        const { data: items } = await supabase.from("shop_items").select("id,name").in("id", ids);
        (items as Array<{ id: string; name: string }> | null)?.forEach((i) => names.set(i.id, i.name));
      }
      if (!alive) return;
      setOlder(
        list.map((p) => {
          const name = (p.item_id && names.get(p.item_id)) || String(p.payload?.deck_name ?? p.item_id ?? "item");
          const gift = typeof p.payload?.gift_to === "string";
          return {
            key: `p-${p.id}`,
            at: new Date(p.created_at).getTime(),
            amount: -p.price_paid,
            reason: `${gift ? "Presente" : p.item_kind === "deck" ? "Deck" : "Loja"}: ${name}`,
            balance: Number.NaN,
          };
        }),
      );
    })();
    return () => {
      alive = false;
    };
  }, [profileId]);

  const local = useMemo(
    () => wallet.ledger.map((e, i) => ({ ...e, key: `l-${e.at}-${i}` })),
    [wallet.ledger],
  );
  return useMemo(() => mergeLedger(remote, local, older), [remote, local, older]);
}

type Goal = { item: ShopItem; price: number };

/** Itens da lista de desejos que ainda faltam, com o preço que você pagaria. */
function useGoals(wallet: WalletState): Goal[] | null {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const key = wallet.wishlist.join("|");
  useEffect(() => {
    if (!wallet.loaded) return;
    let alive = true;
    void (async () => {
      const items = await listShopItemsByIds(wallet.wishlist);
      const owned = (it: ShopItem) =>
        it.kind === "pack" ? wallet.packs.includes(it.id) : wallet.cosmetics.includes(cosmeticKeyOfItem(it));
      const out: Goal[] = [];
      for (const it of items) {
        if (it.kind === "cosmetic" && owned(it)) continue;
        if (it.kind === "pack" && owned(it)) continue;
        let price = it.price;
        if (it.kind === "bundle") {
          const q = quoteBundle(it, await getBundleContents(it), owned);
          if (q.total > 0 && q.missing === 0) continue;
          price = q.price;
        }
        out.push({ item: it, price });
      }
      if (alive) setGoals(out.sort((a, b) => a.price - b.price));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, wallet.loaded, wallet.cosmetics.length, wallet.packs.length]);
  return goals;
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

function WalletPage() {
  const profile = useCurrentProfile();
  const wallet = useWallet();
  const rows = useLedgerRows(profile?.id, wallet);
  const goals = useGoals(wallet);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pt-9">
      <header className="mb-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">
            <Wallet className="mr-1.5 inline h-3 w-3" /> Carteira
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-foreground sm:text-3xl">
            Seus Arlys ✦
          </h1>
        </div>
        <Link
          to="/shop"
          search={{ b: undefined }}
          className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-[13px] font-medium text-foreground transition hover:bg-white/[0.08] sm:inline-flex"
        >
          <ShoppingBag className="h-4 w-4 text-primary" /> Loja
        </Link>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start">
        <div className="space-y-5">
          <BalanceCard wallet={wallet} rows={rows} />
          <TodayCard />
          <GoalsCard goals={goals} balance={wallet.crystals} />
        </div>
        <div className="space-y-5">
          <MonthCard rows={rows} />
          <LedgerList rows={rows} />
        </div>
      </div>
    </main>
  );
}

/* ---------------------------- Saldo ---------------------------- */

function BalanceCard({ wallet, rows }: { wallet: WalletState; rows: LedgerRow[] }) {
  const shown = useCountUp(wallet.crystals);
  const [bump, setBump] = useState<number | null>(null);
  const prev = useRef<number | null>(wallet.loaded ? wallet.crystals : null);
  useEffect(() => {
    if (!wallet.loaded) return;
    // Primeira leitura do saldo não é ganho.
    if (prev.current === null) {
      prev.current = wallet.crystals;
      return;
    }
    const diff = wallet.crystals - prev.current;
    prev.current = wallet.crystals;
    if (diff === 0) return;
    setBump(diff);
    const t = setTimeout(() => setBump(null), 1800);
    return () => clearTimeout(t);
  }, [wallet.crystals, wallet.loaded]);

  const week = useMemo(() => summarize(rows, Date.now() - 7 * DAY), [rows]);
  const bars = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 7 }, (_, i) => {
      const from = start.getTime() - (6 - i) * DAY;
      return {
        from,
        label: new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(from).replace(".", ""),
        in: 0,
        out: 0,
        today: i === 6,
      };
    });
    for (const r of rows) {
      const d = days.find((x) => r.at >= x.from && r.at < x.from + DAY);
      if (!d) continue;
      if (r.amount > 0) d.in += r.amount;
      else d.out += -r.amount;
    }
    return { days, max: Math.max(1, ...days.map((d) => Math.max(d.in, d.out))) };
  }, [rows]);
  const last = rows[0];

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-primary/25 bg-[#120d1f] p-5 shadow-[0_30px_80px_-40px_rgba(167,139,250,0.75)] sm:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_80%_at_0%_0%,rgba(167,139,250,0.38),transparent_60%),radial-gradient(70%_60%_at_100%_100%,rgba(244,114,182,0.16),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(115deg,transparent_40%,white_50%,transparent_60%)] [background-size:250%_100%] motion-safe:animate-[walletShine_6s_ease-in-out_infinite]" />
      <ArlysIcon className="pointer-events-none absolute -right-8 -top-8 h-44 w-44 text-primary opacity-[0.10]" />

      <div className="relative">
        <div className="flex items-center justify-between">
          <p className="whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.2em] text-white/55">Saldo atual</p>
          {last && (
            <p
              className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-white/55"
              title={`${reasonLabel(last.reason)} · ${dayLabel(last.at)}`}
            >
              Último{" "}
              <span className={last.amount > 0 ? "text-emerald-300" : "text-rose-300"}>
                {last.amount > 0 ? "+" : "−"}
                {num(last.amount)}
              </span>
            </p>
          )}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <ArlysIcon className="h-10 w-10 shrink-0 text-primary drop-shadow-[0_0_14px_rgba(167,139,250,0.8)]" />
          <span className="text-[46px] font-semibold leading-none tracking-tight tabular-nums text-white sm:text-[52px]">
            {wallet.loaded ? shown.toLocaleString("pt-BR") : "—"}
          </span>
          {bump !== null && (
            <span
              key={`${bump}-${wallet.crystals}`}
              className={`animate-in fade-in slide-in-from-bottom-2 rounded-full px-2 py-0.5 text-[13px] font-semibold tabular-nums duration-300 ${
                bump > 0 ? "bg-emerald-400/15 text-emerald-300" : "bg-rose-400/15 text-rose-300"
              }`}
            >
              {bump > 0 ? "+" : "−"}
              {num(bump)}
            </span>
          )}
          <span className="ml-auto">
            <BuyArlysButton />
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Stat icon={ArrowDownLeft} tone="in" label="Ganhos · 7 dias" value={`+${num(week.gained)}`} />
          <Stat icon={ArrowUpRight} tone="out" label="Gastos · 7 dias" value={`−${num(week.spent)}`} />
        </div>

        <div className="mt-4 rounded-2xl bg-black/20 px-3 pb-2 pt-3" aria-label="Ganhos e gastos por dia">
          <div className="flex items-end gap-1.5">
            {bars.days.map((d) => (
              <div key={d.from} className="group flex flex-1 flex-col items-center gap-1.5">
                <div className="relative flex h-16 w-full items-end justify-center gap-[3px]">
                  <span
                    className="w-[38%] origin-bottom rounded-t-[4px] bg-gradient-to-t from-emerald-500/60 to-emerald-300 motion-safe:animate-[walletBar_.7s_ease-out_both]"
                    style={{ height: `${Math.max(d.in ? 10 : 3, (d.in / bars.max) * 100)}%`, opacity: d.in ? 1 : 0.2 }}
                  />
                  <span
                    className="w-[38%] origin-bottom rounded-t-[4px] bg-gradient-to-t from-rose-500/60 to-rose-300 motion-safe:animate-[walletBar_.7s_ease-out_both]"
                    style={{ height: `${Math.max(d.out ? 10 : 3, (d.out / bars.max) * 100)}%`, opacity: d.out ? 1 : 0.2 }}
                  />
                  {(d.in > 0 || d.out > 0) && (
                    <span className="pointer-events-none absolute -top-6 whitespace-nowrap rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] tabular-nums text-white opacity-0 transition group-hover:opacity-100">
                      +{d.in} / −{d.out}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] capitalize ${d.today ? "font-semibold text-white" : "text-white/40"}`}>
                  {d.today ? "hoje" : d.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <Link
            to="/shop"
            search={{ b: undefined }}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_-10px_rgba(167,139,250,0.9)] transition hover:brightness-110 active:scale-[0.98]"
          >
            <ShoppingBag className="h-4 w-4" /> Gastar na loja
          </Link>
          <Link
            to="/desafios"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10 active:scale-[0.98]"
          >
            <Target className="h-4 w-4 text-emerald-300" /> Ganhar mais
          </Link>
        </div>
      </div>
    </section>
  );
}

function Stat({ icon: Icon, tone, label, value }: { icon: LucideIcon; tone: "in" | "out"; label: string; value: string }) {
  const c = tone === "in" ? "text-emerald-300" : "text-rose-300";
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.05] px-3.5 py-2.5 backdrop-blur">
      <p className="flex items-center gap-1 text-[11px] text-white/55">
        <Icon className={`h-3.5 w-3.5 ${c}`} /> {label}
      </p>
      <p className={`mt-0.5 text-lg font-semibold tabular-nums ${c}`}>{value}</p>
    </div>
  );
}

/* --------------------------- Hoje --------------------------- */

function TodayCard() {
  const profile = useCurrentProfile();
  const missions = useDailyMissions();
  const totals = dailyMissionsTotals();
  const settings = useAppSettings();
  const cardCount = useStore((s) => s.cards.length);
  const streak = useStreak();
  const reviewedToday = useCardsReviewedToday();
  const [played, setPlayed] = useState<string | null>(null);
  useEffect(() => {
    if (!profile) return;
    try {
      setPlayed(localStorage.getItem(lightningKey(profile.id)));
    } catch {
      setPlayed(null);
    }
  }, [profile]);

  const missionsLeft = Math.max(0, totals.total - totals.earned);
  const lightning =
    cardCount < LIGHTNING_MIN_CARDS ? "locked" : lightningAccess(settings.lightning.mode, settings.lightning.releasedAt, played);
  const lightningReward = lightning === "available" ? GRADE_TABLE.S.arlys : 0;
  const studied = reviewedToday > 0;
  const milestone = nextStreakMilestone(streak.current);
  const daysToMilestone = Math.max(0, milestone - streak.current);
  const milestoneReward = amountFor({ kind: "streak", days: milestone });
  const potential = missionsLeft + lightningReward;

  const items: Array<{
    key: string;
    icon: LucideIcon;
    color: string;
    title: string;
    text: string;
    reward: string;
    done: boolean;
    to: string;
    highlight?: boolean;
  }> = [
    {
      key: "missions",
      icon: Target,
      color: "#34d399",
      title: "Desafios diários",
      text: !missions.missions.length
        ? "Carregando missões…"
        : totals.readyCount > 0
          ? `${totals.readyCount} pronto${totals.readyCount > 1 ? "s" : ""} para resgatar!`
          : `${totals.done}/${totals.count} missões · baú +${CHEST_REWARD.arlys}`,
      reward: missionsLeft > 0 ? `+${missionsLeft}` : "Feito",
      done: missionsLeft === 0 && missions.missions.length > 0,
      to: "/desafios",
      highlight: totals.readyCount > 0,
    },
    {
      key: "lightning",
      icon: Zap,
      color: "#facc15",
      title: "Desafio Relâmpago",
      text:
        lightning === "available"
          ? "Disponível agora · 5 cartas em 45s"
          : lightning === "played"
            ? "Já jogado hoje — volta amanhã"
            : lightning === "closed"
              ? "Fechado no momento"
              : `Precisa de ${LIGHTNING_MIN_CARDS} cartas na biblioteca`,
      reward: lightning === "available" ? `até +${GRADE_TABLE.S.arlys}` : lightning === "played" ? "Feito" : "—",
      done: lightning === "played",
      to: "/",
    },
    {
      key: "streak",
      icon: Flame,
      color: "#fb923c",
      title: studied ? `Streak de ${streak.current} dias garantida` : "Estude hoje",
      text:
        daysToMilestone <= 1 && !studied
          ? `Hoje você chega ao marco de ${milestone} dias!`
          : `Faltam ${daysToMilestone} dia${daysToMilestone === 1 ? "" : "s"} para o marco de ${milestone}`,
      reward: `+${milestoneReward}`,
      done: studied,
      to: studied ? "/streak" : "/review",
      highlight: !studied,
    },
  ];

  return (
    <section className="rounded-[24px] border border-white/[0.08] bg-white/[0.03] p-4 sm:p-5">
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Ainda dá pra ganhar hoje</h2>
          <p className="text-[12px] text-muted-foreground">
            {potential > 0 ? "Sem contar duelos, rank e prova." : "Você pegou tudo o que dava hoje. 🎉"}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-[13px] font-semibold tabular-nums text-primary">
          <ArlysIcon className="h-3.5 w-3.5" /> {potential > 0 ? `+${potential}` : "0"}
        </span>
      </div>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.key}>
            <Link
              to={it.to}
              className={`group flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition active:scale-[0.99] ${
                it.highlight
                  ? "border-primary/30 bg-primary/[0.08] hover:bg-primary/[0.12]"
                  : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]"
              } ${it.done ? "opacity-70" : ""}`}
            >
              <span
                className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                style={{ background: `${it.color}1f`, color: it.color }}
              >
                <it.icon className="h-[18px] w-[18px]" strokeWidth={2.3} />
                {it.done && (
                  <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-400 text-black ring-2 ring-background">
                    <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold text-foreground">{it.title}</p>
                <p className="truncate text-[11.5px] text-muted-foreground">{it.text}</p>
              </div>
              <span
                className={`shrink-0 text-[12.5px] font-semibold tabular-nums ${
                  it.done ? "text-emerald-300" : "text-primary"
                }`}
              >
                {it.reward}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* --------------------------- Metas --------------------------- */

const KIND_ICON: Record<string, LucideIcon> = {
  cosmetic: Palette,
  bundle: Crown,
  pack: Package,
  powerup: Zap,
};

function GoalsCard({ goals, balance }: { goals: Goal[] | null; balance: number }) {
  return (
    <section className="rounded-[24px] border border-white/[0.08] bg-white/[0.03] p-4 sm:p-5">
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
            <Heart className="h-4 w-4 fill-pink-400/80 text-pink-400" /> Metas
          </h2>
          <p className="text-[12px] text-muted-foreground">Da sua lista de desejos.</p>
        </div>
        {goals && goals.length > 0 && (
          <span className="text-[12px] text-muted-foreground">
            {goals.filter((g) => g.price <= balance).length}/{goals.length} prontas
          </span>
        )}
      </div>

      {goals === null ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-[62px] animate-pulse rounded-2xl bg-white/[0.04]" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <Link
          to="/shop"
          search={{ b: undefined }}
          className="flex items-center gap-3 rounded-2xl border border-dashed border-white/12 px-4 py-4 transition hover:bg-white/[0.03]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-pink-400/10 text-pink-300">
            <Heart className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold text-foreground">Escolha o que você quer</p>
            <p className="text-[11.5px] text-muted-foreground">Toque no ♥ dos itens da loja e acompanhe aqui.</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      ) : (
        <ul className="space-y-2">
          {goals.slice(0, 5).map(({ item, price }) => {
            const pct = price > 0 ? Math.min(1, balance / price) : 1;
            const ready = price <= balance;
            const Icon = KIND_ICON[item.kind] ?? Sparkles;
            const art = payloadArt(item.payload);
            return (
              <li
                key={item.id}
                className={`rounded-2xl border px-3 py-2.5 ${
                  ready ? "border-emerald-400/25 bg-emerald-400/[0.06]" : "border-white/[0.06] bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/[0.06] text-primary">
                    {art ? <img src={art} alt="" className="h-full w-full object-cover" /> : <Icon className="h-[18px] w-[18px]" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-foreground">{item.name}</p>
                    <p className="text-[11.5px] tabular-nums text-muted-foreground">
                      {ready ? (
                        <span className="text-emerald-300">Já dá pra comprar</span>
                      ) : (
                        <>
                          Faltam <span className="font-semibold text-foreground">{num(price - balance)} ✦</span> de{" "}
                          {num(price)}
                        </>
                      )}
                    </p>
                  </div>
                  <Link
                    to="/shop"
                    search={{ b: item.id }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition active:scale-95 ${
                      ready
                        ? "bg-emerald-400 text-black hover:brightness-110"
                        : "border border-white/12 text-foreground hover:bg-white/[0.06]"
                    }`}
                  >
                    {ready ? "Comprar" : "Ver"}
                  </Link>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ${
                      ready ? "bg-emerald-400" : "bg-gradient-to-r from-primary/70 to-primary"
                    }`}
                    style={{ width: `${Math.max(4, pct * 100)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* --------------------------- Mês --------------------------- */

function MonthCard({ rows }: { rows: LedgerRow[] }) {
  const { thisMonth, lastMonth } = monthBounds();
  const now = useMemo(() => summarize(rows, thisMonth), [rows, thisMonth]);
  const before = useMemo(() => summarize(rows, lastMonth, thisMonth), [rows, lastMonth, thisMonth]);
  const change = percentChange(now.gained, before.gained);
  const top = now.sources[0];
  const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(new Date());

  return (
    <section className="rounded-[24px] border border-white/[0.08] bg-white/[0.03] p-4 sm:p-5">
      <div className="mb-3 flex items-end justify-between">
        <h2 className="text-[15px] font-semibold text-foreground first-letter:uppercase">Resumo de {monthName}</h2>
        {change !== null && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${
              change >= 0 ? "bg-emerald-400/12 text-emerald-300" : "bg-rose-400/12 text-rose-300"
            }`}
            title="Ganhos comparados ao mês passado"
          >
            {change >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {change >= 0 ? "+" : ""}
            {change}% vs mês passado
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <MiniStat label="Ganhou" value={`+${num(now.gained)}`} tone="text-emerald-300" />
        <MiniStat label="Gastou" value={`−${num(now.spent)}`} tone="text-rose-300" />
        <MiniStat
          label="Saldo do mês"
          value={`${now.gained - now.spent >= 0 ? "+" : "−"}${num(now.gained - now.spent)}`}
          tone={now.gained - now.spent >= 0 ? "text-foreground" : "text-rose-300"}
        />
      </div>

      {now.sources.length > 0 ? (
        <>
          <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
            {now.sources.map((s) => (
              <span
                key={s.category}
                className="h-full first:rounded-l-full last:rounded-r-full"
                style={{ width: `${s.share * 100}%`, background: CATEGORY_META[s.category].color }}
                title={`${CATEGORY_META[s.category].label}: ${s.amount}`}
              />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
            {now.sources.slice(0, 6).map((s) => (
              <li key={s.category} className="flex items-center gap-2 text-[12px]">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CATEGORY_META[s.category].color }} />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{CATEGORY_META[s.category].label}</span>
                <span className="tabular-nums text-foreground">{Math.round(s.share * 100)}%</span>
              </li>
            ))}
          </ul>
          {top && (
            <p className="mt-3 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-muted-foreground">
              Sua maior fonte este mês:{" "}
              <span className="font-semibold text-foreground">{CATEGORY_META[top.category].label}</span> (
              {Math.round(top.share * 100)}% dos ganhos).
            </p>
          )}
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-white/[0.04] px-3 py-2.5 text-[12px] text-muted-foreground">
          Os ganhos deste mês aparecem aqui conforme você estuda, duela e completa desafios.
        </p>
      )}
    </section>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-2.5 py-2">
      <p className="truncate text-[10.5px] text-muted-foreground">{label}</p>
      <p className={`text-[15px] font-semibold tabular-nums ${tone}`}>{value}</p>
    </div>
  );
}

/* --------------------------- Extrato --------------------------- */

type Filter = "all" | "in" | "out";

function LedgerList({ rows }: { rows: LedgerRow[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(25);
  const mountedAt = useRef(Date.now());

  const shown = useMemo(
    () => rows.filter((r) => (filter === "in" ? r.amount > 0 : filter === "out" ? r.amount < 0 : true)),
    [rows, filter],
  );
  const groups = useMemo(() => {
    const map = new Map<string, LedgerRow[]>();
    for (const r of shown.slice(0, limit)) {
      const k = dayLabel(r.at);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return [...map.entries()];
  }, [shown, limit]);

  return (
    <section className="rounded-[24px] border border-white/[0.08] bg-white/[0.03] p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">Extrato</h2>
        <div className="flex gap-0.5 rounded-full bg-white/[0.05] p-0.5" role="tablist">
          {(
            [
              ["all", "Tudo"],
              ["in", "Ganhos"],
              ["out", "Gastos"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={`rounded-full px-3 py-1 text-[12px] font-medium transition ${
                filter === k ? "bg-white/15 text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-5 py-8 text-center">
          <CalendarCheck className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium text-foreground">Nada por aqui ainda</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">Seus próximos ganhos e compras aparecem aqui.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(([label, items]) => {
            const net = items.reduce((s, r) => s + r.amount, 0);
            return (
              <div key={label}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <p className="text-[11px] font-medium text-muted-foreground first-letter:uppercase">{label}</p>
                  <p className={`text-[11px] tabular-nums ${net >= 0 ? "text-emerald-300/80" : "text-rose-300/80"}`}>
                    {net >= 0 ? "+" : "−"}
                    {num(net)}
                  </p>
                </div>
                <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06] bg-black/10">
                  {items.map((r) => (
                    <LedgerItem key={r.key} row={r} fresh={r.at > mountedAt.current - 60_000} />
                  ))}
                </ul>
              </div>
            );
          })}
          {shown.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((l) => l + 25)}
              className="w-full rounded-full border border-white/10 py-2 text-[12.5px] font-medium text-foreground transition hover:bg-white/[0.05]"
            >
              Ver mais ({shown.length - limit})
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function LedgerItem({ row, fresh }: { row: LedgerRow; fresh: boolean }) {
  const cat = categoryOf(row.reason);
  const meta = CATEGORY_META[cat];
  const Icon = CATEGORY_ICON[cat];
  const plus = row.amount > 0;
  const body = (
    <>
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
        style={{ background: `${meta.color}1c`, color: meta.color }}
      >
        <Icon className="h-4 w-4" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-foreground">{reasonLabel(row.reason)}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {meta.label} · {timeFmt.format(row.at)}
          {Number.isFinite(row.balance) && ` · saldo ${row.balance.toLocaleString("pt-BR")}`}
        </p>
      </div>
      <span className={`shrink-0 text-sm font-semibold tabular-nums ${plus ? "text-emerald-300" : "text-rose-300"}`}>
        {plus ? "+" : "−"}
        {num(row.amount)}
      </span>
      {meta.to && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50 transition group-hover:translate-x-0.5" />}
    </>
  );
  const cls = `group flex items-center gap-3 px-3.5 py-3 transition ${
    fresh ? "animate-in fade-in slide-in-from-top-1 duration-500 bg-primary/[0.06]" : ""
  }`;
  return (
    <li>
      {meta.to ? (
        <Link to={meta.to} className={`${cls} hover:bg-white/[0.04]`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}
