import { Check, Clock, Info, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ArlysIcon } from "@/components/StatChip";
import { PowerupEmblem } from "@/components/shop/ShopEmblems";
import { powerupPalette } from "@/components/shop/shop-visuals";
import { powerupDef, type PowerupDef } from "@/lib/powerups";
import type { ShopItem } from "@/lib/shop";

const USE_LABEL: Record<PowerupDef["use"], string> = {
  auto: "Automático",
  session: "Vale na próxima revisão",
  timed: "Vale por tempo",
  instant: "Uso imediato",
  review: "Usado durante a revisão",
  missions: "Usado nos Desafios diários",
};

/**
 * Tela de detalhes de um power-up da loja: mostra o que ele faz e como usar
 * antes da compra (antes, tocar no card já comprava).
 */
export function PowerupDetailModal({
  item,
  owned,
  balance,
  busy,
  onBuy,
  onClose,
}: {
  item: ShopItem;
  /** Quantas unidades o jogador já tem. */
  owned: number;
  balance: number;
  busy: boolean;
  onBuy: () => void;
  onClose: () => void;
}) {
  const effect = String(item.payload?.effect ?? item.id);
  const def = powerupDef(effect);
  const p = powerupPalette(def?.accent ?? item.accent);
  const uses = Number(item.payload?.uses ?? 1) || 1;
  const max = Number(item.payload?.max ?? def?.max ?? 0);
  const atLimit = max > 0 && owned >= max;
  const canAfford = balance >= item.price;
  const shortBy = Math.max(0, item.price - balance);

  const durationLabel = def?.durationH
    ? def.durationH % 24 === 0 && def.durationH >= 48
      ? `${def.durationH / 24} dias`
      : `${def.durationH} horas`
    : null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[400px] gap-0 overflow-hidden rounded-[24px] border-white/[0.09] bg-[oklch(0.17_0.018_290/0.98)] p-0">
        {/* Capa */}
        <div className="relative grid h-40 place-items-center" style={{ background: p.base }}>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)",
              backgroundSize: "14px 14px",
            }}
          />
          <PowerupEmblem effect={def?.id ?? effect} icon={def?.icon ?? item.icon} c={{ light: p.spark, mid: p.ring, glow: p.halo }} size={96} />
          {owned > 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] font-semibold text-white/90 backdrop-blur">
              Você tem {owned}
            </span>
          )}
        </div>

        <div className="px-5 pb-5 pt-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground/40">
            Power-up · {def ? USE_LABEL[def.use] : "Consumível"}
          </p>
          <DialogTitle className="mt-1 text-[20px] font-semibold tracking-tight">{def?.name ?? item.name}</DialogTitle>
          <DialogDescription className="mt-1.5 text-[13px] leading-relaxed text-foreground/70">
            {def?.effect ?? item.description}
          </DialogDescription>

          {/* Fatos rápidos */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Fact icon={<Sparkles className="h-3.5 w-3.5" />} label="Na compra" value={`${uses} uso${uses === 1 ? "" : "s"}`} />
            {durationLabel ? (
              <Fact icon={<Clock className="h-3.5 w-3.5" />} label="Duração" value={durationLabel} />
            ) : max > 0 ? (
              <Fact icon={<Info className="h-3.5 w-3.5" />} label="Limite" value={`até ${max}`} />
            ) : (
              <Fact icon={<Info className="h-3.5 w-3.5" />} label="Como usar" value={def?.use === "review" ? "Na revisão" : def?.use === "auto" ? "Sozinho" : "No inventário"} />
            )}
          </div>

          {def && (
            <div className="mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground/40">Como usar</p>
              <p className="mt-1 text-[12.5px] text-foreground/80">{def.how}</p>
              <ul className="mt-2.5 space-y-1.5">
                {def.notes.map((n) => (
                  <li key={n} className="flex gap-2 text-[12px] leading-[1.5] text-foreground/60">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: p.ring }} />
                    {n}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            onClick={onBuy}
            disabled={busy || atLimit || !canAfford}
            className="mt-5 inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-full bg-foreground text-[14px] font-semibold text-background transition hover:opacity-90 active:scale-[0.99] disabled:opacity-40"
          >
            {busy ? (
              "Comprando…"
            ) : atLimit ? (
              `Limite atingido (${owned}/${max})`
            ) : canAfford ? (
              <>
                Comprar por <ArlysIcon className="h-4 w-4" strokeWidth={2.5} /> {item.price}
              </>
            ) : (
              <>
                Faltam <ArlysIcon className="h-4 w-4" strokeWidth={2.5} /> {shortBy}
              </>
            )}
          </button>
          <button
            onClick={onClose}
            className="mt-1.5 h-10 w-full rounded-full text-[12.5px] font-medium text-foreground/55 transition hover:bg-white/[0.05] hover:text-foreground"
          >
            Agora não
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-foreground/40">
        {icon}
        {label}
      </p>
      <p className="mt-0.5 text-[13px] font-semibold text-foreground">{value}</p>
    </div>
  );
}
