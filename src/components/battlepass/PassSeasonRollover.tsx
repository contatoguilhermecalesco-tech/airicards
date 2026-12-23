import { useEffect } from "react";
import { useCurrentProfile } from "@/lib/profile";
import { useWallet } from "@/lib/wallet-store";
import { useMeta } from "@/lib/flashcards-store";
import { usePassConfigVersion } from "@/lib/battle-pass-config";
import { settlePreviousSeason } from "@/lib/battle-pass-store";

/**
 * Quando a temporada do passe vira, entrega os prêmios esquecidos da anterior.
 * Só com o app na tela, para dois aparelhos abertos não entregarem juntos.
 */
export function PassSeasonRollover() {
  const me = useCurrentProfile();
  const { loaded } = useWallet();
  const version = usePassConfigVersion();
  const season = useMeta<{ season?: string }>("battlePass")?.season;
  useEffect(() => {
    if (!me || !loaded) return;
    const run = () => {
      if (document.visibilityState === "visible") settlePreviousSeason().catch((e) => console.error("[passe] virada", e));
    };
    const first = window.setTimeout(run, 2500);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", run);
    };
  }, [me, loaded, version, season]);
  return null;
}
