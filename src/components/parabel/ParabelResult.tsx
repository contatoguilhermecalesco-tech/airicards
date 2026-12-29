// Resultado do episódio: estrelas, a correção mais importante primeiro e o resto logo abaixo.
import { useState } from "react";
import { ArrowRight, Check, Circle, Loader2, RotateCcw } from "lucide-react";

import { ErrorNote, SceneFrame } from "@/components/parabel/ParabelScene";
import { Stars } from "@/components/parabel/parabel-look";
import { Button } from "@/components/ui/button";
import { MIN_TURNS_FOR_REWARD, STAR_SCORE, type ParabelEpisode } from "@/lib/parabel-episodes";
import type { ParabelEntry } from "@/lib/parabel-store";
import type { ParabelFeedback } from "@/lib/parabel.functions";

const CRITERIA: [keyof ParabelFeedback["criteria"], string][] = [
  ["grammar", "Gramática"], ["vocabulary", "Vocabulário"], ["clarity", "Clareza"],
  ["naturalness", "Naturalidade"], ["contextFit", "Contexto"], ["structure", "Estrutura"],
];

type Props = {
  ep: ParabelEpisode;
  entry: ParabelEntry;
  /** Acabou de jogar (e se valeu recompensa); vazio ao reabrir pelo histórico. */
  fresh?: { rewarded: boolean };
  onRetry?: (answer: string) => Promise<ParabelFeedback>;
  onReplay: () => void;
  onNext?: () => void;
  onClose: () => void;
};

