import { useEffect } from "react";
import { useCurrentProfile } from "@/lib/profile";
import { useDuelHistory, type ProfileId } from "@/lib/social-store";
import { creditDuel } from "@/lib/battle-pass-store";

/**
 * Vitória em duelo vale XP do passe. O vencedor só é decidido quando os dois
 * terminam, então confere os duelos encerrados sempre que a lista muda
 * (cada duelo conta uma vez).
 */
export function usePassDuelCredit() {
  const me = useCurrentProfile();
  const history = useDuelHistory(me?.id as ProfileId | undefined);
  useEffect(() => {
    if (!me) return;
    for (const d of history) {
      if (d.status === "completed" && d.winner === me.id && !d.isFriendly) creditDuel(d.id, "won", d.completedAt);
    }
  }, [me, history]);
}
