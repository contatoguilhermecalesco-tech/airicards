// Bloco "Hoje" do Início: o que falta fazer hoje, em ordem de importância.
// O primeiro item pendente vira o botão do destaque; os outros aparecem na faixa "Jogar agora".
import { useFeatureEnabled } from "@/lib/app-settings";
import { BookOpen, FileText, Flame, Swords, Target } from "lucide-react";
import type { ReactNode } from "react";

import { useDailyMissions } from "@/lib/daily-missions";
import { getMonthKey, hasCompletedExamThisMonth, monthLabel, useExamState } from "@/lib/exam-store";
import { localDayKeys, type Streak } from "@/lib/flashcards-store";
import { useCurrentProfile } from "@/lib/profile";
import { profileMeta, useFriendlyDuel, useRival, useWeeklyDuel, type Duel, type ProfileId } from "@/lib/social-store";

export type AgendaItem = {
  key: "review" | "duel" | "exam" | "missions";
  label: string;
  detail?: string;
  done: boolean;
  to: "/review" | "/duel" | "/exam" | "/desafios";
  cta: string;
  icon: ReactNode;
};

/** O duelo espera uma ação minha? */
function myTurn(duel: Duel | null, meId: string | undefined): boolean {
  if (!duel || !meId || duel.status !== "active") return false;
  if (duel.phase === "awaiting_deck") return duel.opponent === meId;
  return !duel.finishedBy.includes(meId);
}

export function useTodayAgenda({ due, reviewedToday }: { due: number; reviewedToday: number }): AgendaItem[] {
  const duelsOn = useFeatureEnabled("duels");
  const me = useCurrentProfile();
  const rival = useRival(me?.id);
  const weekly = useWeeklyDuel(me?.id, rival);
  const friendly = useFriendlyDuel(me?.id, rival);
  const missions = useDailyMissions();
  const exam = useExamState();

  const items: AgendaItem[] = [];

  items.push({
    key: "review",
    label: due > 0 ? `${due} ${due === 1 ? "carta" : "cartas"} para revisar` : "Revisões em dia",
    detail: reviewedToday > 0 ? `${reviewedToday} revisadas hoje` : undefined,
    done: due === 0,
    to: "/review",
    cta: "Revisar agora",
    icon: <BookOpen className="h-4 w-4" />,
  });

  const duel = myTurn(weekly, me?.id) ? weekly : myTurn(friendly, me?.id) ? friendly : null;
  const lastDuel = weekly ?? friendly;
  if (duelsOn && (duel || lastDuel?.status === "active")) {
    const opp = (duel ?? lastDuel)!;
    const oppId = (opp.createdBy === me?.id ? opp.opponent : opp.createdBy) as ProfileId;
    const oppName = profileMeta(oppId).name;
    items.push({
      key: "duel",
      label: duel
        ? duel.phase === "awaiting_deck"
          ? `${oppName} te desafiou: escolha seu deck`
          : `Sua vez no duelo contra ${oppName}`
        : `Esperando ${oppName} jogar o duelo`,
      done: !duel,
      to: "/duel",
      cta: "Jogar duelo",
      icon: <Swords className="h-4 w-4" />,
    });
  }

  const monthKey = getMonthKey();
  if (exam.current && exam.current.monthKey === monthKey) {
    const answered = Object.values(exam.current.answers).filter((a) => a !== null && a !== undefined).length;
    items.push({
      key: "exam",
      label: "Prova mensal em andamento",
      detail: `${answered} de ${exam.current.questions.length} respondidas`,
      done: false,
      to: "/exam",
      cta: "Continuar prova",
      icon: <FileText className="h-4 w-4" />,
    });
  } else if (!hasCompletedExamThisMonth(monthKey)) {
    const now = new Date();
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const left = last - now.getDate();
    items.push({
      key: "exam",
      label: `Prova de ${monthLabel(monthKey).split(" ")[0].toLowerCase()} disponível`,
      detail: left === 0 ? "último dia" : `${left} ${left === 1 ? "dia" : "dias"} para fazer`,
      done: false,
      to: "/exam",
      cta: "Fazer a prova",
      icon: <FileText className="h-4 w-4" />,
    });
  }

  if (missions.loaded && missions.missions.length > 0) {
    const finished = missions.missions.filter((m) => m.progress >= m.target).length;
    const total = missions.missions.length;
    const allDone = finished === total && missions.chestClaimed;
    items.push({
      key: "missions",
      label: allDone ? "Missões concluídas" : finished === total ? "Baú das missões para abrir" : "Missões diárias",
      detail: allDone ? undefined : `${finished} de ${total} feitas`,
      done: allDone,
      to: "/desafios",
      cta: finished === total ? "Abrir o baú" : "Ver missões",
      icon: <Target className="h-4 w-4" />,
    });
  }

  return items;
}

/** Ordem do "Continuar": duelo/prova em andamento antes das revisões só se não há cartas. */
export function nextAgendaItem(items: AgendaItem[]): AgendaItem | null {
  const order: AgendaItem["key"][] = ["review", "duel", "exam", "missions"];
  for (const k of order) {
    const it = items.find((i) => i.key === k && !i.done);
    if (it) return it;
  }
  return null;
}

/** Aviso do streak: estudou hoje? */
export function streakRisk(streak: Streak): string | null {
  const { today } = localDayKeys();
  if (streak.current > 0 && streak.lastDay !== today) {
    return `Estude hoje para manter seus ${streak.current} ${streak.current === 1 ? "dia" : "dias"} seguidos`;
  }
  return null;
}

export function StreakRiskLine({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 text-[13px] font-medium text-warning">
      <Flame className="h-4 w-4 shrink-0" />
      {text}
    </p>
  );
}
