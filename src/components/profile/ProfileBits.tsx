// Peças do topo do perfil (o próprio e o de quem você visita):
// números em linha, linha de status, progresso de estudo e vitrine de
// cosméticos equipados. `accent` é a cor do cartão de jogador equipado.
import { useState, type ReactNode } from "react";
import type { PlayerCardDef } from "@/components/cosmetics/PlayerCard";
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
    <section className="px-1">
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

/* ------------------------- Resumo sem caixas ------------------------- */

/** Anel de domínio do baralho. */
function MasteryRing({ pct, accent, size = 64 }: { pct: number; accent: string; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={6} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, pct / 100))}
          style={{ filter: `drop-shadow(0 0 6px ${accent}88)`, transition: "stroke-dashoffset 700ms ease" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[14px] font-bold tabular-nums text-white">{pct}%</span>
    </div>
  );
}

function Dot({ color, value, label }: { color: string; value: number; label: string }) {
  return (
    <p className="flex items-center gap-2 text-[12.5px] leading-6 text-white/55">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
      <span className="font-semibold tabular-nums text-white">{value}</span>
      {label}
    </p>
  );
}

/**
 * Rank em destaque + domínio do baralho + detalhes pequenos, sem caixas:
 * só divisórias finas na cor do cartão.
 */
export function ProfileSummary({
  accent,
  emblem,
  rankLabel,
  lp,
  crystals,
  items,
  cards,
  mastered,
  enemies,
}: {
  accent: string;
  emblem: ReactNode;
  rankLabel: string;
  lp: number | null;
  crystals: number;
  items: string;
  cards: number;
  mastered: number;
  enemies: number;
}) {
  const pct = cards > 0 ? Math.round((mastered / cards) * 100) : 0;
  const rule = { background: `linear-gradient(90deg, transparent, ${accent}40, transparent)` };
  return (
    <div className="text-left">
      <div className="h-px w-full" style={rule} />
      <div className="flex items-center gap-3 py-3.5">
        <div className="shrink-0">{emblem}</div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: `${accent}cc` }}>
            Rank
          </p>
          <p className="truncate text-[17px] font-bold leading-tight text-white">{rankLabel}</p>
          <p className="text-[12px] tabular-nums text-white/50">{lp !== null ? `${lp} LP` : "Sem partidas ranqueadas"}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-[11.5px] text-white/55">
          <span>
            <span className="font-semibold tabular-nums text-white">{crystals}</span> Arlys ✦
          </span>
          <span>
            <span className="font-semibold tabular-nums text-white">{items}</span> {items === "1" ? "item" : "itens"}
          </span>
        </div>
      </div>
      <div className="h-px w-full" style={rule} />
      <div className="flex items-center gap-4 py-3.5">
        <MasteryRing pct={pct} accent={accent} />
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: `${accent}cc` }}>
            Domínio do baralho
          </p>
          <Dot color="rgba(255,255,255,0.45)" value={cards} label="cartas" />
          <Dot color={accent} value={mastered} label="dominadas" />
          <Dot color="#fbbf24" value={enemies} label="inimigas" />
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- Estilo Discord ---------------------------- */

export type BadgeEntry = { key: string; title: string; node: ReactNode };

/** Fileira de selos numa pílula, como os badges do Discord. */
export function ProfileBadgeStrip({ badges, max = 6 }: { badges: BadgeEntry[]; max?: number }) {
  if (badges.length === 0) return null;
  const shown = badges.slice(0, max);
  const extra = badges.length - shown.length;
  return (
    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/25 px-1.5 py-1">
      {shown.map((b) => (
        <span key={b.key} title={b.title} aria-label={b.title} className="grid h-6 min-w-6 place-items-center">
          {b.node}
        </span>
      ))}
      {extra > 0 && <span className="px-0.5 text-[11px] font-semibold text-white/60">+{extra}</span>}
    </div>
  );
}

