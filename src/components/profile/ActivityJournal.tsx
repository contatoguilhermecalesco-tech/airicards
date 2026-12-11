// Aba "Atividade" do seu perfil: um diário de estudo.
// - Esta semana vs. a anterior (cartas, acerto, tempo, dias)
// - Calendário das últimas semanas (dias estudados)
// - Próximos marcos (streak e cartas dominadas)
// - Diário por dia: sessões de estudo resumidas + duelos, rank, presentes
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Flame, GraduationCap } from "lucide-react";
import { useStudySessions, type StudySessionRecord } from "@/lib/performance-store";
import { nextStreakMilestone, type Streak } from "@/lib/flashcards-store";
import { useActivityRows, type FeedRow } from "@/components/ProfileActivityFeed";

const DAY = 86_400_000;
const WEEKS = 26;
const MASTERY_STEPS = [10, 25, 50, 100, 250, 500, 1000, 2500];

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function fmtMin(ms: number) {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
}
function dayTitle(ts: number) {
  const today = startOfDay(Date.now());
  if (ts === today) return "Hoje";
  if (ts === today - DAY) return "Ontem";
  return new Date(ts).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" });
}
function hhmm(ts: number) {
  return new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

type WeekStats = { cards: number; correct: number; total: number; ms: number; days: number };
function weekStats(sessions: StudySessionRecord[], from: number, to: number): WeekStats {
  const days = new Set<number>();
  const w: WeekStats = { cards: 0, correct: 0, total: 0, ms: 0, days: 0 };
  for (const s of sessions) {
    if (s.date < from || s.date >= to) continue;
    w.cards += s.cards;
    w.correct += s.correct;
    w.total += s.correct + s.wrong;
    w.ms += s.durationMs;
    days.add(startOfDay(s.date));
  }
  w.days = days.size;
  return w;
}

function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0 && now === 0) return null;
  if (before === 0) return <span className="text-[10.5px] font-semibold text-emerald-300">novo</span>;
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return <span className="text-[10.5px] font-semibold text-white/40">igual</span>;
  return (
    <span className={`text-[10.5px] font-semibold ${pct > 0 ? "text-emerald-300" : "text-rose-300"}`}>
      {pct > 0 ? "↑" : "↓"} {Math.abs(pct)}%
    </span>
  );
}

function Milestone({
  icon,
  label,
  have,
  goal,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  have: number;
  goal: number;
  accent: string;
}) {
  const pct = Math.min(100, Math.round((have / goal) * 100));
  return (
    <div className="flex items-center gap-3 rounded-lg bg-white/[0.045] px-3 py-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: `${accent}22`, color: accent }}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[13px] font-semibold text-white/90">{label}</p>
          <p className="shrink-0 text-[11px] tabular-nums text-white/50">
            {have}/{goal}
          </p>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: accent }} />
        </div>
      </div>
    </div>
  );
}

