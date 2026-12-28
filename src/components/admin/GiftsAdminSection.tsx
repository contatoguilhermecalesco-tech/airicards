// Presentear: o admin escolhe o item, quem manda e quem recebe. Quem recebe
// ganha o item sozinho e vê a tela "Fulano te deu um presente".
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES, useCurrentProfile } from "@/lib/profile";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { notifyPhones } from "@/lib/push";
import type { ProfileId } from "@/lib/social-store";
import type { ShopItem } from "@/lib/shop";
import { inventoryHrefOf, itemArt, walletKeyOf } from "@/lib/gift-art";
import { adminListGiftsFn, adminSendGiftFn, type AdminGiftRow } from "@/lib/admin-gifts.functions";
import { currentProfileForWallet, loadWallet } from "@/lib/wallet-store";

type Kind = "cosmetic" | "bundle" | "powerup";
type WalletSnap = { cosmetics: Set<string>; powerups: Record<string, number> };

const KIND_TABS: Array<[Kind, string, typeof Sparkles]> = [
  ["cosmetic", "Cosméticos", Sparkles],
  ["bundle", "Bundles", Boxes],
  ["powerup", "Power-ups", Zap],
];

const SLOT_LABEL: Record<string, string> = {
  frame: "Moldura",
  aura: "Aura",
  title: "Título",
  badge: "Emblema",
  banner: "Banner",
  theme: "Tema",
  avatar_crown: "Coroa",
  cover_effect: "Efeito na capa",
  player_card: "Cartão",
  emote: "Emote",
  card_frame: "Moldura de carta",
  table: "Mesa",
  enemy_seal: "Selo",
  streak_flame: "Chama",
  profile_frame: "Moldura do perfil",
  name_style: "Estilo do nome",
};

const NOTE_IDEAS = [
  "Parabéns pela ofensiva! 🔥",
  "Pra você brilhar no ranking ✨",
  "Obrigado por jogar com a gente 💜",
  "Desculpa pelo bug, esse é por nossa conta!",
];

const nameOf = (id: string) => PROFILES.find((p) => p.id === id)?.name ?? id;

function slotOf(it: ShopItem) {
  const s = String(it.payload?.slot ?? "");
  return SLOT_LABEL[s] ?? (s ? s.replace(/_/g, " ") : "");
}

