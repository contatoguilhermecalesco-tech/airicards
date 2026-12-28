import { useFeatureEnabled } from "@/lib/app-settings";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Eye, Flame, Gift, Layers, Package, Swords, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ShopGiftDialog } from "@/components/shop/ShopGiftDialog";
import { ArlysIcon } from "@/components/StatChip";
import { isBundleExpired } from "@/lib/bundle-expiry";
import { listShopItems, type ShopItem } from "@/lib/shop";

import { PokeButton } from "@/components/PokeButton";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPresence } from "@/lib/presence";
import { useCurrentProfile, type Profile } from "@/lib/profile";
import { useProfileSnapshot } from "@/lib/profile-view";
import { setRival, type ProfileId } from "@/lib/social-store";
import { FriendAvatarDressed, FriendPreviewHero, FriendRowBackdrop, friendAccent } from "@/components/profile/FriendPreviewHero";
import { useActivityRows, type FeedRow } from "@/components/ProfileActivityFeed";
import { CosmeticTitle } from "@/components/profile/CosmeticTitle";
import { titleFromEquipped } from "@/lib/eclipse-cosmetics";
import { useShowcaseStats } from "@/lib/app-settings";
import { DIVISION_ROMAN, TIER_LABEL } from "@/lib/rank-store";
import { StyledName, nameStyleByKey } from "@/components/cosmetics/NameStyle";
import { EmoteBubble } from "@/components/profile/EmoteBubble";
import { emoteForSpot } from "@/lib/emote-spots";

export function FriendsList({ friends }: { friends: Profile[] }) {
  return (
    <section className="min-w-0">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" strokeWidth={2.25} />
          <h3 className="text-[13px] font-semibold text-foreground">Amigos</h3>
        </div>
        <span className="text-[11px] text-muted-foreground">
          {friends.length} {friends.length === 1 ? "amigo" : "amigos"}
        </span>
      </div>
      <div className="grid gap-2">
        {friends.map((f) => (
          <FriendRow key={f.id} friend={f} />
        ))}
      </div>
    </section>
  );
}

