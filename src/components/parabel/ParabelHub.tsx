// Parabel: destaque do episódio, prateleiras, Revisão e Evolução. Controla a cena aberta.
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Circle } from "lucide-react";

import heroArt from "@/assets/parabel/hero.webp";
import { ParabelResult } from "@/components/parabel/ParabelResult";
import { LevelPicker, SceneBrief, SceneTalk, plain, type LiveSession, type SceneApi } from "@/components/parabel/ParabelScene";
import { CharacterFace, EpisodeIcon, Stars, episodeArt, tintStyle } from "@/components/parabel/parabel-look";
import { Button } from "@/components/ui/button";
import {
  EPISODES, LEVELS, MIN_TURNS_FOR_REWARD, SHELVES, bestStars, episodeById, starsFor, suggestEpisode,
  type ParabelEpisode, type ParabelLevel,
} from "@/lib/parabel-episodes";
import type { ParabelEntry } from "@/lib/parabel-store";
import type { ParabelConversationMessage, ParabelFeedback } from "@/lib/parabel.functions";

export type ParabelApi = SceneApi & {
  evaluate: (input: { episodeId: string; level: ParabelLevel; messages: ParabelConversationMessage[]; objectivesDone: string[]; retryTips?: string }) => Promise<ParabelFeedback>;
  save: (entry: Omit<ParabelEntry, "id" | "createdAt">) => ParabelEntry;
  /** Conversa concluída: conta como sessão de estudo (missões e passe). */
  reward: () => void;
};

type Scene =
  | { kind: "brief"; episodeId: string }
  | { kind: "talk" }
  | { kind: "result"; entry: ParabelEntry; fresh?: { rewarded: boolean } };

type Tab = "episodes" | "review" | "progress";
const TABS: [Tab, string][] = [["episodes", "Episódios"], ["review", "Revisão"], ["progress", "Evolução"]];

const ERROR_LABELS: Record<string, string> = {
  verb_tense: "Tempos verbais", articles: "Artigos (a / an / the)", prepositions: "Preposições",
  word_order: "Ordem das palavras", verb_pattern: "Estrutura dos verbos", vocabulary: "Vocabulário",
  politeness: "Tom e educação", spelling: "Ortografia", subject_verb: "Concordância",
};

const newId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const xpOf = (e: ParabelEntry) => e.xp ?? Math.max(20, Math.round(e.feedback.score * 0.6));

/** Conversa em andamento: sobrevive a sair da tela e a recarregar a página. */
function useLive(profileId: string | null) {
  const key = `airi.parabel.live.${profileId ?? "anon"}`;
  const [live, setLive] = useState<LiveSession | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  useEffect(() => {
    let saved: LiveSession | null = null;
    try {
      const raw = JSON.parse(sessionStorage.getItem(key) ?? "null") as LiveSession | null;
      if (raw && episodeById(raw.episodeId) && Array.isArray(raw.messages) && raw.messages.length > 0) saved = raw;
    } catch { /* começa sem conversa */ }
    setLive(saved);
    setLoadedKey(key);
  }, [key]);
  useEffect(() => {
    if (loadedKey !== key) return;
    try {
      if (live) sessionStorage.setItem(key, JSON.stringify(live));
      else sessionStorage.removeItem(key);
    } catch { /* fica só na memória */ }
  }, [live, key, loadedKey]);
  return [live, setLive] as const;
}

