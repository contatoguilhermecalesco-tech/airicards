import { useFeatureEnabled } from "@/lib/app-settings";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  BookOpen,
  Check,
  ChevronRight,
  Flame,
  Gift,
  GraduationCap,
  Heart,
  Home,
  MessageCircle,
  Pin,
  Send,
  Skull,
  Smile,
  Sparkles,
  Swords,
  Trophy,
  X as XIcon,
} from "lucide-react";
import { DuelHallOfFame, DuelBetCard, SecretCardComposer } from "@/components/duel/DuelExtras";
import { GiftInbox } from "@/components/GiftInbox";
import { RivalPicker } from "@/components/social/RivalPicker";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { StreakBigFlame, flameTierFor } from "@/components/StreakBigFlame";
import { Button } from "@/components/ui/button";
import { useCurrentProfile } from "@/lib/profile";
import { formatPresence } from "@/lib/presence";
import { usePrefsOf } from "@/lib/user-prefs";
import { STUDY_CALL_EMOJI, sendPoke, usePokesSync, useStudyCallSentToday } from "@/lib/pokes";
import {
  reviewedToday,
  startSocialStatsSync,
  studiedOn,
  teamStreak,
  useAllProfileStats,
} from "@/lib/social-stats";
import {
  NOTE_COLORS,
  NOTE_MAX,
  addSocialNote,
  removeSocialNote,
  useSocialNotes,
  type NoteColor,
} from "@/lib/social-notes";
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
import airiCheer from "@/assets/airi-emotes/airi-duel-champion.png";
import airiProud from "@/assets/airi-emotes/airi-duel-crying.png";
import airiShock from "@/assets/airi-emotes/airi-duel-panic.png";
import airiGG from "@/assets/airi-emotes/airi-duel-gg.png";
import airiSala from "@/assets/airi-emotes/airi-estudo-feito-cut.png";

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

/* ------------------------------------------------------------------ */
/* Visual: molduras no estilo cliente de jogo                          */
/* ------------------------------------------------------------------ */

const CARD = "border-y border-[#6d28d9]/40";
const TRACK = { letterSpacing: "0.16em" } as const;

/** Arte opcional do topo: src/assets/social/sala-splash.(webp|png|jpg). */
const SOCIAL_ART = import.meta.glob("/src/assets/social/*.{webp,png,jpg,jpeg}", {
  eager: true,
  import: "default",
}) as Record<string, string>;
/** Todas as artes "sala-splash*.webp" entram no rodízio, em ordem de nome. */
const SALA_ARTS = Object.entries(SOCIAL_ART)
  .filter(([path]) => /\/sala-splash[^/]*\.\w+$/.test(path))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, src]) => src);
const ART_ROTATE_MS = 9000;

/** Começa numa arte sorteada e troca sozinho a cada `ms` (com fade). */
function useRotatingIndex(count: number, ms: number) {
  const [index, setIndex] = useState(() => (count > 1 ? Math.floor(Math.random() * count) : 0));
  useEffect(() => {
    if (count < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), ms);
    return () => window.clearInterval(id);
  }, [count, ms]);
  return index;
}

/**
 * Moldura estilo cliente Riot: filete dourado fino sobre azul quase preto.
 * Sem `strong` não desenha caixa nenhuma (layout aberto).
 */
function Frame({
  children,
  className = "",
  innerClassName = "",
  strong = false,
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  cut?: number;
  strong?: boolean;
}) {
  if (!strong)
    return (
      <div className={`relative ${className}`}>
        <div className={`relative h-full ${innerClassName}`}>{children}</div>
      </div>
    );
  return (
    <div
      className={`relative border border-[#6d28d9]/80 bg-[#0f0a1a] ${className}`}
      style={{ boxShadow: "0 0 0 1px rgba(1,10,19,.9), 0 18px 40px rgba(0,0,0,.45)" }}
    >
      <span
        className="pointer-events-none absolute inset-x-6 -top-px z-[2] h-px bg-gradient-to-r from-transparent via-[#f3e8ff]/80 to-transparent"
        aria-hidden
      />
      <div className={`relative h-full ${innerClassName}`}>{children}</div>
    </div>
  );
}

