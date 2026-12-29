import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";

import { ParabelHub, type ParabelApi } from "@/components/parabel/ParabelHub";
import { missionTrackStudySession } from "@/lib/daily-missions";
import { addParabelEntry, useParabelHistory } from "@/lib/parabel-store";
import { continueParabelConversation, evaluateParabel, hintParabel } from "@/lib/parabel.functions";
import { useCurrentProfile } from "@/lib/profile";

export const Route = createFileRoute("/study/parabel")({
  head: () => ({ meta: [
    { title: "Parabel: inglês para a vida real | airi" },
    { name: "description", content: "Converse em inglês em situações reais e receba feedback personalizado." },
  ] }),
  component: ParabelPage,
});

function ParabelPage() {
  const profile = useCurrentProfile();
  const history = useParabelHistory();
  const talk = useServerFn(continueParabelConversation);
  const hint = useServerFn(hintParabel);
  const evaluate = useServerFn(evaluateParabel);
  const api = useMemo<ParabelApi>(
    () => ({
      talk: (data) => talk({ data }),
      hint: (data) => hint({ data }),
      evaluate: (data) => evaluate({ data }),
      save: addParabelEntry,
      reward: missionTrackStudySession,
    }),
    [talk, hint, evaluate],
  );
  return <ParabelHub profileId={profile?.id ?? null} history={history} api={api} />;
}