export function ParabelHub({ profileId, history, api }: { profileId: string | null; history: ParabelEntry[]; api: ParabelApi }) {
  const [tab, setTab] = useState<Tab>("episodes");
  const [picked, setPicked] = useState<ParabelLevel | null>(null);
  const [live, setLive] = useLive(profileId);
  const [scene, setScene] = useState<Scene | null>(null);
  const level = picked ?? history[0]?.level ?? "beginner";

  const liveEp = live ? episodeById(live.episodeId) : undefined;
  const suggested = suggestEpisode(history, level);
  const heroEp = liveEp ?? suggested;
  const art = episodeArt(heroEp.id);

  /** Tocar no episódio que está em andamento volta para a conversa. */
  function open(ep: ParabelEpisode) {
    setScene(live?.episodeId === ep.id ? { kind: "talk" } : { kind: "brief", episodeId: ep.id });
  }

  async function start(ep: ParabelEpisode) {
    const r = await api.talk({ episodeId: ep.id, level, messages: [], objectivesDone: [] });
    setLive({ id: newId(), episodeId: ep.id, level, messages: [{ role: "assistant", content: r.reply, translation: r.translation }], objectivesDone: [], done: false, hints: 0 });
    setScene((s) => (s?.kind === "brief" && s.episodeId === ep.id ? { kind: "talk" } : s));
  }

  async function finish(session: LiveSession, ep: ParabelEpisode) {
    const feedback = await api.evaluate({ episodeId: ep.id, level: session.level, messages: plain(session.messages), objectivesDone: session.objectivesDone });
    const rewarded = session.messages.filter((m) => m.role === "user").length >= MIN_TURNS_FOR_REWARD;
    const entry = api.save({
      scenarioId: ep.id,
      scenarioTitle: ep.title,
      level: session.level,
      answer: session.messages.map((m) => `${m.role === "user" ? "Você" : ep.character.name}: ${m.content}`).join("\n\n"),
      feedback,
      xp: Math.max(20, Math.round(feedback.score * 0.6) + 20),
      stars: starsFor(feedback.score, session.objectivesDone.length, ep.objectives.length),
      objectivesDone: session.objectivesDone,
      hints: session.hints,
    });
    if (rewarded) api.reward();
    setLive(null);
    setScene({ kind: "result", entry, fresh: { rewarded } });
  }

  async function retry(entry: ParabelEntry, ep: ParabelEpisode, answer: string) {
    const tips = entry.feedback.corrections.map((c) => c.explanation).join("; ") || entry.feedback.learningTip;
    const feedback = await api.evaluate({ episodeId: ep.id, level: entry.level, messages: [{ role: "user", content: answer }], objectivesDone: [], retryTips: tips.slice(0, 4000) });
    api.save({ scenarioId: ep.id, scenarioTitle: `Revisão: ${ep.title}`, level: entry.level, answer, feedback, xp: Math.max(10, Math.round(feedback.score * 0.3)), retry: true });
    return feedback;
  }

  const briefEp = scene?.kind === "brief" ? episodeById(scene.episodeId) : undefined;
  const resultEp = scene?.kind === "result" ? episodeById(scene.entry.scenarioId) : undefined;

  return (
    <main className="home-page relative isolate overflow-x-clip pb-28">
      <div className="mx-auto max-w-xl px-5 pt-3 lg:max-w-[1080px] lg:px-8 lg:pt-6">
        <Link to="/study" className="relative z-10 -ml-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#111113]/60 px-3.5 text-[14px] text-white/90 lg:-ml-1 lg:bg-transparent lg:px-0 lg:pr-3 lg:text-white/75 transition hover:text-white"><ArrowLeft className="h-4 w-4" /> Estudos</Link>

        {/* ---------------------------- Destaque ---------------------------- */}
        <section aria-labelledby="parabel-hero" className="relative isolate pb-2 pt-[210px] lg:flex lg:min-h-[330px] lg:flex-col lg:justify-center lg:pt-0" style={tintStyle(heroEp)}>
          <div aria-hidden className="pointer-events-none absolute -inset-x-5 -top-28 -z-10 h-[430px] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_50%,transparent)] sm:[mask-composite:intersect] sm:[mask-image:linear-gradient(to_bottom,#000_50%,transparent),linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)] lg:-top-32 lg:left-[30%] lg:right-0 lg:h-[500px] lg:[mask-image:linear-gradient(to_bottom,#000_60%,transparent),linear-gradient(to_right,transparent,#000_35%,#000_85%,transparent)]">
            <img src={art ?? heroArt} alt="" className="h-full w-full object-cover" style={{ objectPosition: art ? "50% 20%" : "64% 25%" }} />
          </div>
          <p className="text-[14px] font-semibold" style={{ color: "var(--tint)" }}>{liveEp ? "Conversa em andamento" : "Parabel · próximo episódio"}</p>
          <h1 id="parabel-hero" className="mt-1.5 text-[32px] font-bold leading-[1.1] text-white lg:text-[46px]">{heroEp.title}</h1>
          <p className="mt-2 max-w-[46ch] text-balance text-[14.5px] leading-relaxed text-white/75 lg:text-[15.5px]">
            {liveEp ? `${heroEp.character.name} está esperando sua resposta.` : `Converse com ${heroEp.character.name}, ${heroEp.character.role.toLowerCase()}, em inglês, por texto ou por voz.`}
          </p>
          <Button onClick={() => open(heroEp)} className="mt-5 h-12 w-full rounded-xl text-[15px] font-semibold lg:w-fit lg:min-w-[240px]">
            {liveEp ? "Continuar conversa" : "Ver episódio"} <ArrowRight />
          </Button>
        </section>

        <div role="tablist" aria-label="Parabel" className="mt-8 flex gap-6 border-b border-white/10">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" id={`parabel-tab-${id}`} aria-controls="parabel-panel" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px min-h-11 border-b-2 text-[14.5px] font-semibold outline-none transition focus-visible:text-primary ${tab === id ? "border-primary text-white" : "border-transparent text-white/55 hover:text-white"}`}>{label}</button>
          ))}
        </div>

        <div role="tabpanel" id="parabel-panel" aria-labelledby={`parabel-tab-${tab}`}>
          {tab === "episodes" && (
            <>
              <div className="mt-3"><LevelPicker value={level} onChange={setPicked} /></div>
              {SHELVES.map((s) => (
                <section key={s.id} aria-labelledby={`shelf-${s.id}`} className="mt-7">
                  <h2 id={`shelf-${s.id}`} className="text-[15px] font-semibold">{s.label}</h2>
                  <ul className="-mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
                    {EPISODES.filter((e) => e.shelf === s.id).map((e) => (
                      <li key={e.id} className="contents"><EpisodeTile ep={e} stars={bestStars(history, e.id, level)} live={live?.episodeId === e.id} onOpen={() => open(e)} /></li>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
          {tab === "review" && <Review history={history} onPractice={() => setTab("episodes")} />}
          {tab === "progress" && <Progress history={history} onOpen={(entry) => setScene({ kind: "result", entry })} />}
        </div>
      </div>

      {briefEp && <SceneBrief key={briefEp.id} ep={briefEp} level={level} onLevel={setPicked} onStart={() => start(briefEp)} onClose={() => setScene(null)} />}
      {scene?.kind === "talk" && live && liveEp && (
        <SceneTalk
          key={live.id}
          ep={liveEp}
          live={live}
          api={api}
          onUpdate={(fn) => setLive((cur) => (cur?.id === live.id ? fn(cur) : cur))}
          onFinish={() => finish(live, liveEp)}
          onRestart={() => { setLive(null); setScene({ kind: "brief", episodeId: liveEp.id }); }}
          onClose={() => setScene(null)}
        />
      )}
      {scene?.kind === "result" && resultEp && (
        <ParabelResult
          key={scene.entry.id}
          ep={resultEp}
          entry={scene.entry}
          fresh={scene.fresh}
          onRetry={scene.fresh ? (answer) => retry(scene.entry, resultEp, answer) : undefined}
          onReplay={() => open(resultEp)}
          onNext={scene.fresh ? () => open(suggested.id === resultEp.id ? EPISODES[(EPISODES.indexOf(resultEp) + 1) % EPISODES.length] : suggested) : undefined}
          onClose={() => setScene(null)}
        />
      )}
    </main>
  );
}

function EpisodeTile({ ep, stars, live, onOpen }: { ep: ParabelEpisode; stars: number; live: boolean; onOpen: () => void }) {
  const art = episodeArt(ep.id);
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ ...tintStyle(ep), background: "linear-gradient(to bottom, color-mix(in oklab, var(--tint) 44%, #121116), color-mix(in oklab, var(--tint) 10%, #121116) 75%)" }}
      className="group relative flex h-[212px] w-[156px] shrink-0 flex-col overflow-hidden rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-primary lg:h-[220px] lg:w-full"
    >
      {art ? (
        <>
          <img src={art} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top transition duration-500 motion-safe:group-hover:scale-105" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#0c0b10] via-[#0c0b10]/75 to-transparent" />
        </>
      ) : (
        <span className="absolute right-3 top-3 text-white/85 transition duration-300 motion-safe:group-hover:-translate-x-1"><EpisodeIcon id={ep.id} className="h-[84px] w-[84px]" /></span>
      )}
      <span className="relative mt-auto block p-3">
        <span className="block text-[14.5px] font-semibold leading-tight text-white">{ep.title}</span>
        <span className="mt-1 block truncate text-[12.5px] text-white/70">{ep.character.name}, {ep.character.role.toLowerCase()}</span>
        <span className="mt-2 flex h-4 items-center">{live ? <span className="text-[12.5px] font-semibold" style={{ color: "var(--tint)" }}>Em andamento</span> : <Stars value={stars} className="h-3.5 w-3.5" />}</span>
      </span>
      <span aria-hidden className="absolute inset-0 rounded-xl" style={{ boxShadow: live ? "inset 0 0 0 2px var(--tint)" : "inset 0 0 0 1px rgb(255 255 255 / 0.08)" }} />
    </button>
  );
}

/* ------------------------------- Revisão -------------------------------- */

function Review({ history, onPractice }: { history: ParabelEntry[]; onPractice: () => void }) {
  const stats = useMemo(() => {
    const counts = new Map<string, number>();
    history.forEach((e) => (e.feedback.errorTags ?? []).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [history]);
  const recent = history.flatMap((e) => e.feedback.corrections).slice(0, 6);

  if (stats.length === 0 && recent.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-[16px] font-semibold">Seu diagnóstico começa na primeira conversa</p>
        <p className="mx-auto mt-1.5 max-w-[44ch] text-[14px] text-white/65">Aqui aparecem os erros que mais se repetem nas suas falas, para você saber o que revisar.</p>
        <Button onClick={onPractice} variant="secondary" className="mt-5 h-11 rounded-xl px-5 font-semibold">Escolher um episódio</Button>
        <LearningCycle />
      </div>
    );
  }
  const max = Math.max(1, ...stats.map((s) => s[1]));
  return (
    <div className="mt-7 grid gap-10 lg:grid-cols-2 lg:gap-14">
      {stats.length > 0 && (
        <section aria-labelledby="review-points">
          <h2 id="review-points" className="text-[15px] font-semibold">O que mais se repete</h2>
          <ul className="mt-4 space-y-4">
            {stats.map(([tag, count]) => (
              <li key={tag}>
                <div className="flex justify-between gap-3 text-[14px]"><span>{ERROR_LABELS[tag] ?? tag.replaceAll("_", " ")}</span><span className="tabular-nums text-white/60">{count} {count === 1 ? "vez" : "vezes"}</span></div>
                <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-primary" style={{ width: `${(count / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {recent.length > 0 && (
        <section aria-labelledby="review-recent">
          <h2 id="review-recent" className="text-[15px] font-semibold">Correções recentes</h2>
          <ul className="mt-4 space-y-4">
            {recent.map((c, i) => (
              <li key={i}>
                <p lang="en" className="break-words text-[13.5px] text-white/50 line-through">{c.original}</p>
                <p lang="en" className="break-words text-[15px] font-semibold text-emerald-300">{c.correction}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <LearningCycle />
    </div>
  );
}

function LearningCycle() {
  return (
    <section aria-labelledby="review-cycle" className="mt-6 text-left lg:col-span-2">
      <h2 id="review-cycle" className="text-[15px] font-semibold">Ciclo de aprendizagem</h2>
      <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {["Simular", "Entender", "Refazer", "Consolidar"].map((step, i) => (
          <li key={step} className="flex items-baseline gap-2 border-t border-white/10 pt-2.5 text-[14px] text-white/80"><span className="font-bold tabular-nums text-primary">{i + 1}</span>{step}</li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------- Evolução ------------------------------- */

function Progress({ history, onOpen }: { history: ParabelEntry[]; onOpen: (e: ParabelEntry) => void }) {
  const [all, setAll] = useState(false);
  const played = history.filter((e) => !e.retry);
  const stars = EPISODES.reduce((n, e) => n + LEVELS.reduce((m, l) => m + bestStars(history, e.id, l.id), 0), 0);
  const average = history.length ? Math.round(history.reduce((n, e) => n + e.feedback.score, 0) / history.length) : null;
  const missions = [
    { title: "Primeira conversa", detail: "Conclua seu primeiro episódio.", done: played.length >= 1 },
    { title: "Prática consistente", detail: "Conclua cinco episódios.", done: played.length >= 5 },
    { title: "Explorador de níveis", detail: "Pratique nos três níveis.", done: new Set(played.map((e) => e.level)).size === 3 },
    { title: "Comunicação confiante", detail: "Alcance 85 pontos em um episódio.", done: played.some((e) => e.feedback.score >= 85) },
  ];
  const numbers: [string, string][] = [
    ["Episódios", String(played.length)],
    ["Estrelas", `${stars} de ${EPISODES.length * LEVELS.length * 3}`],
    ["Média das notas", average === null ? "Sem nota" : String(average)],
    ["XP do Parabel", String(history.reduce((n, e) => n + xpOf(e), 0))],
  ];
  return (
    <div className="mt-7">
      <dl className="grid grid-cols-2 gap-y-6 lg:grid-cols-4">
        {numbers.map(([label, value]) => <div key={label}><dt className="text-[12.5px] text-white/60">{label}</dt><dd className="mt-0.5 text-[24px] font-bold tabular-nums">{value}</dd></div>)}
      </dl>
      <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <section aria-labelledby="progress-missions">
          <h2 id="progress-missions" className="text-[15px] font-semibold">Conquistas do Parabel</h2>
          <ul className="mt-4 space-y-4">
            {missions.map((m) => (
              <li key={m.title} className="flex gap-3">
                {m.done ? <Check aria-label="Concluída" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" strokeWidth={3} /> : <Circle aria-label="Falta" className="mt-0.5 h-5 w-5 shrink-0 text-white/35" />}
                <div><p className={`text-[14.5px] font-semibold ${m.done ? "" : "text-white/75"}`}>{m.title}</p><p className="text-[13px] text-white/60">{m.detail}</p></div>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="progress-history">
          <h2 id="progress-history" className="text-[15px] font-semibold">Suas conversas</h2>
          {history.length === 0 ? (
            <p className="mt-4 text-[14px] text-white/65">As conversas avaliadas ficam guardadas aqui.</p>
          ) : (
            <ul className="mt-2 divide-y divide-white/[0.07]">
              {(all ? history : history.slice(0, 8)).map((e) => {
                const ep = episodeById(e.scenarioId);
                return (
                  <li key={e.id}>
                    <button type="button" disabled={!ep} onClick={() => onOpen(e)} style={ep ? tintStyle(ep) : undefined} className="flex min-h-[60px] w-full items-center gap-3 rounded-lg py-2 text-left outline-none transition hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-primary">
                      {ep && <CharacterFace ep={ep} className="h-9 w-9 text-[14px]" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-semibold">{e.scenarioTitle}</span>
                        <span className="block text-[12.5px] text-white/60">{new Date(e.createdAt).toLocaleDateString("pt-BR")} · {LEVELS.find((l) => l.id === e.level)?.label} · +{xpOf(e)} XP</span>
                      </span>
                      {!e.retry && <Stars value={e.stars ?? 1} className="h-3.5 w-3.5" />}
                      <span className="w-8 text-right text-[17px] font-bold tabular-nums">{e.feedback.score}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {!all && history.length > 8 && <button type="button" onClick={() => setAll(true)} className="mt-2 min-h-11 text-[14px] font-semibold text-white/75 hover:text-white">Ver todas ({history.length})</button>}
        </section>
      </div>
    </div>
  );
}
