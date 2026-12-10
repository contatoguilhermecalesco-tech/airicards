// Peças do topo do perfil (o próprio e o de quem você visita):
// números em linha, linha de status, progresso de estudo e vitrine de
// cosméticos equipados. `accent` é a cor do cartão de jogador equipado.
import type { ReactNode } from "react";
import { Flame } from "lucide-react";
import { CosmeticThumb } from "@/components/shop/CosmeticThumb";
import { SLOT_LABELS } from "@/lib/bundle-rules";
import type { ShopItem } from "@/lib/shop";

/** Cor padrão quando não há cartão equipado (violeta do airi). */
export const PROFILE_ACCENT = "#a78bfa";

export type ProfileStat = { value: ReactNode; label: string; icon?: ReactNode };

/** Números em linha: valor grande, rótulo pequeno embaixo. */
export function ProfileStatRow({ stats, accent }: { stats: ProfileStat[]; accent: string }) {
  return (
    <div
      className="grid divide-x divide-white/[0.07] rounded-xl border border-white/[0.08] bg-white/[0.025]"
      style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
    >
      {stats.map((s) => (
        <div key={s.label} className="min-w-0 px-1.5 py-2.5 text-center">
          <p
            className={`flex items-center justify-center gap-1 truncate font-bold leading-none tabular-nums text-white ${
              String(s.value).length > 8 ? "text-[12.5px]" : String(s.value).length > 5 ? "text-[14px]" : "text-[17px]"
            }`}
          >
            {s.icon}
            {s.value}
          </p>
          <p className="mt-1.5 truncate text-[9.5px] font-semibold uppercase tracking-[0.06em]" style={{ color: `${accent}cc` }}>
            {s.label}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Presença + streak num só lugar, logo abaixo do nome. */
export function ProfileStatusLine({
  online,
  label,
  streak,
}: {
  online: boolean;
  label: string;
  streak?: number | null;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
          online ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : "border-white/10 bg-white/[0.04] text-white/55"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${online ? "animate-pulse bg-emerald-400" : "bg-white/40"}`} />
        {label}
      </span>
      {!!streak && streak > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/30 bg-orange-400/10 px-2 py-0.5 text-[10.5px] font-semibold text-orange-200">
          <Flame className="h-3 w-3" strokeWidth={2.5} />
          {streak} {streak === 1 ? "dia" : "dias"} seguidos
        </span>
      )}
    </div>
  );
}

/** Progresso de estudo: quanto do baralho já está dominado. */
export function StudyProgress({
  cards,
  mastered,
  enemies,
  accent,
}: {
  cards: number;
  mastered: number;
  enemies: number;
  accent: string;
}) {
  const pct = cards > 0 ? Math.round((mastered / cards) * 100) : 0;
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Progresso de estudo</p>
        <p className="text-[12px] font-semibold tabular-nums text-white/80">{pct}% dominado</p>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/[0.07]">
        <div
          className="h-full rounded-full transition-[width] duration-700"
          style={{ width: `${Math.max(pct, cards > 0 && mastered > 0 ? 2 : 0)}%`, background: accent, boxShadow: `0 0 10px ${accent}88` }}
        />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Num value={cards} label="Cartas" />
        <Num value={mastered} label="Dominadas" color={accent} />
        <Num value={enemies} label="Inimigas" color={enemies > 0 ? "#fbbf24" : undefined} />
      </div>
    </section>
  );
}

function Num({ value, label, color }: { value: number; label: string; color?: string }) {
  return (
    <div>
      <p className="text-[18px] font-bold leading-none tabular-nums" style={{ color: color ?? "#fff" }}>
        {value}
      </p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">{label}</p>
    </div>
  );
}

/** Vitrine com só o que a pessoa está usando, com a prévia de cada item. */
export function EquippedShowcase({ items, accent }: { items: ShopItem[]; accent: string }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Usando agora</p>
        <p className="text-[11px] text-white/40">
          {items.length} {items.length === 1 ? "item" : "itens"}
        </p>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-[12.5px] text-white/50">Nenhum cosmético equipado por enquanto.</p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {items.map((it) => {
            const slot = String(it.payload?.slot ?? "");
            return (
              <li
                key={it.id}
                className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/20"
                title={it.name}
              >
                <span className="relative block aspect-square overflow-hidden bg-[#0d0b14]">
                  <CosmeticThumb item={it} fit={slot === "player_card" ? "cover" : "contain"} />
                </span>
                <span className="block px-2 py-1.5">
                  <span className="block truncate text-[11px] font-semibold text-white">{it.name}</span>
                  <span className="block truncate text-[9.5px] font-semibold uppercase tracking-wider" style={{ color: `${accent}bb` }}>
                    {SLOT_LABELS[slot] ?? "Cosmético"}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
