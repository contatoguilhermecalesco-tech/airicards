// Abas do perfil no estilo Discord: Mural (destaques) e Lista de desejos.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import type { PlayerCardDef } from "@/components/cosmetics/PlayerCard";
import { CosmeticThumb } from "@/components/shop/CosmeticThumb";
import { RARITY_META, type Rarity } from "@/components/shop/shop-visuals";
import { SLOT_LABELS } from "@/lib/bundle-rules";
import { listShopItemsByIds, type ShopItem } from "@/lib/shop";
import { toggleWishlist } from "@/lib/wallet-store";

const SHOWN = 12;

function WallBlock({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-white/[0.07] bg-[#17161b] p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 className="text-[13px] font-semibold text-white/90">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function rarityOf(item: ShopItem) {
  const r = String(item.payload?.rarity ?? "");
  return r in RARITY_META ? RARITY_META[r as Rarity] : null;
}

function ItemTile({ item, children }: { item: ShopItem; children?: ReactNode }) {
  const slot = String(item.payload?.slot ?? "");
  const rarity = rarityOf(item);
  return (
    <li className="min-w-0">
      <span className="relative block aspect-square overflow-hidden rounded-lg bg-[#0f0e13]">
        {slot === "player_card" ? (
          <CosmeticThumb item={item} fit="cover" />
        ) : (
          <span className="absolute inset-[10%]">
            <CosmeticThumb item={item} />
          </span>
        )}
        {children}
      </span>
      <span className="mt-1 line-clamp-2 break-words text-[11.5px] font-semibold leading-tight text-white/90" title={item.name}>
        {item.name}
      </span>
      <span className="block truncate text-[10.5px] text-white/50">
        {rarity && <span style={{ color: rarity.ring }}>{rarity.label} · </span>}
        {SLOT_LABELS[slot] ?? "Cosmético"}
      </span>
    </li>
  );
}

const GRID = "grid grid-cols-4 gap-2.5 sm:grid-cols-6";
/** A lista de desejos tem preço e botão em cima da arte: precisa de mais espaço. */
const WISH_GRID = "grid grid-cols-3 gap-3 sm:grid-cols-5";

export function ProfileWall({
  card,
  onViewCard,
  items,
  emptyAction,
}: {
  card: PlayerCardDef | null;
  onViewCard: () => void;
  items: ShopItem[];
  emptyAction?: ReactNode;
}) {
  const [all, setAll] = useState(false);
  const others = items.filter((i) => i.payload?.slot !== "player_card" || !card);
  return (
    <div className="space-y-3">
      {card && (
        <WallBlock title="Cartão de jogador">
          <button type="button" onClick={onViewCard} className="group flex w-full items-center gap-3 text-left">
            <span className="relative block h-[76px] w-[53px] shrink-0 overflow-hidden rounded-lg bg-[#0f0e13]">
              {card.art && (
                <img
                  src={card.art}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  style={{ objectPosition: `${card.tallX}% ${card.tallY}%` }}
                />
              )}
            </span>
            <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
              <span className="block break-words text-[14px] font-semibold text-white">{card.name}</span>
              <span className="inline-block rounded-md bg-white/[0.08] px-2.5 py-1 text-[12px] font-semibold text-white/85 transition group-hover:bg-white/[0.14]">
                Ver cartão
              </span>
            </span>
          </button>
        </WallBlock>
      )}
      <WallBlock title="Cosméticos em uso">
        {others.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-white/55">{card ? "Nenhum outro cosmético equipado." : "Nenhum cosmético equipado."}</p>
            {emptyAction}
          </div>
        ) : (
          <>
            <ul className={GRID}>
              {(all ? others : others.slice(0, SHOWN)).map((it) => (
                <ItemTile key={it.id} item={it} />
              ))}
            </ul>
            {others.length > SHOWN && (
              <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-[13px] text-white/60 transition hover:text-white">
                {all ? "Mostrar menos" : "Mostrar mais"}
              </button>
            )}
          </>
        )}
      </WallBlock>
    </div>
  );
}

export function WishlistTab({ ids }: { ids: string[] }) {
  const [items, setItems] = useState<ShopItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Só busca de novo quando entra um item que ainda não foi carregado.
  const missing = ids.some((id) => !items?.some((i) => i.id === id));
  const key = missing ? ids.join("|") : "";
  useEffect(() => {
    if (!key) return;
    let alive = true;
    listShopItemsByIds(key.split("|"))
      .then((r) => alive && setItems(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [key]);
  const shown = useMemo(() => (items ?? []).filter((i) => ids.includes(i.id)), [items, ids]);

  return (
    <WallBlock
      title="Lista de desejos"
      action={
        <Link to="/shop" search={{ b: undefined }} className="text-[13px] font-semibold text-white/70 hover:text-white">
          Abrir a loja
        </Link>
      }
    >
      {failed ? (
        <p className="text-[13px] text-white/55">Não deu para carregar a lista. Confira a internet e abra de novo.</p>
      ) : ids.length > 0 && items === null ? (
        <p className="text-[13px] text-white/55">Carregando…</p>
      ) : shown.length === 0 ? (
        <p className="text-[13px] text-white/55">Toque no coração de um item da loja para guardar aqui.</p>
      ) : (
        <ul className={WISH_GRID}>
          {shown.map((it) => (
            <ItemTile key={it.id} item={it}>
              <button
                type="button"
                onClick={() => void toggleWishlist(it.id)}
                aria-label={`Tirar ${it.name} da lista de desejos`}
                className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-rose-400 transition hover:bg-black/80"
              >
                <Heart className="h-4 w-4 fill-current" />
              </button>
              <span className="absolute bottom-1.5 left-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                {it.price} ✦
              </span>
            </ItemTile>
          ))}
        </ul>
      )}
    </WallBlock>
  );
}

/** Abas com linha embaixo, roláveis no celular. */
export function ProfileTabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="mb-4 flex min-w-0 items-center gap-6 overflow-x-auto border-b border-white/[0.08]" style={{ scrollbarWidth: "none" }}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`relative shrink-0 pb-3 pt-1 text-[14px] font-semibold transition ${
            value === t.id ? "text-white after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-white" : "text-white/55 hover:text-white"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
