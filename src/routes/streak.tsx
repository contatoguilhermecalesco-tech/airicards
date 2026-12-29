import { createFileRoute } from "@tanstack/react-router";

import { StreakScreen } from "@/components/streak/StreakScreen";
import { useCardsReviewedToday, useStreak } from "@/lib/flashcards-store";
import { useWallet } from "@/lib/wallet-store";

export const Route = createFileRoute("/streak")({
  component: StreakPage,
  head: () => ({ meta: [
    { title: "Central de Streak | airi" },
    { name: "description", content: "Acompanhe sua sequência de estudos e conquistas no airi." },
    { property: "og:title", content: "Central de Streak | airi" },
    { property: "og:description", content: "Acompanhe sua sequência de estudos e conquistas no airi." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});

function StreakPage() {
  const streak = useStreak();
  const reviewedToday = useCardsReviewedToday();
  const shields = useWallet().powerups.streak_shield ?? 0;
  return <StreakScreen streak={streak} reviewedToday={reviewedToday} shields={shields} />;
}
