import { createFileRoute } from "@tanstack/react-router";

import { StudyHub } from "@/components/study/StudyHub";

export const Route = createFileRoute("/study/")({
  component: StudyHub,
  head: () => ({
    meta: [
      { title: "Estudos | airi" },
      {
        name: "description",
        content: "Organize sua semana de inglês e acesse cada modo de aprendizagem no airi.",
      },
      { property: "og:title", content: "Estudos | airi" },
      {
        property: "og:description",
        content: "Sua rotina semanal de inglês, organizada em um só lugar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
