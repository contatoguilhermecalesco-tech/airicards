// Central de Streak: chama e Airi em cena, a semana, a jornada de marcos e o histórico.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Award, Check, Crown, Flame, Gem, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";

import airiCorreStreak from "@/assets/airi-emotes/airi-corre-streak-cut.png";
import airiEstudoFeito from "@/assets/airi-emotes/airi-estudo-feito-cut.png";
import airiMeiaNoite from "@/assets/airi-emotes/airi-meia-noite-cut.png";
import airiStreakPerdida from "@/assets/airi-emotes/airi-streak-gelada.webp";
import { FROZEN_TIER, StreakBigFlame, flameTierFor, nextFlameTier } from "@/components/StreakBigFlame";
import { Button } from "@/components/ui/button";
import { resolveAiriMood, type AiriMood } from "@/lib/airi-streak-mood";
import type { Streak } from "@/lib/flashcards-store";

const MILESTONES = [
  { days: 7, name: "Primeira chama", reward: "Badge Brasa Inicial", detail: "Seu primeiro símbolo de consistência.", icon: Flame },
  { days: 14, name: "Duas semanas", reward: "Título Persistente", detail: "Um título para quem não perde o ritmo.", icon: Award },
  { days: 30, name: "Um mês de foco", reward: "Chama Incandescente", detail: "Uma chama especial para sua sequência.", icon: Zap },
  { days: 60, name: "Constância", reward: "Moldura de Conquista", detail: "Uma moldura que celebra sua disciplina.", icon: ShieldCheck },
  { days: 100, name: "Centenário", reward: "Aura de Centelha", detail: "Um efeito visual reservado a grandes sequências.", icon: Sparkles },
  { days: 180, name: "Meio ano", reward: "Joia da Dedicação", detail: "Um cosmético especial para sua coleção.", icon: Gem },
  { days: 365, name: "Lenda do AIRI", reward: "Coroa Lendária", detail: "O emblema máximo de um ano de consistência.", icon: Crown },
] as const;

const MOODS: Record<AiriMood | "new", { img: string; title: string; detail: string }> = {
  done: { img: airiEstudoFeito, title: "Chama protegida!", detail: "Você já estudou hoje. Volte amanhã para subir mais um dia." },
  lost: { img: airiStreakPerdida, title: "A chama congelou…", detail: "Estude hoje e acenda de novo." },
  urgent: { img: airiMeiaNoite, title: "Meia-noite se aproxima!", detail: "Restam poucas horas para salvar sua sequência." },
  pending: { img: airiCorreStreak, title: "Mantenha a chama acesa", detail: "Uma revisão rápida já conta o dia de hoje." },
  new: { img: airiCorreStreak, title: "Acenda sua primeira chama", detail: "Seu primeiro dia de estudo começa a sequência." },
};

const WEEK_LETTERS = ["S", "T", "Q", "Q", "S", "S", "D"];
const WEEKS = 52;
const plural = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
function addDays(date: Date, n: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}
function startOfWeek(date: Date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}
const shortMonth = (d: Date) => d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");

type Props = { streak: Streak; reviewedToday: number; shields: number };

