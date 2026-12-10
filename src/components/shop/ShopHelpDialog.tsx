import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Crown,
  Flame,
  Gift,
  GraduationCap,
  Heart,
  Palette,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { ArlysIcon } from "@/components/StatChip";
import { AIRI_SHOP_EMOTES } from "@/components/shop/AiriShopMascot";
import { RARITY_META, RARITY_ORDER } from "@/components/shop/shop-visuals";
import { CHEST_REWARD } from "@/lib/daily-missions";
import { GRADE_TABLE } from "@/lib/lightning-challenge";
import {
  BUNDLE_PRICES,
  CHROMA_PRICE,
  COSMETIC_PRICES,
  DECK_MIN_PRICE,
  POWERUP_PRICES,
  PRICE_PER_CARD,
} from "@/lib/shop-pricing";
import { amountFor } from "@/lib/wallet-store";

const POWERUP_LABELS: Record<string, string> = {
  enemy_purge: "Purga Inimiga",
  second_chance: "Segunda Chance",
  time_warp: "Portal Temporal",
  streak_shield: "Escudo de Streak",
  double_lp: "Dobrador de LP",
  double_arlys: "Dobrador de Arlys",
  mission_swap: "Troca de Missão",
  hint_arcana: "Dica Arcana",
  promo_amulet: "Amuleto da Promoção",
};

type Tab = "earn" | "prices" | "tips";

const TABS: Array<{ id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "earn", label: "Ganhar", icon: ArlysTabIcon },
  { id: "prices", label: "Preços", icon: ShoppingBag },
  { id: "tips", label: "Dicas", icon: Sparkles },
];

function ArlysTabIcon(props: { className?: string }) {
  return <ArlysIcon className={props.className} />;
}

const EARN: Array<{ icon: LucideIcon; color: string; title: string; text: string; value: string }> = [
  { icon: Target, color: "#34d399", title: "Desafios diários", text: `Missões do dia + baú (+${CHEST_REWARD.arlys})`, value: "até +300" },
  { icon: Zap, color: "#facc15", title: "Desafio Relâmpago", text: "5 cartas em 45s, 1x por dia", value: `até +${GRADE_TABLE.S.arlys}` },
  { icon: Flame, color: "#fb923c", title: "Marcos de streak", text: "3, 7, 14, 30 dias…", value: `+${amountFor({ kind: "streak", days: 3 })}+` },
  { icon: Trophy, color: "#60a5fa", title: "Subir de divisão", text: "A cada nova divisão no rank", value: `+${amountFor({ kind: "rank_division" })}` },
  { icon: Crown, color: "#a78bfa", title: "Subir de tier", text: "Ferro → Bronze → Prata…", value: `+${amountFor({ kind: "rank_tier" })}` },
  { icon: Swords, color: "#f87171", title: "Duelos", text: "Pote das apostas e cartas secretas", value: "pote" },
  { icon: GraduationCap, color: "#22d3ee", title: "Prova mensal", text: "Quanto melhor a nota, mais ✦", value: `+${amountFor({ kind: "exam_done" })}+` },
];

const POWERUP_ORDER = [
  "mission_swap",
  "enemy_purge",
  "hint_arcana",
  "second_chance",
  "time_warp",
  "streak_shield",
  "double_lp",
  "double_arlys",
  "promo_amulet",
];