/** Título de seção: caixa-alta espaçada com losango. */
function PanelTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2 px-1">
      <span className="h-1.5 w-1.5 rotate-45 bg-[#c084fc]" aria-hidden />
      <h2 className="text-[11px] font-bold uppercase text-[#f3e8ff]" style={TRACK}>
        {children}
      </h2>
      <span className="h-px flex-1 bg-gradient-to-r from-[#6d28d9]/35 to-transparent" aria-hidden />
      {right}
    </div>
  );
}

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h >= 5 && h < 12) return "Bom dia, turma!";
  if (h >= 12 && h < 18) return "Boa tarde, turma!";
  return "Boa noite, turma!";
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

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
  usePokesSync();
  useEffect(() => {
    startSocialStatsSync();
  }, []);

  const duelsOn = useFeatureEnabled("duels");
  const nav = [
    { id: "feed" as const, label: "Início", icon: Home },
    { id: "gifts" as const, label: "Presentes", icon: Gift, badge: pending.length },
    ...(duelsOn ? [{ id: "duel" as const, label: "Duelo", icon: Swords, live: duel?.status === "active" }] : []),
  ];

  return (
    <main className="home-page mx-auto w-full max-w-[1080px] px-4 pb-28 pt-5 sm:px-6 sm:pb-10 sm:pt-7">
      <SalaHero meId={meId} others={others} friendName={friend.name} />

      <div
        role="tablist"
        aria-label="Seções do Social"
        className="relative mb-6 mt-5 flex items-end gap-6 border-b border-[#6d28d9]/20 px-1"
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
              className={`relative -mb-px flex h-11 items-center gap-1.5 text-[12px] font-bold uppercase transition ${active ? "text-[#f3e8ff]" : "text-[#a78bfa]/70 hover:text-[#f3e8ff]"}`}
              style={TRACK}
            >
              <Icon className={`h-4 w-4 ${active ? "text-[#c084fc]" : ""}`} />
              {label}
              {badge ? (
                <span className="min-w-[18px] rounded-sm bg-[#c084fc] px-1.5 text-[10px] font-bold leading-[18px] text-[#0f0a1a]">
                  {badge}
                </span>
              ) : null}
              {live ? (
                <span
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-success"
                  aria-label="Duelo ao vivo"
                />
              ) : null}
              <span
                className={`absolute inset-x-0 bottom-0 h-[2px] transition ${active ? "bg-gradient-to-r from-transparent via-[#c084fc] to-transparent opacity-100" : "opacity-0"}`}
                aria-hidden
              />
            </button>
          );
        })}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-7">
        <section className="min-w-0">
          {section === "feed" ? (
            <>
              <div className="mb-7 lg:hidden">
                <TurmaPanel meId={meId} />
              </div>
              <Mural meId={meId} />
              <Feed meId={meId} />
            </>
          ) : null}
          {section === "gifts" ? (
            <Gifts pending={pending} sent={sent} friendName={friend.name} />
          ) : null}
          {section === "duel" && duelsOn ? <DuelSection meId={meId} friendId={friendId} score={score} duel={duel} /> : null}
        </section>
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <TurmaPanel meId={meId} />
          </div>
        </aside>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Topo: a sala da turma + chama da turma                              */
/* ------------------------------------------------------------------ */

