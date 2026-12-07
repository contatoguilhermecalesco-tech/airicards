// Ficha do jogador: tudo de um perfil numa tela só — Arlys e histórico,
// rank, streak, sessões e cosméticos — com as ações mais comuns ali mesmo.
// Os ajustes finos continuam nos painéis próprios (atalhos no rodapé).
import { useCallback, useEffect, useMemo, useState } from "react";
import { Crown, Flame, Gem, Gift, KeyRound, Loader2, Minus, Plus, RefreshCw, Search, Sparkles, Trash2, Trophy, Users } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { PROFILES } from "@/lib/profile";
import { adminGrantArlys, adminSetArlys } from "@/lib/admin-actions";
import { adminEditCosmeticsFn, adminFetchAllProfileSessionsFn, adminFetchStreaksFn, type StreakRow } from "@/lib/admin.functions";
import { listCosmeticCatalog, type ShopItem } from "@/lib/shop";
import { DIVISION_ROMAN, TIER_COLORS, TIER_LABEL, readRankForProfile, refreshAllRanks } from "@/lib/rank-store";
import { currentProfileForWallet, loadWallet } from "@/lib/wallet-store";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type LedgerEntry = { amount: number; reason: string; at: number; balance?: number };
type WalletRow = {
  crystals: number;
  updated_at: string;
  inventory: { cosmetics?: string[]; equipped?: Record<string, string>; ledger?: LedgerEntry[] } | null;
};

export type SheetPanelLink = "arlys" | "streak" | "rank-all" | "pin" | "sessions" | "refunds" | "gifts";

function keyOf(item: ShopItem) {
  return `${String(item.payload.slot ?? "cosmetic")}:${String(item.payload.key ?? item.id)}`;
}

function errMsg(e: unknown, fallback: string) {
  return e instanceof Error && e.message ? e.message : fallback;
}

