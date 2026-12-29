// Cena do Parabel em tela cheia: preparação, conversa e resultado.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, Check, Circle, Languages, Lightbulb, Loader2, Mic, RotateCcw, Send, Square, Volume2, VolumeX, X } from "lucide-react";

import { CharacterFace, EpisodeIcon, episodeArt, tintStyle } from "@/components/parabel/parabel-look";
import { Button } from "@/components/ui/button";
import { LEVELS, MAX_TURNS, PHRASES, type ParabelEpisode, type ParabelLevel } from "@/lib/parabel-episodes";
import type { ParabelHint, ParabelReply, ParabelConversationMessage } from "@/lib/parabel.functions";
import { speak, startRecognition, sttAvailable, stopSpeaking, ttsAvailable, type STTHandle } from "@/lib/speech";

export type LiveMessage = ParabelConversationMessage & { translation?: string };
export type LiveSession = {
  id: string;
  episodeId: string;
  level: ParabelLevel;
  messages: LiveMessage[];
  objectivesDone: string[];
  done: boolean;
  hints: number;
};

type TalkInput = { episodeId: string; level: ParabelLevel; messages: ParabelConversationMessage[]; objectivesDone: string[] };
export type SceneApi = {
  talk: (input: TalkInput) => Promise<ParabelReply>;
  hint: (input: TalkInput) => Promise<ParabelHint>;
};

export const plain = (messages: LiveMessage[]): ParabelConversationMessage[] => messages.map(({ role, content }) => ({ role, content }));
const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Moldura de tela cheia. Fechar não perde a conversa: ela fica guardada para continuar. */
export function SceneFrame({ ep, title, closeLabel, locked, onClose, aside, footer, children }: {
  ep: ParabelEpisode; title: string; closeLabel: string; locked?: boolean; onClose: () => void; aside?: ReactNode; footer?: ReactNode; children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && !locked) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          style={tintStyle(ep)}
          className="home-page fixed inset-0 z-[70] flex h-dvh flex-col bg-[#111113] text-foreground outline-none"
        >
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: "radial-gradient(ellipse 80% 45% at 50% 0%, color-mix(in oklab, var(--tint) 26%, transparent), transparent 80%)" }} />
          <header className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <CharacterFace ep={ep} />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="truncate text-[15.5px] font-semibold">{title}</Dialog.Title>
              <p className="truncate text-[13px] text-white/60">{ep.character.name}, {ep.character.role.toLowerCase()}</p>
            </div>
            {aside}
            <Dialog.Close disabled={locked} aria-label={closeLabel} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/70 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-30">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </header>
          {children}
          {footer && <div className="mx-auto w-full max-w-3xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p role="alert" className="text-[13.5px] leading-snug text-rose-300">{children}</p>;
}

/* ------------------------------ preparação ------------------------------ */

