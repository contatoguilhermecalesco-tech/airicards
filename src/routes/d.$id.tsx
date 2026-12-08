import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { PROFILES } from "@/lib/profile";
import { getDuelShareFn } from "@/lib/duel-share.functions";
import { SHARE_BASE } from "@/lib/duel-share";

// Link curto de duelo: /d/<duelId>
// Gera a prévia (título e texto) para WhatsApp e afins e depois abre o duelo
// no app. Quem não está logado passa pelo login de perfil antes.
const DEFAULT_SHARE_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/fSE9nIncamQ6thBvnCyu3ZzOV1N2/social-images/social-1784155934586-72e471ee-7eec-482a-853f-99c18d7552c9.webp";

const nameOf = (id: string) => PROFILES.find((p) => p.id === id)?.name ?? id;

export const Route = createFileRoute("/d/$id")({
  component: DuelShareRedirect,
  loader: async ({ params }) => {
    try {
      return { share: await getDuelShareFn({ data: { id: params.id } }) };
    } catch {
      return { share: null };
    }
  },
  head: ({ params, loaderData }) => {
    const s = loaderData?.share ?? null;
    let title = "⚔️ Duelo no airi";
    let description = "Flashcards de inglês valendo ponto: 10 cartas, 4 alternativas, 10 segundos cada.";
    if (s) {
      const a = nameOf(s.createdBy);
      const b = nameOf(s.opponent);
      const decks = s.opponentDeckName ? `${s.deckName} + ${s.opponentDeckName}` : s.deckName;
      if (s.status === "completed" && s.winner) {
        const l = s.winner === s.createdBy ? s.opponent : s.createdBy;
        const placar = s.scores ? ` · ${s.scores[s.winner] ?? 0} × ${s.scores[l] ?? 0}` : "";
        title = `🏆 ${nameOf(s.winner)} venceu ${nameOf(l)}${placar}`;
        description = s.forfeitBy
          ? `${nameOf(s.forfeitBy)} não jogou a tempo. Decks: ${decks}.`
          : `Duelo ${s.isFriendly ? "amistoso" : "semanal"} no airi · decks ${decks}. Revanche?`;
      } else if (s.status === "completed") {
        title = `⚔️ ${a} × ${b} terminou empatado`;
        description = `Duelo no airi · decks ${decks}.`;
      } else if (s.phase === "awaiting_deck") {
        title = `⚔️ ${a} desafiou ${b} para um duelo`;
        description = `${a} trouxe 5 cartas de “${s.deckName}”. Escolha seu deck e aceite o desafio no airi.`;
      } else {
        title = `⚔️ ${a} × ${b} · duelo aberto`;
        description = `10 cartas (${decks}), placar secreto até os dois jogarem. Jogue sua rodada no airi.`;
      }
    }
    const url = `${SHARE_BASE}/d/${encodeURIComponent(params.id)}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { property: "og:image", content: DEFAULT_SHARE_IMAGE },
        { property: "og:image:secure_url", content: DEFAULT_SHARE_IMAGE },
        { property: "og:image:alt", content: title },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: DEFAULT_SHARE_IMAGE },
        { name: "robots", content: "noindex" },
      ],
    };
  },
});

function DuelShareRedirect() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  useEffect(() => {
    navigate({ to: "/duel", search: { d: id }, replace: true });
  }, [id, navigate]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <p className="text-sm text-muted-foreground">Abrindo duelo…</p>
    </div>
  );
}
