import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight, ChevronRight, Moon, Sun, Sunrise, Sunset, Sparkles, Flame, BookOpen, Target, Check, Gem } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/lib/wallet-store";
import { RankEmblem } from "@/components/RankBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useStore,
  useCardsReviewedToday,
  useStreak,
  isDueForReview,
} from "@/lib/flashcards-store";
import { PROFILES, useCurrentProfile } from "@/lib/profile";
import { FriendsList } from "@/components/profile/FriendsList";
import { AiriFocusBanner, AiriSpeech, useAiriMood, type AiriFocusMood } from "@/components/AiriMascot";
import { AiriDailyBriefing } from "@/components/AiriDailyBriefing";
import { AiriLightningCard } from "@/components/AiriLightningChallenge";
import { useCycleWeek, getTodayFocus } from "@/lib/cycle";
import { useRank, TIER_LABEL, DIVISION_ROMAN, isElite } from "@/lib/rank-store";
import { StreakRiskLine, TodayList, nextAgendaItem, streakRisk, useTodayAgenda } from "@/components/home/TodayAgenda";




const AIRI_DETAIL = { done: "Chama protegida hoje", lost: "Recomece hoje", urgent: "Poucas horas restantes", pending: "Uma revisão rápida mantém a chama" } as const;

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({ meta: [
    { title: "Seu inglês de hoje | airi" },
    { name: "description", content: "Sua rotina de inglês com revisões, foco diário e a companhia da Airi." },
    { property: "og:title", content: "Seu inglês de hoje | airi" },
    { property: "og:description", content: "Revisões inteligentes e uma nova etapa de inglês a cada dia." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});

type Greeting = { salute: string; icon: React.ReactNode; eyebrow: string };

function greetingFor(hour: number): Greeting {
  if (hour >= 5 && hour < 12)
    return {
      salute: "Bom dia",
      eyebrow: "Manhã",
      icon: <Sunrise className="h-5 w-5 text-warning" strokeWidth={2.25} />,
    };
  if (hour >= 12 && hour < 18)
    return {
      salute: "Boa tarde",
      eyebrow: "Tarde",
      icon: <Sun className="h-5 w-5 text-warning" strokeWidth={2.25} />,
    };
  if (hour >= 18 && hour < 23)
    return {
      salute: "Boa noite",
      eyebrow: "Noite",
      icon: <Sunset className="h-5 w-5 text-warning" strokeWidth={2.25} />,
    };
  return {
    salute: "Boa madrugada",
    eyebrow: "Madrugada",
    icon: <Moon className="h-5 w-5 text-primary" strokeWidth={2.25} />,
  };
}

function formatNextIn(ms: number): string {
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days === 1) return "1 dia";
  return `${days} dias`;
}

// Reusable Liquid Glass surface — rim light + subtle depth, kept crisp
function Home() {
  const profile = useCurrentProfile();
  const cards = useStore((s) => s.cards);
  const reviewedToday = useCardsReviewedToday();
  const streak = useStreak();
  const airiMood = useAiriMood();
  const now = useMemo(() => Date.now(), [cards]);
  const due = useMemo(
    () => cards.filter((c) => isDueForReview(c, now)).length,
    [cards, now],
  );
  const nextDueInMs = useMemo(() => {
    const futures = cards.map((c) => c.dueAt).filter((t) => t > now);
    if (futures.length === 0) return null;
    return Math.min(...futures) - now;
  }, [cards, now]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const navigate = useNavigate();

  const hour = new Date().getHours();
  const { salute, icon, eyebrow } = greetingFor(hour);
  const name = profile?.name ?? "";
  const cycle = useCycleWeek();
  const todayFocus = getTodayFocus();

  // Rank do perfil
  const rank = useRank();
  const wallet = useWallet();

  const dailyTarget = Math.max(1, due + reviewedToday);
  const pctLabel = Math.round(Math.min(1, reviewedToday / dailyTarget) * 100);
  const agenda = useTodayAgenda({ due, reviewedToday });
  const friends = profile ? PROFILES.filter((p) => p.id !== profile.id) : [];
  const next = nextAgendaItem(agenda);
  const risk = streakRisk(streak);
  const pending = agenda.filter((i) => !i.done).length;


  return (
    <main className="home-page mx-auto max-w-xl px-5 pb-28 pt-7 lg:max-w-[1100px] lg:px-8 lg:pt-10">
      <AiriDailyBriefing />
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-1 hidden items-center gap-2 text-xs text-muted-foreground lg:flex">{icon} {eyebrow}</p>
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{salute}{name ? `, ${name}` : ""}</h1>
        </div>
        <span className="hidden text-xs text-muted-foreground lg:block">Seu inglês, um dia de cada vez.</span>
        <Link to="/streak" aria-label={`Sequência de ${streak.current} dias`} className="flex shrink-0 items-center gap-1 rounded-full border border-warning/25 bg-warning/[0.08] px-2.5 py-1 text-[13px] font-semibold tabular-nums text-warning lg:hidden">
          <Flame className="h-4 w-4" /> {streak.current}
        </Link>
      </header>

      <nav aria-label="Seu progresso" className="mt-6 hidden grid-cols-3 lg:grid divide-x divide-border border-y border-border py-3">
        <Button asChild variant="ghost" className="h-auto min-h-12 justify-start gap-2 px-1 sm:px-3">
          <Link to="/streak"><Flame className="text-warning" /><span className="min-w-0 text-left"><span className="block text-sm font-semibold">{streak.current} {streak.current === 1 ? "dia" : "dias"}</span><span className="block text-[11px] font-normal text-muted-foreground">Sequência</span></span></Link>
        </Button>
        <Button asChild variant="ghost" className="h-auto min-h-12 justify-start gap-2 px-2 sm:px-3">
          <Link to="/rank"><span className="w-8 shrink-0"><RankEmblem tier={rank.tier} division={rank.division} size={32} /></span><span className="min-w-0 text-left"><span className="block truncate text-xs font-semibold">{TIER_LABEL[rank.tier]} {!isElite(rank.tier) && DIVISION_ROMAN[rank.division as 1 | 2 | 3 | 4]}</span><span className="block text-[11px] font-normal text-muted-foreground">Seu rank</span></span></Link>
        </Button>
        <Button asChild variant="ghost" className="h-auto min-h-12 justify-start gap-2 px-2 sm:px-3">
          <Link to="/carteira"><Gem className="text-primary" /><span className="min-w-0 text-left"><span className="block text-sm font-semibold tabular-nums">{wallet.loaded ? wallet.crystals.toLocaleString("pt-BR") : "—"}</span><span className="block text-[11px] font-normal text-muted-foreground">Arlys</span></span></Link>
        </Button>
      </nav>

      <div className="mt-5 grid items-start gap-7 lg:mt-7 lg:grid-cols-[1.35fr_1fr] lg:gap-9">
        <div className="min-w-0">
          <section aria-label="Revisões de hoje" className="home-review relative overflow-hidden rounded-3xl border border-primary/20 p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs font-medium text-primary"><BookOpen className="h-4 w-4" /> Hoje</p>
              <span className={`text-[11px] text-muted-foreground ${reviewedToday === 0 ? "max-lg:hidden" : ""}`}>{reviewedToday} revisadas hoje</span>
            </div>
            <h2 className="mt-5 text-[28px] font-semibold leading-tight sm:text-[32px]">{due > 0 ? "Hora de aprender" : pending === 0 ? "Tudo em dia!" : "Quase lá"}</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {cards.length === 0 ? "Adicione seu primeiro deck e comece sua jornada." : due > 0 ? `${due} carta${due === 1 ? "" : "s"} esperando por você.` : next ? `Revisões em dia. Falta: ${next.label.charAt(0).toLowerCase()}${next.label.slice(1)}.` : nextDueInMs !== null ? `Sua próxima revisão estará disponível em ${formatNextIn(nextDueInMs)}.` : "Você concluiu suas revisões por enquanto. Que tal aprender algo novo?"}
            </p>
            <div className={`mt-6 ${reviewedToday === 0 ? "max-lg:hidden" : ""}`}>
              <div className="mb-2 flex justify-between text-xs"><span className="text-muted-foreground">Progresso de hoje</span><span className="font-semibold tabular-nums text-primary">{pctLabel}%</span></div>
              <div role="progressbar" aria-label="Progresso das revisões de hoje" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pctLabel} className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-primary transition-all duration-700 motion-reduce:transition-none" style={{ width: `${pctLabel}%` }} />
              </div>
            </div>
            <div className="mt-6">
              {cards.length === 0 ? (
                <Button asChild className="h-12 w-full rounded-xl"><Link to="/library">Criar meu primeiro deck <ArrowRight /></Link></Button>
              ) : due > 0 ? (
                <Button onClick={() => setConfirmOpen(true)} className="h-12 w-full rounded-xl font-semibold">Começar a estudar <ArrowRight /></Button>
              ) : next ? (
                <Button asChild className="h-12 w-full rounded-xl font-semibold"><Link to={next.to}>{next.cta} <ArrowRight /></Link></Button>
              ) : (
                <Button asChild variant="secondary" className="h-12 w-full rounded-xl"><Link to="/library">Explorar meus decks <BookOpen /></Link></Button>
              )}
            </div>
            {(risk || agenda.some((i) => i.key !== "review")) && (
              <div className="mt-5 space-y-3 border-t border-border/60 pt-4">
                {risk && <StreakRiskLine text={risk} />}
                <TodayList items={agenda} skip="review" />
              </div>
            )}
          </section>

          <section aria-label="Airi diz" className={`home-airi mt-6 ${risk ? "max-lg:hidden" : ""}`}>
            {airiMood === "pending" && hour >= 8 && hour < 18 && due === 0 && reviewedToday === 0 ? (
              <AiriFocusBanner mood={({ 0: "missions_pending", 1: "reading", 2: "listening", 3: "speaking", 4: "grammar", 5: "writing", 6: "missions_pending" } as Record<number, AiriFocusMood>)[new Date().getDay()]} />
            ) : (
              <AiriSpeech mood={airiMood} to={airiMood === "done" ? "/streak" : "/review"} detail={`${AIRI_DETAIL[airiMood]} · ${streak.current} ${streak.current === 1 ? "dia" : "dias"} seguidos`} />
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-7">
          <section aria-labelledby="home-activities-title" className="home-activities">
            <h2 id="home-activities-title" className="mb-3 hidden text-sm font-semibold lg:block">Desafios de hoje</h2>
            <AiriLightningCard />
            <Button asChild variant="ghost" className="mt-2 h-auto min-h-20 w-full justify-start gap-3 rounded-2xl border border-border bg-surface px-4 py-4 whitespace-normal max-lg:hidden">
              <Link to="/desafios"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warning/10 text-warning"><Target /></span><span className="min-w-0 flex-1 text-left"><span className="block text-sm font-semibold">Missões diárias</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Pratique e conquiste recompensas</span></span><ChevronRight className="text-muted-foreground" /></Link>
            </Button>
          </section>

          {friends.length > 0 && (
            <div className="lg:hidden">
              <FriendsList friends={friends} />
            </div>
          )}

          {cycle && (
            <section aria-labelledby="home-trail-title" className="border-t border-border pt-5">
              <div className="flex items-center justify-between gap-3"><h2 id="home-trail-title" className="text-sm font-semibold">Sua trilha de aprendizado</h2><span className="shrink-0 text-xs text-muted-foreground">{cycle.week} / 8</span></div>
              <div className="mt-4 flex gap-1.5" aria-label={`Semana ${cycle.week} de 8`}>
                {Array.from({ length: 8 }, (_, index) => {
                  const step = index + 1;
                  return <span key={step} className={`grid h-7 min-w-0 flex-1 place-items-center rounded-md text-[10px] tabular-nums ${step === cycle.week ? "bg-primary text-primary-foreground font-bold" : step < cycle.week ? "bg-primary/10 text-primary" : "bg-surface-elevated text-muted-foreground"}`}>{step < cycle.week ? <Check className="h-3 w-3" /> : step}</span>;
                })}
              </div>
              <p className="mt-4 text-sm font-medium">{cycle.grammar.topic}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{cycle.grammar.application}</p>
              <p className="mt-3 flex items-center gap-2 text-xs text-study-listening"><Sparkles className="h-3.5 w-3.5 shrink-0" /> Hoje · {todayFocus.label}</p>
              <Button asChild variant="link" className="mt-2 h-11 px-0 text-xs"><Link to="/study">Ver minha trilha <ArrowRight /></Link></Button>
            </section>
          )}
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Iniciar sessão agora?</AlertDialogTitle><AlertDialogDescription>Você tem {due} carta{due === 1 ? "" : "s"} para revisar. As cartas voltam de minutos em minutos, então sempre haverá algo novo para praticar.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmOpen(false); void navigate({ to: "/review" }); }}>Iniciar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
