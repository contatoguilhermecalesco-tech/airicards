// Aba Estudos: o treino de hoje em cena, a semana em cartazes e os modos extras.
import { useEffect, useRef, type CSSProperties } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Check, Headphones, Mic, PenLine, SpellCheck, type LucideIcon } from "lucide-react";

import talkArt from "@/assets/desafios/correct_n-splash.webp";
import examArt from "@/assets/home/prova.webp";
import { AIRI_FOCUS_CONFIG, type StudySkill } from "@/components/AiriMascot";
import { Button } from "@/components/ui/button";
import { useAppSettings } from "@/lib/app-settings";
import { useGrammarProgress } from "@/lib/grammar-store";
import { useStudyHistory } from "@/lib/study-history-store";
import { useWritings } from "@/lib/writing-store";

type Day = { skill: StudySkill; day: string; name: string; desc: string; icon: LucideIcon };

/** De segunda a sexta, um treino por dia. */
const DAYS: Day[] = [
  { skill: "reading", day: "Segunda", name: "Reading", desc: "Textos guiados e interpretação.", icon: BookOpen },
  { skill: "listening", day: "Terça", name: "Listening", desc: "Escuta com áudios e transcrições.", icon: Headphones },
  { skill: "speaking", day: "Quarta", name: "Speaking", desc: "Fala guiada e prática de pronúncia.", icon: Mic },
  { skill: "grammar", day: "Quinta", name: "Gramática", desc: "Regras e exercícios práticos.", icon: SpellCheck },
  { skill: "writing", day: "Sexta", name: "Writing", desc: "Redação com correção por IA.", icon: PenLine },
];

const DAY_MS = 86_400_000;

/** Último treino concluído de cada habilidade. */
function useLastTraining(): Record<StudySkill, number> {
  const latest = (times: number[]) => times.reduce((a, b) => Math.max(a, b), 0);
  return {
    reading: latest(useStudyHistory("reading").map((e) => e.createdAt)),
    listening: latest(useStudyHistory("listening").map((e) => e.createdAt)),
    speaking: latest(useStudyHistory("speaking").map((e) => e.createdAt)),
    grammar: latest(useGrammarProgress().attempts.map((a) => a.completedAt)),
    writing: latest(useWritings().map((w) => w.createdAt)),
  };
}

