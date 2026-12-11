// Presentear direto da loja: escolhe o amigo, vê se ele já tem o item e paga.
// No bundle, o preço é só do que falta para quem vai receber.
import { playSuccessSound } from "@/lib/notification-sound";
import { useEffect, useMemo, useState } from "react";
import { Gift, Loader2, X } from "lucide-react";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ArlysIcon } from "@/components/StatChip";
import { PROFILES } from "@/lib/profile";
import { useFriendInventories } from "@/lib/friend-inventory";
import {
  cosmeticKeyOfItem,
  getBundleContents,
  quoteBundle,
  shortLabel,
  type ShopItem,
} from "@/lib/shop";
import { sendShopGift } from "@/lib/shop-gifts";
import { confirmAction } from "@/components/ConfirmAction";

import { useWallet } from "@/lib/wallet-store";

export function ShopGiftDialog({
  item,
  meId,
  onClose,
  onSent,
  initialTo,
}: {
  item: ShopItem;
  meId: string;
  /** Amigo já escolhido (ex.: aberto pela prévia do amigo). */
  initialTo?: string;
  onClose: () => void;
  onSent?: (toName: string) => void;
}) {
  const wallet = useWallet();
  const invs = useFriendInventories(meId);
  const friends = PROFILES.filter((p) => p.id !== meId);
  const [to, setTo] = useState<string>(initialTo ?? friends[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [contents, setContents] = useState<ShopItem[] | null>(item.kind === "bundle" ? null : []);

  useEffect(() => {
    if (item.kind !== "bundle") return;
    let alive = true;
    void getBundleContents(item).then((r) => alive && setContents(r));
    return () => {
      alive = false;
    };
  }, [item.id, item.kind]);

  /** Preço e situação para cada amigo. */
  const offers = useMemo(() => {
    const out: Record<string, { price: number; owned: boolean; ownedCount: number; loading: boolean }> = {};
    for (const f of friends) {
      const inv = invs[f.id];
      const has = (it: ShopItem) => (inv?.cosmetics ?? []).includes(cosmeticKeyOfItem(it));
      if (item.kind === "bundle") {
        if (!contents) {
          out[f.id] = { price: item.price, owned: false, ownedCount: 0, loading: true };
          continue;
        }
        const q = quoteBundle(item, contents, has);
        out[f.id] = {
          price: q.price,
          owned: q.total > 0 && q.missing === 0,
          ownedCount: q.owned,
          loading: !inv,
        };
      } else {
        out[f.id] = {
          price: item.price,
          owned: item.kind === "cosmetic" && has(item),
          ownedCount: 0,
          loading: !inv && item.kind === "cosmetic",
        };
      }
    }
    return out;
  }, [friends, invs, item, contents]);

  const offer = offers[to];
  const friend = friends.find((f) => f.id === to);
  const missing = offer ? Math.max(0, offer.price - wallet.crystals) : 0;
  const disabled = !offer || offer.loading || offer.owned || missing > 0 || busy;

  async function send() {
    if (!friend || !offer || disabled) return;
    const okSend = await confirmAction({
      title: `Presentear ${friend.name} com ${item.name}?`,
      subject: `${item.name} para ${friend.name}`,
      thumb: item.kind === "cosmetic" ? item : undefined,
      description: "O presente vai direto para o inventário e não dá para desfazer.",
      cost: offer.price,
      balance: wallet.crystals,
      confirmLabel: "Enviar presente",
      kind: "gift",
    });
    if (!okSend) return;
    setBusy(true);
    setErr(null);
    const r = await sendShopGift({ from: meId, to: friend.id, item, price: offer.price, note });
    setBusy(false);
    if (r.ok) {
      playSuccessSound();
      onSent?.(friend.name);
      onClose();
    } else {
      setErr(r.reason === "insufficient" ? "Arlys insuficientes." : "Não foi possível enviar agora.");
    }
  }

  return (
    <div className="fixed inset-0 z-[140] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-label={`Presentear ${item.name}`}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[oklch(0.14_0.02_285)] shadow-2xl"
      >
        <button
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/30 text-white/85 transition hover:bg-black/50"
        >
          <X className="h-4 w-4" strokeWidth={2.5} />
        </button>
        <div className="p-5 pr-14">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-rose-200/90">
            <Gift className="h-3.5 w-3.5" strokeWidth={2.5} />
            Presentear
          </p>
          <h2 className="mt-1 text-xl font-bold leading-tight text-white">{item.name}</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Você paga e o item vai direto para o inventário de quem receber.
          </p>
        </div>

        <div className="flex flex-col gap-2 px-5">
          {friends.map((f) => {
            const o = offers[f.id];
            const active = f.id === to;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTo(f.id)}
                aria-pressed={active}
                className={`flex min-h-14 items-center gap-3 rounded-2xl border px-3 py-2 text-left transition ${
                  active ? "border-primary/60 bg-primary/15" : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]"
                }`}
              >
                <ProfileAvatar profileId={f.id} initial={f.initial} gradient={f.gradient} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{f.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {!o || o.loading
                      ? "Vendo o inventário…"
                      : o.owned
                        ? "Já tem esse item"
                        : o.ownedCount > 0
                          ? `Já tem ${o.ownedCount} itens — paga só o resto`
                          : "Ainda não tem"}
                  </p>
                </div>
                {o && !o.owned && !o.loading && (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-foreground">
                    <ArlysIcon className="h-3.5 w-3.5 text-violet-300" strokeWidth={2.5} />
                    {o.price}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <label className="mt-3 block px-5">
          <span className="text-[11px] font-medium text-muted-foreground">Recado (opcional)</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 120))}
            placeholder="Pra combinar com o seu perfil ✦"
            className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/60 focus:border-primary/40"
          />
        </label>

        {err && <p className="mt-2 px-5 text-[12px] text-rose-300">{err}</p>}

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.07] bg-black/30 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <span className="text-[11px] text-muted-foreground">
            Seu saldo: <span className="tabular-nums">{wallet.crystals} ✦</span>
          </span>
          <button
            type="button"
            onClick={send}
            disabled={disabled}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground transition hover:opacity-95 disabled:opacity-40"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : offer?.owned ? (
              "Já tem"
            ) : missing > 0 ? (
              shortLabel(missing)
            ) : (
              <>
                <Gift className="h-4 w-4" strokeWidth={2.5} />
                Presentear{friend ? ` ${friend.name}` : ""}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
