// Home → "Sua trilha": as 4 etapas do ciclo de 8 semanas, o tema da vez e a semana em dias.
// Visual aberto, sem caixas: só tipografia, uma linha de progresso e cor.
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Coffee, Globe2, GraduationCap, Headphones, Mic, PenLine, type LucideIcon } from "lucide-react";

import { DAYS_OF_WEEK, GRAMMAR_BLOCKS, type GrammarBlock } from "@/lib/cycle";

type DayId = (typeof DAYS_OF_WEEK)[number]["id"];

const DAY_META: Record<DayId, { short: string; name: string; Icon: LucideIcon; color: string; to: string }> = {
  mon: { short: "S", name: "Leitura", Icon: BookOpen, color: "var(--study-reading)", to: "/study/reading" },
  tue: { short: "T", name: "Escuta", Icon: Headphones, color: "var(--study-listening)", to: "/study/listening" },
  wed: { short: "Q", name: "Fala", Icon: Mic, color: "var(--study-speaking)", to: "/study/speaking" },
  thu: { short: "Q", name: "Gramática", Icon: GraduationCap, color: "var(--study-grammar)", to: "/study/grammar" },
  fri: { short: "S", name: "Escrita", Icon: PenLine, color: "var(--study-writing)", to: "/study/writing" },
  sat: { short: "S", name: "Imersão", Icon: Globe2, color: "#f0abfc", to: "/study" },
  sun: { short: "D", name: "Dia leve", Icon: Coffee, color: "#fbbf24", to: "/study" },
};
const WEEK_ORDER: DayId[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export function TrailCard({ week, grammar }: { week: number; grammar: GrammarBlock }) {
  const stageIdx = Math.max(0, GRAMMAR_BLOCKS.findIndex((b) => b.topic === grammar.topic));
  const todayId = DAYS_OF_WEEK[new Date().getDay()].id;
  const today = DAY_META[todayId];

  return (
    <section aria-labelledby="home-trail-title" className="pt-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="home-trail-title" className="text-[13px] font-medium text-muted-foreground">
          Sua trilha
        </h2>
        <Link to="/study" className="text-[12px] text-muted-foreground transition hover:text-foreground">
          Semana {week} de 8 →
        </Link>
      </div>

      {/* Tema da vez */}
      <p className="mt-3 text-[22px] font-semibold leading-tight tracking-tight text-foreground">{grammar.topic}</p>
      <p className="mt-1 text-[13.5px] text-muted-foreground">{grammar.application}</p>

      {/* Progresso do ciclo: 8 semanas numa linha só */}
      <div className="mt-5 flex gap-1" aria-label={`Semana ${week} de 8`}>
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            className={`h-[3px] flex-1 rounded-full ${i + 1 < week ? "bg-primary/70" : i + 1 === week ? "bg-primary" : "bg-white/10"} ${i % 2 === 1 && i < 7 ? "mr-1.5" : ""}`}
          />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 text-[11px]">
        {GRAMMAR_BLOCKS.map((b, i) => (
          <span key={b.topic} className={i === stageIdx ? "font-medium text-foreground" : "text-muted-foreground/60"}>
            {["Presente", "Passado", "Perfeito", "Conexões"][i]}
          </span>
        ))}
      </div>

      {/* A semana em dias */}
      <div className="mt-6 flex items-end justify-between" aria-label="Foco de cada dia da semana">
        {WEEK_ORDER.map((id) => {
          const d = DAY_META[id];
          const isToday = id === todayId;
          return (
            <div key={id} className="flex w-8 flex-col items-center gap-1.5" title={d.name}>
              <d.Icon
                className={`h-[18px] w-[18px] transition ${isToday ? "" : "opacity-45"}`}
                strokeWidth={isToday ? 2.5 : 2}
                style={{ color: d.color }}
              />
              <span className={`text-[11px] ${isToday ? "font-semibold text-foreground" : "text-muted-foreground/60"}`}>
                {d.short}
              </span>
              <span
                aria-hidden
                className={`h-[2px] w-4 rounded-full ${isToday ? "" : "opacity-0"}`}
                style={{ background: d.color }}
              />
            </div>
          );
        })}
      </div>

      {/* Hoje */}
      <Link
        to={today.to}
        className="group mt-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4"
      >
        <span className="text-[14px] text-muted-foreground">
          Hoje é dia de{" "}
          <span className="font-semibold" style={{ color: today.color }}>
            {today.name.toLowerCase()}
          </span>
        </span>
        <ArrowRight
          className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5"
          style={{ color: today.color }}
        />
      </Link>
    </section>
  );
}
