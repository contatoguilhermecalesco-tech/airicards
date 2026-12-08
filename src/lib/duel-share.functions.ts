// Dados públicos de um duelo para o link de compartilhamento (/d/<id>).
// O WhatsApp abre o link sem login e visitantes anônimos não leem `duels`;
// por isso a leitura acontece no servidor e devolve só o necessário para a
// prévia: quem duela, decks, situação e (se acabou) o placar.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const inputSchema = z.object({ id: z.string().uuid() });

export type DuelShareData = {
  createdBy: string;
  opponent: string;
  deckName: string;
  opponentDeckName: string | null;
  status: "active" | "completed";
  phase: "awaiting_deck" | "ready";
  winner: string | null;
  forfeitBy: string | null;
  isFriendly: boolean;
  weekKey: string;
  /** Só quando o duelo acabou (o placar fica secreto até lá). */
  scores: Record<string, number> | null;
};

export const getDuelShareFn = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<DuelShareData | null> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const sb = supabaseAdmin as unknown as {
        from: (t: string) => {
          select: (c: string) => {
            eq: (c: string, v: string) => {
              maybeSingle: () => Promise<{ data: Record<string, unknown> | null }>;
            } & Promise<{ data: Record<string, unknown>[] | null }>;
          };
        };
      };
      const { data: d } = await sb.from("duels").select("*").eq("id", data.id).maybeSingle();
      if (!d) return null;
      let scores: Record<string, number> | null = null;
      if (d.status === "completed") {
        const { data: rows } = await sb
          .from("duel_results")
          .select("profile_id, score, correct, finished")
          .eq("duel_id", data.id);
        scores = {};
        for (const r of rows ?? []) {
          // Duelos antigos não tinham pontos: usa os acertos.
          const pts = Number(d.format ?? 1) >= 2 ? Number(r.score ?? 0) : Number(r.correct ?? 0);
          scores[String(r.profile_id)] = pts;
        }
      }
      return {
        createdBy: String(d.created_by),
        opponent: String(d.opponent),
        deckName: String(d.deck_name ?? ""),
        opponentDeckName: (d.opponent_deck_name as string | null) ?? null,
        status: d.status === "completed" ? "completed" : "active",
        phase: d.phase === "awaiting_deck" ? "awaiting_deck" : "ready",
        winner: (d.winner as string | null) ?? null,
        forfeitBy: (d.forfeit_by as string | null) ?? null,
        isFriendly: !!d.is_friendly,
        weekKey: String(d.week_key ?? ""),
        scores,
      };
    } catch {
      return null;
    }
  });
