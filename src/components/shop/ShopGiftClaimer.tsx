// Resgata sozinho os presentes recebidos (da loja ou do admin) e mostra a tela
// "Fulano te deu um presente": primeiro a caixa fechada, depois o item.
import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Gift, Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES, useCurrentProfile } from "@/lib/profile";
import { claimShopGifts, type ShopGift } from "@/lib/shop-gifts";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { playGiftChime } from "@/components/GiftReceivedOverlay";
import { inventoryHrefOf, itemArt } from "@/lib/gift-art";

const KIND_LABEL: Record<string, string> = {
  cosmetic: "Cosmético",
  bundle: "Bundle",
  powerup: "Power-up",
  pack: "Pack de cartas",
};

export function ShopGiftClaimer() {
  const me = useCurrentProfile();
  const meId = me?.id;
  const [queue, setQueue] = useState<ShopGift[]>([]);

  useEffect(() => {
    if (!meId) return;
    let alive = true;
    const run = async () => {
      const got = await claimShopGifts(meId);
      if (!alive || got.length === 0) return;
      setQueue((q) => [...q, ...got.filter((g) => !q.some((x) => x.id === g.id))]);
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

  const current = queue[0];
  if (!current) return null;
  return (
    <GiftUnwrapOverlay
      key={current.id}
      gift={current}
      remaining={queue.length - 1}
      onClose={() => setQueue((q) => q.slice(1))}
    />
  );
}

export function GiftUnwrapOverlay({
  gift,
  remaining,
  onClose,
}: {
  gift: ShopGift;
  remaining: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const from = PROFILES.find((p) => p.id === gift.fromProfile);
  const fromName = from?.name ?? gift.fromProfile;
  const byId = new Map((gift.contents ?? []).map((c) => [c.id, c]));
  const art = gift.item ? itemArt(gift.item, byId) : undefined;
  const kind = KIND_LABEL[gift.item?.kind ?? gift.itemKind] ?? "Presente";

  function unwrap() {
    if (open) return;
    setOpen(true);
    playGiftChime();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "Enter" && !open) {
        e.preventDefault();
        unwrap();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function goInventory() {
    const href = inventoryHrefOf(gift.item);
    onClose();
    void router.navigate({ href });
  }

  return (
    <div
      className="fixed inset-0 z-[85] grid place-items-center bg-black/75 p-4 backdrop-blur-md animate-in fade-in duration-300"
      role="dialog"
      aria-modal="true"
      aria-label={`${fromName} te deu um presente`}
    >
      {/* brilho de fundo */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-fuchsia-500/20 blur-3xl" />

      <div className="relative w-full max-w-sm overflow-hidden rounded-[28px] border border-white/10 bg-[oklch(0.17_0.04_300)] shadow-2xl animate-in zoom-in-95 fade-in duration-300">
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-foreground/50 transition hover:bg-white/10 hover:text-foreground"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-gradient-to-b from-fuchsia-500/[0.18] via-violet-500/[0.06] to-transparent px-6 pb-6 pt-7 text-center">
          {/* quem mandou */}
          <div className="mx-auto mb-3 flex w-fit items-center gap-2 rounded-full border border-white/10 bg-black/25 py-1 pl-1 pr-3">
            {from ? (
              <ProfileAvatar profileId={from.id} initial={from.initial} gradient={from.gradient} size={24} />
            ) : (
              <Gift className="h-5 w-5 text-fuchsia-200" />
            )}
            <span className="text-xs font-medium text-foreground/80">de {fromName}</span>
          </div>

          <h2 className="text-xl font-bold tracking-tight">
            {open ? gift.itemName : `${fromName} te deu um presente!`}
          </h2>
          <p className="mt-1 text-xs text-foreground/55">
            {open ? `${kind} · já está no seu inventário` : "Toque na caixa para abrir 🎁"}
          </p>

          {/* caixa / item */}
          <div className="relative mx-auto mt-6 flex h-40 w-40 items-center justify-center">
            <div
              className={`absolute inset-0 rounded-[32px] transition-all duration-500 ${
                open ? "scale-110 bg-fuchsia-400/20 blur-2xl" : "bg-fuchsia-400/10 blur-xl"
              }`}
            />
            {!open ? (
              <button
                onClick={unwrap}
                className="relative flex h-36 w-36 items-center justify-center rounded-[28px] border border-fuchsia-300/30 bg-gradient-to-br from-fuchsia-500/40 to-violet-600/40 shadow-xl shadow-fuchsia-500/20 transition hover:scale-105 active:scale-95"
                style={{ animation: "wiggle 1.6s ease-in-out infinite" }}
                aria-label="Abrir presente"
              >
                <Gift className="h-16 w-16 text-white drop-shadow-lg" strokeWidth={1.75} />
              </button>
            ) : (
              <div className="relative flex h-36 w-36 items-center justify-center overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-br from-white/[0.12] to-white/[0.03] animate-in zoom-in-50 fade-in duration-500">
                {art ? (
                  <img src={art} alt="" className="h-full w-full object-contain p-2" />
                ) : (
                  <Sparkles className="h-14 w-14 text-fuchsia-200" strokeWidth={1.75} />
                )}
              </div>
            )}
          </div>

          {open && (gift.contents?.length ?? 0) > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-1.5 animate-in fade-in slide-in-from-bottom-2 duration-500">
              {gift.contents!.slice(0, 8).map((c) => {
                const a = itemArt(c);
                return (
                  <span
                    key={c.id}
                    title={c.name}
                    className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.05]"
                  >
                    {a ? (
                      <img src={a} alt={c.name} className="h-full w-full object-contain" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-foreground/50" />
                    )}
                  </span>
                );
              })}
            </div>
          )}

          {gift.note && (
            <div className="relative mx-auto mt-5 max-w-[280px] rounded-2xl border border-white/10 bg-black/25 px-4 py-2.5 text-sm italic text-foreground/85">
              “{gift.note}”
              <span className="mt-1 block text-[11px] not-italic text-foreground/45">— {fromName}</span>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-white/[0.06] p-4">
          {open ? (
            <>
              <button
                onClick={onClose}
                className="flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-foreground/80 transition hover:bg-white/[0.09]"
              >
                {remaining > 0 ? `Próximo (${remaining})` : "Fechar"}
              </button>
              <button
                onClick={goInventory}
                className="flex-[1.3] rounded-2xl bg-gradient-to-r from-fuchsia-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
              >
                Ver no inventário
              </button>
            </>
          ) : (
            <button
              onClick={unwrap}
              className="w-full rounded-2xl bg-gradient-to-r from-fuchsia-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              Abrir presente
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
