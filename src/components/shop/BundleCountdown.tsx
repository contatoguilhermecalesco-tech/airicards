// Cronômetro "Sai da loja em…" dos bundles com prazo.
// Atualiza a cada segundo no último dia e a cada minuto antes disso.
import { useEffect, useState } from "react";
import { Hourglass } from "lucide-react";
import { bundleExpiresAt, formatCountdown } from "@/lib/bundle-expiry";

function useNow(fast: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), fast ? 1000 : 30_000);
    return () => clearInterval(t);
  }, [fast]);
  return now;
}

export function BundleCountdown({
  payload,
  variant = "chip",
  className = "",
}: {
  payload: unknown;
  /** chip: selo compacto (cards). bar: faixa acima do preço (vitrine). */
  variant?: "chip" | "bar";
  className?: string;
}) {
  const end = bundleExpiresAt(payload);
  const left = end === null ? null : end - Date.now();
  const now = useNow(left !== null && left < 86_400_000);
  if (end === null) return null;
  const ms = end - now;
  if (ms <= 0) return null;
  const urgent = ms < 86_400_000;
  const label = formatCountdown(ms);
  const date = new Date(end).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

  if (variant === "bar") {
    return (
      <div
        className={`inline-flex items-center gap-2 border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur ${
          urgent
            ? "border-rose-400/50 bg-rose-500/15 text-rose-100"
            : "border-shop-gold/40 bg-shop-ink/70 text-shop-parchment/85"
        } ${className}`}
        title={`Sai da loja em ${date}`}
      >
        <Hourglass className={`h-3.5 w-3.5 ${urgent ? "animate-pulse text-rose-300" : "text-shop-gold-bright"}`} strokeWidth={2.5} />
        <span>Sai da loja em</span>
        <span className="tabular-nums tracking-normal text-shop-parchment">{label}</span>
      </div>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums backdrop-blur ${
        urgent ? "border-rose-300/50 bg-rose-500/25 text-rose-50" : "border-white/25 bg-black/50 text-white/90"
      } ${className}`}
      title={`Sai da loja em ${date}`}
    >
      <Hourglass className={`h-3 w-3 ${urgent ? "animate-pulse" : ""}`} strokeWidth={2.5} />
      {label}
    </span>
  );
}