export function ActivityJournal({
  profileId,
  streak,
  mastered,
  accent,
}: {
  profileId: string | undefined;
  streak: Streak | null | undefined;
  mastered: number;
  accent: string;
}) {
  const sessions = useStudySessions();
  const events = useActivityRows(profileId);
  const today = startOfDay(Date.now());

  // Semana corrente = últimos 7 dias (inclui hoje); anterior = 7 antes disso.
  const thisWeek = useMemo(() => weekStats(sessions, today - 6 * DAY, today + DAY), [sessions, today]);
  const lastWeek = useMemo(() => weekStats(sessions, today - 13 * DAY, today - 6 * DAY), [sessions, today]);

  // Calendário: dias com estudo (histórico do streak + sessões gravadas).
  const cardsByDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of sessions) {
      const k = dayKey(new Date(s.date));
      m.set(k, (m.get(k) ?? 0) + Math.max(1, s.cards));
    }
    // Dias do streak sem sessão gravada: estudou, mas sem contagem (1).
    for (const k of Object.keys(streak?.history ?? {})) if (!m.has(k)) m.set(k, 1);
    // A sequência atual inteira conta como estudada (o histórico pode ter lacunas).
    if (streak?.current && streak.lastDay) {
      const [y, mo, d] = streak.lastDay.split("-").map(Number);
      const last = new Date(y, mo - 1, d).getTime();
      for (let i = 0; i < streak.current; i++) {
        const k = dayKey(new Date(last - i * DAY));
        if (!m.has(k)) m.set(k, 1);
      }
    }
    return m;
  }, [streak?.history, streak?.current, streak?.lastDay, sessions]);

  const weeks = useMemo(() => {
    const end = new Date(today);
    const lastSunday = today - end.getDay() * DAY; // coluna começa no domingo
    const start = lastSunday - (WEEKS - 1) * 7 * DAY;
    const cols: { ts: number; key: string }[][] = [];
    for (let w = 0; w < WEEKS; w++) {
      const col: { ts: number; key: string }[] = [];
      for (let d = 0; d < 7; d++) {
        const ts = start + (w * 7 + d) * DAY;
        col.push({ ts, key: dayKey(new Date(ts)) });
      }
      cols.push(col);
    }
    return cols;
  }, [today]);
  const activeDays = weeks.flat().filter((c) => c.ts <= today && (cardsByDay.get(c.key) ?? 0) > 0).length;

  function cellColor(n: number) {
    if (n <= 0) return "rgba(255,255,255,0.06)";
    if (n < 10) return `${accent}55`;
    if (n < 30) return `${accent}99`;
    return accent;
  }

  // Diário: agrupa sessões e eventos por dia.
  const days = useMemo(() => {
    const map = new Map<number, { sessions: StudySessionRecord[]; events: (FeedRow & { count?: number })[] }>();
    const get = (ts: number) => {
      const k = startOfDay(ts);
      if (!map.has(k)) map.set(k, { sessions: [], events: [] });
      return map.get(k)!;
    };
    for (const s of sessions) get(s.date).sessions.push(s);
    for (const e of events) {
      const day = get(e.when);
      const same = day.events.find((x) => x.title === e.title && x.detail === e.detail);
      if (same) same.count = (same.count ?? 1) + 1;
      else day.events.push({ ...e, count: 1 });
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]).slice(0, 14);
  }, [sessions, events]);

  const daysIn = (from: number) => {
    let n = 0;
    for (let i = 0; i < 7; i++) if ((cardsByDay.get(dayKey(new Date(from + i * DAY))) ?? 0) > 0) n++;
    return n;
  };
  const daysNow = daysIn(today - 6 * DAY);
  const daysBefore = daysIn(today - 13 * DAY);
  const studiedToday = (cardsByDay.get(dayKey(new Date(today))) ?? 0) > 0;
  const current = streak?.current ?? 0;
  const nextStreak = nextStreakMilestone(current);
  const nextMastery = MASTERY_STEPS.find((m) => m > mastered) ?? mastered + 1000;
  const acc = (w: WeekStats) => (w.total ? Math.round((w.correct / w.total) * 100) : 0);

  return (
    <div className="space-y-6">
      {/* Chamada do dia */}
      {!studiedToday && (
        <Link
          to="/study"
          className="flex items-center gap-3 rounded-xl px-4 py-3 transition hover:brightness-110"
          style={{ background: `linear-gradient(90deg, ${accent}33, ${accent}10)`, boxShadow: `inset 0 0 0 1px ${accent}55` }}
        >
          <Flame className="h-5 w-5 shrink-0 text-orange-300" strokeWidth={2.25} />
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-semibold text-white">
              {current > 0 ? `Estude hoje para manter seus ${current} dias seguidos` : "Comece uma sequência hoje"}
            </span>
            <span className="block text-[12px] text-white/60">Uma revisão rápida já conta para o dia.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-white/70" />
        </Link>
      )}

      {/* Esta semana */}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-[15px] font-semibold text-white">Últimos 7 dias</h3>
          <span className="text-[11.5px] text-white/45">comparado aos 7 anteriores</span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {[
            { label: "Cartas revisadas", v: thisWeek.cards ? String(thisWeek.cards) : "—", now: thisWeek.cards, before: lastWeek.cards },
            { label: "Acerto", v: thisWeek.total ? `${acc(thisWeek)}%` : "—", now: acc(thisWeek), before: acc(lastWeek) },
            { label: "Tempo estudando", v: thisWeek.ms ? fmtMin(thisWeek.ms) : "—", now: thisWeek.ms, before: lastWeek.ms },
            { label: "Dias com estudo", v: `${daysNow}/7`, now: daysNow, before: daysBefore },
          ].map((m) => (
            <div key={m.label}>
              <p className="text-[11px] text-white/50">{m.label}</p>
              <p className="flex items-baseline gap-2">
                <span className="text-[22px] font-bold tabular-nums text-white">{m.v}</span>
                <Delta now={m.now} before={m.before} />
              </p>
            </div>
          ))}
        </div>
      </section>

      {thisWeek.cards === 0 && lastWeek.cards === 0 && (
        <p className="-mt-4 text-[11px] text-white/40">Cartas, acerto e tempo aparecem a partir das próximas sessões de revisão.</p>
      )}

      {/* Calendário */}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-[15px] font-semibold text-white">Calendário de estudo</h3>
          <span className="text-[11.5px] text-white/45">
            {activeDays} dias nos últimos 6 meses · recorde {streak?.longest ?? 0} seguidos
          </span>
        </div>
        <div className="flex gap-[3px] pb-1">
          {weeks.map((col, i) => (
            <div key={i} className="flex min-w-0 flex-1 flex-col gap-[3px]">
              {col.map((c) => {
                const n = cardsByDay.get(c.key) ?? 0;
                const future = c.ts > today;
                return (
                  <span
                    key={c.key}
                    title={future ? "" : `${new Date(c.ts).toLocaleDateString("pt-BR")}: ${n > 0 ? (n > 1 ? `${n} cartas` : "estudou") : "sem estudo"}`}
                    className="block aspect-square w-full rounded-[3px]"
                    style={{
                      background: future ? "transparent" : cellColor(n),
                      boxShadow: c.ts === today ? "0 0 0 1.5px rgba(255,255,255,0.8)" : undefined,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-white/40">
          menos
          {[0, 5, 20, 40].map((n) => (
            <span key={n} className="block h-[10px] w-[10px] rounded-[2px]" style={{ background: cellColor(n) }} />
          ))}
          mais
        </div>
      </section>

      {/* Próximos marcos */}
      <section>
        <h3 className="mb-2 text-[15px] font-semibold text-white">Próximos marcos</h3>
        <div className="space-y-1.5">
          <Milestone
            icon={<Flame className="h-4 w-4" strokeWidth={2.5} />}
            label={`${nextStreak} dias seguidos · faltam ${Math.max(0, nextStreak - current)}`}
            have={current}
            goal={nextStreak}
            accent="#fb923c"
          />
          <Milestone
            icon={<GraduationCap className="h-4 w-4" strokeWidth={2.5} />}
            label={`${nextMastery} cartas dominadas · faltam ${Math.max(0, nextMastery - mastered)}`}
            have={mastered}
            goal={nextMastery}
            accent={accent}
          />
        </div>
      </section>

      {/* Diário */}
      <section>
        <h3 className="mb-2 text-[15px] font-semibold text-white">Diário</h3>
        {days.length === 0 ? (
          <p className="rounded-lg bg-white/[0.045] px-3 py-4 text-center text-[12.5px] text-white/50">
            Seu diário começa na próxima revisão. Cada sessão, duelo e conquista aparece aqui.
          </p>
        ) : (
          <ol className="space-y-4">
            {days.map(([ts, d]) => {
              const cards = d.sessions.reduce((a, s) => a + s.cards, 0);
              const correct = d.sessions.reduce((a, s) => a + s.correct, 0);
              const total = d.sessions.reduce((a, s) => a + s.correct + s.wrong, 0);
              const ms = d.sessions.reduce((a, s) => a + s.durationMs, 0);
              const decks = [...new Set(d.sessions.map((s) => s.deckName).filter(Boolean))];
              return (
                <li key={ts}>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45 first-letter:uppercase">
                    {dayTitle(ts)}
                  </p>
                  <div className="space-y-1.5">
                    {d.sessions.length > 0 && (
                      <div className="flex items-center gap-3 rounded-lg bg-white/[0.045] px-3 py-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: `${accent}22`, color: accent }}>
                          <BookOpen className="h-4 w-4" strokeWidth={2.5} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-white/90">
                            {cards} cartas em {d.sessions.length} {d.sessions.length === 1 ? "sessão" : "sessões"}
                          </p>
                          <p className="truncate text-[11.5px] text-white/50">
                            {total ? `${Math.round((correct / total) * 100)}% de acerto` : ""}
                            {ms ? ` · ${fmtMin(ms)}` : ""}
                            {decks.length ? ` · ${decks.slice(0, 2).join(", ")}${decks.length > 2 ? ` +${decks.length - 2}` : ""}` : ""}
                          </p>
                        </div>
                      </div>
                    )}
                    {d.events.map((e) => {
                      const Icon = e.icon;
                      return (
                        <div key={e.id} className="flex items-center gap-3 rounded-lg bg-white/[0.045] px-3 py-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: `${e.tone}22`, color: e.tone }}>
                            <Icon className="h-4 w-4" strokeWidth={2.5} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-semibold text-white/90">
                              {e.title}
                              {(e.count ?? 1) > 1 && <span className="ml-1.5 text-[11px] font-semibold text-white/45">×{e.count}</span>}
                            </p>
                            {e.detail && <p className="truncate text-[11.5px] text-white/50">{e.detail}</p>}
                          </div>
                          <span className="shrink-0 text-[11px] tabular-nums text-white/40">{hhmm(e.when)}</span>
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