export function SceneBrief({ ep, level, onLevel, onStart, onClose }: {
  ep: ParabelEpisode; level: ParabelLevel; onLevel: (l: ParabelLevel) => void; onStart: () => Promise<void>; onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const art = episodeArt(ep.id);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      await onStart();
    } catch (e) {
      setError(errorText(e, "Não foi possível começar. Tente de novo."));
      setLoading(false);
    }
  }

  return (
    <SceneFrame
      ep={ep}
      title={ep.title}
      closeLabel="Voltar aos episódios"
      onClose={onClose}
      footer={
        <>
          {error && <div className="mb-3"><ErrorNote>{error}</ErrorNote></div>}
          <Button onClick={start} disabled={loading} className="h-12 w-full rounded-xl text-[15px] font-semibold">
            {loading ? <><Loader2 className="animate-spin" /> {ep.character.name} está chegando…</> : <>Começar conversa <ArrowRight /></>}
          </Button>
        </>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 pb-6">
          {art ? (
            <img src={art} alt="" className="mx-auto h-52 w-full rounded-xl object-cover object-top" />
          ) : (
            <span className="grid place-items-center py-6" style={{ color: "var(--tint)" }}><EpisodeIcon id={ep.id} className="h-24 w-24" /></span>
          )}
          <p className="mx-auto max-w-[56ch] text-center text-[15px] leading-relaxed text-white/85">{ep.context}</p>

          <h2 className="mt-8 text-[15px] font-semibold">Seus objetivos</h2>
          <ul className="mt-3 space-y-2.5">
            {ep.objectives.map((x) => (
              <li key={x.id} className="flex items-center gap-2.5 text-[14.5px] text-white/85"><Circle aria-hidden className="h-4 w-4 shrink-0" style={{ color: "var(--tint)" }} /> {x.label}</li>
            ))}
          </ul>

          <h2 className="mt-8 text-[15px] font-semibold">Nível</h2>
          <LevelPicker value={level} onChange={onLevel} />
          <p className="mt-1.5 text-[13px] text-white/60">{LEVELS.find((l) => l.id === level)?.challenge}</p>

          <h2 className="mt-8 text-[15px] font-semibold">Expressões que podem ajudar</h2>
          <dl className="mt-3 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
            {PHRASES[ep.category].map((p) => (
              <div key={p.en}>
                <dt lang="en" className="text-[14.5px] font-medium">{p.en}</dt>
                <dd className="text-[13px] text-white/60">{p.pt}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </SceneFrame>
  );
}

export function LevelPicker({ value, onChange }: { value: ParabelLevel; onChange: (l: ParabelLevel) => void }) {
  return (
    <div role="group" aria-label="Nível" className="flex gap-6">
      {LEVELS.map((l) => (
        <button key={l.id} type="button" aria-pressed={l.id === value} onClick={() => onChange(l.id)} className={`min-h-11 border-b-2 text-[14px] font-semibold outline-none transition focus-visible:text-primary ${l.id === value ? "border-current text-white" : "border-transparent text-white/50 hover:text-white"}`}>
          {l.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------- conversa ------------------------------- */

const AUTOPLAY_KEY = "airi.parabel.autoplay";
function readAutoplay() {
  try { return localStorage.getItem(AUTOPLAY_KEY) === "1"; } catch { return false; }
}

export function SceneTalk({ ep, live, api, onUpdate, onFinish, onRestart, onClose }: {
  ep: ParabelEpisode;
  live: LiveSession;
  api: SceneApi;
  onUpdate: (fn: (cur: LiveSession) => LiveSession) => void;
  onFinish: () => Promise<void>;
  onRestart: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [hint, setHint] = useState<ParabelHint | null>(null);
  const [busy, setBusy] = useState<"hint" | "finish" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [autoplay, setAutoplay] = useState(readAutoplay);
  const rec = useRef<STTHandle | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const alive = useRef(true);

  const turns = live.messages.filter((m) => m.role === "user").length;
  const full = turns >= MAX_TURNS;
  const canTalk = ttsAvailable();
  const say = (t: string) => speak(t, { rate: live.level === "beginner" ? 0.85 : 0.95 });

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; rec.current?.abort(); stopSpeaking(); };
  }, []);
  // A última fala fica sempre à vista.
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [live.messages.length, sending, hint, live.done]);
  // Primeira fala da personagem, para quem deixou a voz ligada.
  useEffect(() => {
    if (readAutoplay() && live.messages.length === 1) say(live.messages[0].content);
  }, [live.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggleAutoplay() {
    const next = !autoplay;
    setAutoplay(next);
    try { localStorage.setItem(AUTOPLAY_KEY, next ? "1" : "0"); } catch { /* só nesta conversa */ }
    const last = [...live.messages].reverse().find((m) => m.role === "assistant");
    if (next && last) say(last.content);
    else stopSpeaking();
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const content = draft.trim();
    if (content.length < 2 || sending || busy || full) return;
    rec.current?.abort();
    const base = live.messages.length;
    const messages: LiveMessage[] = [...live.messages, { role: "user", content }];
    setDraft(""); setHint(null); setError(null); setSending(content);
    try {
      const r = await api.talk({ episodeId: ep.id, level: live.level, messages: plain(messages), objectivesDone: live.objectivesDone });
      onUpdate((cur) =>
        cur.messages.length !== base
          ? cur
          : { ...cur, messages: [...messages, { role: "assistant", content: r.reply, translation: r.translation }], objectivesDone: r.objectivesDone, done: cur.done || r.done },
      );
      if (alive.current && readAutoplay()) say(r.reply);
    } catch (err) {
      setDraft(content);
      setError(errorText(err, "A mensagem não foi. Tente de novo."));
    } finally {
      setSending(null);
    }
  }

  async function askHint() {
    setBusy("hint"); setError(null);
    try {
      setHint(await api.hint({ episodeId: ep.id, level: live.level, messages: plain(live.messages), objectivesDone: live.objectivesDone }));
      onUpdate((cur) => ({ ...cur, hints: cur.hints + 1 }));
    } catch (err) {
      setError(errorText(err, "Não consegui pensar em uma dica agora."));
    } finally { setBusy(null); }
  }

  async function finish() {
    rec.current?.abort(); stopSpeaking();
    setBusy("finish"); setError(null);
    try {
      await onFinish();
    } catch (err) {
      setError(errorText(err, "Não foi possível avaliar. Tente de novo."));
      setBusy(null);
    }
  }

  function toggleMic() {
    if (listening) { rec.current?.stop(); return; }
    if (!sttAvailable()) { setError("Este navegador não reconhece voz. Use o Chrome, ou o Safari no iPhone."); return; }
    stopSpeaking();
    setError(null); setInterim(""); setListening(true);
    rec.current = startRecognition({
      onInterim: setInterim,
      onFinal: (t) => setDraft((d) => (d.trim() ? `${d.trim()} ${t}` : t).slice(0, 1200)),
      onError: (code) => {
        if (code === "aborted") return;
        setError(code === "not-allowed" ? "O microfone está bloqueado. Libere nas permissões do navegador." : code === "no-speech" ? "Não ouvi nada. Toque no microfone e fale de novo." : "O microfone falhou. Tente de novo ou escreva.");
      },
      onEnd: () => { setListening(false); setInterim(""); rec.current = null; },
    });
    if (!rec.current) setListening(false);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    // No computador, Enter envia. No celular, o Enter do teclado quebra a linha.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) void send(e);
  }

  const ready = live.done || full || live.objectivesDone.length === ep.objectives.length;

  return (
    <SceneFrame
      ep={ep}
      title={ep.title}
      closeLabel="Sair e continuar depois"
      locked={busy === "finish"}
      onClose={onClose}
      aside={
        canTalk && (
          <button type="button" onClick={toggleAutoplay} aria-pressed={autoplay} aria-label="Ouvir as falas automaticamente" title="Ouvir as falas automaticamente" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full outline-none transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary ${autoplay ? "text-white" : "text-white/45"}`}>
            {autoplay ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
        )
      }
      footer={
        <div className="space-y-2.5">
          {hint && (
            <div className="border-l-2 border-amber-300 pl-3 text-[14px] leading-snug" aria-live="polite">
              <p className="text-white/85">{hint.tip}</p>
              {hint.starter && <button type="button" lang="en" onClick={() => { setDraft(hint.starter.replace(/(\.{3}|…)\s*$/, " ")); setHint(null); }} className="mt-1 min-h-9 text-left font-semibold text-amber-200 underline decoration-amber-200/40 underline-offset-4">{hint.starter}</button>}
            </div>
          )}
          {error && <ErrorNote>{error}</ErrorNote>}
          {!full && (
            <form onSubmit={send} className="flex items-end gap-2 rounded-2xl bg-[#1e1e22] p-2 ring-1 ring-white/10 transition focus-within:ring-white/30">
              <button type="button" onClick={toggleMic} disabled={Boolean(sending || busy)} aria-pressed={listening} aria-label={listening ? "Parar de ouvir" : "Responder falando"} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl outline-none transition focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 ${listening ? "bg-rose-400 text-rose-950" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>
                {listening ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
              </button>
              <label htmlFor="parabel-message" className="sr-only">Sua resposta em inglês</label>
              <textarea
                id="parabel-message"
                lang="en"
                rows={1}
                maxLength={1200}
                value={listening && interim ? `${draft} ${interim}`.trim() : draft}
                readOnly={listening}
                disabled={Boolean(busy === "finish")}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKey}
                placeholder={listening ? "Ouvindo…" : "Responda em inglês"}
                className="max-h-36 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-[16px] leading-6 outline-none [field-sizing:content] placeholder:text-white/45"
              />
              <button type="submit" disabled={draft.trim().length < 2 || Boolean(sending || busy)} aria-label="Enviar resposta" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-35">
                <Send className="h-[18px] w-[18px]" />
              </button>
            </form>
          )}
          <div className="flex items-center justify-between gap-3">
            {!full ? (
              <button type="button" onClick={askHint} disabled={Boolean(sending || busy)} className="inline-flex min-h-11 items-center gap-1.5 text-[13.5px] font-semibold text-white/75 transition hover:text-white disabled:opacity-40">
                {busy === "hint" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lightbulb className="h-4 w-4 text-amber-300" />} Me dá uma dica
              </button>
            ) : <span className="text-[13px] text-white/60">Fim da conversa</span>}
            <Button type="button" variant={ready ? "default" : "secondary"} onClick={finish} disabled={turns === 0 || Boolean(sending || busy)} className="h-11 rounded-xl px-4 text-[14px] font-semibold">
              {busy === "finish" ? <><Loader2 className="animate-spin" /> Avaliando…</> : "Encerrar e ver resultado"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="mx-auto w-full max-w-3xl px-4 pb-3">
        <ul aria-label="Objetivos" className="flex flex-wrap gap-x-4 gap-y-1.5">
          {ep.objectives.map((x) => {
            const ok = live.objectivesDone.includes(x.id);
            return (
              <li key={x.id} className={`flex items-center gap-1.5 text-[13px] ${ok ? "font-semibold text-emerald-300" : "text-white/65"}`}>
                {ok ? <Check aria-hidden className="h-4 w-4" strokeWidth={3} /> : <Circle aria-hidden className="h-3.5 w-3.5" />} {x.label}
                <span className="sr-only">{ok ? "(cumprido)" : "(falta)"}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-white/[0.07]">
        <div role="log" aria-label="Conversa" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5">
          {live.messages.map((m, i) => (m.role === "user" ? <Mine key={i}>{m.content}</Mine> : <Theirs key={i} ep={ep} message={m} onSay={canTalk ? () => say(m.content) : undefined} />))}
          {sending && <Mine dim>{sending}</Mine>}
          {sending && <p className="flex items-center gap-2 text-[13.5px] text-white/60"><Loader2 className="h-4 w-4 animate-spin" /> {ep.character.name} está respondendo…</p>}
          {ready && !sending && (
            <p className="text-center text-[13.5px] text-emerald-300">
              {full ? "Vocês chegaram ao fim da conversa. Veja como você foi." : live.done ? "Situação resolvida! Veja o resultado ou continue conversando." : "Objetivos cumpridos! Veja o resultado ou continue conversando."}
            </p>
          )}
          {turns > 0 && <div className="flex justify-center">
            <button type="button" onClick={onRestart} disabled={Boolean(sending || busy)} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] text-white/50 transition hover:text-white disabled:opacity-40"><RotateCcw className="h-3.5 w-3.5" /> Recomeçar do zero</button>
          </div>}
          <div ref={end} />
        </div>
      </div>
    </SceneFrame>
  );
}

function Mine({ children, dim }: { children: ReactNode; dim?: boolean }) {
  return <p lang="en" className={`max-w-[85%] self-end whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[15px] leading-relaxed text-primary-foreground ${dim ? "opacity-60" : ""}`}>{children}</p>;
}

function Theirs({ ep, message, onSay }: { ep: ParabelEpisode; message: LiveMessage; onSay?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex max-w-[92%] items-start gap-2.5 self-start">
      <CharacterFace ep={ep} className="mt-0.5 h-8 w-8 text-[13px]" />
      <div className="min-w-0">
        <div className="rounded-2xl rounded-tl-md bg-[#26262b] px-4 py-2.5">
          <p lang="en" className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-white">{message.content}</p>
          {open && message.translation && <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/65">{message.translation}</p>}
        </div>
        <div className="flex gap-4 pl-1">
          {onSay && <button type="button" onClick={onSay} className="inline-flex min-h-9 items-center gap-1.5 text-[12.5px] text-white/60 transition hover:text-white"><Volume2 className="h-4 w-4" /> Ouvir</button>}
          {message.translation && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex min-h-9 items-center gap-1.5 text-[12.5px] text-white/60 transition hover:text-white"><Languages className="h-4 w-4" /> {open ? "Esconder" : "Traduzir"}</button>}
        </div>
      </div>
    </div>
  );
}
