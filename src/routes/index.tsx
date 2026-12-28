import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, Flame, Gem } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWallet } from "@/lib/wallet-store";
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
import { useCycleWeek } from "@/lib/cycle";
import { TrailCard } from "@/components/home/TrailCard";
import { PlayStrip } from "@/components/home/PlayStrip";
import reviewArt from "@/assets/desafios/review_n-splash.webp";
import studyArt from "@/assets/desafios/study_session-splash.webp";
import doneArt from "@/assets/desafios/final-splash.webp";
import { StreakRiskLine, nextAgendaItem, streakRisk, useTodayAgenda } from "@/components/home/TodayAgenda";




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

function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  if (hour >= 18 && hour < 23) return "Boa noite";
  return "Boa madrugada";
}

const HERO_BUTTON = "h-12 w-full rounded-xl text-[15px] font-semibold lg:w-auto lg:min-w-[260px]";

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
  const salute = greetingFor(hour);
  const name = profile?.name ?? "";
  const cycle = useCycleWeek();

  const wallet = useWallet();

  const dailyTarget = Math.max(1, due + reviewedToday);
  const pctLabel = Math.round(Math.min(1, reviewedToday / dailyTarget) * 100);
  const agenda = useTodayAgenda({ due, reviewedToday });
  const friends = profile ? PROFILES.filter((p) => p.id !== profile.id) : [];
  const next = nextAgendaItem(agenda);
  const risk = streakRisk(streak);
  const pending = agenda.filter((i) => !i.done).length;
  const heroArt = due > 0 ? reviewArt : pending > 0 || cards.length === 0 ? studyArt : doneArt;


  return (
    <main className="home-page overflow-x-clip pb-28">
      <AiriDailyBriefing />

      {/* Destaque: a arte sobe por trás do menu e some no fundo da página */}
      <section aria-label="Revisões de hoje" className="home-hero relative isolate">
        <img
          key={heroArt}
          src={heroArt}
          alt=""
          fetchPriority="high"
          className="home-hero-art pointer-events-none absolute right-0 -top-24 -z-10 h-[calc(100%+6rem)] w-full object-cover object-[69%_30%] lg:max-w-[1240px] lg:object-[50%_32%]"
        />
        <div className="mx-auto flex min-h-[420px] max-w-xl flex-col px-5 pt-4 lg:min-h-[470px] lg:max-w-[1100px] lg:px-8 lg:pt-8">
          <header>
            <h1 className="text-[17px] font-semibold leading-tight text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,.6)] lg:text-[20px]">{salute}{name ? `, ${name}` : ""}</h1>
          </header>

          <div className="mt-auto max-w-[460px] pb-2 pt-40 lg:pb-8">
            <nav aria-label="Seu progresso" className="flex items-center gap-4 text-[13px] font-semibold tabular-nums text-white [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">
              <Link to="/streak" aria-label={`Sequência de ${streak.current} ${streak.current === 1 ? "dia" : "dias"}`} className="flex min-h-9 items-center gap-1.5 transition hover:text-warning">
                <Flame className="h-4 w-4 text-warning" /> {streak.current} {streak.current === 1 ? "dia" : "dias"}
              </Link>
              <Link to="/carteira" aria-label="Seus Arlys" className="flex min-h-9 items-center gap-1.5 transition hover:text-primary">
                <Gem className="h-4 w-4 text-primary" /> {wallet.loaded ? wallet.crystals.toLocaleString("pt-BR") : "—"}
              </Link>
            </nav>
            <h2 className="mt-1 text-[32px] font-bold leading-[1.08] text-white lg:text-[46px]">{due > 0 ? "Hora de aprender" : pending === 0 ? "Tudo em dia!" : "Quase lá"}</h2>
            <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-white/75">
              {cards.length === 0 ? "Adicione seu primeiro deck e comece sua jornada." : due > 0 ? `${due} carta${due === 1 ? "" : "s"} esperando por você.` : next ? `Revisões em dia. Falta: ${next.label.charAt(0).toLowerCase()}${next.label.slice(1)}.` : nextDueInMs !== null ? `Sua próxima revisão estará disponível em ${formatNextIn(nextDueInMs)}.` : "Você concluiu suas revisões por enquanto. Que tal aprender algo novo?"}
            </p>
            {reviewedToday > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[12px] text-white/70"><span>{reviewedToday} revisadas hoje</span><span className="font-semibold tabular-nums text-white">{pctLabel}%</span></div>
                <div role="progressbar" aria-label="Progresso das revisões de hoje" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pctLabel} className="h-1 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-primary transition-all duration-700 motion-reduce:transition-none" style={{ width: `${pctLabel}%` }} />
                </div>
              </div>
            )}
            {risk && <div className="mt-4"><StreakRiskLine text={risk} /></div>}
            <div className="mt-5">
              {cards.length === 0 ? (
                <Button asChild className={HERO_BUTTON}><Link to="/library">Criar meu primeiro deck <ArrowRight /></Link></Button>
              ) : due > 0 ? (
                <Button onClick={() => setConfirmOpen(true)} className={HERO_BUTTON}>Começar a estudar <ArrowRight /></Button>
              ) : next ? (
                <Button asChild className={HERO_BUTTON}><Link to={next.to}>{next.cta} <ArrowRight /></Link></Button>
              ) : (
                <Button asChild variant="secondary" className={HERO_BUTTON}><Link to="/library">Explorar meus decks <BookOpen /></Link></Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-7 max-w-xl space-y-9 px-5 lg:max-w-[1100px] lg:space-y-12 lg:px-8">
        <PlayStrip agenda={agenda} />

        <div className="grid items-start gap-9 lg:grid-cols-2 lg:gap-14">
          <div className="min-w-0 space-y-7">
            {friends.length > 0 && <FriendsList friends={friends} />}
            <section aria-label="Airi diz" className={`home-airi ${risk ? "max-lg:hidden" : ""}`}>
              {airiMood === "pending" && hour >= 8 && hour < 18 && due === 0 && reviewedToday === 0 ? (
                <AiriFocusBanner mood={({ 0: "missions_pending", 1: "reading", 2: "listening", 3: "speaking", 4: "grammar", 5: "writing", 6: "missions_pending" } as Record<number, AiriFocusMood>)[new Date().getDay()]} />
              ) : (
                <AiriSpeech mood={airiMood} to={airiMood === "done" ? "/streak" : "/review"} detail={`${AIRI_DETAIL[airiMood]} · ${streak.current} ${streak.current === 1 ? "dia" : "dias"} seguidos`} />
              )}
            </section>
          </div>
          {cycle && <TrailCard week={cycle.week} grammar={cycle.grammar} />}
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