export function ParabelResult({ ep, entry, fresh, onRetry, onReplay, onNext, onClose }: Props) {
  const { feedback } = entry;
  const [top, ...others] = feedback.corrections;
  const goals = entry.objectivesDone;

  return (
    <SceneFrame
      ep={ep}
      title={entry.scenarioTitle}
      closeLabel="Voltar aos episódios"
      onClose={onClose}
      footer={
        <div className={`grid gap-2 ${onNext ? "grid-cols-2" : ""}`}>
          <Button variant="secondary" onClick={onReplay} className="h-12 rounded-xl font-semibold"><RotateCcw /> Jogar de novo</Button>
          {onNext && <Button onClick={onNext} className="h-12 rounded-xl font-semibold">Próximo <ArrowRight /></Button>}
        </div>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 pb-8 pt-4">
          <section aria-label="Nota" className="text-center">
            {!entry.retry && <Stars value={entry.stars ?? 1} className="h-11 w-11" />}
            <p className="mt-3 text-[56px] font-bold leading-none tabular-nums">{feedback.score}<span className="ml-1.5 text-[17px] font-semibold text-white/55">de 100</span></p>
            <p className="mx-auto mt-3 max-w-[56ch] text-[15px] leading-relaxed text-white/80">{feedback.overallFeedback}</p>
            {fresh && (
              <p className={`mt-3 text-[13.5px] ${fresh.rewarded ? "font-semibold text-emerald-300" : "text-white/60"}`}>
                {fresh.rewarded ? "Valeu como sessão de estudo!" : `Fale pelo menos ${MIN_TURNS_FOR_REWARD} vezes para valer como sessão de estudo.`}
              </p>
            )}
          </section>

          {goals && (
            <ul aria-label="Como ganhar as estrelas" className="mx-auto mt-6 w-fit space-y-2">
              {ep.objectives.map((x) => <Goal key={x.id} ok={goals.includes(x.id)}>{x.label}</Goal>)}
              <Goal ok={feedback.score >= STAR_SCORE}>Nota {STAR_SCORE} ou mais</Goal>
            </ul>
          )}

          <Block title={top ? "O mais importante para corrigir" : "Nada para corrigir"}>
            {top ? <Correction item={top} big /> : <p className="text-[14.5px] text-white/75">Você se comunicou sem erros que mereçam correção.</p>}
          </Block>
          {others.length > 0 && (
            <Block title="Outros ajustes">
              <ul className="space-y-5">{others.map((c, i) => <li key={i}><Correction item={c} /></li>)}</ul>
            </Block>
          )}

          <Block title="Uma forma mais natural">
            <p lang="en" className="text-[17px] font-medium leading-relaxed">{feedback.naturalAlternative}</p>
          </Block>
          {feedback.strengths.length > 0 && <Block title="O que você fez bem"><Lines items={feedback.strengths} /></Block>}

          <Block title="Suas notas">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
              {CRITERIA.map(([k, label]) => (
                <div key={k}>
                  <div className="flex justify-between text-[13px]"><dt className="text-white/65">{label}</dt><dd className="font-semibold tabular-nums">{feedback.criteria[k]}</dd></div>
                  <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${feedback.criteria[k]}%`, background: "var(--tint)" }} /></div>
                </div>
              ))}
            </dl>
          </Block>
          {feedback.learningTip && <Block title="Dica para guardar"><p className="text-[14.5px] leading-relaxed text-white/85">{feedback.learningTip}</p></Block>}
          {feedback.nextSteps.length > 0 && <Block title="Próximos passos"><Lines items={feedback.nextSteps} /></Block>}

          <details className="mt-9">
            <summary className="min-h-11 cursor-pointer text-[14px] font-semibold text-white/75 hover:text-white">{entry.retry ? "Ver sua resposta" : "Ver a conversa"}</summary>
            <p lang="en" className="mt-2 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-white/70">{entry.answer}</p>
          </details>

          {onRetry && <Retry onRetry={onRetry} />}
        </div>
      </div>
    </SceneFrame>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-9"><h2 className="mb-3 text-[15px] font-semibold">{title}</h2>{children}</section>;
}

function Goal({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-2 text-[14px] ${ok ? "text-emerald-300" : "text-white/55"}`}>
      {ok ? <Check aria-hidden className="h-4 w-4" strokeWidth={3} /> : <Circle aria-hidden className="h-4 w-4" />} {children}
      <span className="sr-only">{ok ? "(cumprido)" : "(faltou)"}</span>
    </li>
  );
}

function Lines({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] leading-relaxed text-white/80 marker:text-white/35">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}

function Correction({ item, big }: { item: ParabelFeedback["corrections"][number]; big?: boolean }) {
  return (
    <div>
      {item.original && <p lang="en" className="break-words text-[14px] text-white/50 line-through">{item.original}</p>}
      <p lang="en" className={`mt-0.5 break-words font-semibold text-emerald-300 ${big ? "text-[19px] leading-snug" : "text-[15px]"}`}>{item.correction}</p>
      {item.explanation && <p className="mt-1.5 max-w-[65ch] text-[14px] leading-relaxed text-white/70">{item.explanation}</p>}
    </div>
  );
}

function Retry({ onRetry }: { onRetry: (answer: string) => Promise<ParabelFeedback> }) {
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ParabelFeedback | null>(null);

  async function submit() {
    setLoading(true); setError(null);
    try {
      setResult(await onRetry(draft.trim()));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Não foi possível avaliar sua nova tentativa.");
    } finally { setLoading(false); }
  }

  return (
    <Block title="Tente de novo sem olhar">
      <label htmlFor="parabel-retry" className="text-[14px] text-white/70">Reescreva uma resposta para a mesma situação usando o que acabou de aprender.</label>
      <textarea id="parabel-retry" lang="en" rows={3} maxLength={1200} value={draft} disabled={loading} onChange={(e) => { setDraft(e.target.value); setResult(null); }} placeholder="Sua resposta em inglês" className="mt-3 w-full resize-y rounded-xl bg-[#1e1e22] px-3.5 py-3 text-[16px] leading-relaxed outline-none ring-1 ring-white/10 transition placeholder:text-white/45 focus:ring-white/30" />
      {error && <div className="mt-2"><ErrorNote>{error}</ErrorNote></div>}
      <Button variant="secondary" onClick={submit} disabled={draft.trim().length < 2 || loading || Boolean(result)} className="mt-2 h-11 rounded-xl px-5 font-semibold">
        {loading ? <><Loader2 className="animate-spin" /> Avaliando…</> : "Avaliar nova resposta"}
      </Button>
      {result && (
        <div aria-live="polite" className="mt-4 border-l-2 border-emerald-300 pl-3">
          <p className="text-[15px] font-semibold text-emerald-300">Nova nota: {result.score} de 100</p>
          <p className="mt-1 text-[14px] leading-relaxed text-white/80">{result.overallFeedback}</p>
        </div>
      )}
    </Block>
  );
}
