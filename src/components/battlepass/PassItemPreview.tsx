// "Experimentar": mostra como o prêmio do passe fica equipado, usando o mesmo
// provador da loja. Emotes (que não estão na loja) aparecem num balão.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ItemPreviewModal } from "@/components/shop/ItemPreviewModal";
import type { ShopItem } from "@/lib/shop";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";
import { walletKeyOfReward, PASS_NAME, type Reward } from "@/lib/battle-pass";

type CosmeticReward = Extract<Reward, { type: "cosmetic" }>;

export function PassItemPreview({
  reward,
  level,
  art,
  owned,
  canClaim,
  lockedLabel,
  onClaim,
  onClose,
  backdrop,
  trackLabel,
}: {
  reward: CosmeticReward;
  level: number;
  /** Ícone enviado pelo Admin (usado no balão do emote). */
  art?: string;
  owned: boolean;
  canClaim: boolean;
  /** Texto do botão quando ainda não dá para resgatar. */
  lockedLabel: string;
  onClaim: () => void;
  onClose: () => void;
  /** Arte do palco do nível (fica de fundo, desfocada). */
  backdrop?: string;
  /** "Grátis" ou "Premium". */
  trackLabel?: string;
}) {
  const walletKey = walletKeyOfReward(reward);
  const [item, setItem] = useState<ShopItem | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const id = getDynamicCosmetic(walletKey)?.id ?? `cosmetic.${reward.slot}.${reward.key}`;
    void supabase
      .from("shop_items")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => alive && setItem((data as unknown as ShopItem) ?? null));
    return () => {
      alive = false;
    };
  }, [walletKey, reward.slot, reward.key]);

  if (item === undefined) return null;

  if (item) {
    return (
      <ItemPreviewModal
        item={item}
        owned={owned}
        canAfford={canClaim}
        busy={false}
        onBuy={() => {
          onClaim();
          onClose();
        }}
        onClose={onClose}
        actionLabel="Resgatar"
        blockedLabel={lockedLabel}
        footerNote={`${PASS_NAME} · nível ${level}`}
        variant="pass"
        backdrop={backdrop}
        eyebrow={`Nível ${level}${trackLabel ? ` | ${trackLabel}` : ""}`}
      />
    );
  }

  // Sem item na loja: emote aparece num balão de reação; outros cosméticos
  // mostram a arte enquanto o item ainda não foi criado no Admin.
  const img = art ?? getDynamicCosmetic(walletKey)?.artUrl ?? undefined;
  const isEmote = reward.slot === "emote";
  const tall = reward.slot === "player_card";
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="relative w-full max-w-sm rounded-2xl bg-[#14111c] p-5" style={{ boxShadow: "0 0 0 1px rgba(196,181,253,.25)" }} onClick={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Fechar" onClick={onClose} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
        <p className="text-[11px] font-semibold uppercase text-[#b9a8f0]" style={{ letterSpacing: "0.12em" }}>
          Experimentar
        </p>
        <h3 className="mt-1 text-[18px] font-semibold text-white">{reward.name}</h3>
        {isEmote ? (
          <div className="mt-4 flex items-end gap-2 rounded-xl bg-black/30 p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-[12px] text-white/70">Eu</span>
            <div className="rounded-2xl rounded-bl-sm bg-white/[0.07] p-2">
              {img ? <img src={img} alt="" className="h-28 w-28 object-contain" /> : <div className="grid h-28 w-28 place-items-center text-[12px] text-white/50">Arte em breve</div>}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid place-items-center rounded-xl bg-black/30 p-4">
            {img ? (
              <img src={img} alt="" className={tall ? "h-56 w-auto rounded-lg object-cover" : "h-40 w-40 object-contain"} />
            ) : (
              <div className="grid h-40 w-40 place-items-center text-[12px] text-white/50">Arte em breve</div>
            )}
          </div>
        )}
        <p className="mt-3 text-[12px] text-white/55">
          {isEmote ? "Assim o emote aparece para o adversário no duelo." : "A prévia com o item equipado no perfil chega em breve."}
        </p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-[12px] text-white/60">
            {PASS_NAME} · nível {level}
          </span>
          <button
            type="button"
            disabled={!canClaim && !owned}
            onClick={() => {
              if (canClaim) onClaim();
              onClose();
            }}
            className="rounded-full bg-[#c4b5fd] px-4 py-2 text-[13px] font-semibold text-[#1d1830] disabled:opacity-40"
          >
            {owned ? "Você já tem" : canClaim ? "Resgatar" : lockedLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