function SalaHero({
  meId,
  others,
  friendName,
}: {
  meId: ProfileId;
  others: ProfileId[];
  friendName: string;
}) {
  const stats = useAllProfileStats();
  const ids = [meId, ...others];
  const team = teamStreak(ids.map((id) => stats[id] ?? null));
  const loaded = ids.some((id) => stats[id]);
  const tier = flameTierFor(team.days);
  const missing = ids.length - team.doneToday;
  const artIndex = useRotatingIndex(SALA_ARTS.length, ART_ROTATE_MS);

  return (
    <Frame strong cut={18} innerClassName="overflow-clip">
      {SALA_ARTS.length ? (
        SALA_ARTS.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            aria-hidden
            className={`sala-art pointer-events-none absolute right-0 top-0 h-[80%] w-auto max-w-none transition-opacity duration-1000 sm:h-full ${i === artIndex ? "opacity-100" : "opacity-0"}`}
          />
        ))
      ) : (
        <>
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(110% 90% at 85% 15%, rgba(192,132,252,.16), transparent 55%), radial-gradient(80% 70% at 5% 100%, rgba(236,72,153,.08), transparent 60%), linear-gradient(180deg,#1a1030,#0f0a1a)",
            }}
            aria-hidden
          />
          <img
            src={airiSala}
            alt=""
            aria-hidden
            className="pointer-events-none absolute -right-8 bottom-0 h-[160px] w-auto opacity-95 drop-shadow-[0_10px_30px_rgba(0,0,0,.6)] sm:right-6 sm:h-[190px]"
          />
        </>
      )}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{ backgroundImage: "repeating-linear-gradient(0deg, #fff 0 1px, transparent 1px 3px)" }}
        aria-hidden
      />

      <div className="relative flex min-h-[200px] flex-col justify-between gap-4 p-5 sm:min-h-[270px] sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase text-[#c084fc]" style={TRACK}>
              A sala da turma
            </p>
            <h1 className="mt-1 text-[26px] font-bold leading-tight text-[#f3e8ff] sm:text-[34px]">
              {greeting()}
            </h1>
            <p className="mt-1 max-w-[230px] text-[12px] text-[#a78bfa]/80 sm:max-w-none">
              {others.length > 1
                ? `Você, ${others.map((id) => profileMeta(id).name).join(" e ")}`
                : `Você e ${friendName}`}
            </p>
          </div>
          <Link
            to="/social/stats"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-[#c084fc]/40 bg-[#1f1533]/70 px-3 text-[11px] font-bold uppercase text-[#f3e8ff] backdrop-blur transition hover:border-[#c084fc] hover:text-[#f3e8ff]"
            style={TRACK}
          >
            <BarChart3 className="h-3.5 w-3.5" /> Comparar
          </Link>
        </div>

        <div className="flex items-end gap-3">
          <div className="-mb-2 -ml-2 shrink-0">
            <StreakBigFlame tier={tier} dim={!team.litToday} size={74} />
          </div>
          <div className="min-w-0 max-w-[175px] pb-1 sm:max-w-[420px]">
            <p className="text-[10px] font-bold uppercase text-[#f3e8ff]/75" style={TRACK}>
              Chama da turma
            </p>
            <p className="text-[22px] font-bold leading-none text-[#f3e8ff]">
              {team.days} {team.days === 1 ? "dia" : "dias"}
              <span className="mt-1 block text-[12px] font-semibold sm:ml-2 sm:mt-0 sm:inline" style={{ color: tier.text }}>
                {tier.name}
              </span>
            </p>
            <p className="mt-1 text-[11.5px] text-[#a78bfa]/80">
              {!loaded
                ? "Acendendo a fogueira…"
                : team.litToday
                  ? "Todo mundo estudou hoje. A chama está acesa! 🔥"
                  : missing === 1
                    ? "Falta 1 pessoa estudar hoje pra acender."
                    : `Faltam ${missing} estudarem hoje pra acender.`}
            </p>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ */
/* A turma (estilo lista "Social")                                      */
/* ------------------------------------------------------------------ */

function TurmaPanel({ meId }: { meId: ProfileId }) {
  const stats = useAllProfileStats();
  const ids = [meId, ...othersOf(meId)];
  const today = new Date();
  const done = ids.filter((id) => studiedOn(stats[id] ?? null, today)).length;

  return (
    <div>
      <PanelTitle
        right={
          <span className="text-[11px] font-bold tabular-nums text-[#c084fc]">
            {done}/{ids.length} hoje
          </span>
        }
      >
        A turma
      </PanelTitle>
      <Frame cut={12}>
        <ul className="divide-y divide-[#6d28d9]/10">
          {ids.map((id) => (
            <TurmaRow key={id} id={id} meId={meId} />
          ))}
        </ul>
      </Frame>
    </div>
  );
}

function TurmaRow({ id, meId }: { id: ProfileId; meId: ProfileId }) {
  const stats = useAllProfileStats()[id] ?? null;
  const p = profileMeta(id);
  const isMe = id === meId;
  const studied = studiedOn(stats, new Date());
  const reviews = reviewedToday(stats);
  const presence = formatPresence(stats?.updatedAt, id);
  const streak = stats?.streak?.current ?? 0;
  const theirPrefs = usePrefsOf(id);
  const goal = theirPrefs.study.dailyGoal;
  const goalDone = reviews >= goal;
  const acceptsCalls = theirPrefs.privacy.acceptStudyCalls;
  const called = useStudyCallSentToday(meId, id);
  const [sending, setSending] = useState(false);

  async function callToStudy() {
    if (called || sending) return;
    setSending(true);
    try {
      const res = await sendPoke(meId, id, STUDY_CALL_EMOJI);
      if (res.ok) toast.success(`${p.name} foi chamado pra estudar 💜`);
      else if (res.error === "cooldown") toast("Calma! Espere alguns segundos para chamar de novo.");
      else if (res.error === "blocked") toast(`${p.name} não está recebendo chamados agora.`);
      else toast.error("Não deu para chamar agora.");
    } finally {
      setSending(false);
    }
  }

  return (
    <li
      className="relative flex items-center gap-3 px-3.5 py-3"
      style={
        studied
          ? { background: "linear-gradient(90deg, rgba(251,146,60,.14), rgba(192,132,252,.05) 55%, transparent)" }
          : undefined
      }
    >
      <div className="relative shrink-0">
        <ProfileAvatar
          profileId={id}
          initial={p.initial}
          gradient={p.gradient}
          size={42}
          className={studied ? "ring-2 ring-[#fb923c]/80 ring-offset-2 ring-offset-[#0f0a1a]" : "ring-1 ring-[#6d28d9]/30"}
        />
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-[#0f0a1a] ${presence.online ? "bg-emerald-400" : "bg-zinc-500"}`}
          aria-label={presence.online ? "Online" : "Offline"}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-[#f3e8ff]">
          {isMe ? "Você" : p.name}
        </p>
        <p className={`truncate text-[11.5px] ${studied ? "text-[#fdba74]" : "text-[#a78bfa]/75"}`}>
          {studied
            ? `✓ Estudou hoje · ${reviews}/${goal} revisões${goalDone ? " · meta batida" : ""}`
            : "Ainda não estudou hoje"}
        </p>
        <p className={`truncate text-[10.5px] ${presence.online ? "text-emerald-300" : "text-zinc-400"}`}>
          {presence.label.charAt(0).toUpperCase() + presence.label.slice(1)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <span
          className={`inline-flex items-center gap-0.5 text-[12px] font-bold tabular-nums ${streak ? "text-[#fdba74]" : "text-zinc-500"}`}
          title="Sequência"
        >
          <Flame className="h-3.5 w-3.5" /> {streak}
        </span>
        {!isMe && !studied && acceptsCalls ? (
          <button
            type="button"
            onClick={callToStudy}
            disabled={called || sending}
            className={`inline-flex h-7 items-center gap-1 px-2.5 text-[10px] font-bold uppercase transition ${called ? "text-[#a78bfa]/70" : "border border-[#c084fc]/70 bg-[#1f1533] text-[#e9d5ff] hover:border-[#f3e8ff] hover:text-[#f3e8ff] active:scale-95"}`}
            style={{ letterSpacing: "0.08em" }}
          >
            {called ? (
              <>
                <Check className="h-3 w-3" /> Chamado
              </>
            ) : (
              <>
                <BookOpen className="h-3 w-3" /> Chamar
              </>
            )}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Mural de recados                                                    */
/* ------------------------------------------------------------------ */

const NOTE_STYLE: Record<NoteColor, { bg: string; border: string; dot: string }> = {
  lilac: { bg: "linear-gradient(160deg,#3d2b63,#271a42)", border: "rgba(196,181,253,.35)", dot: "#9d8fd6" },
  rose: { bg: "linear-gradient(160deg,#4d2343,#321a2f)", border: "rgba(249,168,212,.35)", dot: "#e8a0b4" },
  gold: { bg: "linear-gradient(160deg,#4a3a1c,#30261a)", border: "rgba(253,224,71,.3)", dot: "#c8aa6e" },
  mint: { bg: "linear-gradient(160deg,#1d4038,#142b26)", border: "rgba(110,231,183,.3)", dot: "#0ac8b9" },
};

function Mural({ meId }: { meId: ProfileId }) {
  const { notes, loaded, missingTable } = useSocialNotes();
  const [body, setBody] = useState("");
  const [color, setColor] = useState<NoteColor>("lilac");
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || sending) return;
    setSending(true);
    try {
      const res = await addSocialNote(meId, body, color);
      if (res.ok) {
        setBody("");
        toast.success("Recado colado no mural 📌");
      } else toast.error(res.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="mb-8">
      <PanelTitle
        right={<span className="text-[10.5px] text-[#a78bfa]/70">some em 7 dias</span>}
      >
        Mural de recados
      </PanelTitle>

      <form onSubmit={submit} className="mb-3">
        <Frame>
          <div className="flex items-center gap-2 border-b border-[#6d28d9]/60 py-1.5 transition focus-within:border-[#c084fc]">
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={NOTE_MAX}
              disabled={missingTable}
              placeholder={missingTable ? "O mural chega com a próxima atualização" : "Deixe um recado pra turma…"}
              aria-label="Recado"
              className="h-9 min-w-0 flex-1 bg-transparent text-[13.5px] text-[#f3e8ff] outline-none placeholder:text-[#a78bfa]/55 disabled:opacity-60"
            />
            <div className="flex shrink-0 items-center gap-2 px-1" role="radiogroup" aria-label="Cor do recado">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={`Cor ${c}`}
                  onClick={() => setColor(c)}
                  className={`h-3.5 w-3.5 rounded-full transition ${color === c ? "ring-2 ring-white/80 ring-offset-1 ring-offset-[#0f0a1a]" : "opacity-55 hover:opacity-100"}`}
                  style={{ background: NOTE_STYLE[c].dot }}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={!body.trim() || sending || missingTable}
              aria-label="Colar recado"
              className="grid h-9 w-9 shrink-0 place-items-center text-[#c084fc] transition hover:text-[#f3e8ff] disabled:opacity-40"
            >
              <Pin className="h-4 w-4" />
            </button>
          </div>
        </Frame>
      </form>

      {missingTable ? (
        <p className="px-1 text-[12px] text-[#a78bfa]/75">
          O mural aparece depois que a atualização do banco for aprovada no Lovable.
        </p>
      ) : loaded && notes.length === 0 ? (
        <p className="px-1 text-[12px] text-[#a78bfa]/75">
          Nenhum recado ainda. Que tal um “boa prova!” ou “quem perder o duelo paga o açaí”?
        </p>
      ) : (
        <ul className="space-y-3">
          {notes.map((note) => {
            const author = profileMeta(note.profileId);
            const st = NOTE_STYLE[note.color];
            const mine = note.profileId === meId;
            return (
              <li
                key={note.id}
                className="relative border-l-2 py-0.5 pl-3 pr-8"
                style={{ borderColor: st.dot }}
              >
                {mine ? (
                  <button
                    type="button"
                    onClick={() => void removeSocialNote(note.id)}
                    aria-label="Tirar recado do mural"
                    className="absolute right-0 top-0 grid h-6 w-6 place-items-center rounded-full text-[#f3e8ff]/50 transition hover:bg-white/10 hover:text-[#f3e8ff]"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                <p className="break-words text-[13.5px] leading-snug text-[#f3e8ff]/90">{note.body}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <ProfileAvatar
                    profileId={note.profileId}
                    initial={author.initial}
                    gradient={author.gradient}
                    size={18}
                  />
                  <span className="truncate text-[10.5px] font-semibold text-[#f3e8ff]/70">
                    {mine ? "Você" : author.name} · {timeAgo(note.createdAt)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Feed (diário da turma)                                              */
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
        title="O diário está tranquilo"
        body="As próximas conquistas de vocês aparecerão aqui."
      />
    );

  return (
    <section>
      <PanelTitle>Diário da turma</PanelTitle>
      <WeekSummary events={events} meId={meId} />
      <div className="space-y-7">
        {groups.map((group) => (
          <section key={group.label}>
            <SectionLabel>{group.label}</SectionLabel>
            <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-[21px] before:top-3 before:w-px before:bg-gradient-to-b before:from-[#6d28d9]/40 before:via-[#6d28d9]/15 before:to-transparent">
              {group.events.map((event) => (
                <FeedPost key={event.id} event={event} meId={meId} />
              ))}
            </ol>
          </section>
        ))}
      </div>
      {visible < events.length ? (
        <button
          type="button"
          onClick={() => setVisible((value) => value + 6)}
          className="mt-6 h-10 w-full border border-[#6d28d9]/30 bg-[#150d24]/60 text-[11px] font-bold uppercase text-[#a78bfa] transition hover:border-[#c084fc]/60 hover:text-[#f3e8ff]"
          style={TRACK}
        >
          Ver mais antigos
        </button>
      ) : null}
    </section>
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
    <div className="mb-6 flex items-center gap-3 border-y border-[#6d28d9]/15 px-1 py-3">
      <Sparkles className="h-4 w-4 shrink-0 text-[#c084fc]" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-[#f3e8ff]">Esta semana</p>
        <p className="truncate text-[11px] text-[#a78bfa]/80">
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
    <span className="inline-flex items-center gap-1 rounded-full bg-[#1f1533]/80 py-0.5 pl-0.5 pr-2">
      <ProfileAvatar profileId={id} initial={initial} gradient={gradient} size={20} />
      <span className="text-[12px] font-semibold tabular-nums text-[#f3e8ff]">{count}</span>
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
  streak_milestone: { icon: Flame, label: "Sequência", badge: "bg-orange-500 text-[#f3e8ff]" },
  exam_done: { icon: GraduationCap, label: "Prova mensal", badge: "bg-sky-400 text-sky-950" },
  duel_won: { icon: Swords, label: "Duelo", badge: "bg-[#c084fc] text-[#0f0a1a]" },
  enemy_defeated: {
    icon: Skull,
    label: "Carta inimiga",
    badge: "bg-success text-success-foreground",
  },
};

/** Reações com os emotes da Airi (guardadas como "airi:<chave>"). */
const AIRI_REACTIONS = [
  { key: "airi:cheer", img: airiCheer, label: "Comemorando" },
  { key: "airi:proud", img: airiProud, label: "Chorando de orgulho" },
  { key: "airi:shock", img: airiShock, label: "Em choque" },
  { key: "airi:gg", img: airiGG, label: "GG" },
] as const;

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

/** Conquistas grandes ganham moldura e confete no diário. */
function isBigMoment(event: ActivityEvent) {
  if (event.kind === "rank_up" || event.kind === "duel_won" || event.kind === "exam_done") return true;
  return event.kind === "streak_milestone" && Number(event.payload.days ?? 0) >= 30;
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
  const [showReact, setShowReact] = useState(false);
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
  const big = isBigMoment(event);
  const airiReacts = AIRI_REACTIONS.map((r) => {
    const list = reactions.filter((x) => x.emoji === r.key);
    return { ...r, count: list.length, mine: list.some((x) => x.profileId === meId) };
  });
  const shownReacts = airiReacts.filter((r) => r.count > 0);

  const tierKey = String(event.payload.toTier ?? "").toLowerCase() as Tier;
  const tier = event.kind === "rank_up" ? TIER_COLORS[tierKey] : undefined;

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

  const sentence = (
    <p className={`leading-snug text-[#f3e8ff]/80 ${big ? "text-[15px]" : "text-[14px]"}`}>
      <span className="font-semibold text-[#f3e8ff]">{name}</span> {parts.verb}{" "}
      <span className="font-semibold text-[#f3e8ff]" style={tier ? { color: tier.text } : undefined}>
        {parts.value}
      </span>
      {parts.tail ? ` ${parts.tail}` : ""}
      {big ? " 🎉" : ""}
    </p>
  );

  return (
    <li className="relative flex gap-3 py-2.5">
      <div className="relative z-[1] shrink-0 self-start">
        <ProfileAvatar
          profileId={event.profileId}
          initial={actor.initial}
          gradient={actor.gradient}
          size={42}
          className="ring-[3px] ring-[#0f0a1a]"
        />
        <span
          className={`absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full ring-2 ring-[#0f0a1a] ${kind.badge}`}
          aria-hidden
        >
          <KindIcon className="h-3 w-3" strokeWidth={2.5} />
        </span>
      </div>

      <article className="min-w-0 flex-1 pt-0.5">
        {big ? (
          <div className="border-l-2" style={{ borderColor: tier ? tier.ring : "#c084fc" }}>
            <div
              className="relative overflow-hidden py-2.5 pl-3.5 pr-2"
              style={
                tier
                  ? { background: `linear-gradient(135deg, ${tier.glow}, transparent 70%)` }
                  : { background: "linear-gradient(135deg, rgba(192,132,252,.10), transparent 70%)" }
              }
            >
              <span className="pointer-events-none absolute right-3 top-2 text-[13px] opacity-80" aria-hidden>
                ✦ ✧
              </span>
              <div className="flex items-center gap-3 pr-7">
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
                  style={{
                    background: tier
                      ? `linear-gradient(135deg, ${tier.from}, ${tier.to})`
                      : "linear-gradient(135deg,#6d28d9,#c084fc)",
                  }}
                >
                  <KindIcon className="h-5 w-5 text-[#f3e8ff]" strokeWidth={2.25} />
                </span>
                <div className="min-w-0">
                  {sentence}
                  <p className="mt-0.5 text-[10.5px] font-bold uppercase text-[#c084fc]/80" style={TRACK}>
                    {kind.label} · {timeAgo(event.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {sentence}
            <p className="mt-0.5 text-[11px] text-[#a78bfa]/75">
              {kind.label} · {timeAgo(event.createdAt)}
            </p>
          </>
        )}

        <div className="-ml-2 mt-1.5 flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => toggleReaction(event.id, meId, "❤️")}
            aria-pressed={liked}
            aria-label={liked ? "Descurtir" : "Curtir"}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition active:scale-90 ${liked ? "bg-rose-500/15 text-rose-400" : "text-[#a78bfa]/80 hover:bg-white/5 hover:text-[#f3e8ff]"}`}
          >
            <Heart
              key={liked ? "on" : "off"}
              className={`h-4 w-4 ${liked ? "fill-current animate-in zoom-in-50 duration-300" : ""}`}
            />
            {hearts.length ? hearts.length : null}
          </button>
          {shownReacts.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => toggleReaction(event.id, meId, r.key)}
              aria-pressed={r.mine}
              aria-label={`${r.label} (${r.count})`}
              title={r.label}
              className={`inline-flex h-8 items-center gap-1 rounded-full pl-1 pr-2 text-[12px] font-semibold tabular-nums transition active:scale-90 ${r.mine ? "bg-[#6d28d9]/20 text-[#f3e8ff] ring-1 ring-[#c084fc]/50" : "bg-white/[0.04] text-[#a78bfa] hover:bg-white/10"}`}
            >
              <img src={r.img} alt="" className="h-6 w-6 object-contain" />
              {r.count}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowReact((v) => !v)}
            aria-expanded={showReact}
            aria-label="Reagir com a Airi"
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold transition ${showReact ? "bg-white/10 text-[#f3e8ff]" : "text-[#a78bfa]/80 hover:bg-white/5 hover:text-[#f3e8ff]"}`}
          >
            <Smile className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowComments((value) => !value)}
            aria-expanded={showComments}
            aria-label="Comentários"
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition ${showComments ? "bg-white/10 text-[#f3e8ff]" : "text-[#a78bfa]/80 hover:bg-white/5 hover:text-[#f3e8ff]"}`}
          >
            <MessageCircle className="h-4 w-4" />
            {comments.length ? comments.length : null}
          </button>
          {likedBy ? (
            <span className="ml-auto truncate pl-2 text-[11px] text-[#a78bfa]/75">{likedBy}</span>
          ) : null}
        </div>

        {showReact ? (
          <div className="mt-1 flex gap-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
            {airiReacts.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  void toggleReaction(event.id, meId, r.key);
                  setShowReact(false);
                }}
                aria-pressed={r.mine}
                aria-label={r.label}
                title={r.label}
                className={`grid h-14 w-14 place-items-center rounded-full transition hover:-translate-y-1 hover:scale-110 active:scale-90 ${r.mine ? "ring-1 ring-[#c084fc]" : ""}`}
              >
                <img src={r.img} alt="" className="h-12 w-12 object-contain" />
              </button>
            ))}
          </div>
        ) : null}

        {showComments ? (
          <div className="mt-2 space-y-3 border-l border-[#6d28d9]/20 pl-3">
            {comments.length === 0 ? (
              <p className="text-[12px] text-[#a78bfa]/75">Seja o primeiro a comentar.</p>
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
                  <div className="min-w-0 rounded-2xl rounded-tl-md bg-white/[0.05] px-3 py-2">
                    <p className="text-[11px] font-semibold text-[#f3e8ff]">
                      {comment.profileId === meId ? "Você" : author.name}
                    </p>
                    <p className="break-words text-[13px] text-[#f3e8ff]/85">{comment.body}</p>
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
                className="h-10 min-w-0 flex-1 rounded-full border border-[#6d28d9]/25 bg-[#0f0a1a]/80 px-4 text-[13px] text-[#f3e8ff] outline-none transition focus:border-[#c084fc]"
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
      </article>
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

      <Frame strong cut={14} className="mb-5">
        <section className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[12px] font-bold uppercase text-[#f3e8ff]" style={TRACK}>
              Duelo semanal
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${live ? "bg-success/12 text-success" : "bg-white/5 text-[#a78bfa]"}`}
            >
              {live ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" /> : null}
              {live ? "Ao vivo" : "Placar geral"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <DuelPlayer id={meId} score={mine} label="Você" leading={leader === "me"} />
            <div
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#c084fc]/70 bg-[#0f0a1a]"
            >
              <Swords className="h-5 w-5 text-[#f3e8ff]" />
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
      </Frame>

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
        className={`mx-auto ${leading ? "ring-2 ring-[#c084fc] ring-offset-2 ring-offset-[#0f0a1a]" : ""}`}
      />
      <p className="mt-2 truncate text-[12px] font-medium text-[#a78bfa]/80">{label}</p>
      <p
        className={`text-[28px] font-semibold leading-none tabular-nums ${leading ? "text-[#f3e8ff]" : "text-[#f3e8ff]/70"}`}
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
          <ul className={`${CARD} divide-y divide-[#6d28d9]/10 overflow-hidden`}>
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
                  <p className="truncate text-[13px] font-medium text-[#f3e8ff]">{gift.front}</p>
                  <p className="truncate text-[11px] text-[#a78bfa]/80">{gift.back}</p>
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
    <h3 className="mb-2 px-1 text-[10.5px] font-bold uppercase text-[#a78bfa]/70" style={TRACK}>
      {children}
    </h3>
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
    <Frame cut={14}>
      <div className="px-6 py-12 text-center">
        <span
          className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#6d28d9]"
        >
          <Icon className="h-5 w-5 text-[#f3e8ff]" />
        </span>
        <p className="mt-3 text-[15px] font-semibold text-[#f3e8ff]">{title}</p>
        <p className="mx-auto mt-1 max-w-xs text-[12px] text-[#a78bfa]/80">{body}</p>
      </div>
    </Frame>
  );
}