/** Linha arredondada com rótulo à esquerda e conteúdo à direita. */
export function DiscordRow({
  label,
  hint,
  onClick,
  expanded,
  children,
}: {
  label: string;
  hint?: string;
  onClick?: () => void;
  expanded?: boolean;
  children?: ReactNode;
}) {
  const cls =
    "flex w-full items-center justify-between gap-3 rounded-lg bg-white/[0.045] px-3 py-2.5 text-left transition";
  const body = (
    <>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-white/90">{label}</span>
        {hint && <span className="block truncate text-[11.5px] text-white/50">{hint}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">{children}</span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} aria-expanded={expanded} className={`${cls} hover:bg-white/[0.08]`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Miniaturas empilhadas de cosméticos + "+N". */
export function ThumbStack({ items, max = 3 }: { items: ShopItem[]; max?: number }) {
  const shown = items.slice(0, max);
  const extra = items.length - shown.length;
  return (
    <>
      {shown.map((it) => (
        <span key={it.id} title={it.name} className="relative block h-8 w-8 overflow-hidden rounded-md bg-[#0d0b14] ring-1 ring-white/10">
          <CosmeticThumb item={it} fit={String(it.payload?.slot) === "player_card" ? "cover" : "contain"} />
        </span>
      ))}
      {extra > 0 && (
        <span className="grid h-8 min-w-8 place-items-center rounded-md bg-white/[0.08] px-1 text-[11px] font-semibold text-white/80">
          +{extra}
        </span>
      )}
    </>
  );
}

/** Anel pequeno com porcentagem, para a linha de domínio. */
export function MiniRing({ pct, accent }: { pct: number; accent: string }) {
  const size = 32;
  const r = 12.5;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative block" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={16} cy={16} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={4} />
        <circle
          cx={16}
          cy={16}
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, pct / 100))}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[8.5px] font-bold tabular-nums text-white">{pct}%</span>
    </span>
  );
}

/** Grade das prévias (abre ao tocar na linha de cosméticos). */
export function ThumbGrid({ items, accent }: { items: ShopItem[]; accent: string }) {
  return (
    <ul className="grid grid-cols-3 gap-2 pt-2 sm:grid-cols-4">
      {items.map((it) => {
        const slot = String(it.payload?.slot ?? "");
        return (
          <li key={it.id} className="overflow-hidden rounded-lg bg-white/[0.045]" title={it.name}>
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
  );
}

/** As linhas do perfil: rank, domínio do baralho, cosméticos e cartão. */
export function ProfileRows({
  accent,
  emblem,
  rankLabel,
  lp,
  cards,
  mastered,
  enemies,
  items,
  card,
  onViewCard,
}: {
  accent: string;
  emblem: ReactNode;
  rankLabel: string;
  lp: number | null;
  cards: number;
  mastered: number;
  enemies: number;
  items: ShopItem[];
  card: PlayerCardDef | null;
  onViewCard: () => void;
}) {
  const [open, setOpen] = useState(false);
  const pct = cards > 0 ? Math.round((mastered / cards) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <DiscordRow label="Rank" hint={lp !== null ? `${rankLabel} · ${lp} LP` : rankLabel}>
        {emblem}
      </DiscordRow>
      <DiscordRow
        label="Domínio do baralho"
        hint={`${mastered} de ${cards} cartas${enemies > 0 ? ` · ${enemies} inimigas` : ""}`}
      >
        <MiniRing pct={pct} accent={accent} />
      </DiscordRow>
      {card && (
        <DiscordRow label="Cartão de jogador" hint={card.name} onClick={onViewCard}>
          <span
            className="relative block h-9 w-[25px] overflow-hidden rounded-[3px]"
            style={{ boxShadow: `0 0 0 1px ${card.accent}, 0 0 10px ${card.accent}55` }}
          >
            {card.art && (
              <img
                src={card.art}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                style={{ objectPosition: `${card.tallX}% ${card.tallY}%` }}
              />
            )}
          </span>
        </DiscordRow>
      )}
      <div>
        <DiscordRow
          label="Cosméticos"
          hint={items.length ? `${items.length} em uso` : "Nada equipado"}
          onClick={items.length ? () => setOpen((v) => !v) : undefined}
          expanded={open}
        >
          <ThumbStack items={items} />
        </DiscordRow>
        {open && <ThumbGrid items={items} accent={accent} />}
      </div>
    </div>
  );
}
