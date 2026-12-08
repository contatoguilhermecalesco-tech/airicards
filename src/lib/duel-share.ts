// Link e texto para compartilhar um duelo (WhatsApp, Instagram etc.).
import { PROFILES } from "@/lib/profile";

export const SHARE_BASE = "https://airicards.lovable.app";

const nameOf = (id: string) => PROFILES.find((p) => p.id === id)?.name ?? id;

export function duelShareUrl(duelId: string) {
  return `${SHARE_BASE}/d/${duelId}`;
}

type DuelLike = {
  id: string;
  createdBy: string;
  opponent: string;
  status: "active" | "completed";
  phase: "awaiting_deck" | "ready";
  winner: string | null;
  forfeitBy: string | null;
  isFriendly: boolean;
  finishedBy: string[];
};

/** Título e texto da mensagem, conforme a situação do duelo e quem compartilha. */
export function duelShareMessage(
  d: DuelLike,
  meId: string,
  scores?: Record<string, number> | null,
): { title: string; text: string } {
  const oppId = d.createdBy === meId ? d.opponent : d.createdBy;
  const opp = nameOf(oppId);
  const me = nameOf(meId);
  const kind = d.isFriendly ? "uma revanche" : "um duelo";

  if (d.status === "completed") {
    if (d.winner) {
      const w = nameOf(d.winner);
      const l = nameOf(d.winner === d.createdBy ? d.opponent : d.createdBy);
      const placar =
        scores && scores[d.winner] !== undefined
          ? ` (${scores[d.winner]} × ${scores[d.winner === d.createdBy ? d.opponent : d.createdBy] ?? 0})`
          : "";
      return {
        title: `🏆 ${w} venceu ${l} no airi`,
        text: d.winner === meId ? `Ganhei de ${opp} no duelo do airi${placar}! 🏆⚔️` : `${w} venceu o duelo no airi${placar}. Revanche? ⚔️`,
      };
    }
    return { title: "⚔️ Duelo no airi", text: `${me} × ${opp} terminou empatado no airi! ⚔️` };
  }

  if (d.phase === "awaiting_deck") {
    return d.createdBy === meId
      ? { title: `⚔️ ${me} te desafiou no airi`, text: `${opp}, te desafiei para ${kind} no airi! ⚔️ Escolhe seu deck e bora:` }
      : { title: `⚔️ Desafio aceito no airi`, text: `${nameOf(d.createdBy)}, vou aceitar esse desafio! ⚔️` };
  }

  const iPlayed = d.finishedBy.includes(meId);
  const oppPlayed = d.finishedBy.includes(oppId);
  if (iPlayed && !oppPlayed) {
    return { title: `⚔️ Sua vez no duelo do airi`, text: `${opp}, já fiz minha rodada no duelo. Sua vez! 🔒 Placar secreto até você jogar.` };
  }
  return { title: `⚔️ ${me} × ${opp} no airi`, text: `${opp}, nosso duelo no airi está aberto. Bora jogar! ⚔️` };
}

/** Abre o compartilhar do celular; no computador copia o link. */
export async function shareLink(input: { title: string; text: string; url: string }): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share(input);
      return "shared";
    }
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") return "cancelled";
  }
  try {
    await navigator.clipboard.writeText(`${input.text} ${input.url}`);
    return "copied";
  } catch {
    return "failed";
  }
}

/** Link do WhatsApp com a mensagem pronta. */
export function whatsappHref(text: string, url: string) {
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
}
