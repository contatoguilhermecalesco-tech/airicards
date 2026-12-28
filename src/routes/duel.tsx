import { ProfileName } from "@/components/profile/ProfileName";
import { FeatureGate } from "@/components/FeatureGate";
import { usePassDuelCredit } from "@/components/battlepass/usePassDuelCredit";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Swords,
  Trophy,
  Clock,
  Check,
  X,
  Sparkles,
  Layers,
  AlertCircle,
  TimerReset,
  ShieldAlert,
  Lock,
  Flame,
  Zap,
  RotateCcw,
  Hourglass,
  Loader2,
  Target,
  Share2,
  Eye,
} from "lucide-react";
import { ProfilePlayerCardBg } from "@/components/cosmetics/PlayerCard";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { useWallet } from "@/lib/wallet-store";
import { victorySplashFromEquipped } from "@/lib/eclipse-cosmetics";
import { DuelEmoteBar, EmoteBubble } from "@/components/duel/DuelEmotes";
import { useDuelEmotes, type EmoteDef } from "@/lib/duel-emotes";
import { canReact } from "@/lib/duel-emote-rules";
import { VictorySplash } from "@/components/duel/VictorySplash";
import { useCurrentProfile } from "@/lib/profile";
import { RivalPicker } from "@/components/social/RivalPicker";
import { useStore } from "@/lib/flashcards-store";
import {
  useWeeklyDuel,
  useCancelledWeeklyDuel,
  isCancelledDuel,
  useFriendlyDuel,
  useDuelById,
  setRival,
  useDuelResults,
  useDuelScore,
  useDuelHistory,
  submitDuelResult,
  useRival,
  profileMeta,
  currentWeekKey,
  duelDeadline,
  hasFinished,
  createDuelV2,
  addOpponentDeck,
  lastDuelRunError,
  startDuelRun,
  markDuelCardOpen,
  saveDuelAnswers,
  duelAnswerPoints,
  duelEligibleCount,
  DUEL_WINDOW_HOURS,
  DUEL_V2_CARDS,
  type ProfileId,
  type Duel,
  type DuelAnswer,
  type DuelCardSnapshot,
  type DuelResult,
} from "@/lib/social-store";
import { duelShareMessage, duelShareUrl, shareLink, whatsappHref } from "@/lib/duel-share";

export const Route = createFileRoute("/duel")({
  validateSearch: (search: Record<string, unknown>): { d?: string } =>
    typeof search.d === "string" ? { d: search.d } : {},
  head: () => ({
    meta: [
      { title: "Duelo semanal — airi" },
      { name: "description", content: "Duelo 1v1 — deck misto, múltipla escolha, cronômetro. Quem vence a semana?" },
      { property: "og:title", content: "Duelo semanal — airi" },
      { property: "og:description", content: "10 cartas, 4 alternativas, 10 segundos cada. Combo e velocidade valem pontos." },
    ],
  }),
  component: DuelGate,
});

type Profile = { id: string; name: string; initial: string; gradient: string };

function DuelGate() {
  return (
    <FeatureGate feature="duels" title="Os duelos estão desativados" body="Duelos e apostas não estão disponíveis no momento.">
      <DuelPage />
    </FeatureGate>
  );
}

