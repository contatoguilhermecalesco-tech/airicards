import { useFeatureEnabled } from "@/lib/app-settings";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  Check,
  ChevronRight,
  Flame,
  Gift,
  GraduationCap,
  Heart,
  Home,
  MessageCircle,
  Send,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  X as XIcon,
} from "lucide-react";
import { DuelHallOfFame, DuelBetCard, SecretCardComposer } from "@/components/duel/DuelExtras";
import { GiftInbox } from "@/components/GiftInbox";
import { RivalPicker } from "@/components/social/RivalPicker";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { Button } from "@/components/ui/button";
import { useCurrentProfile } from "@/lib/profile";
import {
  addActivityComment,
  othersOf,
  profileMeta,
  toggleReaction,
  useCommentsForEvent,
  useDuelScore,
  usePendingGifts,
  useReactionsForEvent,
  useSentGifts,
  useUnifiedFeed,
  useRival,
  useWeeklyDuel,
  type ActivityEvent,
  type ActivityKind,
  type ProfileId,
} from "@/lib/social-store";
import { TIER_COLORS, TIER_LABEL, type Tier } from "@/lib/rank-store";

export const Route = createFileRoute("/social/")({
  head: () => ({
    meta: [
      { title: "Comunidade — airi" },
      {
        name: "description",
        content: "Conquistas, comentários, presentes e duelo semanal da sua dupla no airi.",
      },
      { property: "og:title", content: "Comunidade — airi" },
      { property: "og:description", content: "Acompanhe e celebre o progresso da sua dupla." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SocialPage,
});

type Section = "feed" | "gifts" | "duel";

const CARD = "rounded-[22px] border border-border/60 bg-card/60";

function SocialPage() {
  const me = useCurrentProfile();
  if (!me) return null;
  // Hooks ficam no componente filho para nunca mudar de ordem quando o perfil carrega.
  return <SocialContent meId={me.id as ProfileId} />;
}

function SocialContent({ meId }: { meId: ProfileId }) {
  const [section, setSection] = useState<Section>("feed");
  const friendId = useRival(meId) ?? meId;
  const friend = profileMeta(friendId);
  const others = othersOf(meId);
  const pending = usePendingGifts(meId);
  const sent = useSentGifts(meId);
  const score = useDuelScore(meId, friendId);
  const duel = useWeeklyDuel(meId, friendId);

  const duelsOn = useFeatureEnabled("duels");
  const nav = [
    { id: "feed" as const, label: "Início", icon: Home },
    { id: "gifts" as const, label: "Presentes", icon: Gift, badge: pending.length },
    ...(duelsOn ? [{ id: "duel" as const, label: "Duelo", icon: Swords, live: duel?.status === "active" }] : []),
  ];

  return (
    <main className="mx-auto w-full max-w-[680px] px-4 pb-28 pt-5 sm:px-6 sm:pb-10 sm:pt-7">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <DuoAvatars meId={meId} friendId={friendId} />
          <div className="min-w-0">
            <h1 className="truncate text-[24px] font-semibold leading-tight tracking-tight text-foreground">
              Social
            </h1>
            <p className="truncate text-[12px] text-muted-foreground">
              {others.length > 1
                ? `Você, ${others.map((id) => profileMeta(id).name).join(" e ")}`
                : `Você e ${friend.name}`}
            </p>
          </div>
        </div>
        <Link
          to="/social/stats"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3.5 text-[12px] font-medium text-foreground transition hover:border-primary/40 hover:text-primary"
        >
          <BarChart3 className="h-3.5 w-3.5" /> Comparar
        </Link>
      </header>

      <div
        role="tablist"
        aria-label="Seções do Social"
        className={`mb-6 grid ${duelsOn ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-full border border-border/60 bg-secondary/40 p-1`}
      >
        {nav.map(({ id, label, icon: Icon, badge, live }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(id)}
              className={`relative flex h-9 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition ${active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-primary" : ""}`} />
              {label}
              {badge ? (
                <span className="min-w-[18px] rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-[18px] text-primary-foreground">
                  {badge}
                </span>
              ) : null}
              {live ? (
                <span
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-success"
                  aria-label="Duelo ao vivo"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <section className="min-w-0">
        {section === "feed" ? <Feed meId={meId} /> : null}
        {section === "gifts" ? (
          <Gifts pending={pending} sent={sent} friendName={friend.name} />
        ) : null}
        {section === "duel" && duelsOn ? <DuelSection meId={meId} friendId={friendId} score={score} duel={duel} /> : null}
      </section>
    </main>
  );
}

function DuoAvatars({ meId, friendId }: { meId: ProfileId; friendId: ProfileId }) {
  const me = profileMeta(meId);
  const friend = profileMeta(friendId);
  return (
    <div className="flex shrink-0 -space-x-2.5">
      <ProfileAvatar
        profileId={meId}
        initial={me.initial}
        gradient={me.gradient}
        size={36}
        className="ring-2 ring-background"
      />
      <ProfileAvatar
        profileId={friendId}
        initial={friend.initial}
        gradient={friend.gradient}
        size={36}
        className="ring-2 ring-background"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Feed                                                                */
/* ------------------------------------------------------------------ */

function Feed({ meId }: { meId: ProfileId }) {
  const rawEvents = useUnifiedFeed(30);
  const [visible, setVisible] = useState(6);
  const events = useMemo(() => consolidateRankEvents(rawEvents), [rawEvents]);
  const groups = useMemo(() => groupByDay(events.slice(0, visible)), [events, visible]);

  if (!events.length)
    return (
      <Empty
        icon={Sparkles}
        title="O feed está tranquilo"
        body="As próximas conquistas de vocês aparecerão aqui."
      />
    );

  return (
    <div>
      <WeekSummary events={events} meId={meId} />
      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.label}>
            <SectionLabel>{group.label}</SectionLabel>
            <ol className="space-y-2.5">
              {group.events.map((event) => (
                <FeedPost key={event.id} event={event} meId={meId} />
              ))}
            </ol>
          </section>
        ))}
      </div>
      {visible < events.length ? (
        <Button
          variant="outline"
          onClick={() => setVisible((value) => value + 6)}
          className="mt-5 w-full rounded-full border-border/60 bg-card/40 text-muted-foreground"
        >
          Ver mais antigos
        </Button>
      ) : null}
    </div>
  );
}

/** Resumo da semana: quantas conquistas cada um teve nos últimos 7 dias. */
function WeekSummary({ events, meId }: { events: ActivityEvent[]; meId: ProfileId }) {
  const weekAgo = Date.now() - 7 * 86_400_000;
  const recent = events.filter((event) => new Date(event.createdAt).getTime() >= weekAgo);
  const people = [meId, ...othersOf(meId)].map((id) => ({
    p: profileMeta(id),
    count: recent.filter((event) => event.profileId === id).length,
  }));

  return (
    <div className={`${CARD} mb-6 flex items-center gap-3 p-3.5`}>
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/12">
        <Sparkles className="h-5 w-5 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-foreground">Esta semana</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {recent.length
            ? `${recent.length} ${recent.length === 1 ? "conquista" : "conquistas"} ${people.length > 2 ? "da turma" : "da dupla"}`
            : "Nenhuma conquista ainda"}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {people.map(({ p, count }) => (
          <SummaryChip key={p.id} id={p.id as ProfileId} initial={p.initial} gradient={p.gradient} count={count} />
        ))}
      </div>
    </div>
  );
}

function SummaryChip({
  id,
  initial,
  gradient,
  count,
}: {
  id: ProfileId;
  initial: string;
  gradient: string;
  count: number;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary/60 py-0.5 pl-0.5 pr-2">
      <ProfileAvatar profileId={id} initial={initial} gradient={gradient} size={20} />
      <span className="text-[12px] font-semibold tabular-nums text-foreground">{count}</span>
    </span>
  );
}

function consolidateRankEvents(events: ActivityEvent[]) {
  const hidden = new Set<string>();
  return events.filter((event, index) => {
    if (hidden.has(event.id)) return false;
    if (event.kind !== "rank_up") return true;
    for (let next = index + 1; next < events.length; next += 1) {
      const candidate = events[next];
      if (candidate.profileId === event.profileId && candidate.kind === "rank_up")
        hidden.add(candidate.id);
    }
    return true;
  });
}

function groupByDay(events: ActivityEvent[]) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const today = startOfToday.getTime();
  const day = 86_400_000;
  const labelFor = (iso: string) => {
    const t = new Date(iso).getTime();
    if (t >= today) return "Hoje";
    if (t >= today - day) return "Ontem";
    if (t >= today - 6 * day) return "Esta semana";
    if (t >= today - 30 * day) return "Este mês";
    return "Mais antigos";
  };
  const groups: { label: string; events: ActivityEvent[] }[] = [];
  for (const event of events) {
    const label = labelFor(event.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.events.push(event);
    else groups.push({ label, events: [event] });
  }
  return groups;
}

const KIND_STYLE: Record<ActivityKind, { icon: typeof Gift; label: string; badge: string }> = {
  rank_up: { icon: Trophy, label: "Novo elo", badge: "bg-amber-400 text-amber-950" },
  streak_milestone: { icon: Flame, label: "Sequência", badge: "bg-orange-500 text-white" },
  exam_done: { icon: GraduationCap, label: "Prova mensal", badge: "bg-sky-400 text-sky-950" },
  duel_won: { icon: Swords, label: "Duelo", badge: "bg-primary text-primary-foreground" },
  enemy_defeated: {
    icon: Skull,
    label: "Carta inimiga",
    badge: "bg-success text-success-foreground",
  },
};

/** Frase do post dividida em partes para destacar o que importa. */
function eventParts(event: ActivityEvent): { verb: string; value: string; tail?: string } {
  const p = event.payload;
  if (event.kind === "rank_up")
    return { verb: "chegou ao elo", value: rankName(p.toTier, p.toDivision) };
  if (event.kind === "streak_milestone")
    return { verb: "completou", value: `${String(p.days ?? "")} dias`, tail: "de sequência" };
  if (event.kind === "exam_done") return { verb: "concluiu a", value: "prova mensal" };
  if (event.kind === "duel_won") return { verb: "venceu o", value: "duelo da semana" };
  return { verb: "derrotou uma", value: "carta inimiga" };
}

function rankName(tier: unknown, division: unknown) {
  const key = String(tier ?? "").toLowerCase() as Tier;
  const base = TIER_LABEL[key] ?? formatRank(tier, null);
  const roman: Record<string, string> = { "1": "I", "2": "II", "3": "III", "4": "IV" };
  const div = String(division ?? "").trim();
  const divText = roman[div] ?? (div && div !== "null" ? div.toUpperCase() : "");
  return divText ? `${base} ${divText}` : base;
}

function FeedPost({ event, meId }: { event: ActivityEvent; meId: ProfileId }) {
  const actor = profileMeta(event.profileId);
  const reactions = useReactionsForEvent(event.id);
  const comments = useCommentsForEvent(event.id);
  const [showComments, setShowComments] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const hearts = reactions.filter((reaction) => reaction.emoji === "❤️");
  const liked = hearts.some((reaction) => reaction.profileId === meId);
  const friendLiked = hearts.some((reaction) => reaction.profileId !== meId);
  const isMine = event.profileId === meId;
  const name = isMine ? "Você" : actor.name;
  const kind = KIND_STYLE[event.kind] ?? KIND_STYLE.enemy_defeated;
  const KindIcon = kind.icon;
  const parts = eventParts(event);

  const tierKey = String(event.payload.toTier ?? "").toLowerCase() as Tier;
  const tier = event.kind === "rank_up" ? TIER_COLORS[tierKey] : undefined;
  const highlight = event.kind === "rank_up" || event.kind === "duel_won";
  const highlightStyle = tier
    ? {
        background: `linear-gradient(135deg, ${tier.glow}, transparent 65%)`,
        borderColor: tier.ring + "55",
      }
    : undefined;

  const friendName = [...new Set(hearts.filter((h) => h.profileId !== meId).map((h) => profileMeta(h.profileId).name))].join(" e ");
  const likedBy =
    liked && friendLiked
      ? `Você e ${friendName} curtiram`
      : friendLiked
        ? `${friendName} curtiu`
        : liked
          ? "Você curtiu"
          : null;

  async function submitComment(eventForm: React.FormEvent) {
    eventForm.preventDefault();
    if (!body.trim() || sending) return;
    setSending(true);
    try {
      const result = await addActivityComment(event.id, meId, body);
      if (result.ok) {
        setBody("");
        toast.success("Comentário publicado");
      } else {
        toast.error(result.message);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <li
      className={`${CARD} overflow-hidden p-4 ${highlight && !tier ? "border-primary/30 bg-primary/[0.06]" : ""}`}
      style={highlightStyle}
    >
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <ProfileAvatar
            profileId={event.profileId}
            initial={actor.initial}
            gradient={actor.gradient}
            size={42}
          />
          <span
            className={`absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full ring-2 ring-card ${kind.badge}`}
            aria-hidden
          >
            <KindIcon className="h-3 w-3" strokeWidth={2.5} />
          </span>
        </div>
        <article className="min-w-0 flex-1">
          <p className="text-[14px] leading-snug text-foreground/80">
            <span className="font-semibold text-foreground">{name}</span> {parts.verb}{" "}
            <span
              className="font-semibold text-foreground"
              style={tier ? { color: tier.text } : undefined}
            >
              {parts.value}
            </span>
            {parts.tail ? ` ${parts.tail}` : ""}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {kind.label} · {timeAgo(event.createdAt)}
          </p>
        </article>
        {highlight ? (
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl"
            style={
              tier ? { background: `linear-gradient(135deg, ${tier.from}, ${tier.to})` } : undefined
            }
          >
            <KindIcon
              className={`h-5 w-5 ${tier ? "text-white" : "text-primary"}`}
              strokeWidth={2.25}
            />
          </span>
        ) : null}
      </div>

      <div className="-ml-2.5 mt-2 flex items-center gap-1 pl-[54px]">
        <button
          type="button"
          onClick={() => toggleReaction(event.id, meId, "❤️")}
          aria-pressed={liked}
          aria-label={liked ? "Descurtir" : "Curtir"}
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition active:scale-90 ${liked ? "bg-rose-500/15 text-rose-400" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
        >
          <Heart
            key={liked ? "on" : "off"}
            className={`h-4 w-4 ${liked ? "fill-current animate-in zoom-in-50 duration-300" : ""}`}
          />
          {hearts.length ? hearts.length : null}
        </button>
        <button
          type="button"
          onClick={() => setShowComments((value) => !value)}
          aria-expanded={showComments}
          aria-label="Comentários"
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition ${showComments ? "bg-secondary/60 text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
        >
          <MessageCircle className="h-4 w-4" />
          {comments.length ? comments.length : null}
        </button>
        {likedBy ? (
          <span className="ml-auto truncate text-[11px] text-muted-foreground">{likedBy}</span>
        ) : null}
      </div>

      {showComments ? (
        <div className="mt-3 space-y-3 border-t border-border/50 pt-3">
          {comments.length === 0 ? (
            <p className="px-1 text-[12px] text-muted-foreground">Seja o primeiro a comentar.</p>
          ) : null}
          {comments.map((comment) => {
            const author = profileMeta(comment.profileId);
            return (
              <div key={comment.id} className="flex gap-2">
                <ProfileAvatar
                  profileId={comment.profileId}
                  initial={author.initial}
                  gradient={author.gradient}
                  size={26}
                />
                <div className="min-w-0 rounded-2xl rounded-tl-md bg-secondary/50 px-3 py-2">
                  <p className="text-[11px] font-semibold text-foreground">
                    {comment.profileId === meId ? "Você" : author.name}
                  </p>
                  <p className="break-words text-[13px] text-foreground/85">{comment.body}</p>
                </div>
              </div>
            );
          })}
          <form onSubmit={submitComment} className="flex items-center gap-2">
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={280}
              placeholder="Escreva um comentário"
              aria-label="Comentário"
              className="h-10 min-w-0 flex-1 rounded-full border border-border/70 bg-background/70 px-4 text-[13px] text-foreground outline-none transition focus:border-primary"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!body.trim() || sending}
              className="h-10 w-10 shrink-0 rounded-full"
              aria-label={sending ? "Enviando comentário" : "Enviar comentário"}
            >
              <Send />
            </Button>
          </form>
        </div>
      ) : null}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Duelo                                                               */
/* ------------------------------------------------------------------ */

function DuelSection({
  meId,
  friendId,
  score,
  duel,
}: {
  meId: ProfileId;
  friendId: ProfileId;
  score: { me: number; opp: number };
  duel: ReturnType<typeof useWeeklyDuel>;
}) {
  const mine = score.me;
  const theirs = score.opp;
  const live = duel?.status === "active";
  const leader = mine === theirs ? null : mine > theirs ? "me" : "them";

  return (
    <div>
      <RivalPicker meId={meId} className="mb-4" />
      <DuelHallOfFame meId={meId} />

      <section className={`${CARD} mb-5 p-5`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-foreground">Duelo semanal</h2>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${live ? "bg-success/12 text-success" : "bg-secondary/60 text-muted-foreground"}`}
          >
            {live ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" /> : null}
            {live ? "Ao vivo" : "Placar geral"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <DuelPlayer id={meId} score={mine} label="Você" leading={leader === "me"} />
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/12">
            <Swords className="h-5 w-5 text-primary" />
          </div>
          <DuelPlayer
            id={friendId}
            score={theirs}
            label={profileMeta(friendId).name}
            leading={leader === "them"}
          />
        </div>
        <Button asChild className="mt-5 h-11 w-full rounded-full">
          <Link to="/duel">
            {live ? "Continuar duelo" : duel ? "Ver resultado" : "Criar novo duelo"}
            <ChevronRight />
          </Link>
        </Button>
      </section>

      <DuelBetCard meId={meId} />
      <SecretCardComposer meId={meId} />
    </div>
  );
}

function DuelPlayer({
  id,
  score,
  label,
  leading,
}: {
  id: ProfileId;
  score: number;
  label: string;
  leading: boolean;
}) {
  const p = profileMeta(id);
  return (
    <div className="min-w-0 flex-1 text-center">
      <ProfileAvatar
        profileId={id}
        initial={p.initial}
        gradient={p.gradient}
        size={58}
        className={`mx-auto ${leading ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}
      />
      <p className="mt-2 truncate text-[12px] font-medium text-muted-foreground">{label}</p>
      <p
        className={`text-[28px] font-semibold leading-none tabular-nums ${leading ? "text-foreground" : "text-foreground/70"}`}
      >
        {score}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Presentes                                                           */
/* ------------------------------------------------------------------ */

function Gifts({
  pending,
  sent,
  friendName,
}: {
  pending: ReturnType<typeof usePendingGifts>;
  sent: ReturnType<typeof useSentGifts>;
  friendName: string;
}) {
  return (
    <div>
      {/* GiftInbox já tem título próprio ("Presentes para você"). */}
      {pending.length ? (
        <div className="-mt-6">
          <GiftInbox />
        </div>
      ) : (
        <Empty
          icon={Gift}
          title="Nenhum presente novo"
          body={`Quando ${friendName} enviar uma carta, ela aparecerá aqui.`}
        />
      )}

      {sent.length ? (
        <section className="mt-6">
          <SectionLabel>Enviados</SectionLabel>
          <ul className={`${CARD} divide-y divide-border/50 overflow-hidden`}>
            {sent.map((gift) => (
              <li key={gift.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${GIFT_STATUS[gift.status].tone}`}
                >
                  {gift.status === "imported" ? (
                    <Check className="h-4 w-4" />
                  ) : gift.status === "declined" ? (
                    <XIcon className="h-4 w-4" />
                  ) : (
                    <Gift className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">{gift.front}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{gift.back}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${GIFT_STATUS[gift.status].tone}`}
                >
                  {GIFT_STATUS[gift.status].label}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

const GIFT_STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "Pendente", tone: "bg-primary/12 text-primary" },
  imported: { label: "Aceita", tone: "bg-success/12 text-success" },
  declined: { label: "Recusada", tone: "bg-secondary/60 text-muted-foreground" },
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      {children}
    </h2>
  );
}

function formatRank(tier: unknown, division: unknown) {
  const tierText = String(tier ?? "").trim();
  const divisionText = String(division ?? "").trim();
  const normalized = tierText.charAt(0).toUpperCase() + tierText.slice(1).toLowerCase();
  return `${normalized}${divisionText ? ` ${divisionText.toUpperCase()}` : ""}`.trim();
}
function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "ontem";
  if (days < 30) return `há ${days} dias`;
  const months = Math.floor(days / 30);
  return months === 1 ? "há 1 mês" : `há ${months} meses`;
}
function Empty({ icon: Icon, title, body }: { icon: typeof Gift; title: string; body: string }) {
  return (
    <div className={`${CARD} px-6 py-12 text-center`}>
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/12">
        <Icon className="h-5 w-5 text-primary" />
      </span>
      <p className="mt-3 text-[15px] font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-[12px] text-muted-foreground">{body}</p>
    </div>
  );
}