export function PlayerSheetSection({ onOpenPanel }: { onOpenPanel?: (key: SheetPanelLink, profileId?: string) => void }) {
  const [profileId, setProfileId] = useState(PROFILES[0]?.id ?? "");
  const [wallet, setWallet] = useState<WalletRow | null>(null);
  const [catalog, setCatalog] = useState<ShopItem[]>([]);
  const [streaks, setStreaks] = useState<StreakRow[] | null>(null);
  const [sessions, setSessions] = useState<Record<string, { count: number; reviewed: number; day: string }>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [addKey, setAddKey] = useState("");
  const [cosQuery, setCosQuery] = useState("");
  const [confirmRemove, setConfirmRemove] = useState<{ key: string; name: string } | null>(null);
  const [, setRanksTick] = useState(0);

  const profile = PROFILES.find((p) => p.id === profileId);

  const loadWalletRow = useCallback(async (id: string) => {
    const { data } = await supabase.from("wallets").select("crystals, inventory, updated_at").eq("profile_id", id).maybeSingle();
    setWallet((data as unknown as WalletRow) ?? null);
  }, []);

  useEffect(() => {
    listCosmeticCatalog().then(setCatalog);
    // Ranks de todos os perfis vêm do servidor; sem isso mostraria o cache local.
    refreshAllRanks()
      .then(() => setRanksTick((t) => t + 1))
      .catch(() => {});
    adminFetchStreaksFn().then(setStreaks).catch(() => setStreaks([]));
    adminFetchAllProfileSessionsFn()
      .then((rows) =>
        setSessions(
          Object.fromEntries(
            rows.map((r) => [
              r.profile_id,
              { count: r.home_sessions?.count ?? 0, reviewed: r.home_sessions?.reviewed ?? 0, day: r.home_sessions?.day ?? "" },
            ]),
          ),
        ),
      )
      .catch(() => setSessions({}));
  }, []);

  useEffect(() => {
    setLoading(true);
    setConfirmRemove(null);
    setAddKey("");
    void loadWalletRow(profileId).finally(() => setLoading(false));
  }, [profileId, loadWalletRow]);

  /** Se mexeu na própria carteira, o app atual recarrega para não sobrescrever. */
  async function afterChange() {
    await loadWalletRow(profileId);
    const cur = currentProfileForWallet();
    if (cur === profileId) await loadWallet(cur, true);
  }

  const byKey = useMemo(() => new Map(catalog.map((it) => [keyOf(it), it])), [catalog]);
  const owned = wallet?.inventory?.cosmetics ?? [];
  const equipped = wallet?.inventory?.equipped ?? {};
  const equippedKeys = new Set(Object.values(equipped));
  const ledger = (wallet?.inventory?.ledger ?? []).slice().sort((a, b) => b.at - a.at).slice(0, 8);
  const streak = streaks?.find((s) => s.profile_id === profileId);
  const session = sessions[profileId];
  const rank = readRankForProfile(profileId);

  const ownedFiltered = useMemo(() => {
    const q = cosQuery.trim().toLowerCase();
    const rows = owned.map((k) => ({ key: k, name: byKey.get(k)?.name ?? k }));
    return q ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.key.includes(q)) : rows;
  }, [owned, byKey, cosQuery]);

  const grantable = useMemo(
    () =>
      catalog
        .map((it) => ({ key: keyOf(it), name: it.name, slot: String(it.payload.slot ?? "") }))
        .filter((r) => !owned.includes(r.key))
        .sort((a, b) => a.slot.localeCompare(b.slot) || a.name.localeCompare(b.name)),
    [catalog, owned],
  );

  async function grant(delta: number) {
    if (!delta) return;
    setBusy("arlys");
    try {
      await adminGrantArlys(profileId, delta);
      await afterChange();
      toast.success(`${delta > 0 ? "+" : ""}${delta} ✦ para ${profile?.name}`);
    } catch (e) {
      toast.error(errMsg(e, "Não foi possível ajustar os Arlys."));
    } finally {
      setBusy(null);
    }
  }

  async function setBalance() {
    const n = Math.max(0, Math.floor(Number(amount)));
    if (!amount || !Number.isFinite(n)) return;
    setBusy("arlys");
    try {
      await adminSetArlys(profileId, n);
      await afterChange();
      setAmount("");
      toast.success(`Saldo de ${profile?.name} agora é ${n} ✦`);
    } catch (e) {
      toast.error(errMsg(e, "Não foi possível definir o saldo."));
    } finally {
      setBusy(null);
    }
  }

  async function editCosmetics(add: string[], remove: string[], okMsg: string) {
    setBusy("cos");
    try {
      await adminEditCosmeticsFn({ data: { profileId, add, remove } });
      await afterChange();
      toast.success(okMsg);
    } catch (e) {
      toast.error(errMsg(e, "Não foi possível alterar os cosméticos."));
    } finally {
      setBusy(null);
      setConfirmRemove(null);
    }
  }

  const tierColor = rank ? TIER_COLORS[rank.tier]?.ring : undefined;

  return (
    <div className="space-y-4 pt-4">
      {/* ---------- escolher jogador ---------- */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {PROFILES.map((p) => {
          const active = p.id === profileId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setProfileId(p.id)}
              className={`flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-[13px] font-semibold transition ${
                active ? "border-primary/60 bg-primary/15 text-foreground" : "border-border bg-muted/20 text-foreground/70 hover:text-foreground"
              }`}
            >
              <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={28} />
              {p.name}
            </button>
          );
        })}
      </div>

      {/* ---------- resumo ---------- */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat icon={Gem} label="Arlys" value={wallet ? `${wallet.crystals} ✦` : loading ? "…" : "sem carteira"} color="#e879f9" />
        <Stat
          icon={Trophy}
          label="Rank"
          value={rank ? `${TIER_LABEL[rank.tier]}${rank.division ? ` ${DIVISION_ROMAN[rank.division]}` : ""} · ${rank.lp} LP` : "—"}
          color={tierColor ?? "#fb923c"}
        />
        <Stat icon={Flame} label="Streak" value={streak ? `${streak.current}d (recorde ${streak.longest})` : streaks === null ? "…" : "—"} color="#fb923c" />
        <Stat icon={Users} label="Sessões hoje" value={session ? `${session.count} · ${session.reviewed} cartas` : "—"} color="#a78bfa" />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {/* ---------- Arlys ---------- */}
        <Card title="Arlys ✦" action={busy === "arlys" ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}>
          <div className="flex flex-wrap gap-1.5">
            {[-50, 50, 100, 250, 500].map((d) => (
              <button
                key={d}
                type="button"
                disabled={busy !== null || !wallet}
                onClick={() => void grant(d)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-semibold tabular-nums transition disabled:opacity-50 ${
                  d < 0 ? "border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20" : "border-border bg-muted/30 hover:border-primary/50"
                }`}
              >
                {d < 0 ? <Minus className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {Math.abs(d)}
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex gap-2">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && void setBalance()}
              inputMode="numeric"
              placeholder="Definir saldo exato"
              className="min-w-0 flex-1 rounded-xl border border-border bg-background/40 px-3 py-2 text-[13px] outline-none focus:border-primary/60"
            />
            <button
              type="button"
              disabled={!amount || busy !== null || !wallet}
              onClick={() => void setBalance()}
              className="rounded-xl bg-primary px-3.5 py-2 text-[12px] font-semibold text-primary-foreground disabled:opacity-50"
            >
              Definir
            </button>
          </div>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Últimas movimentações</p>
          {ledger.length === 0 ? (
            <p className="mt-1.5 text-[12px] text-muted-foreground">Nenhuma movimentação registrada.</p>
          ) : (
            <ul className="mt-1.5 divide-y divide-border/60 text-[12px]">
              {ledger.map((l, i) => (
                <li key={`${l.at}-${i}`} className="flex items-center gap-2 py-1.5">
                  <span className={`w-14 shrink-0 font-semibold tabular-nums ${l.amount < 0 ? "text-rose-300" : "text-emerald-300"}`}>
                    {l.amount > 0 ? "+" : ""}
                    {l.amount}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-foreground/80">{l.reason}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {new Date(l.at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ---------- Cosméticos ---------- */}
        <Card
          title={`Cosméticos · ${owned.length}`}
          action={
            <button type="button" onClick={() => void afterChange()} aria-label="Recarregar carteira" className="text-muted-foreground transition hover:text-foreground">
              {busy === "cos" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </button>
          }
        >
          {onOpenPanel && (
            <button
              type="button"
              onClick={() => onOpenPanel("gifts", profileId)}
              className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-500 px-3 py-2.5 text-[12.5px] font-semibold text-white shadow-md shadow-fuchsia-500/15 transition hover:brightness-110"
            >
              <Gift className="h-4 w-4" />
              Presentear {profile?.name}
            </button>
          )}
          <p className="mb-1 text-[10.5px] text-muted-foreground">Ou entregar direto, sem aviso:</p>
          <div className="flex gap-2">
            <select
              value={addKey}
              onChange={(e) => setAddKey(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-border bg-background/40 px-2.5 py-2 text-[12.5px] outline-none focus:border-primary/60"
            >
              <option value="">Escolher cosmético…</option>
              {grantable.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.slot} · {r.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!addKey || busy !== null || !wallet}
              onClick={() => void editCosmetics([addKey], [], `${byKey.get(addKey)?.name ?? "Item"} entregue para ${profile?.name}`).then(() => setAddKey(""))}
              className="rounded-xl bg-primary px-3.5 py-2 text-[12px] font-semibold text-primary-foreground disabled:opacity-50"
            >
              Entregar
            </button>
          </div>
          {owned.length > 6 && (
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-border bg-background/30 px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={cosQuery}
                onChange={(e) => setCosQuery(e.target.value)}
                placeholder="Filtrar itens"
                className="w-full bg-transparent text-[12.5px] outline-none"
              />
            </div>
          )}
          {owned.length === 0 ? (
            <p className="mt-3 text-[12px] text-muted-foreground">{wallet ? "Nenhum cosmético na carteira." : "Sem carteira ainda."}</p>
          ) : (
            <ul className="mt-2 max-h-[260px] space-y-1 overflow-y-auto pr-1">
              {ownedFiltered.map((r) => (
                <li key={r.key} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] hover:bg-muted/30">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-300/70" />
                  <span className="min-w-0 flex-1 truncate">
                    {r.name}
                    <span className="ml-1.5 text-[10.5px] text-muted-foreground">{r.key.split(":")[0]}</span>
                  </span>
                  {equippedKeys.has(r.key) && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">equipado</span>
                  )}
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => setConfirmRemove({ key: r.key, name: r.name })}
                    aria-label={`Remover ${r.name}`}
                    className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ---------- atalhos para os painéis completos ---------- */}
      {onOpenPanel && (
        <div className="flex flex-wrap gap-1.5 border-t border-border pt-3">
          <span className="mr-1 self-center text-[11px] text-muted-foreground">Mais ajustes:</span>
          {(
            [
              ["rank-all", "Rank", Crown],
              ["streak", "Streak", Flame],
              ["pin", "PIN", KeyRound],
              ["sessions", "Sessões", Users],
              ["refunds", "Reembolsos", Trash2],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => onOpenPanel(key)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/20 px-3 py-1.5 text-[12px] font-semibold text-foreground/80 transition hover:border-primary/40 hover:text-foreground"
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      )}

      <AlertDialog open={confirmRemove !== null} onOpenChange={(o) => !o && setConfirmRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {confirmRemove?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              O item sai da carteira de <strong>{profile?.name}</strong> (e é desequipado, se estiver em uso). Os Arlys não
              são devolvidos — para isso use Reembolsos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-500"
              onClick={() =>
                confirmRemove && void editCosmetics([], [confirmRemove.key], `${confirmRemove.name} removido de ${profile?.name}`)
              }
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({ icon: Icon, label, value, color }: { icon: typeof Gem; label: string; value: string; color: string }) {
  return (
    <div className="rounded-2xl border border-border bg-muted/20 p-3">
      <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" style={{ color }} />
        {label}
      </p>
      <p className="mt-1 truncate text-[14px] font-semibold text-foreground">{value}</p>
    </div>
  );
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-muted/10 p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
