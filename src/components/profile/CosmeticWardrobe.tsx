// Provador de cosméticos do perfil.
// Slots agrupados por onde aparecem (Perfil, Revisão, Conquistas). Tocar num
// slot abre os itens logo abaixo (sem modal); tocar num item "prova" o item:
// o perfil mostra a prévia na hora e uma barra confirma com "Equipar".
// Itens que você ainda não viu ganham o selo "Novo" (guardado no aparelho).
import { EmoteSpotsPanel } from "@/components/profile/EmoteSpotsPanel";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Eye, Search, ShoppingBag, Sparkles, X } from "lucide-react";
import { Link } from "@tanstack/react-router";

import type { ShopItem } from "@/lib/shop";
import type { CosmeticSlot } from "@/lib/wallet-store";
import { getEquippedArt } from "@/lib/shop-asset-overrides";
import { DynamicThumb, hasDynamicThumb } from "@/components/cosmetics/DynamicThumb";
import { tableSkinByKey } from "@/lib/table-skins";
import { TableSkinPreviewButton } from "@/components/review/TableSkinPreviewModal";

type IconType = React.ComponentType<{ className?: string; strokeWidth?: number }>;

export type SlotMetaMap = Record<CosmeticSlot, { label: string; hint: string; icon: IconType }>;

export type SlotGroup = {
  id: string;
  label: string;
  /** Onde os itens deste grupo aparecem. */
  where: string;
  slots: CosmeticSlot[];
  /** Mostra a prévia do perfil (no celular) para slots deste grupo. */
  previewable?: boolean;
};

type Props = {
  groups: SlotGroup[];
  slotMeta: SlotMetaMap;
  ownedBySlot: Record<CosmeticSlot, ShopItem[]>;
  equippedItem: Partial<Record<CosmeticSlot, ShopItem>>;
  equippedKeys: Partial<Record<CosmeticSlot, string>>;
  keyOf: (item: ShopItem) => string;
  paletteFor: (accent: string) => { gradient: string; ring: string; tag: string };
  iconFor: (item: ShopItem) => IconType;
  busy: string | null;
  onEquip: (item: ShopItem) => void | Promise<void>;
  onUnequip: (slot: CosmeticSlot) => void | Promise<void>;
  /** Item sendo provado (prévia) — o perfil desenha a prévia a partir dele. */
  tryOnKey: string | null;
  onTryOn: (slot: CosmeticSlot, key: string | null) => void;
  /** Mini perfil mostrado no celular (no computador o cartão do perfil fica ao lado). */
  preview?: React.ReactNode;
  profileId?: string | null;
  /** Abre o provador num slot assim que os itens carregam: um slot ou "novo". */
  initialSlot?: string | null;
  onInitialHandled?: () => void;
};

const SEEN_PREFIX = "airi:inv-seen:";

/** Itens já vistos (por perfil, neste aparelho). */
function useSeenItems(profileId: string | null | undefined, ownedKeys: string[]) {
  const [seen, setSeen] = useState<Set<string> | null>(null);
  const ready = ownedKeys.length > 0;

  useEffect(() => {
    if (!profileId || !ready || typeof window === "undefined") return;
    const storageKey = SEEN_PREFIX + profileId;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw === null) {
        // Primeira vez: tudo o que já existe conta como visto.
        const all = new Set(ownedKeys);
        window.localStorage.setItem(storageKey, JSON.stringify([...all]));
        setSeen(all);
      } else {
        setSeen(new Set(JSON.parse(raw) as string[]));
      }
    } catch {
      setSeen(new Set(ownedKeys));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, ready]);

  const markSeen = useCallback(
    (keys: string[]) => {
      if (!profileId || keys.length === 0) return;
      setSeen((prev) => {
        if (!prev || keys.every((k) => prev.has(k))) return prev;
        const next = new Set(prev);
        keys.forEach((k) => next.add(k));
        try {
          window.localStorage.setItem(SEEN_PREFIX + profileId, JSON.stringify([...next]));
        } catch {
          /* sem espaço: só não persiste */
        }
        return next;
      });
    },
    [profileId],
  );

  const isNew = useCallback((k: string) => seen !== null && !seen.has(k), [seen]);
  return { isNew, markSeen, loaded: seen !== null };
}