function FriendRow({ friend }: { friend: Profile }) {
  const giftsOn = useFeatureEnabled("gifts");
  const duelsOn = useFeatureEnabled("duels");
  const me = useCurrentProfile();
  const [open, setOpen] = useState(false);
  const [giftStep, setGiftStep] = useState<null | "pick" | "bundle">(null);
  const [giftBundle, setGiftBundle] = useState<ShopItem | null>(null);
  const [bundles, setBundles] = useState<ShopItem[] | null>(null);
  useEffect(() => {
    if (!open) setGiftStep(null);
  }, [open]);
  useEffect(() => {
    if (giftStep !== "bundle" || bundles) return;
    let alive = true;
    void listShopItems().then((items) => {
      if (!alive) return;
      setBundles(items.filter((it) => it.kind === "bundle" && it.active !== false && !isBundleExpired(it.payload)));
    });
    return () => {
      alive = false;
    };
  }, [giftStep, bundles]);
  const { snapshot, loading } = useProfileSnapshot(friend.id);
  const presence = formatPresence(snapshot?.lastSeenAt, friend.id);
  const streakDays = snapshot?.streak?.current ?? 0;
  const showcase = useShowcaseStats(friend.id);
  const equipped = snapshot?.wallet.equipped ?? {};
  const friendEmote = emoteForSpot(snapshot?.wallet, "friends");
  const accent = friendAccent(equipped);
  const tone = { "--act": accent ?? "#a78bfa" } as React.CSSProperties;
  const title = titleFromEquipped(equipped);
  const raw = snapshot?.rank;
  const rank = raw && raw.tier && raw.tier in TIER_LABEL ? raw : null;
  const rankLabel = rank
    ? `${TIER_LABEL[rank.tier]}${rank.division !== null && rank.division !== undefined ? ` ${DIVISION_ROMAN[rank.division]}` : ""}`
    : "Sem rank";
  const activity = useActivityRows(friend.id);
  const lastStep = describeLastStep(snapshot?.streak, activity[0]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative flex w-full items-center gap-3 overflow-hidden rounded-xl border px-3.5 py-3 text-left transition hover:brightness-110"
        style={{ borderColor: accent ? `${accent}55` : "var(--border)", background: "#141318" }}
      >
        <FriendRowBackdrop equipped={equipped} />
        <span className={`relative ${friendEmote ? "mr-3" : ""}`}>
          <FriendAvatarDressed
            friend={friend}
            equipped={equipped}
            avatarUrl={snapshot?.wallet.avatarUrl || undefined}
            size={48}
            online={presence.online}
          />
          <EmoteBubble emoteKey={friendEmote} avatar={48} interactive={false} />
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[14.5px] font-semibold text-white">
              <StyledName name={friend.name} look={nameStyleByKey(equipped.name_style)} />
            </span>
            {rank && (
              <span
                className="shrink-0 rounded-full px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wider"
                style={{ color: accent ?? "#c4b5fd", background: `${accent ?? "#a78bfa"}22` }}
              >
                {rankLabel}
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-[12px] text-white/70">{loading ? "Carregando…" : lastStep}</span>
          <span className={`mt-0.5 block truncate text-[10.5px] ${presence.online ? "text-emerald-300" : "text-white/40"}`}>
            {presence.label}
          </span>
        </span>
        <ChevronRight className="relative h-4 w-4 shrink-0 text-white/60 transition group-hover:translate-x-0.5" strokeWidth={2.5} />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-sm gap-0 overflow-hidden border-border bg-profile-base p-0">
          <FriendPreviewHero
            friend={friend}
            emoteKey={emoteForSpot(snapshot?.wallet, "profile")}
            equipped={equipped}
            avatarUrl={snapshot?.wallet.avatarUrl || undefined}
            right={
              <span className={`mb-1 text-[11px] font-medium ${presence.online ? "text-emerald-400" : "text-muted-foreground"}`}>
                {loading ? "Carregando…" : presence.label}
              </span>
            }
          />
          <div className="px-5 pb-5">

            <DialogHeader className="mt-3 text-left">
              <DialogTitle className="text-[18px] text-foreground">{friend.name}</DialogTitle>
              <DialogDescription className="text-[12px]">Amigo no airi</DialogDescription>
            </DialogHeader>
            {title && (
              <div className="mt-1.5 origin-left scale-90">
                <CosmeticTitle theme={title} />
              </div>
            )}

            <div
              className="mt-4 flex items-center gap-4 border-y py-3 text-[12px]"
              style={{ borderColor: accent ? `${accent}40` : "var(--border)" }}
            >
              <span className="font-medium" style={{ color: accent ?? "var(--foreground)" }}>
                {rankLabel}
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <Flame className="h-3.5 w-3.5 text-orange-400" strokeWidth={2.25} />
                {streakDays} dias
              </span>
              <span className="text-muted-foreground">{showcase?.cardsTotal ?? snapshot?.cardsTotal ?? 0} cartas</span>
            </div>

            {giftStep === "pick" ? (
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[12px] font-semibold text-foreground">Presentear {friend.name}</p>
                  <button type="button" onClick={() => setGiftStep(null)} className="text-[11px] text-muted-foreground hover:text-foreground">
                    Voltar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/library"
                    onClick={() => {
                      // Cartas vão para o rival selecionado: escolhe este amigo.
                      if (me) setRival(me.id, friend.id);
                      setOpen(false);
                    }}
                    className="flex flex-col items-start gap-1 rounded-lg border border-border bg-secondary p-3 transition hover:bg-profile-raised"
                  >
                    <Layers className="h-4 w-4 text-primary" />
                    <span className="text-[12.5px] font-semibold text-foreground">Carta</span>
                    <span className="text-[10.5px] leading-snug text-muted-foreground">Uma carta da sua biblioteca</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setGiftStep("bundle")}
                    className="flex flex-col items-start gap-1 rounded-lg border border-border bg-secondary p-3 text-left transition hover:bg-profile-raised"
                  >
                    <Package className="h-4 w-4 text-primary" />
                    <span className="text-[12.5px] font-semibold text-foreground">Bundle</span>
                    <span className="text-[10.5px] leading-snug text-muted-foreground">Um conjunto da loja, pago com Arlys</span>
                  </button>
                </div>
              </div>
            ) : giftStep === "bundle" ? (
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[12px] font-semibold text-foreground">Escolha o bundle</p>
                  <button type="button" onClick={() => setGiftStep("pick")} className="text-[11px] text-muted-foreground hover:text-foreground">
                    Voltar
                  </button>
                </div>
                {bundles === null ? (
                  <p className="py-4 text-center text-[12px] text-muted-foreground">Carregando…</p>
                ) : bundles.length === 0 ? (
                  <p className="py-4 text-center text-[12px] text-muted-foreground">Nenhum bundle na loja agora.</p>
                ) : (
                  <div className="grid max-h-56 gap-1.5 overflow-y-auto pr-1">
                    {bundles.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setGiftBundle(it);
                        }}
                        className="flex items-center gap-3 rounded-lg border border-border bg-secondary px-3 py-2.5 text-left transition hover:bg-profile-raised"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md" style={{ background: `${it.accent || "#a78bfa"}26`, color: it.accent || "#a78bfa" }}>
                          <Package className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">{it.name}</span>
                        <span className="flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-foreground/80">
                          <ArlysIcon className="h-3.5 w-3.5" />
                          {it.price}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-4 gap-2">
                <Link to="/perfil/$id" params={{ id: friend.id }} onClick={() => setOpen(false)} className={ACTION} style={tone}>
                  {actionIcon(<Eye className="h-4 w-4" strokeWidth={2.25} />)}
                  <span>Ver perfil</span>
                </Link>
                {giftsOn && (
                <button type="button" onClick={() => setGiftStep("pick")} className={ACTION} style={tone}>
                  {actionIcon(<Gift className="h-4 w-4" strokeWidth={2.25} />)}
                  <span>Presentear</span>
                </button>
                )}
                {duelsOn && (
                <Link
                  to="/duel"
                  onClick={() => {
                    // O duelo é contra o rival selecionado: escolhe este amigo.
                    if (me) setRival(me.id, friend.id);
                    setOpen(false);
                  }}
                  className={ACTION}
                  style={tone}
                >
                  {actionIcon(<Swords className="h-4 w-4" strokeWidth={2.25} />)}
                  <span>Duelar</span>
                </Link>
                )}
                <span className="contents" style={tone}>
                  <PokeButton targetId={friend.id as ProfileId} variant="tile" tileClassName={ACTION} tileIcon={actionIcon} />
                </span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {giftBundle && me && (
        <ShopGiftDialog
          item={giftBundle}
          meId={me.id}
          initialTo={friend.id}
          onClose={() => setGiftBundle(null)}
          onSent={(name) => toast.success(`Presente enviado para ${name}! 🎁`)}
        />
      )}
    </>
  );
}
function ago(ts: number): string {
  const m = Math.max(1, Math.round((Date.now() - ts) / 60_000));
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.round(h / 24);
  if (d < 30) return `há ${d} ${d === 1 ? "dia" : "dias"}`;
  const mo = Math.round(d / 30);
  return `há ${mo} ${mo === 1 ? "mês" : "meses"}`;
}

/** Frase curta com o último passo do amigo. */
function describeLastStep(streak: { current?: number; lastDay?: string } | null | undefined, last: FeedRow | undefined): string {
  const t = new Date();
  const today = `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`;
  if (streak?.lastDay === today && (streak.current ?? 0) > 0) {
    return `🔥 Estudou hoje · ${streak.current} ${streak.current === 1 ? "dia seguido" : "dias seguidos"}`;
  }
  if (last) return `${last.title} · ${ago(last.when)}`;
  return "Sem atividade recente";
}

/** Botão de ação da prévia do amigo: bloco escuro, ícone num círculo na cor do cartão. */
const ACTION =
  "group/act flex h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.035] text-[11px] font-semibold text-white/80 transition hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--act)_55%,transparent)] hover:bg-[color-mix(in_oklab,var(--act)_10%,transparent)] hover:text-white active:translate-y-0 disabled:pointer-events-none disabled:opacity-45";

function actionIcon(icon: React.ReactNode) {
  return (
    <span className="grid h-8 w-8 place-items-center rounded-full bg-[color-mix(in_oklab,var(--act)_16%,transparent)] text-[var(--act)] ring-1 ring-[color-mix(in_oklab,var(--act)_30%,transparent)] transition group-hover/act:bg-[color-mix(in_oklab,var(--act)_26%,transparent)]">
      {icon}
    </span>
  );
}
