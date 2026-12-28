// Tela de resgate do passe: cada cosmético aparece em destaque, um por vez, e
// Arlys, LP e poderes vêm juntos no fim.
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { RARITY_META, type Rarity } from "@/components/shop/shop-visuals";
import { equipCosmetic, slotOf, useWallet } from "@/lib/wallet-store";
import { playSuccessSound } from "@/lib/notification-sound";

const SERIF = '"Cinzel", "Cormorant Garamond", Georgia, serif';

export type RevealItem = {
  id: string;
  name: string;
  kind: string;
  /** "Nível 5 | Grátis". */
  eyebrow: string;
  icon: React.ReactNode;
  /** Arte grande do nível, usada no fundo. */
  splash?: string;
  /** Só cosméticos: chave para equipar e raridade da cor do brilho. */
  walletKey?: string;
  rarity?: Rarity;
};

export function ClaimReveal({ items, onClose }: { items: RevealItem[]; onClose: () => void }) {
  const wallet = useWallet();
  const cosmetics = items.filter((i) => i.walletKey);
  const rest = items.filter((i) => !i.walletKey);
  const steps: RevealItem[][] = [...cosmetics.map((i) => [i]), ...(rest.length ? [rest] : [])];
  const [step, setStep] = useState(0);
  const [equipping, setEquipping] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const last = step >= steps.length - 1;
  const current = steps[Math.min(step, steps.length - 1)];

  useEffect(() => {
    playSuccessSound();
    nextRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!current) return null;
  const hero = current.length === 1 ? current[0] : null;
  const meta = RARITY_META[hero?.rarity ?? "epic"];
  const key = hero?.walletKey;
  const equipped = !!key && wallet.equipped[slotOf(key)] === key;

  async function equip() {
    if (!key || equipping) return;
    setEquipping(true);
    try {
      await equipCosmetic(key);
    } finally {
      setEquipping(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[210] flex flex-col items-center overflow-hidden bg-[#0a090d] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]"
      role="dialog"
      aria-modal="true"
      aria-label="Prêmio resgatado"
    >
      {hero?.splash && (
        <img key={hero.splash} src={hero.splash} alt="" aria-hidden className="pass-splash-in absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-md" />
      )}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: `radial-gradient(60% 45% at 50% 42%, ${meta.glow}, transparent 72%), linear-gradient(180deg, rgba(10,9,13,.5), rgba(10,9,13,.35) 45%, #0a090d 92%)` }}
      />

      <div className="relative flex h-9 w-full max-w-3xl items-center justify-between text-[12px] text-white/60">
        <span className="tabular-nums">{steps.length > 1 ? `${step + 1} de ${steps.length}` : ""}</span>
        {!last && (
          <button type="button" onClick={onClose} className="px-2 py-2 font-semibold text-white/70 hover:text-white">
            Pular
          </button>
        )}
      </div>

      <div key={step} className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center text-center" aria-live="polite">
        {hero ? (
          <>
            <div className="relative grid h-[min(42svh,300px)] w-[min(42svh,300px)] place-items-center">
              <span aria-hidden className="pass-rays absolute inset-[-28%]" style={{ ["--ray" as string]: meta.ring }} />
              <span aria-hidden className="pass-burst absolute inset-[8%] rounded-full" style={{ boxShadow: `0 0 0 3px ${meta.ring}, 0 0 60px 12px ${meta.glow}` }} />
              <div className="pass-reveal relative h-full w-full" style={{ filter: `drop-shadow(0 0 34px ${meta.glow})` }}>
                {hero.icon}
              </div>
            </div>
            <div className="pass-fade-up mt-6 [animation-delay:.18s] [@media(max-height:700px)]:mt-3">
              <p className="text-[12px] font-semibold uppercase text-[#b9a8f0]" style={{ fontFamily: SERIF, letterSpacing: "0.1em" }}>
                {hero.eyebrow}
              </p>
              <h2 className="mt-1.5 text-balance text-[26px] font-semibold uppercase leading-tight text-[#f3f0fb] sm:text-[36px]" style={{ fontFamily: SERIF, letterSpacing: "0.03em" }}>
                {hero.name}
              </h2>
              <p className="mt-2 text-[13px] text-white/70">
                {hero.rarity && <span className="font-semibold" style={{ color: meta.ring }}>{meta.label} · </span>}
                {hero.kind}
              </p>
            </div>
          </>
        ) : (
          <>
            <h2 className="pass-fade-up text-[24px] font-semibold uppercase text-[#f3f0fb] sm:text-[32px]" style={{ fontFamily: SERIF, letterSpacing: "0.03em" }}>
              {cosmetics.length ? "Também é seu" : "Prêmios resgatados"}
            </h2>
            <ul className="mt-6 flex max-h-[52svh] max-w-2xl flex-wrap justify-center gap-x-5 gap-y-5 overflow-y-auto px-2 py-2">
              {current.map((i, n) => (
                <li key={i.id} className="pass-pop flex w-[88px] flex-col items-center gap-2" style={{ animationDelay: `${Math.min(n, 14) * 50}ms` }}>
                  <span className="block h-[64px] w-[64px]" style={{ filter: "drop-shadow(0 0 14px rgba(196,181,253,.45))" }}>{i.icon}</span>
                  <span className="text-[12.5px] font-semibold leading-tight text-[#f3f0fb]">{i.name}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="relative mt-5 flex w-full max-w-sm flex-col gap-2 sm:max-w-md sm:flex-row-reverse sm:justify-center [&>button]:sm:w-auto [&>button]:sm:flex-1">
        {key && (
          <button
            type="button"
            onClick={() => void equip()}
            disabled={equipped || equipping}
            className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-6 text-[13px] font-bold text-[#1d1830] transition hover:brightness-110 active:scale-95 disabled:cursor-default"
            style={{ background: equipped ? "#ece8fa" : "linear-gradient(135deg,#ddd3ff,#c4b5fd 45%,#a78bfa)" }}
          >
            {equipped ? (
              <>
                <Check className="h-4 w-4" strokeWidth={3} /> Equipado
              </>
            ) : equipping ? (
              "Equipando…"
            ) : (
              "Equipar agora"
            )}
          </button>
        )}
        <button
          ref={nextRef}
          type="button"
          onClick={() => (last ? onClose() : setStep((s) => s + 1))}
          className="h-12 w-full shrink-0 rounded-full bg-white/[0.1] px-6 text-[13px] font-semibold text-[#f3f0fb] outline-none transition hover:bg-white/[0.16] focus-visible:ring-2 focus-visible:ring-[#c4b5fd] active:scale-95"
        >
          {last ? "Continuar" : "Próximo"}
        </button>
      </div>
    </div>
  );
}
