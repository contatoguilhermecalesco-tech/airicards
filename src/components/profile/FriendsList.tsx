import { Link } from "@tanstack/react-router";
import { ChevronRight, Eye, Flame, Gift, Users } from "lucide-react";
import { useState } from "react";

import { PokeButton } from "@/components/PokeButton";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { Button } from "@/components/ui/button";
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
  const me = useCurrentProfile();
  const [open, setOpen] = useState(false);
  const { snapshot, loading } = useProfileSnapshot(friend.id);
  const presence = formatPresence(snapshot?.lastSeenAt);
  const streakDays = snapshot?.streak?.current ?? 0;
  const showcase = useShowcaseStats(friend.id);
  const equipped = snapshot?.wallet.equipped ?? {};
  const accent = friendAccent(equipped);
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
        <span className="relative">
          <FriendAvatarDressed
            friend={friend}
            equipped={equipped}
            avatarUrl={snapshot?.wallet.avatarUrl || undefined}
            size={48}
            online={presence.online}
          />
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[14.5px] font-semibold text-white">{friend.name}</span>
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
                {rank ? ` · ${rank.lp} LP` : ""}
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <Flame className="h-3.5 w-3.5 text-orange-400" strokeWidth={2.25} />
                {streakDays} dias
              </span>
              <span className="text-muted-foreground">{showcase?.cardsTotal ?? snapshot?.cardsTotal ?? 0} cartas</span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <Button asChild variant="secondary" className="h-14 flex-col gap-1 px-1 text-[11px]">
                <Link to="/perfil/$id" params={{ id: friend.id }} onClick={() => setOpen(false)}>
                  <Eye className="h-4 w-4" />
                  Ver perfil
                </Link>
              </Button>
              <Button asChild variant="secondary" className="h-14 flex-col gap-1 px-1 text-[11px]">
                <Link
                  to="/library"
                  onClick={() => {
                    // Presentes vão para o rival selecionado: escolhe este amigo.
                    if (me) setRival(me.id, friend.id);
                    setOpen(false);
                  }}
                >
                  <Gift className="h-4 w-4" />
                  Presentear
                </Link>
              </Button>
              <div className="flex h-14 items-center justify-center rounded-md bg-secondary">
                <PokeButton targetId={friend.id as ProfileId} />
              </div>
            </div>
            <p className="mt-3 text-center text-[10px] text-muted-foreground">
              Para presentear, escolha uma carta da sua biblioteca.
            </p>
          </div>
        </DialogContent>
      </Dialog>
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
