// Resgata sozinho os presentes da loja recebidos e avisa com um toast.
import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES, useCurrentProfile } from "@/lib/profile";
import { claimShopGifts } from "@/lib/shop-gifts";

export function ShopGiftClaimer() {
  const me = useCurrentProfile();
  const meId = me?.id;

  useEffect(() => {
    if (!meId) return;
    let alive = true;
    const run = async () => {
      const got = await claimShopGifts(meId);
      if (!alive) return;
      for (const g of got) {
        const from = PROFILES.find((p) => p.id === g.fromProfile)?.name ?? g.fromProfile;
        toast.success(`🎁 ${from} te deu ${g.itemName}!`, {
          description: g.note ? `“${g.note}” — já está no seu inventário.` : "Já está no seu inventário.",
          duration: 6000,
        });
      }
    };
    void run();
    const channel = supabase
      .channel(`shop-gifts:${meId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "shop_gifts", filter: `to_profile=eq.${meId}` },
        () => void run(),
      )
      .subscribe();
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [meId]);

  return null;
}