export function ShopHelpDialog({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("earn");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Como funciona a Loja"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#120e1c] shadow-2xl animate-in slide-in-from-bottom-8 duration-300 sm:rounded-[28px]"
      >
        {/* Cabeçalho com a Airi */}
        <div className="relative shrink-0 overflow-hidden bg-[radial-gradient(90%_120%_at_0%_0%,rgba(167,139,250,0.45),transparent_60%),radial-gradient(60%_100%_at_100%_0%,rgba(244,114,182,0.25),transparent_60%)] px-5 pb-4 pt-5">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 sm:hidden" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/30 text-white/80 transition hover:bg-black/50"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-end gap-3">
            <img
              src={AIRI_SHOP_EMOTES.seller}
              alt="Airi vendedora"
              className="-mb-4 h-24 w-24 shrink-0 object-contain drop-shadow-[0_8px_20px_rgba(167,139,250,0.5)]"
            />
            <div className="min-w-0 pb-1">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-violet-200">
                <ArlysIcon className="h-3 w-3" /> Loja airi
              </p>
              <h2 className="mt-0.5 text-[22px] font-semibold leading-tight tracking-tight text-white">
                Como funciona a Loja
              </h2>
              <p className="mt-0.5 text-[12.5px] text-white/65">Estude, ganhe Arlys ✦ e troque por estilo e vantagens.</p>
            </div>
          </div>

          {/* Os 3 passos */}
          <ol className="mt-5 grid grid-cols-3 gap-2">
            {[
              { n: 1, icon: BookOpen, t: "Estude", d: "Desafios, streak, rank" },
              { n: 2, icon: ArlysTabIcon, t: "Ganhe ✦", d: "Arlys na carteira" },
              { n: 3, icon: ShoppingBag, t: "Troque", d: "Itens e power-ups" },
            ].map((s) => (
              <li key={s.n} className="rounded-2xl border border-white/10 bg-black/25 px-2.5 py-2">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-violet-200">
                  <span className="grid h-4 w-4 place-items-center rounded-full bg-violet-400/25 text-[9px]">{s.n}</span>
                  <s.icon className="h-3.5 w-3.5" />
                </span>
                <p className="mt-1 text-[12.5px] font-semibold text-white">{s.t}</p>
                <p className="text-[10.5px] leading-tight text-white/55">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* Abas */}
        <div className="shrink-0 border-b border-white/[0.06] px-5 pt-3">
          <div className="flex gap-1 rounded-full bg-white/[0.05] p-1" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[12.5px] font-medium transition ${
                  tab === t.id ? "bg-white/15 text-white shadow-sm" : "text-white/55 hover:text-white"
                }`}
              >
                <t.icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            ))}
          </div>
          <div className="h-3" />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {tab === "earn" && (
            <div className="space-y-2 animate-in fade-in duration-200">
              {EARN.map((e) => (
                <div key={e.title} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${e.color}1f`, color: e.color }}>
                    <e.icon className="h-4 w-4" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-foreground">{e.title}</p>
                    <p className="truncate text-[11.5px] text-muted-foreground">{e.text}</p>
                  </div>
                  <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-primary">{e.value}</span>
                </div>
              ))}
              <Link
                to="/carteira"
                onClick={onClose}
                className="mt-1 flex items-center justify-center gap-1.5 rounded-2xl border border-primary/25 bg-primary/[0.08] py-2.5 text-[12.5px] font-medium text-primary transition hover:bg-primary/[0.14]"
              >
                <Wallet className="h-4 w-4" /> Ver o que ainda dá pra ganhar hoje
              </Link>
            </div>
          )}

          {tab === "prices" && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <PriceBlock icon={Palette} title="Cosméticos" note="O preço segue a raridade.">
                <div className="grid grid-cols-5 gap-1.5">
                  {RARITY_ORDER.map((r) => (
                    <div
                      key={r}
                      className="rounded-xl border border-white/10 px-1 py-2 text-center"
                      style={{ background: RARITY_META[r].gradient }}
                    >
                      <p className="truncate text-[9.5px] font-bold uppercase tracking-wide text-white/90">{RARITY_META[r].label}</p>
                      <p className="mt-0.5 text-[14px] font-bold tabular-nums text-white">{COSMETIC_PRICES[r]}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11.5px] text-muted-foreground">
                  Cromas (outras cores de um item que você já tem): <b className="text-foreground">{CHROMA_PRICE} ✦</b>
                </p>
              </PriceBlock>

              <PriceBlock icon={Shield} title="Power-ups" note="Consumíveis para a próxima sessão.">
                <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]">
                  {POWERUP_ORDER.map((id) => (
                    <li key={id} className="flex items-center justify-between px-3 py-2 text-[12.5px]">
                      <span className="text-foreground">{POWERUP_LABELS[id] ?? id}</span>
                      <span className="font-semibold tabular-nums text-primary">{POWERUP_PRICES[id]} ✦</span>
                    </li>
                  ))}
                </ul>
              </PriceBlock>

              <PriceBlock icon={BookOpen} title="Decks e packs" note="Viram decks na sua biblioteca.">
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-[12.5px] text-muted-foreground">
                  <b className="text-foreground">{PRICE_PER_CARD} ✦ por carta</b> (mínimo {DECK_MIN_PRICE} ✦). Um pack de 30
                  cartas sai por <b className="text-foreground">{Math.max(DECK_MIN_PRICE, 30 * PRICE_PER_CARD)} ✦</b>.
                </div>
              </PriceBlock>

              <PriceBlock icon={Crown} title="Bundles" note="A coleção inteira, pela raridade.">
                <div className="mb-2 grid grid-cols-5 gap-1.5">
                  {RARITY_ORDER.map((r) => (
                    <div
                      key={r}
                      className="rounded-xl border border-white/10 bg-white/[0.03] px-1 py-2 text-center"
                    >
                      <p className="truncate text-[9.5px] font-bold uppercase tracking-wide" style={{ color: RARITY_META[r].ring }}>
                        {RARITY_META[r].label}
                      </p>
                      <p className="mt-0.5 text-[14px] font-bold tabular-nums text-foreground">{BUNDLE_PRICES[r]}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] px-3 py-2.5 text-[12.5px] text-muted-foreground">
                  Sai <b className="text-amber-200">bem mais barato</b> que comprar os itens um a um. Já
                  tem alguns? <b className="text-foreground">Você paga só pelo que falta.</b>
                </div>
              </PriceBlock>
            </div>
          )}

          {tab === "tips" && (
            <div className="space-y-2 animate-in fade-in duration-200">
              {[
                { icon: Heart, color: "#f472b6", t: "Lista de desejos", d: "Toque no ♥ de um item e acompanhe quanto falta na Carteira." },
                { icon: Crown, color: "#fbbf24", t: "Bundles inteligentes", d: "Itens que você já tem saem do preço do bundle." },
                { icon: Gift, color: "#a78bfa", t: "Presentear", d: "Compre um item direto para um amigo, com recadinho." },
                { icon: Sparkles, color: "#34d399", t: "Prévia no seu perfil", d: "Veja o cosmético no seu perfil antes de comprar." },
                { icon: Zap, color: "#facc15", t: "Power-ups na hora certa", d: "Ative antes de estudar para aproveitar o bônus na sessão." },
              ].map((x) => (
                <div key={x.t} className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${x.color}1f`, color: x.color }}>
                    <x.icon className="h-4 w-4" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-foreground">{x.t}</p>
                    <p className="text-[11.5px] leading-snug text-muted-foreground">{x.d}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-white/[0.06] bg-black/20 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-[0_10px_28px_-12px_rgba(167,139,250,0.9)] transition hover:brightness-110 active:scale-[0.98]"
          >
            Entendi, bora comprar
          </button>
        </div>
      </div>
    </div>
  );
}

function PriceBlock({
  icon: Icon,
  title,
  note,
  children,
}: {
  icon: LucideIcon;
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-foreground">
          <Icon className="h-4 w-4 text-primary" /> {title}
        </h3>
        <p className="truncate text-[11px] text-muted-foreground">{note}</p>
      </div>
      {children}
    </section>
  );
}
