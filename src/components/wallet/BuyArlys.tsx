import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, Crown, Flame, Gem, Plus, Sparkles, Target, Trophy, X, type LucideIcon } from "lucide-react";
import { ArlysIcon } from "@/components/StatChip";
import sellerFallback from "@/assets/airi-emotes/airi-shop-seller.png";

// Emote próprio da piada: basta colocar o arquivo em
// src/assets/airi-emotes/airi-arlys-gratis.(png|webp) que ele substitui o fallback.
const custom = import.meta.glob("../../assets/airi-emotes/airi-arlys-gratis.{png,webp,gif}", {
  eager: true,
  import: "default",
}) as Record<string, string>;
const AIRI_FREE_ART = Object.values(custom)[0] ?? sellerFallback;

type Offer = {
  id: string;
  name: string;
  amount: number;
  /** Preço de vitrine; a piada só aparece ao clicar. */
  price: string;
  icon: LucideIcon;
  color: string;
  tag?: string;
  /** O "preço" de verdade. */
  pay: { label: string; detail: string; to: string; icon: LucideIcon };
  joke: string;
};

const OFFERS: Offer[] = [
  {
    id: "punhado",
    name: "Punhado",
    amount: 100,
    price: "R$ 4,90",
    icon: Gem,
    color: "#a78bfa",
    pay: { label: "Uma sessão de revisão", detail: "Revise suas cartas de hoje", to: "/review", icon: BookOpen },
    joke: "Aceito pagamento em flashcards. Cartão de crédito não, só cartão de estudo.",
  },
  {
    id: "saco",
    name: "Saco cheio",
    amount: 500,
    price: "R$ 19,90",
    icon: Sparkles,
    color: "#f472b6",
    tag: "Mais vendido",
    pay: { label: "As missões do dia", detail: "Complete os desafios diários e abra o baú", to: "/desafios", icon: Target },
    joke: "Parcelado em 3x sem juros: missão, missão e baú.",
  },
  {
    id: "bau",
    name: "Baú Lendário",
    amount: 2000,
    price: "R$ 79,90",
    icon: Crown,
    color: "#fbbf24",
    tag: "Melhor oferta",
    pay: { label: "Subir no rank", detail: "Divisão nova e vitórias em duelo", to: "/rank", icon: Trophy },
    joke: "O pix é a sua chave de estudo. A chave é: não desistir.",
  },
];

/** Botão "+" ao lado do saldo: abre a "loja de Arlys" (é piada — é tudo estudo). */
export function BuyArlysButton() {
  const [shopOpen, setShopOpen] = useState(false);
  const [offer, setOffer] = useState<Offer | null>(null);
  const close = () => {
    setOffer(null);
    setShopOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShopOpen(true)}
        aria-label="Comprar mais Arlys"
        title="Comprar mais Arlys"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_0_18px_-4px_rgba(167,139,250,0.9)] transition hover:scale-110 hover:brightness-110 active:scale-95"
      >
        <Plus className="h-4 w-4" strokeWidth={3} />
      </button>
      {shopOpen && !offer && <OffersPopup onPick={setOffer} onClose={close} />}
      {offer && <FreeCheckout offer={offer} onClose={close} />}
    </>
  );
}

function OffersPopup({ onPick, onClose }: { onPick: (o: Offer) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Comprar mais Arlys"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-[28px] border border-amber-300/20 bg-[linear-gradient(160deg,rgba(251,191,36,0.12),rgba(167,139,250,0.08)_45%,#141020_75%)] bg-[#141020] p-4 shadow-2xl animate-in slide-in-from-bottom-6 zoom-in-95 duration-300 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">Loja de Arlys</p>
            <h2 className="mt-0.5 text-lg font-semibold text-foreground">Comprar mais Arlys</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/40 text-white/80 transition hover:bg-black/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="grid grid-cols-3 gap-2">
          {OFFERS.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onPick(o)}
                className="group relative flex h-full w-full flex-col items-center rounded-2xl border border-white/[0.08] bg-black/20 px-2 pb-2.5 pt-4 text-center transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-black/30 active:scale-[0.98]"
              >
                {o.tag && (
                  <span
                    className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-black"
                    style={{ background: o.color }}
                  >
                    {o.tag}
                  </span>
                )}
                <span
                  className="grid h-12 w-12 place-items-center rounded-2xl transition group-hover:scale-110"
                  style={{ background: `${o.color}22`, color: o.color, boxShadow: `0 0 24px -6px ${o.color}` }}
                >
                  <o.icon className="h-6 w-6" strokeWidth={2} />
                </span>
                <span className="mt-2 flex items-center gap-1 text-[15px] font-bold tabular-nums text-foreground">
                  <ArlysIcon className="h-3.5 w-3.5 text-primary" />
                  {o.amount.toLocaleString("pt-BR")}
                </span>
                <span className="mt-0.5 line-clamp-1 text-[10.5px] text-muted-foreground">{o.name}</span>
                <span className="mt-1.5 text-[13px] font-bold tabular-nums text-foreground">{o.price}</span>
                <span className="mt-2 w-full rounded-full bg-primary py-1.5 text-[11.5px] font-semibold text-primary-foreground transition group-hover:brightness-110">
                  Comprar
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Pagamento 100% seguro. Tipo, seguro <em>mesmo</em>.
        </p>
      </div>
    </div>
  );
}

function FreeCheckout({ offer, onClose }: { offer: Offer; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="É grátis!"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-[28px] border border-white/10 bg-[#141020] shadow-2xl animate-in slide-in-from-bottom-6 zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white/80 transition hover:bg-black/60"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative flex justify-center bg-[radial-gradient(70%_80%_at_50%_100%,rgba(167,139,250,0.35),transparent_70%)] px-6 pt-6">
          <img
            src={AIRI_FREE_ART}
            alt="Airi rindo: é grátis!"
            className="h-44 w-auto object-contain drop-shadow-[0_10px_30px_rgba(167,139,250,0.45)] animate-in zoom-in-50 duration-500"
          />
        </div>

        <div className="px-5 pb-5 pt-3 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">Pedido: {offer.name}</p>
          <h3 className="mt-1 text-2xl font-bold tracking-tight text-foreground">É grátis! 🤭</h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
            Sério, eu não cobro nada. Só aceito <span className="font-semibold text-foreground">um pagamentinho</span> em
            estudo… {offer.joke}
          </p>

          <div className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3 text-left">
            <div className="flex items-center justify-between text-[12px] text-muted-foreground">
              <span>Total</span>
              <span>
                <span className="mr-1.5 tabular-nums line-through">{offer.price}</span>
                <span className="font-bold text-emerald-300">Grátis</span>
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3 border-t border-white/[0.06] pt-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                <offer.pay.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">Forma de pagamento</p>
                <p className="text-[13.5px] font-semibold text-foreground">{offer.pay.label}</p>
                <p className="text-[11px] text-muted-foreground">{offer.pay.detail}</p>
              </div>
            </div>
          </div>

          <Link
            to={offer.pay.to}
            onClick={onClose}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-[0_10px_28px_-12px_rgba(167,139,250,0.9)] transition hover:brightness-110 active:scale-[0.98]"
          >
            <Flame className="h-4 w-4" /> Pagar com estudo
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="mt-2 w-full rounded-full py-2 text-[12.5px] text-muted-foreground transition hover:text-foreground"
          >
            Vou pensar… (a Airi vai ficar te olhando)
          </button>
        </div>
      </div>
    </div>
  );
}