function relative(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.round(h / 24)} d`;
}

export function GiftsAdminSection({ initialTo }: { initialTo?: string }) {
  const me = useCurrentProfile();
  const [items, setItems] = useState<ShopItem[] | null>(null);
  const [wallets, setWallets] = useState<Map<string, WalletSnap>>(new Map());
  const [history, setHistory] = useState<AdminGiftRow[] | null>(null);
  const [missing, setMissing] = useState(false);

  const [kind, setKind] = useState<Kind>("cosmetic");
  const [q, setQ] = useState("");
  const [itemId, setItemId] = useState<string | null>(null);
  const [from, setFrom] = useState<string>(me?.id ?? PROFILES[0]?.id ?? "");
  const [to, setTo] = useState<Set<string>>(() => new Set(initialTo ? [initialTo] : []));
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!me?.id) return;
    setFrom(me.id !== initialTo ? me.id : (PROFILES.find((p) => p.id !== initialTo)?.id ?? me.id));
  }, [me?.id, initialTo]);

  const loadHistory = useCallback(async () => {
    try {
      const r = await adminListGiftsFn();
      setHistory(r.rows);
      setMissing(r.missing);
    } catch {
      setHistory([]);
    }
  }, []);

  const loadWallets = useCallback(async () => {
    const { data } = await supabase.from("wallets").select("profile_id, inventory");
    const m = new Map<string, WalletSnap>();
    for (const w of (data ?? []) as unknown as Array<{
      profile_id: string;
      inventory: { cosmetics?: string[]; powerups?: Record<string, number> } | null;
    }>) {
      m.set(w.profile_id, {
        cosmetics: new Set(w.inventory?.cosmetics ?? []),
        powerups: w.inventory?.powerups ?? {},
      });
    }
    setWallets(m);
  }, []);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from("shop_items")
        .select("*")
        .in("kind", ["cosmetic", "bundle", "powerup"])
        .order("sort_order", { ascending: true });
      setItems((data ?? []) as unknown as ShopItem[]);
    })();
    void loadWallets();
    void loadHistory();
  }, [loadWallets, loadHistory]);

  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const item = itemId ? byId.get(itemId) : undefined;

  /** Quantos itens do presente cada perfil já tem (para avisar antes de enviar). */
  const ownership = useCallback(
    (profileId: string, it: ShopItem | undefined): { have: number; total: number } | null => {
      if (!it) return null;
      const w = wallets.get(profileId);
      if (!w) return null;
      const parts =
        it.kind === "bundle"
          ? (Array.isArray(it.payload?.items) ? (it.payload.items as unknown[]).map(String) : [])
              .map((id) => byId.get(id))
              .filter((x): x is ShopItem => !!x && x.kind === "cosmetic")
          : it.kind === "cosmetic"
            ? [it]
            : [];
      if (parts.length === 0) return null;
      const have = parts.filter((p) => w.cosmetics.has(walletKeyOf(p))).length;
      return { have, total: parts.length };
    },
    [wallets, byId],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (items ?? [])
      .filter((i) => i.kind === kind)
      .filter((i) => !needle || `${i.name} ${slotOf(i)} ${i.id}`.toLowerCase().includes(needle))
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  }, [items, kind, q]);

  const counts = useMemo(() => {
    const c: Record<Kind, number> = { cosmetic: 0, bundle: 0, powerup: 0 };
    for (const i of items ?? []) if (i.kind in c) c[i.kind as Kind]++;
    return c;
  }, [items]);

  const recipients = PROFILES.filter((p) => to.has(p.id) && p.id !== from);
  const fullOwners = recipients.filter((p) => {
    const o = ownership(p.id, item);
    return o && o.have === o.total;
  });
  const canSend = !!item && recipients.length > 0 && !sending && !missing;

  function toggleTo(id: string) {
    setTo((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function send() {
    if (!item || recipients.length === 0) return;
    setSending(true);
    try {
      const res = await adminSendGiftFn({
        data: { itemId: item.id, from, to: recipients.map((p) => p.id), note: note.trim() || undefined },
      });
      notifyPhones({
        to: recipients.map((p) => p.id as ProfileId),
        title: `${nameOf(from)} te deu um presente! 🎁`,
        body: note.trim() ? `${item.name} — “${note.trim()}”` : `${item.name} — abra o app para ver.`,
        url: inventoryHrefOf(item),
      });
      toast.success(`🎁 ${res.itemName} enviado`, {
        description: `Para ${recipients.map((p) => p.name).join(" e ")}, em nome de ${nameOf(from)}.`,
      });
      // Se o admin mandou para si mesmo neste aparelho, o resgate acontece aqui.
      const cur = currentProfileForWallet();
      if (cur && recipients.some((p) => p.id === cur)) void loadWallet(cur, true);
      setNote("");
      setTo(new Set());
      await Promise.all([loadHistory(), loadWallets()]);
    } catch (e) {
      toast.error("Não foi possível enviar o presente", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setSending(false);
    }
  }

  const fromP = PROFILES.find((p) => p.id === from);
  const art = item ? itemArt(item, byId) : undefined;

  return (
    <section className="ios-card overflow-hidden rounded-3xl">
      {/* Cabeçalho */}
      <div className="border-b border-white/[0.06] bg-gradient-to-br from-fuchsia-500/[0.14] via-violet-500/[0.06] to-transparent p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-fuchsia-500/20 text-fuchsia-200 ring-1 ring-fuchsia-400/30">
            <Gift className="h-5 w-5" strokeWidth={2.25} />
          </span>
          <div>
            <h2 className="text-base font-semibold">Presentear</h2>
            <p className="text-xs text-foreground/55">
              Escolha o item e quem recebe — a pessoa ganha na hora e vê de quem veio
            </p>
          </div>
        </div>
      </div>

      {missing && (
        <p className="mx-4 mt-4 flex items-start gap-2 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 sm:mx-5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.25} />
          A tabela de presentes (shop_gifts) ainda não existe no banco. Aplique a migração no Lovable para poder enviar.
        </p>
      )}

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* ───────── 1. O presente ───────── */}
        <div className="min-w-0 space-y-3">
          <StepTitle n={1} title="O presente" done={!!item} />
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-0.5">
              {KIND_TABS.map(([k, label, Icon]) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                    kind === k ? "bg-white/15 text-foreground" : "text-foreground/55 hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
                  {label}
                  <span className="tabular-nums text-foreground/35">{counts[k]}</span>
                </button>
              ))}
            </div>
            <div className="relative min-w-[160px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-foreground/40" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar item…"
                className="w-full rounded-full border border-white/10 bg-white/[0.04] py-1.5 pl-8 pr-3 text-xs outline-none transition placeholder:text-foreground/35 focus:border-white/25"
              />
            </div>
          </div>

          <div className="max-h-[360px] overflow-y-auto rounded-2xl border border-white/[0.06] bg-black/15 p-2">
            {items === null ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="h-[104px] animate-pulse rounded-xl bg-white/[0.04]" />
                ))}
              </div>
            ) : list.length === 0 ? (
              <p className="py-10 text-center text-xs text-foreground/45">Nenhum item encontrado.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {list.map((it) => {
                  const selected = it.id === itemId;
                  const a = itemArt(it, byId);
                  const Icon = it.kind === "bundle" ? Boxes : it.kind === "powerup" ? Zap : Sparkles;
                  const sub =
                    it.kind === "bundle"
                      ? `${Array.isArray(it.payload?.items) ? (it.payload.items as unknown[]).length : 0} itens`
                      : it.kind === "powerup"
                        ? `${Number(it.payload?.uses ?? 1) || 1} uso(s)`
                        : slotOf(it);
                  return (
                    <button
                      key={it.id}
                      onClick={() => setItemId(selected ? null : it.id)}
                      className={`group relative flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                        selected
                          ? "border-fuchsia-300/60 bg-fuchsia-500/[0.12] ring-2 ring-fuchsia-400/30"
                          : "border-white/[0.06] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.06]"
                      }`}
                    >
                      {selected && (
                        <span className="absolute right-1.5 top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-fuchsia-400 text-black">
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                      {!it.active && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-black/50 px-1.5 py-px text-[8.5px] font-medium uppercase tracking-wider text-foreground/50">
                          fora da loja
                        </span>
                      )}
                      <span className="mt-2 inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-white/[0.09] to-white/[0.02]">
                        {a ? (
                          <img
                            src={a}
                            alt=""
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.visibility = "hidden";
                            }}
                            className="h-full w-full object-contain p-0.5"
                          />
                        ) : (
                          <Icon className="h-5 w-5 text-foreground/50" strokeWidth={2} />
                        )}
                      </span>
                      <span className="line-clamp-2 text-[11.5px] font-medium leading-tight">{it.name}</span>
                      <span className="text-[10px] capitalize text-foreground/45">{sub}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ───────── 2. Para quem + mensagem ───────── */}
        <div className="min-w-0 space-y-4">
          <div className="space-y-2.5">
            <StepTitle n={2} title="Para quem" done={recipients.length > 0} />
            <div className="grid grid-cols-3 gap-2">
              {PROFILES.map((p) => {
                const isSender = p.id === from;
                const on = to.has(p.id) && !isSender;
                const o = ownership(p.id, item);
                return (
                  <button
                    key={p.id}
                    disabled={isSender}
                    onClick={() => toggleTo(p.id)}
                    className={`relative flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 transition ${
                      isSender
                        ? "cursor-not-allowed border-white/[0.05] opacity-40"
                        : on
                          ? "border-fuchsia-300/60 bg-fuchsia-500/[0.12] ring-2 ring-fuchsia-400/30"
                          : "border-white/[0.07] bg-white/[0.025] hover:bg-white/[0.06]"
                    }`}
                  >
                    {on && (
                      <span className="absolute right-1.5 top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-fuchsia-400 text-black">
                        <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                      </span>
                    )}
                    <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={38} />
                    <span className="text-xs font-medium">{p.name}</span>
                    <span className="h-3.5 text-[10px] leading-none">
                      {isSender ? (
                        <span className="text-foreground/50">quem envia</span>
                      ) : o ? (
                        o.have === o.total ? (
                          <span className="text-amber-300">já tem</span>
                        ) : o.have > 0 ? (
                          <span className="text-amber-200/80">
                            tem {o.have}/{o.total}
                          </span>
                        ) : (
                          <span className="text-emerald-300/80">ainda não tem</span>
                        )
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/45">De quem</p>
            <div className="flex flex-wrap gap-1.5">
              {PROFILES.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setFrom(p.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    from === p.id
                      ? "bg-white/15 text-foreground ring-1 ring-white/20"
                      : "border border-white/10 text-foreground/60 hover:bg-white/[0.06]"
                  }`}
                >
                  <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={16} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/45">
                Mensagem <span className="normal-case tracking-normal text-foreground/35">(opcional)</span>
              </p>
              <span className="text-[10px] tabular-nums text-foreground/35">{note.length}/120</span>
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 120))}
              rows={2}
              placeholder="Escreva um recadinho…"
              className="w-full resize-none rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm outline-none transition placeholder:text-foreground/35 focus:border-white/25"
            />
            <div className="flex flex-wrap gap-1.5">
              {NOTE_IDEAS.map((idea) => (
                <button
                  key={idea}
                  onClick={() => setNote(idea)}
                  className="rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] text-foreground/60 transition hover:bg-white/[0.07] hover:text-foreground"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          {/* Prévia do que a pessoa vai ver */}
          <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-foreground/45">
              Quem receber vai ver
            </p>
            <div className="flex items-center gap-3 rounded-xl bg-gradient-to-br from-fuchsia-500/[0.12] to-violet-500/[0.04] p-3">
              <span className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/[0.06]">
                {art ? (
                  <img src={art} alt="" className="h-full w-full object-contain p-0.5" />
                ) : (
                  <Gift className="h-5 w-5 text-fuchsia-200/70" strokeWidth={2} />
                )}
                {fromP && (
                  <span className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-[oklch(0.16_0.03_290)]">
                    <ProfileAvatar profileId={fromP.id} initial={fromP.initial} gradient={fromP.gradient} size={18} />
                  </span>
                )}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{nameOf(from)} te deu um presente! 🎁</p>
                <p className="truncate text-xs text-foreground/60">{item?.name ?? "Escolha um item"}</p>
                {note.trim() && <p className="mt-0.5 truncate text-[11px] italic text-foreground/50">“{note.trim()}”</p>}
              </div>
            </div>
          </div>

          {fullOwners.length > 0 && (
            <p className="flex items-start gap-1.5 text-[11px] text-amber-200/90">
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
              {fullOwners.map((p) => p.name).join(" e ")} já {fullOwners.length > 1 ? "têm" : "tem"} esse item — o presente
              chega, mas não acrescenta nada.
            </p>
          )}

          <button
            onClick={() => void send()}
            disabled={!canSend}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} /> : <Send className="h-4 w-4" strokeWidth={2.5} />}
            {!item
              ? "Escolha um presente"
              : recipients.length === 0
                ? "Escolha quem recebe"
                : `Enviar para ${recipients.map((p) => p.name).join(" e ")}`}
          </button>
        </div>
      </div>

      {/* ───────── Histórico ───────── */}
      <div className="border-t border-white/[0.06] p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/45">Presentes enviados</p>
          <button
            onClick={() => void loadHistory()}
            className="inline-flex items-center gap-1 text-[11px] text-foreground/50 transition hover:text-foreground"
          >
            <RefreshCw className="h-3 w-3" strokeWidth={2.5} /> Atualizar
          </button>
        </div>
        {history === null ? (
          <div className="h-12 animate-pulse rounded-xl bg-white/[0.04]" />
        ) : history.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 py-5 text-center text-xs text-foreground/45">
            Nenhum presente enviado ainda.
          </p>
        ) : (
          <ul className="max-h-[260px] space-y-1 overflow-y-auto pr-1">
            {history.map((g) => {
              const f = PROFILES.find((p) => p.id === g.from_profile);
              const t = PROFILES.find((p) => p.id === g.to_profile);
              const it = byId.get(g.item_id);
              const a = it ? itemArt(it, byId) : undefined;
              return (
                <li key={g.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-xs hover:bg-white/[0.04]">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.05]">
                    {a ? <img src={a} alt="" className="h-full w-full object-contain" /> : <Gift className="h-4 w-4 text-foreground/45" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{g.item_name}</p>
                    <p className="flex items-center gap-1 truncate text-[11px] text-foreground/50">
                      {f && <ProfileAvatar profileId={f.id} initial={f.initial} gradient={f.gradient} size={12} />}
                      {nameOf(g.from_profile)} → {t && <ProfileAvatar profileId={t.id} initial={t.initial} gradient={t.gradient} size={12} />}
                      {nameOf(g.to_profile)}
                      {g.note && <span className="truncate italic text-foreground/40"> · “{g.note}”</span>}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      g.status === "accepted" ? "bg-emerald-500/12 text-emerald-300" : "bg-white/[0.06] text-foreground/55"
                    }`}
                    title={new Date(g.created_at).toLocaleString("pt-BR")}
                  >
                    {g.status === "accepted" ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                    {g.status === "accepted" ? "Recebido" : "A caminho"} · {relative(g.created_at)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function StepTitle({ n, title, done }: { n: number; title: string; done: boolean }) {
  return (
    <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
      <span
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
          done ? "bg-fuchsia-400 text-black" : "bg-white/10 text-foreground/70"
        }`}
      >
        {done ? <Check className="h-3 w-3" strokeWidth={3.5} /> : n}
      </span>
      {title}
    </p>
  );
}