function DuelPage() {
  const me = useCurrentProfile();
  usePassDuelCredit();
  const { d: linkedId } = Route.useSearch();
  const linked = useDuelById(linkedId);
  const linkedResults = useDuelResults(linked?.id);
  const decks = useStore((s) => s.decks);
  const cards = useStore((s) => s.cards);
  const rival = useRival(me?.id);
  const duel = useWeeklyDuel(me?.id, rival);
  const cancelledWeekly = useCancelledWeeklyDuel(me?.id, rival);
  const friendly = useFriendlyDuel(me?.id, rival);
  const results = useDuelResults(duel?.id);
  const friendlyResults = useDuelResults(friendly?.id);
  const score = useDuelScore(me?.id, rival);
  const history = useDuelHistory(me?.id, rival);
  const [playing, setPlaying] = useState<Duel | null>(null);
  const [rematchOpen, setRematchOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Abriu um link de duelo: se eu estou nele, mostra a dupla certa.
  useEffect(() => {
    if (!me || !linked) return;
    const other = linked.createdBy === me.id ? linked.opponent : linked.opponent === me.id ? linked.createdBy : null;
    if (other) setRival(me.id, other);
  }, [me, linked]);

  if (!me || !rival) return null;
  const meId = me.id as ProfileId;
  const oppId = rival;
  const opp = profileMeta(oppId);

  function deckCardsOf(deckId: string): DuelCardSnapshot[] {
    return cards
      .filter((c) => c.deckId === deckId)
      .map((c) => ({ id: c.id, front: c.front, back: c.back, category: c.mode }));
  }

  async function challenge(deckId: string, friendlyMode: boolean) {
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) return;
    setBusy(true);
    setErr(null);
    const r = await createDuelV2(meId, oppId, { id: deck.id, name: deck.name }, deckCardsOf(deck.id), {
      friendly: friendlyMode,
    });
    setBusy(false);
    if (!r.duel) setErr(r.error ?? "Não foi possível criar o duelo.");
    else setRematchOpen(false);
  }

  async function completeDeck(target: Duel, deckId: string) {
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) {
      setErr("Não achei esse deck neste aparelho. Abra a Biblioteca e tente de novo.");
      return;
    }
    setBusy(true);
    setErr(null);
    const r = await addOpponentDeck(target, { id: deck.id, name: deck.name }, deckCardsOf(deck.id));
    setBusy(false);
    if (!r.ok) setErr(r.error ?? "Não foi possível completar o duelo.");
  }

  if (playing) {
    const close = () => setPlaying(null);
    return playing.format >= 2 ? (
      <DuelPlayV2 duel={playing} meId={meId} onDone={close} />
    ) : (
      <DuelPlay duel={playing} meId={meId} onDone={close} />
    );
  }

  const picker = (cta: string, onConfirm: (deckId: string) => void) => (
    <DeckPicker decks={decks} cards={cards} cta={cta} busy={busy} onConfirm={onConfirm} />
  );

  return (
    <main className="mx-auto max-w-md px-4 py-6 pb-24 sm:pb-6">
      <Link to="/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Início
      </Link>

      <header className="mb-6">
        <div className="flex items-center gap-2">
          <Swords className="h-5 w-5 text-primary" strokeWidth={2.25} />
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            Duelo semanal · {currentWeekKey()}
          </p>
        </div>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight">
          {me.name} × {opp.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {DUEL_V2_CARDS} cartas (metade de cada deck) · 4 alternativas · 10s por carta.
        </p>
        <RivalPicker meId={meId} className="mt-4" />
      </header>

      {/* Placar histórico */}
      <div className="grid grid-cols-2 gap-2.5">
        {[me, opp].map((p) => {
          const wins = p.id === meId ? score.me : score.opp;
          return (
            <div key={p.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3.5">
              <div className="flex items-center gap-2.5">
                <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={36} fontScale={0.36} />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Vitórias</p>
                  <p className="text-[20px] font-semibold tabular-nums text-foreground">{wins}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {linked && linked.createdBy !== meId && linked.opponent !== meId && <SpectatorCard duel={linked} />}
      {linked &&
        (linked.createdBy === meId || linked.opponent === meId) &&
        linked.id !== duel?.id &&
        linked.id !== friendly?.id && (
          <section className="mt-6 rounded-3xl border border-sky-400/25 bg-sky-500/[0.04] p-5">
            <p className="mb-2 inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sky-300">
              <Eye className="h-3 w-3" /> Duelo do link · {linked.isFriendly ? "revanche" : linked.weekKey}
            </p>
            <DuelPanel
              duel={linked}
              meId={meId}
              results={linkedResults}
              onPlay={() => setPlaying(linked)}
              picker={(cta, fn) => picker(cta, fn)}
              onCompleteDeck={(id) => void completeDeck(linked, id)}
            />
          </section>
        )}

      {err && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" /> {err}
        </p>
      )}

      {/* Duelo da semana */}
      <section className="mt-6 rounded-3xl border border-white/[0.08] bg-white/[0.03] p-5">
        {!duel ? (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Ainda não há duelo esta semana
            </p>
            <p className="mt-1 text-[15px] font-medium text-foreground">Escolha o seu deck para desafiar {opp.name}</p>
            {cancelledWeekly && (
              <p className="mt-1.5 text-[12.5px] text-amber-300/90">
                O desafio anterior desta semana (“{cancelledWeekly.deckName}”) foi cancelado sem partida. Este novo vale para o placar.
              </p>
            )}
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              5 cartas saem do seu deck e 5 do deck que {opp.name} escolher. Ninguém joga só com o que já conhece.
            </p>
            <HowToScore />
            {picker(busy ? "Criando duelo…" : `Desafiar ${opp.name}`, (id) => void challenge(id, false))}
          </>
        ) : (
          <DuelPanel
            duel={duel}
            meId={meId}
            results={results}
            onPlay={() => setPlaying(duel)}
            picker={(cta, fn) => picker(cta, fn)}
            onCompleteDeck={(id) => void completeDeck(duel, id)}
            footer={
              duel.status === "completed" && !friendly ? (
                rematchOpen ? (
                  <div className="mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[13px] font-semibold">Revanche · escolha seu deck</p>
                      <button onClick={() => setRematchOpen(false)} className="text-muted-foreground hover:text-foreground" aria-label="Cancelar revanche">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">Amistoso: não mexe no placar da semana.</p>
                    {picker(busy ? "Criando…" : `Desafiar ${opp.name} de novo`, (id) => void challenge(id, true))}
                  </div>
                ) : (
                  <button
                    onClick={() => setRematchOpen(true)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/40 bg-primary/10 py-3 text-[14px] font-semibold text-primary transition hover:bg-primary/15"
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
                    Revanche
                  </button>
                )
              ) : null
            }
          />
        )}
      </section>

      {/* Revanche em andamento */}
      {friendly && (
        <section className="mt-4 rounded-3xl border border-primary/25 bg-primary/[0.04] p-5">
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-primary">
            <RotateCcw className="h-3 w-3" /> Revanche · amistoso
          </p>
          <DuelPanel
            duel={friendly}
            meId={meId}
            results={friendlyResults}
            onPlay={() => setPlaying(friendly)}
            picker={(cta, fn) => picker(cta, fn)}
            onCompleteDeck={(id) => void completeDeck(friendly, id)}
          />
        </section>
      )}

      {/* Histórico */}
      {history.length > 0 && (
        <section className="mt-6">
          <div className="mb-3 flex items-center gap-2 px-1">
            <Trophy className="h-4 w-4 text-amber-300" />
            <h2 className="text-[17px] font-semibold tracking-tight">Duelos anteriores</h2>
          </div>
          <ul className="space-y-2">
            {history.map((d) => {
              const winner = d.winner ? profileMeta(d.winner) : null;
              const wo = !!d.forfeitBy;
              return (
                <li key={d.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {d.isFriendly ? "Revanche" : d.weekKey}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-foreground">
                      {d.deckName}
                      {d.opponentDeckName ? ` + ${d.opponentDeckName}` : ""}
                    </p>
                    {wo && (
                      <p className="text-[11px] text-amber-300/90">
                        {d.phase === "awaiting_deck"
                          ? `${profileMeta(d.forfeitBy!).name} não escolheu o deck`
                          : `WO · ${profileMeta(d.forfeitBy!).name} não jogou`}
                      </p>
                    )}
                  </div>
                  {winner ? (
                    <div className="flex items-center gap-1.5">
                      <ProfileAvatar profileId={winner.id} initial={winner.initial} gradient={winner.gradient} size={24} fontScale={0.42} />
                      {wo ? <ShieldAlert className="h-3.5 w-3.5 text-amber-300" /> : <Trophy className="h-3.5 w-3.5 text-amber-300" />}
                    </div>
                  ) : wo ? (
                    <span className="text-[11px] text-amber-300/90">expirado</span>
                  ) : isCancelledDuel(d) ? (
                    <span className="text-[11px] text-muted-foreground">cancelado</span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">empate</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}

// ============================================================
// Peças da página
// ============================================================

function HowToScore() {
  return (
    <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
      {[
        { icon: Target, t: "Acerto", v: "100" },
        { icon: Zap, t: "Rapidez", v: "até +50" },
        { icon: Flame, t: "Combo 3+", v: "+25" },
      ].map(({ icon: Icon, t, v }) => (
        <div key={t} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-2 py-2">
          <Icon className="mx-auto h-3.5 w-3.5 text-primary" strokeWidth={2.5} />
          <p className="mt-1 text-[12px] font-semibold tabular-nums text-foreground">{v}</p>
          <p className="text-[10px] text-muted-foreground">{t}</p>
        </div>
      ))}
    </div>
  );
}

function DeckPicker({
  decks,
  cards,
  cta,
  busy,
  onConfirm,
}: {
  decks: { id: string; name: string; color?: string }[];
  cards: { deckId: string; front: string; back: string }[];
  cta: string;
  busy: boolean;
  onConfirm: (deckId: string) => void;
}) {
  const [pick, setPick] = useState("");
  if (decks.length === 0) {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-[13px] text-muted-foreground">
        <AlertCircle className="h-4 w-4" />
        Você ainda não tem baralhos. Crie um na biblioteca.
      </div>
    );
  }
  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {decks.map((d) => {
          const deckCards = cards.filter((c) => c.deckId === d.id);
          const count = deckCards.length;
          const eligible = duelEligibleCount(deckCards) >= 4;
          const selected = pick === d.id;
          const accent = d.color || "hsl(265 85% 65%)";
          return (
            <button
              key={d.id}
              type="button"
              disabled={!eligible}
              onClick={() => setPick(d.id)}
              className={`group relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                selected
                  ? "border-primary/60 bg-primary/[0.08] shadow-[0_0_0_1px_hsl(var(--primary)/0.35),0_10px_30px_-12px_hsl(var(--primary)/0.5)]"
                  : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.04]"
              } ${!eligible ? "opacity-50" : ""}`}
            >
              <div
                className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-30 blur-2xl transition-opacity group-hover:opacity-50"
                style={{ background: accent }}
              />
              <div className="relative flex items-start gap-3">
                <div
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white shadow-inner"
                  style={{ background: `linear-gradient(135deg, ${accent}, ${accent}aa)` }}
                >
                  <Layers className="h-4.5 w-4.5" strokeWidth={2.25} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-foreground">{d.name}</p>
                  <p className="mt-0.5 text-[11.5px] tabular-nums text-muted-foreground">
                    {count} {count === 1 ? "carta" : "cartas"}
                    {!eligible && " · mín. 4 diferentes"}
                  </p>
                </div>
                {selected && (
                  <div className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <button
        disabled={!pick || busy}
        onClick={() => onConfirm(pick)}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-[15px] font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" strokeWidth={2.5} />}
        {cta}
      </button>
    </>
  );
}

/** Estado de um duelo (semanal ou revanche). */
function DuelPanel({
  duel,
  meId,
  results,
  onPlay,
  picker,
  onCompleteDeck,
  footer,
}: {
  duel: Duel;
  meId: ProfileId;
  results: DuelResult[];
  onPlay: () => void;
  picker: (cta: string, onConfirm: (deckId: string) => void) => React.ReactNode;
  onCompleteDeck: (deckId: string) => void;
  footer?: React.ReactNode;
}) {
  const oppId = duel.createdBy === meId ? duel.opponent : duel.createdBy;
  const me = profileMeta(meId);
  const opp = profileMeta(oppId);
  const myRow = results.find((r) => r.profileId === meId);
  const oppRow = results.find((r) => r.profileId === oppId);
  const iFinished = hasFinished(duel, meId, results);
  const oppFinished = hasFinished(duel, oppId, results);
  const emotes = useDuelEmotes(duel.id, meId, oppId);

  if (duel.status === "completed") {
    return (
      <>
        <DuelSummary duel={duel} meId={meId} results={results} emotes={emotes.last} />
        {canReact(duel, Date.now()) && <DuelEmoteBar state={emotes} oppId={oppId} className="mt-2" />}
        {duel.format >= 2 && results.length >= 2 && <DuelBreakdown duel={duel} meId={meId} results={results} />}
        <ShareDuel duel={duel} meId={meId} results={results} />
        {footer}
      </>
    );
  }

  if (duel.phase === "awaiting_deck") {
    const iAmOpponent = duel.opponent === meId;
    return (
      <>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          {iAmOpponent ? "Você foi desafiado!" : "Desafio enviado"}
        </p>
        <p className="mt-1 text-[15px] font-medium text-foreground">
          {iAmOpponent
            ? `${profileMeta(duel.createdBy).name} trouxe 5 cartas de “${duel.deckName}”.`
            : `Aguardando ${opp.name} escolher o deck dele(a).`}
        </p>
        <p className="mt-1 text-[12.5px] text-muted-foreground">
          {iAmOpponent
            ? "Escolha um deck seu para completar as 10 cartas — aí os dois podem jogar."
            : `Assim que ${opp.name} completar com 5 cartas, o duelo abre para os dois.`}
        </p>
        <DeadlinePill duel={duel} />
        {iAmOpponent ? (
          picker("Aceitar desafio", onCompleteDeck)
        ) : (
          <>
            <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 text-[13px] text-muted-foreground">
              <Hourglass className="h-4 w-4" /> Esperando {opp.name}…
            </div>
            <ShareDuel duel={duel} meId={meId} results={results} cta={`Mandar o desafio para ${opp.name}`} />
          </>
        )}
      </>
    );
  }

  const v2 = duel.format >= 2;
  const answered = myRow?.answers.length ?? 0;
  return (
    <>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
        Duelo em andamento · {duel.deckName}
        {duel.opponentDeckName ? ` + ${duel.opponentDeckName}` : ""}
      </p>
      <p className="mt-1 text-[15px] font-medium text-foreground">
        {duel.cardsSnapshot.length} cartas · {v2 ? "múltipla escolha" : "criado por " + profileMeta(duel.createdBy).name}
      </p>
      <DeadlinePill duel={duel} />
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <PlayerStatus profile={me} result={iFinished ? myRow : undefined} finished={iFinished} isMe v2={v2} emote={emotes.last[meId]} />
        <PlayerStatus profile={opp} result={oppRow} finished={oppFinished} hidden={v2 && oppFinished && !oppRow} v2={v2} emote={emotes.last[oppId]} />
      </div>
      <DuelEmoteBar state={emotes} oppId={oppId} className="mt-2" />
      {v2 && !iFinished && <HowToScore />}
      {!iFinished ? (
        <button
          onClick={onPlay}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-[15px] font-semibold text-primary-foreground transition hover:opacity-90 active:scale-[0.99]"
        >
          <Swords className="h-4 w-4" strokeWidth={2.5} />
          {v2 && answered > 0 ? `Continuar rodada (${answered}/${duel.cardsSnapshot.length})` : "Jogar minha rodada"}
        </button>
      ) : !oppFinished ? (
        <div className="mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 text-center text-[13px] text-muted-foreground">
          Você jogou. Aguardando {opp.name}…{duel.isFriendly ? "" : " Se não jogar no prazo, você vence por WO."}
        </div>
      ) : null}
      {v2 && !iFinished && (
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          Uma tentativa só: se sair no meio, a carta aberta conta como erro.
          {oppFinished && " O resultado de " + opp.name + " aparece quando você terminar."}
        </p>
      )}
      <ShareDuel duel={duel} meId={meId} results={results} />
    </>
  );
}

/** Compartilhar o duelo: menu do celular (ou copiar link) e WhatsApp direto. */
function ShareDuel({
  duel,
  meId,
  results,
  cta,
}: {
  duel: Duel;
  meId: ProfileId;
  results: DuelResult[];
  cta?: string;
}) {
  const scores =
    duel.status === "completed"
      ? Object.fromEntries(results.map((r) => [r.profileId, duel.format >= 2 ? r.score : r.correct]))
      : null;
  const msg = duelShareMessage(duel, meId, scores);
  const url = duelShareUrl(duel.id);

  async function share() {
    const r = await shareLink({ title: msg.title, text: msg.text, url });
    if (r === "copied") toast.success("Link copiado", { description: "Cole no WhatsApp, Instagram ou onde quiser." });
    else if (r === "failed") toast.error("Não foi possível compartilhar", { description: url });
  }

  return (
    <div className="mt-3 flex gap-2">
      <button
        onClick={() => void share()}
        className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.04] py-2.5 text-[13.5px] font-semibold text-foreground transition hover:bg-white/[0.08]"
      >
        <Share2 className="h-4 w-4" strokeWidth={2.25} />
        {cta ?? (duel.status === "completed" ? "Compartilhar resultado" : "Compartilhar duelo")}
      </button>
      <a
        href={whatsappHref(msg.text, url)}
        target="_blank"
        rel="noreferrer"
        aria-label="Enviar pelo WhatsApp"
        title="Enviar pelo WhatsApp"
        className="grid w-12 place-items-center rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 transition hover:bg-emerald-500/20"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
          <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.2-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47a9.4 9.4 0 0 1 6.7 2.78 9.4 9.4 0 0 1 2.77 6.7c0 5.22-4.25 9.46-9.47 9.46zm8.06-17.53A11.33 11.33 0 0 0 12.04.63C5.76.63.65 5.74.65 12.02c0 2 .52 3.96 1.52 5.69L.55 23.6l6.04-1.58a11.36 11.36 0 0 0 5.44 1.39h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.19-5.9-3.33-8.05z" />
        </svg>
      </a>
    </div>
  );
}

/** Abriu o link de um duelo de outras pessoas: só acompanha. */
function SpectatorCard({ duel }: { duel: Duel }) {
  const a = profileMeta(duel.createdBy);
  const b = profileMeta(duel.opponent);
  const results = useDuelResults(duel.id);
  const done = duel.status === "completed";
  const pts = (id: string) => {
    const r = results.find((x) => x.profileId === id);
    return r ? (duel.format >= 2 ? `${r.score} pts` : `${r.correct}/${r.total}`) : "—";
  };
  return (
    <section className="mt-6 rounded-3xl border border-sky-400/25 bg-sky-500/[0.05] p-5">
      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-300">
        <Eye className="h-3.5 w-3.5" /> Você está assistindo
      </p>
      <div className="mt-3 flex items-center justify-between gap-2">
        {[a, b].map((p, i) => (
          <div key={p.id} className={`flex flex-1 flex-col items-center gap-1.5 ${i === 1 ? "order-3" : ""}`}>
            <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={44} />
            <p className="text-[13px] font-semibold">
              <ProfileName profileId={p.id} name={p.name} />
            </p>
            <p className="text-[12px] tabular-nums text-muted-foreground">
              {done ? pts(p.id) : duel.finishedBy.includes(p.id) ? "já jogou 🔒" : "ainda não jogou"}
            </p>
            {done && duel.winner === p.id && <Trophy className="h-4 w-4 text-amber-300" />}
          </div>
        ))}
        <Swords className="order-2 h-5 w-5 shrink-0 text-primary" />
      </div>
      <p className="mt-3 text-center text-[12px] text-muted-foreground">
        {duel.deckName}
        {duel.opponentDeckName ? ` + ${duel.opponentDeckName}` : ""} ·{" "}
        {done ? (duel.winner ? `${profileMeta(duel.winner).name} venceu` : "terminou") : duel.phase === "awaiting_deck" ? "aguardando o deck do desafiado" : "em andamento"}
      </p>
    </section>
  );
}

function PlayerStatus({
  profile,
  result,
  isMe,
  finished,
  hidden,
  v2,
  emote,
}: {
  profile: Profile;
  result: DuelResult | undefined;
  isMe?: boolean;
  finished?: boolean;
  hidden?: boolean;
  v2?: boolean;
  /** Último emote que a pessoa mandou neste duelo. */
  emote?: EmoteDef | null;
}) {
  const showResult = result && (result.finished || !v2);
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
      <ProfilePlayerCardBg profileId={profile.id} />
      {emote && (
        <span className="absolute right-1 top-1">
          <EmoteBubble key={emote.key} art={emote.art} name={`Último emote: ${emote.name}`} size={44} />
        </span>
      )}
      <div className="relative">
        <div className="flex items-center gap-2">
          <ProfileAvatar profileId={profile.id} initial={profile.initial} gradient={profile.gradient} size={28} fontScale={0.42} />
          <p className="text-[12px] font-semibold text-foreground">{isMe ? "Você" : profile.name}</p>
        </div>
        {showResult ? (
          <div className="mt-2">
            {v2 ? (
              <>
                <p className="text-[18px] font-semibold tabular-nums text-foreground">{result.score} pts</p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  {result.correct}/{result.total} · {(result.timeMs / 1000).toFixed(1)}s
                  {result.bestCombo >= 3 ? ` · 🔥${result.bestCombo}` : ""}
                </p>
              </>
            ) : (
              <>
                <p className="text-[18px] font-semibold tabular-nums text-foreground">{Math.round(result.accuracy * 100)}%</p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  {result.correct}/{result.total} · {Math.round(result.timeMs / 1000)}s
                </p>
              </>
            )}
          </div>
        ) : hidden || finished ? (
          <p className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-emerald-300">
            <Lock className="h-3 w-3" /> Já jogou · placar secreto
          </p>
        ) : (
          <p className="mt-2 text-[12px] text-muted-foreground">Aguardando…</p>
        )}
      </div>
    </div>
  );
}

function DuelSummary({
  duel,
  meId,
  results,
  emotes,
}: {
  duel: Duel;
  meId: ProfileId;
  results: DuelResult[];
  emotes: Record<string, EmoteDef | null>;
}) {
  const winner = duel.winner ? profileMeta(duel.winner) : null;
  const iWon = duel.winner === meId;

  // Splash de vitória cosmético — só uma vez por duelo, por sessão.
  const splashTheme = victorySplashFromEquipped(useWallet().equipped);
  const [showSplash, setShowSplash] = useState(false);
  useEffect(() => {
    if (!iWon || !splashTheme) return;
    const flag = `duel-splash:${duel.id}`;
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem(flag)) return;
    window.sessionStorage.setItem(flag, "1");
    setShowSplash(true);
  }, [iWon, splashTheme, duel.id]);

  const penalty = !duel.isFriendly;
  return (
    <>
      {showSplash && splashTheme && <VictorySplash theme={splashTheme} onDone={() => setShowSplash(false)} />}
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {duel.isFriendly ? "Revanche concluída" : "Semana concluída"} · {duel.deckName}
        {duel.opponentDeckName ? ` + ${duel.opponentDeckName}` : ""}
      </p>
      <div className="mt-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-center">
        {winner ? (
          <>
            {duel.forfeitBy ? (
              <ShieldAlert className="mx-auto h-6 w-6 text-amber-300" strokeWidth={2.25} />
            ) : (
              <Trophy className="mx-auto h-6 w-6 text-amber-300" strokeWidth={2.25} />
            )}
            <p className="mt-2 text-[18px] font-semibold text-foreground">
              {duel.forfeitBy ? `${winner.name} venceu por WO` : iWon ? "Você venceu!" : `${winner.name} venceu`}
            </p>
            {duel.forfeitBy && (
              <p className="mt-1 text-[12px] text-muted-foreground">
                {profileMeta(duel.forfeitBy).name} não jogou a tempo{penalty ? " · −1 no placar" : ""}
              </p>
            )}
          </>
        ) : duel.forfeitBy ? (
          <>
            <ShieldAlert className="mx-auto h-6 w-6 text-amber-300" strokeWidth={2.25} />
            <p className="mt-2 text-[15px] font-semibold text-foreground">Duelo expirado</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {duel.phase === "awaiting_deck"
                ? `${profileMeta(duel.forfeitBy).name} não escolheu o deck a tempo`
                : `${profileMeta(duel.forfeitBy).name} criou e não terminou`}
              {penalty ? " · −1 no placar" : ""}
            </p>
          </>
        ) : results.length < 2 ? (
          <p className="text-[15px] font-semibold text-foreground">Duelo encerrado</p>
        ) : (
          <p className="text-[15px] font-semibold text-foreground">Empate técnico</p>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {[duel.createdBy, duel.opponent]
          .map((id) => profileMeta(id))
          .map((p) => (
            <PlayerStatus
              key={p.id}
              profile={p}
              result={results.find((x) => x.profileId === p.id)}
              isMe={p.id === meId}
              v2={duel.format >= 2}
              emote={emotes[p.id]}
            />
          ))}
      </div>
    </>
  );
}

/** Carta por carta, lado a lado: quem acertou o quê e em quanto tempo. */
function DuelBreakdown({ duel, meId, results }: { duel: Duel; meId: ProfileId; results: DuelResult[] }) {
  const [open, setOpen] = useState(true);
  const left = results.find((r) => r.profileId === meId) ?? results[0];
  const right = results.find((r) => r.profileId !== left.profileId);
  const limit = duel.secondsPerCard * 1000;
  const L = profileMeta(left.profileId);
  const R = right ? profileMeta(right.profileId) : null;

  const rowsFor = (r: DuelResult | undefined) => {
    let combo = 0;
    return duel.cardsSnapshot.map((c, i) => {
      const a = r?.answers[i];
      const hit = !!a && a.choice === c.back;
      combo = hit ? combo + 1 : 0;
      return { a, hit, pts: a ? duelAnswerPoints(hit, a.ms, limit, combo) : 0 };
    });
  };
  const lRows = rowsFor(left);
  const rRows = rowsFor(right);

  return (
    <div className="mt-4">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between px-1 text-left">
        <span className="text-[13px] font-semibold">Carta por carta</span>
        <span className="text-[11px] text-muted-foreground">{open ? "Esconder" : "Mostrar"}</span>
      </button>
      {open && (
        <div className="mt-2 overflow-hidden rounded-2xl border border-white/[0.06]">
          <div className="grid grid-cols-[minmax(0,1fr)_76px_76px] items-center gap-2 border-b border-white/[0.06] bg-white/[0.03] px-3 py-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <span>Carta</span>
            <span className="flex items-center justify-center gap-1">
              <ProfileAvatar profileId={L.id} initial={L.initial} gradient={L.gradient} size={16} />
              {left.profileId === meId ? "Você" : L.name}
            </span>
            <span className="flex items-center justify-center gap-1 truncate">
              {R && <ProfileAvatar profileId={R.id} initial={R.initial} gradient={R.gradient} size={16} />}
              {R?.name ?? "—"}
            </span>
          </div>
          <ul>
            {duel.cardsSnapshot.map((c, i) => {
              const l = lRows[i];
              const r = rRows[i];
              const owner = c.owner ? profileMeta(c.owner) : null;
              return (
                <li key={`${c.id}-${i}`} className="grid grid-cols-[minmax(0,1fr)_76px_76px] items-center gap-2 border-b border-white/[0.04] px-3 py-2 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-foreground">{c.front}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {c.back}
                      {owner && <span className="opacity-70"> · deck de {owner.name}</span>}
                    </p>
                  </div>
                  <Cell row={l} limit={limit} />
                  <Cell row={r} limit={limit} />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function Cell({ row, limit }: { row: { a?: DuelAnswer; hit: boolean; pts: number }; limit: number }) {
  if (!row.a) return <span className="text-center text-[11px] text-muted-foreground">—</span>;
  const timeout = row.a.choice === null;
  return (
    <div className="flex flex-col items-center leading-tight">
      <span
        className={`grid h-5 w-5 place-items-center rounded-full ${
          row.hit ? "bg-emerald-500/20 text-emerald-300" : "bg-destructive/15 text-destructive"
        }`}
      >
        {row.hit ? <Check className="h-3 w-3" strokeWidth={3} /> : timeout ? <Clock className="h-3 w-3" /> : <X className="h-3 w-3" strokeWidth={3} />}
      </span>
      <span className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
        {timeout ? "tempo" : `${(Math.min(row.a.ms, limit) / 1000).toFixed(1)}s`}
        {row.hit ? ` · ${row.pts}` : ""}
      </span>
    </div>
  );
}

// ============================================================
// Partida v2: múltipla escolha, 10s por carta, combo
// ============================================================

type Feedback = { choice: string | null; hit: boolean; pts: number; combo: number; pct: number };

function DuelPlayV2({ duel, meId, onDone }: { duel: Duel; meId: ProfileId; onDone: () => void }) {
  const limit = duel.secondsPerCard * 1000;
  const total = duel.cardsSnapshot.length;
  const [row, setRow] = useState<DuelResult | null>(null);
  const [answers, setAnswers] = useState<DuelAnswer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [now, setNow] = useState(Date.now());
  const cardStart = useRef<number>(0);
  const locked = useRef(false);
  const rowRef = useRef<DuelResult | null>(null);
  const oppId = duel.createdBy === meId ? duel.opponent : duel.createdBy;
  const emotes = useDuelEmotes(duel.id, meId, oppId);

  const idx = answers.length;
  const finished = (row?.finished ?? false) || idx >= total;
  const card = duel.cardsSnapshot[idx];

  // Começa ou retoma a rodada.
  useEffect(() => {
    let alive = true;
    void startDuelRun(duel, meId).then((r) => {
      if (!alive) return;
      if (!r) {
        setError(
          lastDuelRunError
            ? `Não foi possível começar a rodada: ${lastDuelRunError}`
            : "Não foi possível começar a rodada. Confira a conexão e tente de novo.",
        );
        return;
      }
      rowRef.current = r;
      setRow(r);
      setAnswers(r.answers);
    });
    return () => {
      alive = false;
    };
  }, [duel, meId]);

  // Abre a carta atual: marca no banco e liga o cronômetro.
  useEffect(() => {
    if (!row || finished || feedback) return;
    cardStart.current = Date.now();
    setNow(cardStart.current);
    locked.current = false;
    void markDuelCardOpen(row, idx);
  }, [row, idx, finished, feedback]);

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [finished]);

  const combo = useMemo(() => {
    let c = 0;
    for (let i = 0; i < answers.length; i++) {
      c = answers[i].choice === duel.cardsSnapshot[i]?.back ? c + 1 : 0;
    }
    return c;
  }, [answers, duel.cardsSnapshot]);

  const livePoints = useMemo(() => {
    let c = 0;
    let sum = 0;
    answers.forEach((a, i) => {
      const hit = a.choice === duel.cardsSnapshot[i]?.back;
      c = hit ? c + 1 : 0;
      sum += duelAnswerPoints(hit, a.ms, limit, c);
    });
    return sum;
  }, [answers, duel.cardsSnapshot, limit]);

  async function answer(choice: string | null) {
    if (locked.current || !card || !rowRef.current) return;
    locked.current = true;
    const ms = Math.min(Date.now() - cardStart.current, limit);
    const hit = choice !== null && choice === card.back;
    const nextCombo = hit ? combo + 1 : 0;
    setFeedback({ choice, hit, pts: duelAnswerPoints(hit, ms, limit, nextCombo), combo: nextCombo, pct: 1 - ms / limit });
    const next = [...answers, { choice, ms }];
    const saved = await saveDuelAnswers(duel, rowRef.current, next);
    if (!saved) {
      setError("Não deu para salvar a resposta. Volte e toque em continuar.");
      return;
    }
    rowRef.current = saved;
    setTimeout(() => {
      setFeedback(null);
      setAnswers(next);
      setRow(saved);
    }, 900);
  }

  // Tempo esgotado.
  const left = cardStart.current ? Math.max(0, limit - (now - cardStart.current)) : limit;
  useEffect(() => {
    if (!row || finished || feedback || locked.current || !cardStart.current) return;
    if (Date.now() - cardStart.current >= limit) void answer(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, row, finished, feedback]);

  if (error) {
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-md place-items-center px-4 text-center">
        <div>
          <AlertCircle className="mx-auto h-8 w-8 text-destructive" />
          <p className="mt-3 text-[15px] font-medium">{error}</p>
          <button onClick={onDone} className="mt-4 rounded-2xl border border-white/10 px-4 py-2 text-sm">Voltar</button>
        </div>
      </main>
    );
  }

  if (!row) {
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-md place-items-center px-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (finished && !feedback) {
    const final = row;
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-md place-items-center px-4 text-center">
        <div className="w-full">
          <Trophy className="mx-auto h-10 w-10 text-amber-300" strokeWidth={2} />
          <p className="mt-3 text-[22px] font-semibold text-foreground">Rodada enviada</p>
          <p className="mt-1 text-[40px] font-bold tabular-nums leading-none text-primary">{final.score}</p>
          <p className="text-[12px] uppercase tracking-[0.14em] text-muted-foreground">pontos</p>
          <div className="mx-auto mt-5 grid max-w-xs grid-cols-3 gap-2">
            <Stat label="Acertos" value={`${final.correct}/${final.total}`} />
            <Stat label="Tempo" value={`${(final.timeMs / 1000).toFixed(1)}s`} />
            <Stat label="Combo" value={final.bestCombo >= 1 ? `🔥${final.bestCombo}` : "—"} />
          </div>
          <button
            onClick={onDone}
            className="mt-6 w-full max-w-xs rounded-2xl bg-primary py-3 text-[15px] font-semibold text-primary-foreground"
          >
            Ver duelo
          </button>
          <DuelEmoteBar state={emotes} oppId={oppId} className="mx-auto mt-3 max-w-xs" />
        </div>
      </main>
    );
  }

  const pct = feedback ? feedback.pct : left / limit;
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <div className="mb-3 flex items-center justify-between text-[12px] text-muted-foreground">
        <span className="tabular-nums">
          Carta {Math.min(idx + 1, total)}/{total}
        </span>
        <span className="inline-flex items-center gap-3 tabular-nums">
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
              <Flame className="h-3.5 w-3.5" /> {combo}
            </span>
          )}
          <span className="font-semibold text-foreground">{livePoints} pts</span>
        </span>
      </div>

      {/* progresso das cartas */}
      <div className="mb-3 flex gap-1">
        {duel.cardsSnapshot.map((c, i) => {
          const a = answers[i];
          const tone = !a
            ? i === idx
              ? "bg-white/40"
              : "bg-white/10"
            : a.choice === c.back
              ? "bg-emerald-400"
              : "bg-destructive/80";
          return <span key={i} className={`h-1.5 flex-1 rounded-full ${tone}`} />;
        })}
      </div>

      {/* cronômetro */}
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full transition-[width] duration-100 ease-linear ${
            pct > 0.5 ? "bg-primary" : pct > 0.25 ? "bg-amber-400" : "bg-destructive"
          }`}
          style={{ width: `${pct * 100}%` }}
        />
      </div>

      <div className="relative grid min-h-[170px] place-items-center rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 text-center">
        {card?.owner && (
          <span className="absolute left-3 top-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            deck de {profileMeta(card.owner).name}
          </span>
        )}
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 text-[11px] tabular-nums text-muted-foreground">
          <Clock className="h-3 w-3" /> {feedback ? "—" : `${Math.ceil(left / 1000)}s`}
        </span>
        <p className="text-[24px] font-semibold leading-snug text-foreground">{card?.front}</p>
        {feedback && (
          <div className="pointer-events-none absolute inset-x-0 -bottom-3 flex justify-center">
            <span
              className={`rounded-full px-3 py-1 text-[12px] font-bold shadow-lg animate-in zoom-in-75 fade-in duration-200 ${
                feedback.hit ? "bg-emerald-500 text-white" : "bg-destructive text-white"
              }`}
            >
              {feedback.hit
                ? `+${feedback.pts}${feedback.combo >= 3 ? ` · combo ${feedback.combo} 🔥` : ""}`
                : feedback.choice === null
                  ? "Tempo esgotado"
                  : "Errou"}
            </span>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-2">
        {(card?.options ?? []).map((opt) => {
          const isRight = opt === card.back;
          const isPicked = feedback?.choice === opt;
          const tone = !feedback
            ? "border-white/[0.08] bg-white/[0.03] hover:border-primary/40 hover:bg-primary/[0.06]"
            : isRight
              ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-100"
              : isPicked
                ? "border-destructive/60 bg-destructive/15 text-destructive"
                : "border-white/[0.05] bg-white/[0.02] opacity-50";
          return (
            <button
              key={opt}
              disabled={!!feedback}
              onClick={() => void answer(opt)}
              className={`flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-[15px] font-medium transition active:scale-[0.99] ${tone}`}
            >
              <span>{opt}</span>
              {feedback && isRight && <Check className="h-4 w-4 shrink-0" strokeWidth={3} />}
              {feedback && isPicked && !isRight && <X className="h-4 w-4 shrink-0" strokeWidth={3} />}
            </button>
          );
        })}
      </div>
      <DuelEmoteBar state={emotes} oppId={oppId} className="mt-3" />
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-2 py-2.5">
      <p className="text-[15px] font-semibold tabular-nums">{value}</p>
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    </div>
  );
}

function DeadlinePill({ duel }: { duel: Duel }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  const dl = duelDeadline(duel);
  if (!dl) return null;

  if (dl.expired) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2 text-[12.5px] text-amber-200">
        <TimerReset className="h-3.5 w-3.5" />
        Prazo esgotado — resolvendo por WO…
      </div>
    );
  }

  const totalMin = Math.floor(dl.msLeft / 60_000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  const label = hours >= 1 ? `${hours}h ${mins}min` : `${mins}min`;
  const urgent = dl.msLeft <= 6 * 3600_000;

  return (
    <div
      className={`mt-3 flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-[12.5px] ${
        urgent
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-white/[0.08] bg-white/[0.03] text-muted-foreground"
      }`}
    >
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3.5 w-3.5" />
        Termina em <span className="tabular-nums font-semibold">{label}</span>
      </span>
      <span className="text-[10.5px] uppercase tracking-[0.14em] opacity-80">
        Prazo · {DUEL_WINDOW_HOURS}h
      </span>
    </div>
  );
}

// ============================================================
// Partida antiga (duelos criados antes do v2)
// ============================================================

function DuelPlay({
  duel,
  meId,
  onDone,
}: {
  duel: Duel;
  meId: ProfileId;
  onDone: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const startedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setElapsed(Date.now() - startedAt.current), 200);
    return () => clearInterval(t);
  }, []);

  const total = duel.cardsSnapshot.length;
  const card = duel.cardsSnapshot[idx];

  async function answer(hit: boolean) {
    const nextCorrect = correct + (hit ? 1 : 0);
    setCorrect(nextCorrect);
    if (idx + 1 >= total) {
      const timeMs = Date.now() - startedAt.current;
      setFinished(true);
      await submitDuelResult(duel, meId, {
        correct: nextCorrect,
        total,
        timeMs,
      });
      setTimeout(onDone, 1600);
    } else {
      setFlipped(false);
      setIdx((i) => i + 1);
    }
  }

  if (finished) {
    return (
      <main className="mx-auto grid min-h-[70vh] max-w-md place-items-center px-4 text-center">
        <div>
          <Trophy className="mx-auto h-10 w-10 text-amber-300" strokeWidth={2} />
          <p className="mt-3 text-[22px] font-semibold text-foreground">Rodada enviada</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {correct}/{total} · {Math.round(elapsed / 1000)}s
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <div className="mb-4 flex items-center justify-between text-[12px] text-muted-foreground">
        <span className="tabular-nums">
          {idx + 1}/{total}
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Clock className="h-3.5 w-3.5" />
          {Math.round(elapsed / 1000)}s
        </span>
      </div>

      <div
        onClick={() => setFlipped((f) => !f)}
        className="grid min-h-[260px] cursor-pointer place-items-center rounded-3xl border border-white/[0.08] bg-white/[0.03] p-6 text-center transition active:scale-[0.995]"
      >
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {flipped ? "Verso" : "Frente"}
          </p>
          <p className="mt-3 text-[22px] font-semibold text-foreground">
            {flipped ? card.back : card.front}
          </p>
          {!flipped && (
            <p className="mt-4 text-[12px] text-muted-foreground">Toque para virar</p>
          )}
        </div>
      </div>

      {flipped && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            onClick={() => answer(false)}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-destructive/30 bg-destructive/10 py-3 text-[14px] font-semibold text-destructive hover:bg-destructive/15 active:scale-[0.99]"
          >
            <X className="h-4 w-4" strokeWidth={2.5} /> Errei
          </button>
          <button
            onClick={() => answer(true)}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-primary py-3 text-[14px] font-semibold text-primary-foreground hover:opacity-90 active:scale-[0.99]"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} /> Acertei
          </button>
        </div>
      )}
    </main>
  );
}