function ItemArt({
  art,
  Icon,
  size = 40,
  walletKey,
}: {
  art?: string;
  Icon: IconType;
  size?: number;
  /** Para cosméticos do Admin sem imagem: mostra a miniatura do efeito. */
  walletKey?: string;
}) {
  if (!art && hasDynamicThumb(walletKey)) return <DynamicThumb walletKey={walletKey} />;
  return art ? (
    <img src={art} alt="" aria-hidden className="object-contain" style={{ width: size, height: size }} />
  ) : (
    <Icon className="h-5 w-5 text-white/90" strokeWidth={2.25} />
  );
}

export function CosmeticWardrobe({
  groups,
  slotMeta,
  ownedBySlot,
  equippedItem,
  equippedKeys,
  keyOf,
  paletteFor,
  iconFor,
  busy,
  onEquip,
  onUnequip,
  tryOnKey,
  onTryOn,
  preview,
  profileId,
  initialSlot,
  onInitialHandled,
}: Props) {
  const allSlots = useMemo(() => groups.flatMap((g) => g.slots), [groups]);
  const ownedKeys = useMemo(
    () => allSlots.flatMap((s) => ownedBySlot[s].map(keyOf)),
    [allSlots, ownedBySlot, keyOf],
  );
  const { isNew, markSeen, loaded: seenLoaded } = useSeenItems(profileId, ownedKeys);

  const newBySlot = useMemo(() => {
    const m = {} as Record<CosmeticSlot, number>;
    allSlots.forEach((s) => {
      m[s] = ownedBySlot[s].filter((it) => isNew(keyOf(it))).length;
    });
    return m;
  }, [allSlots, ownedBySlot, isNew, keyOf]);

  const totalOwned = ownedKeys.length;
  const totalEquipped = allSlots.filter((s) => equippedKeys[s]).length;
  const totalNew = allSlots.reduce((acc, s) => acc + newBySlot[s], 0);

  const groupOf = useCallback(
    (slot: CosmeticSlot) => groups.find((g) => g.slots.includes(slot)) ?? groups[0],
    [groups],
  );

  /** Slot mais útil para começar: com item novo, equipado, com itens, ou o primeiro. */
  const bestSlot = useCallback(
    (): CosmeticSlot =>
      allSlots.find((s) => newBySlot[s] > 0) ??
      allSlots.find((s) => equippedKeys[s]) ??
      allSlots.find((s) => ownedBySlot[s].length > 0) ??
      allSlots[0],
    [allSlots, newBySlot, equippedKeys, ownedBySlot],
  );

  const [activeSlot, setActiveSlot] = useState<CosmeticSlot | null>(null);
  const [query, setQuery] = useState("");
  const slot: CosmeticSlot = activeSlot && allSlots.includes(activeSlot) ? activeSlot : (bestSlot() ?? "nameplate");
  const group: SlotGroup = groupOf(slot) ?? { id: "vazio", label: "", where: "", slots: [] };
  const sectionRef = useRef<HTMLElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Partial<Record<CosmeticSlot, HTMLButtonElement | null>>>({});

  function selectSlot(next: CosmeticSlot) {
    if (next === slot) return;
    markSeen(ownedBySlot[slot].map(keyOf)); // saiu do slot: itens dele já foram vistos
    onTryOn(slot, null);
    setActiveSlot(next);
    setQuery("");
  }

  function selectGroup(g: SlotGroup) {
    if (g.id === group.id) return;
    const target =
      g.slots.find((s) => newBySlot[s] > 0) ??
      g.slots.find((s) => equippedKeys[s]) ??
      g.slots.find((s) => ownedBySlot[s].length > 0) ??
      g.slots[0];
    selectSlot(target);
  }

  // Ao sair da página com algo marcado como visto na tela atual.
  useEffect(() => {
    return () => onTryOn(slot, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Link vindo da loja: /perfil?inv=<slot> ou ?inv=novo → abre e rola até aqui.
  const initialDone = useRef(false);
  useEffect(() => {
    if (!initialSlot || initialDone.current || totalOwned === 0) return;
    if (profileId && !seenLoaded) return;
    initialDone.current = true;
    const target = (allSlots as string[]).includes(initialSlot)
      ? (initialSlot as CosmeticSlot)
      : bestSlot();
    setActiveSlot(target);
    onInitialHandled?.();
    setTimeout(() => sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSlot, totalOwned, seenLoaded]);

  // Mantém o slot ativo visível na faixa (rola só a faixa, nunca a página).
  useEffect(() => {
    const el = tileRefs.current[slot];
    const row = stripRef.current;
    if (!el || !row) return;
    row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.offsetWidth / 2, behavior: "smooth" });
  }, [slot, group.id]);

  const meta = slotMeta[slot];
  const owned = ownedBySlot[slot] ?? [];
  const listed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? owned.filter((i) => i.name.toLowerCase().includes(q)) : owned;
  }, [owned, query]);
  const equippedKey = equippedKeys[slot];
  const tryOnItem = tryOnKey ? owned.find((it) => keyOf(it) === tryOnKey) : undefined;
  const showPreview = !!preview && !!group.previewable && owned.length > 0;

  if (groups.length === 0) return null;

  return (
    <section ref={sectionRef} className="mt-4 scroll-mt-24">
      {/* ---------- resumo ---------- */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span>
          {totalEquipped} equipados · {totalOwned} {totalOwned === 1 ? "item" : "itens"}
        </span>
        {totalNew > 0 && (
          <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
            {totalNew} {totalNew === 1 ? "novo" : "novos"}
          </span>
        )}
      </div>

      {/* ---------- grupos ---------- */}
      <div role="tablist" aria-label="Onde o cosmético aparece" className="mt-3 flex gap-1 rounded-xl border border-border bg-profile-panel p-1">
        {groups.map((g) => {
          const active = g.id === group.id;
          const count = g.slots.reduce((acc, s) => acc + ownedBySlot[s].length, 0);
          const fresh = g.slots.some((s) => newBySlot[s] > 0);
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectGroup(g)}
              className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[12px] font-semibold transition ${
                active ? "bg-profile-raised text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {g.label}
              <span className={`tabular-nums text-[11px] ${active ? "text-foreground/60" : "text-muted-foreground/70"}`}>{count}</span>
              {fresh && <span className="h-1.5 w-1.5 rounded-full bg-violet-400" aria-label="Itens novos" />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-[11px] text-muted-foreground">{group.where}</p>

      {/* ---------- slots do grupo ---------- */}
      <div
        ref={stripRef}
        className="relative -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {group.slots.map((s) => {
          const m = slotMeta[s];
          const count = ownedBySlot[s].length;
          const eqKey = equippedKeys[s];
          const it = equippedItem[s];
          const SlotIcon = m.icon;
          const Icon = it ? iconFor(it) : SlotIcon;
          const active = s === slot;
          return (
            <button
              key={s}
              ref={(el) => {
                tileRefs.current[s] = el;
              }}
              type="button"
              onClick={() => selectSlot(s)}
              aria-pressed={active}
              aria-label={`${m.label}: ${it ? it.name : "nada equipado"}, ${count} ${count === 1 ? "item" : "itens"}`}
              className={`relative flex w-[86px] shrink-0 flex-col items-center gap-1.5 rounded-xl border px-1.5 pb-2 pt-2.5 transition active:scale-[0.97] ${
                active
                  ? "border-violet-400/70 bg-violet-500/10 ring-1 ring-violet-400/40"
                  : eqKey
                    ? "border-emerald-400/30 bg-profile-panel hover:border-emerald-400/55"
                    : "border-border bg-profile-panel/60 hover:border-foreground/25"
              } ${count === 0 && !active ? "opacity-50 hover:opacity-90" : ""}`}
            >
              <span className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-lg bg-profile-base">
                {eqKey ? (
                  <ItemArt art={getEquippedArt(eqKey)} Icon={Icon} size={34} walletKey={eqKey} />
                ) : (
                  <SlotIcon className="h-4 w-4 text-muted-foreground" strokeWidth={2.25} />
                )}
              </span>
              <span className="line-clamp-2 min-h-[2lh] w-full text-center text-[10.5px] font-medium leading-tight text-foreground/85">
                {m.label}
              </span>
              {count > 0 && (
                <span className="absolute right-1 top-1 rounded-full bg-black/55 px-1.5 text-[9px] font-bold tabular-nums leading-4 text-white/85">
                  {count}
                </span>
              )}
              {newBySlot[s] > 0 && (
                <span className="absolute left-1 top-1 rounded-full bg-violet-500 px-1.5 text-[8.5px] font-bold uppercase leading-4 tracking-wide text-white">
                  Novo
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ---------- painel do slot ---------- */}
      <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-profile-panel">
        <div className="flex items-start gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-foreground">{meta.label}</p>
            <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{meta.hint}</p>
            {slot !== "emote" && <p className="mt-1.5 text-[11.5px] text-foreground/75">
              {equippedItem[slot] ? (
                <>
                  <span className="text-emerald-300">Equipado:</span> {equippedItem[slot]!.name}
                </>
              ) : (
                <span className="text-muted-foreground">Nada equipado</span>
              )}
            </p>}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {equippedKey && slot !== "emote" && (
              <button
                type="button"
                onClick={() => void onUnequip(slot)}
                disabled={busy === slot}
                className="rounded-full border border-border bg-profile-base px-3 py-1 text-[11px] font-semibold text-foreground/85 transition hover:border-foreground/25 active:scale-95 disabled:opacity-50"
              >
                Remover
              </button>
            )}
            {slot === "table" &&
              (() => {
                const sk = tableSkinByKey(tryOnKey ?? equippedKey) ?? (owned[0] ? tableSkinByKey(keyOf(owned[0])) : undefined);
                return sk ? <TableSkinPreviewButton skin={sk} /> : null;
              })()}
          </div>
        </div>

        {showPreview && <div className="border-b border-border p-3 lg:hidden">{preview}</div>}

        <div className="p-3 sm:p-4">
          {slot === "emote" ? (
            <EmoteSpotsPanel />
          ) : (
          <>
          {owned.length > 5 && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-border bg-profile-base px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" strokeWidth={2.5} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Buscar em ${meta.label.toLowerCase()}`}
                className="w-full bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
          )}

          {totalOwned === 0 ? (
            <EmptyState
              title="Seu guarda-roupa está vazio"
              body="Cosméticos de bundles aparecem aqui assim que você compra. Depois é só tocar para provar e equipar."
            />
          ) : listed.length === 0 ? (
            <EmptyState
              title={query ? "Nenhum item com esse nome" : `Você ainda não tem ${meta.label.toLowerCase()}`}
              body={query ? "Tente outro nome." : "Itens deste slot vêm nos bundles da loja."}
              showShop={!query}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {listed.map((it) => {
                const k = keyOf(it);
                const isEquipped = equippedKey === k;
                const isTrying = tryOnKey === k;
                const p = paletteFor(it.accent);
                const Icon = iconFor(it);
                return (
                  <li key={k}>
                    <button
                      type="button"
                      onClick={() => onTryOn(slot, isEquipped || isTrying ? null : k)}
                      disabled={busy === k}
                      aria-pressed={isTrying}
                      className={`group relative flex h-full w-full flex-col items-center gap-2 overflow-hidden rounded-2xl border p-3 text-center transition active:scale-[0.97] disabled:opacity-50 ${
                        isTrying
                          ? "border-violet-400/70 bg-violet-500/10 ring-1 ring-violet-400/40"
                          : isEquipped
                            ? "border-emerald-400/45 bg-emerald-400/[0.07]"
                            : "border-border bg-profile-base/60 hover:border-foreground/25"
                      }`}
                    >
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-25 blur-[2px]"
                        style={{ background: p.gradient }}
                      />
                      {isNew(k) && (
                        <span className="absolute left-2 top-2 z-10 rounded-full bg-violet-500 px-2 text-[9px] font-bold uppercase leading-[18px] tracking-wide text-white">
                          Novo
                        </span>
                      )}
                      {isEquipped && (
                        <span className="absolute right-2 top-2 z-10 grid h-5 w-5 place-items-center rounded-full bg-emerald-400/90">
                          <Check className="h-3 w-3 text-black" strokeWidth={3} />
                        </span>
                      )}
                      <span className="relative grid h-[72px] w-[72px] place-items-center overflow-hidden rounded-xl border border-white/10 bg-black/40">
                        <ItemArt art={getEquippedArt(k)} Icon={Icon} size={56} walletKey={k} />
                      </span>
                      <span className="relative line-clamp-2 text-[12px] font-semibold leading-tight text-foreground">
                        {it.name}
                      </span>
                      <span
                        className={`relative mt-auto inline-flex items-center gap-1 text-[10.5px] font-semibold ${
                          isTrying ? "text-violet-200" : isEquipped ? "text-emerald-300" : "text-muted-foreground group-hover:text-foreground/80"
                        }`}
                      >
                        {isTrying ? (
                          <>
                            <Eye className="h-3 w-3" strokeWidth={2.5} /> Provando
                          </>
                        ) : isEquipped ? (
                          "Equipado"
                        ) : (
                          "Provar"
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          </>
          )}
        </div>

        {/* ---------- barra de confirmação ---------- */}
        {tryOnItem && (
          <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-violet-400/30 bg-[#17131f]/95 px-3 py-2.5 backdrop-blur sm:px-4">
            <Eye className="h-4 w-4 shrink-0 text-violet-300" strokeWidth={2.25} />
            <p className="min-w-0 flex-1 truncate text-[12.5px] text-white/85">
              Provando <span className="font-semibold text-white">{tryOnItem.name}</span>
              <span className="hidden text-white/45 lg:inline"> · veja no seu perfil ao lado</span>
            </p>
            <button
              type="button"
              onClick={() => onTryOn(slot, null)}
              aria-label="Cancelar prévia"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/70 transition hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={async () => {
                await onEquip(tryOnItem);
                onTryOn(slot, null);
              }}
              disabled={busy === keyOf(tryOnItem)}
              className="shrink-0 rounded-full bg-violet-500 px-4 py-1.5 text-[12px] font-semibold text-white transition hover:bg-violet-400 active:scale-95 disabled:opacity-60"
            >
              Equipar
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function EmptyState({ title, body, showShop = true }: { title: string; body: string; showShop?: boolean }) {
  return (
    <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-10 text-center">
      <Sparkles className="h-6 w-6 text-violet-300/70" strokeWidth={2} />
      <p className="text-[13.5px] font-semibold text-foreground">{title}</p>
      <p className="max-w-xs text-[12px] leading-relaxed text-muted-foreground">{body}</p>
      {showShop && (
        <Link
          to="/shop"
          search={{ b: undefined }}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-violet-500 px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-violet-400"
        >
          <ShoppingBag className="h-3.5 w-3.5" strokeWidth={2.5} />
          Ver bundles na loja
        </Link>
      )}
    </div>
  );
}
