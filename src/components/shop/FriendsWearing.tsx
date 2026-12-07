// "O que seus amigos estão usando" — fica abaixo da vitrine da loja.
// Mostra os cosméticos da loja que cada amigo tem equipados agora.
import { Sparkles } from "lucide-react";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { PROFILES } from "@/lib/profile";
import type { FriendInventory } from "@/lib/friend-inventory";
import { cosmeticArtFor } from "@/lib/cosmetic-art";
import { getShopAssetOverride } from "@/lib/shop-asset-overrides";
import { getDynamicCosmeticById } from "@/lib/cosmetic-registry";
import { bundleItemIds, cosmeticKeyOfItem, type ShopItem } from "@/lib/shop";

function thumbOf(item: ShopItem): string | null {
  return (
    getShopAssetOverride(item.id)?.art ??
    getDynamicCosmeticById(item.id)?.artUrl ??
    cosmeticArtFor((item.payload ?? null) as Record<string, unknown> | null) ??
    null
  );
}

/** Para cada amigo, os itens da loja que ele está usando. */
export function friendsWearing(
  items: ShopItem[],
  invs: Record<string, FriendInventory>,
): { profileId: string; items: ShopItem[] }[] {
  const byKey = new Map<string, ShopItem>();
  for (const it of items) if (it.kind === "cosmetic") byKey.set(cosmeticKeyOfItem(it), it);
  const out: { profileId: string; items: ShopItem[] }[] = [];
  for (const p of PROFILES) {
    const inv = invs[p.id];
    if (!inv) continue;
    const worn = Object.values(inv.equipped)
      .map((k) => byKey.get(k))
      .filter((x): x is ShopItem => Boolean(x));
    if (worn.length > 0) out.push({ profileId: p.id, items: worn });
  }
  return out;
}

export function FriendsWearing({
  items,
  invs,
  onOpen,
}: {
  items: ShopItem[];
  invs: Record<string, FriendInventory>;
  onOpen: (item: ShopItem) => void;
}) {
  const rows = friendsWearing(items, invs);
  if (rows.length === 0) return null;
  const bundleOf = new Map<string, string>();
  for (const it of items) {
    if (it.kind !== "bundle") continue;
    for (const id of bundleItemIds(it)) bundleOf.set(id, it.name);
  }

  return (
    <section aria-label="O que seus amigos estão usando" className="mb-5">
      <p className="mb-2 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-shop-gold">
        <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} />
        O que seus amigos estão usando
      </p>
      <div className="flex flex-col gap-2">
        {rows.map(({ profileId, items: worn }) => {
          const p = PROFILES.find((x) => x.id === profileId)!;
          return (
            <div
              key={profileId}
              className="flex items-center gap-3 rounded-md border border-shop-gold/15 bg-shop-panel/70 p-2.5"
            >
              <div className="flex w-20 shrink-0 flex-col items-center gap-1 text-center">
                <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={36} />
                <span className="w-full truncate text-[11px] font-semibold text-shop-parchment">{p.name}</span>
              </div>
              <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-0.5">
                {worn.map((it) => {
                  const art = thumbOf(it);
                  const from = bundleOf.get(it.id);
                  return (
                    <li key={it.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpen(it)}
                        title={`Ver ${it.name}`}
                        className="flex w-[132px] items-center gap-2 rounded-lg border border-white/[0.08] bg-black/25 p-1.5 text-left transition hover:border-shop-gold/50 hover:bg-black/40"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-md bg-black/40">
                          {art ? (
                            <img src={art} alt="" loading="lazy" className="h-full w-full object-contain" />
                          ) : (
                            <Sparkles className="h-4 w-4 text-violet-200" strokeWidth={2.25} />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[11px] font-semibold text-foreground">{it.name}</span>
                          <span className="block truncate text-[10px] text-muted-foreground">
                            {from ? from : "Ver prévia"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
