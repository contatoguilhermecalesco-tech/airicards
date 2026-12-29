// Boas-vindas da temporada: regras puras (sem React, sem Supabase).
// Temporada nova com tela própria = uma linha em WELCOMES e a arte em
// src/assets/season/<id>.webp (vertical 9:16).
import { seasonFor } from "@/lib/season-engine";

export type SeasonWelcome = {
  season: string;
  title: string;
  /** Fala da Airi. */
  speech: string;
  body: string;
  button: string;
};

const WELCOMES: Record<string, Omit<SeasonWelcome, "season">> = {
  "2027-S1": {
    title: "Temporada 1",
    speech: "Cheguei! Era pra ter freio nesse negócio?",
    body: "Rank novo, Passe novo e a mesma Airi de sempre.",
    button: "Bora!",
  },
};

export const LATEST_WELCOME_ID = "2027-S1";

export function welcomeById(id: string): SeasonWelcome | null {
  const w = WELCOMES[id];
  return w ? { season: id, ...w } : null;
}

/** Boas-vindas que esta pessoa ainda não viu. `seen` = marcas do aparelho e do perfil. */
export function pendingWelcome(now: Date, seen: (string | null | undefined)[]): SeasonWelcome | null {
  const id = seasonFor(now).id;
  return seen.includes(id) ? null : welcomeById(id);
}

/** Telas em que a pessoa está no meio de algo: a boas-vindas espera sair. */
export function isBusyPath(pathname: string): boolean {
  return ["/review", "/duel", "/exam", "/admin"].some((p) => pathname === p || pathname.startsWith(p + "/"));
}