export function StreakScreen({ streak, reviewedToday, shields }: Props) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const history = streak.history ?? {};
  const studiedToday = history[dateKey(today)] === "done" || reviewedToday > 0;
  const studied = (d: Date) => history[dateKey(d)] === "done" || (studiedToday && d.getTime() === today.getTime());

  const best = Math.max(streak.longest, streak.current);
  const mood = resolveAiriMood({ studiedToday, current: streak.current, hour: now.getHours() });
  const isNew = best === 0;
  const frozen = mood === "lost" && !isNew;
  const airi = MOODS[isNew ? "new" : mood];
  const tier = flameTierFor(streak.current);
  const flame = frozen ? FROZEN_TIER : tier;
  const next = nextFlameTier(streak.current);
  const accent = frozen ? FROZEN_TIER.text : tier.id === "out" ? "#fb923c" : tier.mid;

  const countBetween = (from: Date, to: Date) => {
    let n = 0;
    for (let d = from; d < to && d <= today; d = addDays(d, 1)) if (studied(d)) n += 1;
    return n;
  };
  const last30 = countBetween(addDays(today, -29), addDays(today, 1));
  const months = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(today.getFullYear(), today.getMonth() - (5 - i), 1);
    return { label: shortMonth(start), count: countBetween(start, new Date(start.getFullYear(), start.getMonth() + 1, 1)) };
  });
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(startOfWeek(today), -7 * (7 - i));
    return { label: `${start.getDate()}/${start.getMonth() + 1}`, count: countBetween(start, addDays(start, 7)) };
  });
  const bestMonth = months.reduce((a, b) => (b.count > a.count ? b : a));

  return (
    <main className="home-page relative isolate overflow-x-clip pb-28">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[760px]"
        style={{ background: `radial-gradient(ellipse 60% 50% at 50% 42%, ${flame.glow}, transparent 75%)` }}
      />
      <div className="mx-auto max-w-xl px-5 pt-3 lg:max-w-[1000px] lg:px-8 lg:pt-6">
        <Link to="/" className="-ml-1 inline-flex min-h-11 items-center gap-2 pr-3 text-[14px] text-white/70 transition hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Início
        </Link>

        {/* ------------------------------ Cena ------------------------------ */}
        <section aria-label="Sua sequência" className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-10">
          <div className="flex items-end justify-center lg:order-2">
            <img src={airi.img} alt="" className="relative z-10 -mr-9 h-[176px] w-[176px] object-contain lg:-mr-12 lg:h-[270px] lg:w-[270px]" />
            <div className="shrink-0 lg:hidden"><StreakBigFlame tier={tier} frozen={frozen} dim={!studiedToday && streak.current > 0} size={152} /></div>
            <div className="hidden shrink-0 lg:block"><StreakBigFlame tier={tier} frozen={frozen} dim={!studiedToday && streak.current > 0} size={232} /></div>
          </div>

          <div className="mt-3 text-center lg:mt-0 lg:text-left">
            <h1 className="flex items-baseline justify-center gap-2.5 font-bold text-white lg:justify-start">
              <span className="text-[84px] leading-[0.95] lg:text-[120px]">{streak.current}</span>
              <span className="text-[19px] font-semibold text-white/75 lg:text-[24px]">{streak.current === 1 ? "dia seguido" : "dias seguidos"}</span>
            </h1>
            <p className="mt-3 text-[19px] font-semibold lg:text-[22px]" style={{ color: flame.id === "out" ? "#fdba74" : flame.text }}>{airi.title}</p>
            <p className="mt-1 text-[14.5px] text-white/65">{airi.detail}</p>

            <div className="mt-5">
              <Button asChild variant={studiedToday ? "secondary" : "default"} className="h-12 w-full rounded-xl text-[15px] font-semibold lg:w-auto lg:min-w-[240px]">
                <Link to="/review">{studiedToday ? "Estudar mais" : "Estudar agora"} <ArrowRight /></Link>
              </Button>
            </div>

            {/* Evolução da chama */}
            {next ? (
              <div className="mt-6 text-left">
                <div className="flex justify-between gap-3 text-[13px]">
                  <span className="font-semibold" style={{ color: flame.text }}>{flame.name}</span>
                  <span className="text-white/60">{next.name} em {plural(next.from - streak.current)}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Progresso até ${next.name}`}
                  aria-valuemin={tier.from}
                  aria-valuemax={next.from}
                  aria-valuenow={streak.current}
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
                >
                  <div className="h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${((streak.current - tier.from) / (next.from - tier.from)) * 100}%`, background: accent }} />
                </div>
              </div>
            ) : (
              <p className="mt-6 text-[13px] font-semibold" style={{ color: flame.text }}>{flame.name}: a mais forte de todas</p>
            )}
          </div>
        </section>

        {/* ----------------------------- Semana ----------------------------- */}
        <section aria-labelledby="streak-week" className="mt-10">
          <h2 id="streak-week" className="text-[15px] font-semibold">Esta semana</h2>
          <ol className="mt-3 grid grid-cols-7">
            {WEEK_LETTERS.map((letter, i) => {
              const day = addDays(startOfWeek(today), i);
              const done = studied(day);
              const isToday = day.getTime() === today.getTime();
              const future = day > today;
              return (
                <li key={i} className="flex flex-col items-center gap-1.5" aria-label={`${day.toLocaleDateString("pt-BR", { weekday: "long" })}: ${done ? "estudou" : future ? "ainda não chegou" : isToday ? "falta estudar" : "sem estudo"}`}>
                  <Flame
                    aria-hidden
                    className="h-9 w-9 lg:h-11 lg:w-11"
                    strokeWidth={1.6}
                    style={done ? { color: accent, fill: accent } : { color: isToday ? accent : "rgb(255 255 255 / 0.18)", fill: "transparent" }}
                  />
                  <span aria-hidden className={`text-[12px] ${isToday ? "font-bold text-white" : "text-white/50"}`}>{isToday ? "Hoje" : letter}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* ----------------------------- Números ---------------------------- */}
        <dl className="mt-9 grid grid-cols-2 gap-y-6 lg:grid-cols-4">
          <Stat label="Recorde" value={String(best)} unit={best === 1 ? "dia" : "dias"} />
          <Stat label="Últimos 30 dias" value={String(last30)} unit={`de 30 · ${Math.round((last30 / 30) * 100)}%`} />
          <Stat label="Melhor mês" value={String(bestMonth.count)} unit={bestMonth.count ? `${bestMonth.count === 1 ? "dia" : "dias"} em ${bestMonth.label}` : "dias"} />
          <Stat label="Escudos de streak" value={String(shields)} unit={shields ? "salvam um dia perdido" : "nenhum guardado"} />
        </dl>

        <Journey best={best} current={streak.current} />
        <History today={today} studied={studied} weeks={weeks} months={months} accent={accent} />
      </div>
    </main>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div>
      <dt className="text-[12.5px] text-white/55">{label}</dt>
      <dd className="mt-0.5 text-[13px] text-white/65"><span className="mr-1.5 text-[28px] font-bold leading-none tabular-nums text-white">{value}</span>{unit}</dd>
    </div>
  );
}

/* ------------------------------- Jornada -------------------------------- */

function Journey({ best, current }: { best: number; current: number }) {
  const nextIdx = MILESTONES.findIndex((m) => m.days > best);
  const [picked, setPicked] = useState<number | null>(null);
  const sel = picked ?? (nextIdx < 0 ? MILESTONES.length - 1 : nextIdx);
  const m = MILESTONES[sel];
  const got = best >= m.days;

  // Trecho já percorrido, em "casas" da trilha (a primeira casa é o marco de 7 dias).
  const reached = nextIdx < 0 ? MILESTONES.length - 1 : nextIdx - 1;
  const from = reached < 0 ? 0 : MILESTONES[reached].days;
  const walked = nextIdx < 0 ? reached : reached < 0 ? 0 : reached + (best - from) / (MILESTONES[nextIdx].days - from);

  // No celular a trilha abre com o próximo marco no meio.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    const node = el?.querySelector<HTMLElement>("[data-next]");
    if (el && node) el.scrollLeft = node.offsetLeft - (el.clientWidth - node.clientWidth) / 2;
  }, [nextIdx]);

  return (
    <section aria-labelledby="streak-journey" className="mt-12">
      <div className="flex items-baseline justify-between">
        <h2 id="streak-journey" className="text-[15px] font-semibold">Jornada</h2>
        <span className="text-[13px] tabular-nums text-white/55">{reached + 1} de {MILESTONES.length} marcos</span>
      </div>
      <div ref={scroller} className="relative -mx-5 mt-4 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <ol className="relative grid min-w-[620px] grid-cols-7 sm:min-w-0 py-1.5">
          <li aria-hidden className="absolute left-[7.143%] right-[7.143%] top-[33px] h-1 rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-amber-300" style={{ width: `${(walked / (MILESTONES.length - 1)) * 100}%` }} />
          </li>
          {MILESTONES.map((item, i) => {
            const unlocked = best >= item.days;
            const isNext = i === nextIdx;
            const Icon = item.icon;
            return (
              <li key={item.days} className="relative flex justify-center" {...(isNext ? { "data-next": "" } : {})}>
                <button type="button" aria-pressed={i === sel} onClick={() => setPicked(i)} className="group flex flex-col items-center rounded-lg px-1 outline-none">
                  <span
                    className={`grid h-14 w-14 place-items-center rounded-full transition group-focus-visible:ring-2 group-focus-visible:ring-primary ${
                      unlocked ? "bg-amber-300 text-[#3b2503]" : isNext ? "bg-[#2b2118] text-amber-300 ring-2 ring-amber-300" : "bg-[#212126] text-white/40"
                    } ${i === sel ? "scale-110" : "group-hover:scale-105"}`}
                  >
                    <Icon className="h-6 w-6" strokeWidth={2} />
                  </span>
                  <span className={`mt-2.5 text-[13px] font-semibold tabular-nums ${i === sel ? "text-white" : "text-white/50"}`}>{plural(item.days)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="mt-4" aria-live="polite">
        <p className="text-[18px] font-semibold">{m.reward}</p>
        <p className="mt-0.5 text-[13.5px] text-white/60">{m.name}. {m.detail}</p>
        <p className={`mt-2 flex items-center gap-1.5 text-[13px] font-medium ${got ? "text-amber-300" : "text-white/75"}`}>
          {got ? <><Check className="h-4 w-4" /> Conquistado</> : <><Lock className="h-3.5 w-3.5" /> {current > 0 ? `Faltam ${plural(m.days - current)} seguidos` : `Chegue a ${plural(m.days)} seguidos`}</>}
        </p>
        <p className="mt-1.5 text-[12px] text-white/45">Os marcos são medalhas desta tela, não itens do inventário.</p>
      </div>
    </section>
  );
}

/* ------------------------------ Histórico ------------------------------- */

type Bar = { label: string; count: number };
type View = "dias" | "semanas" | "meses";

function History({ today, studied, weeks, months, accent }: { today: Date; studied: (d: Date) => boolean; weeks: Bar[]; months: Bar[]; accent: string }) {
  const [view, setView] = useState<View>("dias");
  return (
    <section aria-labelledby="streak-history" className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="streak-history" className="text-[15px] font-semibold">Histórico</h2>
        <div role="group" aria-label="Ver por" className="flex gap-5">
          {([["dias", "Dias"], ["semanas", "Semanas"], ["meses", "Meses"]] as [View, string][]).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`min-h-11 border-b-2 text-[13.5px] font-semibold transition ${view === k ? "border-current text-white" : "border-transparent text-white/50 hover:text-white"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 lg:min-h-[170px]">
        {view === "dias" && <YearMap today={today} studied={studied} accent={accent} />}
        {view === "semanas" && <Bars items={weeks} accent={accent} />}
        {view === "meses" && <Bars items={months} accent={accent} />}
      </div>
    </section>
  );
}

function YearMap({ today, studied, accent }: { today: Date; studied: (d: Date) => boolean; accent: string }) {
  const start = useMemo(() => addDays(startOfWeek(new Date(today.getTime())), -7 * (WEEKS - 1)), [today.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const scroller = useRef<HTMLDivElement>(null);
  // Abre nos dias mais recentes.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);
  const columns = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  return (
    <>
      <div ref={scroller} className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="flex min-w-[720px] gap-[4px] pb-1 pr-1">
          {columns.map((week, w) => {
            const first = week.find((d) => d.getDate() === 1);
            return (
              <div key={w} className="min-w-0 flex-1">
                <span className="block h-5 overflow-visible whitespace-nowrap text-[11px] text-white/50">{first && w < WEEKS - 1 ? shortMonth(first) : ""}</span>
                <div className="grid gap-[4px]">
                  {week.map((d) => {
                    const done = studied(d);
                    const isToday = d.getTime() === today.getTime();
                    return (
                      <span
                        key={dateKey(d)}
                        title={d > today ? undefined : `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })} · ${done ? "Estudou" : "Sem estudo registrado"}`}
                        className={`aspect-square rounded-[3px] ${d > today ? "" : done ? "" : "bg-white/[0.08]"} ${isToday ? "outline outline-1 outline-offset-1 outline-white/70" : ""}`}
                        style={done ? { background: accent } : undefined}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-[12px] text-white/45">Dias muito antigos podem não aparecer: o registro diário começou depois.</p>
    </>
  );
}

function Bars({ items, accent }: { items: Bar[]; accent: string }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ul className="flex h-[150px] items-end gap-2 lg:gap-4">
      {items.map((i) => (
        <li key={i.label} aria-label={`${i.label}: ${plural(i.count)}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
          <span aria-hidden className="text-[13px] font-semibold tabular-nums">{i.count || ""}</span>
          <span aria-hidden className="w-full max-w-[72px] rounded-t-[4px]" style={{ height: i.count ? `${(i.count / max) * 96}px` : 3, background: i.count ? accent : "rgb(255 255 255 / 0.1)" }} />
          <span aria-hidden className="text-[11.5px] text-white/55">{i.label}</span>
        </li>
      ))}
    </ul>
  );
}
