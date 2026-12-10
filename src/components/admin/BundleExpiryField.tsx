// Admin — por quanto tempo o bundle fica na loja.
// Sem prazo, 7/14/30 dias, até o Natal ou uma data escolhida.
import { Hourglass } from "lucide-react";
import {
  BUNDLE_DEFAULT_DAYS,
  deadlineInDays,
  formatCountdown,
  nextChristmas,
} from "@/lib/bundle-expiry";

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO → valor do <input type="datetime-local"> (horário local). */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function BundleExpiryField({
  value,
  onChange,
}: {
  /** Data ISO de saída, ou null = sem prazo. */
  value: string | null;
  onChange: (iso: string | null) => void;
}) {
  const end = value ? Date.parse(value) : NaN;
  const left = Number.isFinite(end) ? end - Date.now() : null;

  const presets: { label: string; iso: () => string | null }[] = [
    { label: "Sem prazo", iso: () => null },
    { label: "7 dias", iso: () => deadlineInDays(7).toISOString() },
    { label: `${BUNDLE_DEFAULT_DAYS} dias (padrão)`, iso: () => deadlineInDays(BUNDLE_DEFAULT_DAYS).toISOString() },
    { label: "30 dias", iso: () => deadlineInDays(30).toISOString() },
    { label: "Até o Natal", iso: () => nextChristmas().toISOString() },
  ];

  return (
    <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold">
          <Hourglass className="h-4 w-4 text-amber-300" strokeWidth={2.25} />
          Tempo na loja
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums ${
            left === null
              ? "bg-white/[0.06] text-foreground/60"
              : left <= 0
                ? "bg-rose-500/15 text-rose-200"
                : "bg-amber-400/15 text-amber-100"
          }`}
        >
          {left === null ? "Fica sem prazo" : left <= 0 ? "Já saiu da loja" : `Sai em ${formatCountdown(left)}`}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => {
          const on = p.label === "Sem prazo" ? value === null : false;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange(p.iso())}
              className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition ${
                on
                  ? "border-white/30 bg-white/15 text-foreground"
                  : "border-white/10 bg-white/[0.04] text-foreground/75 hover:bg-white/[0.09]"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <label className="flex items-center gap-2 text-[11.5px] text-foreground/70">
        <span className="shrink-0">Sai em</span>
        <input
          type="datetime-local"
          value={toLocalInput(value)}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v ? new Date(v).toISOString() : null);
          }}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-[12px] text-foreground [color-scheme:dark]"
        />
      </label>
      <p className="text-[10.5px] leading-snug text-foreground/45">
        Os jogadores veem um cronômetro no bundle. Quando o prazo acaba, ele some da loja e não pode mais ser
        comprado; quem já comprou continua com os itens.
      </p>
    </div>
  );
}