export function StudyHub() {
  const { exam_visible } = useAppSettings();
  const last = useLastTraining();

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekday = (today.getDay() + 6) % 7; // 0 = segunda
  const monday = new Date(today);
  monday.setDate(today.getDate() - weekday);

  const current = DAYS[weekday] as Day | undefined; // vazio no fim de semana
  const focus = AIRI_FOCUS_CONFIG[current?.skill ?? "missions_pending"];
  const doneToday = current ? last[current.skill] >= today.getTime() : false;
  const next = DAYS[weekday + 1] as Day | undefined;
  const doneCount = DAYS.filter((d) => last[d.skill] >= monday.getTime()).length;

  const title = !current ? "Fim de semana de imersão!" : doneToday ? "Treino de hoje feito!" : focus.title;
  const detail = !current
    ? "Escolha uma habilidade para revisar livremente ou pratique com seus flashcards."
    : doneToday
      ? next
        ? `Amanhã é dia de ${next.name}. Se quiser, adiante ou treine mais um pouco.`
        : "Semana de treinos encerrada. Bom descanso, ou treine mais um pouco."
      : focus.detail;

  return (
    <main className="home-page relative isolate overflow-x-clip pb-28" style={{ "--skill": focus.badgeColor } as CSSProperties}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[720px]"
        style={{ background: "radial-gradient(ellipse 62% 50% at 50% 44%, color-mix(in oklab, var(--skill) 34%, transparent), transparent 75%)" }}
      />
      <div className="mx-auto max-w-xl px-5 pt-6 lg:max-w-[1080px] lg:px-8 lg:pt-10">
        {/* ------------------------- Treino de hoje ------------------------- */}
        <section aria-labelledby="study-title" className="lg:grid lg:grid-cols-[1fr_auto] lg:items-center lg:gap-12">
          <img src={focus.img} alt="" className="mx-auto h-[230px] w-[230px] object-contain lg:order-2 lg:mr-10 lg:h-[340px] lg:w-[340px]" />
          <div className="mt-4 text-center lg:mt-0 lg:text-left">
            <p className="text-[14px] font-semibold" style={{ color: "var(--skill)" }}>
              {today.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase())}
              {current && ` · ${current.name}`}
            </p>
            <h1 id="study-title" className="mt-2 text-balance text-[30px] font-bold leading-[1.12] text-white lg:text-[46px]">{title}</h1>
            <p className="mx-auto mt-3 max-w-[46ch] text-[14.5px] leading-relaxed text-white/70 lg:mx-0 lg:text-[16px]">{detail}</p>
            <Button asChild variant={doneToday ? "secondary" : "default"} className="mt-5 h-12 w-full rounded-xl text-[15px] font-semibold lg:w-auto lg:min-w-[240px]">
              <Link to={current ? focus.route : "/review"}>
                {!current ? "Revisar agora" : doneToday ? "Treinar de novo" : "Iniciar treino"} <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>

        {/* ----------------------------- Semana ----------------------------- */}
        <section aria-labelledby="study-week" className="mt-11">
          <div className="flex items-baseline justify-between">
            <h2 id="study-week" className="text-[15px] font-semibold">Sua semana de inglês</h2>
            <span className="text-[13px] tabular-nums text-white/60">{doneCount} de {DAYS.length} feitos</span>
          </div>
          <WeekStrip todayIdx={weekday}>
            {DAYS.map((d, i) => (
              <WeekTile
                key={d.skill}
                item={d}
                date={new Date(monday.getTime() + i * DAY_MS + DAY_MS / 2).getDate()}
                isToday={i === weekday}
                done={last[d.skill] >= monday.getTime()}
              />
            ))}
          </WeekStrip>
        </section>

        {/* --------------------------- Modos extras -------------------------- */}
        <section aria-labelledby="study-more" className="mt-11">
          <h2 id="study-more" className="text-[15px] font-semibold">Vá além</h2>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <WideTile to="/study/parabel" art={talkArt} focus="100% 30%" tag="Novo modo · Parabel" title="Inglês para a vida real" detail="Entre em situações reais, responda livremente e receba feedback da IA." />
            {exam_visible && (
              <WideTile to="/exam" art={examArt} focus="50% 26%" tag="Mensal" title="Prova de nivelamento" detail="25 questões para diagnosticar seu nível CEFR." />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

/** No celular a faixa rola de lado e abre com o treino de hoje à vista. */
function WeekStrip({ todayIdx, children }: { todayIdx: number; children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = ref.current;
    const tile = el?.children[todayIdx] as HTMLElement | undefined;
    if (el && tile) el.scrollLeft = tile.offsetLeft - (el.clientWidth - tile.clientWidth) / 2;
  }, [todayIdx]);
  return (
    <ul ref={ref} className="relative -mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
      {children}
    </ul>
  );
}

function WeekTile({ item, date, isToday, done }: { item: Day; date: number; isToday: boolean; done: boolean }) {
  const look = AIRI_FOCUS_CONFIG[item.skill];
  const Icon = item.icon;
  return (
    <li className="w-[150px] shrink-0 lg:w-auto" style={{ "--skill": look.badgeColor } as CSSProperties}>
      <Link
        to={look.route}
        aria-current={isToday ? "date" : undefined}
        className="group relative flex h-[268px] flex-col overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary lg:h-[300px]"
        style={{ background: "linear-gradient(to bottom, color-mix(in oklab, var(--skill) 46%, #121116), color-mix(in oklab, var(--skill) 12%, #121116) 72%)" }}
      >
        <span className="flex items-center justify-between px-3 pt-3 text-[12.5px] font-semibold text-white">
          <span>{isToday ? "Hoje" : item.day.slice(0, 3)} <span className="tabular-nums text-white/70">{date}</span></span>
          {done && (
            <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-300 text-emerald-950"><Check aria-hidden className="h-4 w-4" strokeWidth={3} /></span>
          )}
        </span>
        <img src={look.img} alt="" loading="lazy" decoding="async" className="mx-auto mt-1 h-[132px] w-[136px] object-contain transition duration-300 motion-safe:group-hover:scale-105 lg:h-[158px] lg:w-[170px]" />
        <span className="mt-auto block px-3 pb-3">
          <span className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            <Icon aria-hidden className="h-4 w-4 shrink-0" style={{ color: "var(--skill)" }} /> {item.name}
          </span>
          <span className="mt-1 block min-h-[2.7em] text-[12.5px] leading-snug text-white/70">{done ? "Feito nesta semana" : item.desc}</span>
        </span>
        <span aria-hidden className="absolute inset-0 rounded-xl transition" style={{ boxShadow: isToday ? "inset 0 0 0 2px var(--skill)" : "inset 0 0 0 1px rgb(255 255 255 / 0.08)" }} />
      </Link>
    </li>
  );
}

function WideTile({ to, art, focus, tag, title, detail }: { to: LinkProps["to"]; art: string; focus: string; tag: string; title: string; detail: string }) {
  return (
    <Link to={to} className="group relative flex h-[168px] items-end overflow-hidden rounded-xl bg-[#0c0b12] outline-none focus-visible:ring-2 focus-visible:ring-primary lg:h-[190px]">
      <span aria-hidden className="absolute inset-y-0 right-0 w-[56%] overflow-hidden">
        <img src={art} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 motion-safe:group-hover:scale-105" style={{ objectPosition: focus }} />
        <span className="absolute inset-0 bg-gradient-to-r from-[#0c0b12] via-[#0c0b12]/35 to-transparent" />
      </span>
      <span className="relative block w-[59%] p-4 lg:w-[56%] lg:p-5">
        <span className="block text-[12.5px] font-semibold text-[#cdb6ff]">{tag}</span>
        <span className="mt-1 block text-[18px] font-semibold leading-tight text-white">{title}</span>
        <span className="mt-1.5 block text-[12.5px] leading-snug text-white/75">{detail}</span>
      </span>
    </Link>
  );
}
