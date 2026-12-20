// Faixa de emotes do duelo. Ocupa um espaço próprio (nunca cobre a pergunta):
// à esquerda aparece o emote do adversário; à direita, o botão que abre os seus.
import { useEffect, useState } from "react";
import { Smile, Volume2, VolumeX, X } from "lucide-react";
import { toast } from "sonner";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { emoteByKey, useMyEmotes, type DuelEmotesState } from "@/lib/duel-emotes";
import { EMOTE_COOLDOWN_MS } from "@/lib/duel-emote-rules";
import { setUserPrefs } from "@/lib/user-prefs";
import { profileMeta } from "@/lib/social-store";

export function EmoteBubble({ art, name, size = 72 }: { art: string; name: string; size?: number }) {
  return (
    <img
      src={art}
      alt={name}
      draggable={false}
      className="object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in motion-safe:duration-300"
      style={{ width: size, height: size }}
    />
  );
}

export function DuelEmoteBar({ state, oppId, className = "" }: { state: DuelEmotesState; oppId: string; className?: string }) {
  const { ready, incoming, muted, send } = state;
  const emotes = useMyEmotes();
  const opp = profileMeta(oppId);
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => {
      setWaiting(false);
      setSent(null);
    }, EMOTE_COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [waiting]);

  if (!ready) return null;

  async function pick(key: string) {
    if (waiting) return;
    setWaiting(true);
    setSent(key);
    setOpen(false);
    const problem = await send(key);
    if (problem) {
      setSent(null);
      setWaiting(false);
      toast.error("Seu emote não foi enviado", { description: problem });
    }
  }

  const theirs = incoming ? emoteByKey(incoming.key) : null;
  const mine = emoteByKey(sent);

  return (
    <div className={className}>
      <div className="flex h-20 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2" aria-live="polite">
          {theirs && (
            <>
              <ProfileAvatar profileId={opp.id} initial={opp.initial} gradient={opp.gradient} size={28} fontScale={0.42} />
              <EmoteBubble key={incoming!.id} art={theirs.art} name={`${opp.name} mandou ${theirs.name}`} />
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          {mine && <EmoteBubble art={mine.art} name={`Você mandou ${mine.name}`} size={56} />}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            disabled={waiting}
            aria-expanded={open}
            aria-label={open ? "Fechar emotes" : "Mandar emote"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/[0.1] bg-white/[0.04] text-foreground transition hover:bg-white/[0.08] active:scale-95 disabled:opacity-40"
          >
            {open ? <X className="h-5 w-5" /> : <Smile className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="flex items-center gap-1 pb-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2">
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto pb-1">
            {emotes.map((e) => (
              <button
                key={e.key}
                type="button"
                title={e.name}
                aria-label={`Mandar ${e.name}`}
                onClick={() => void pick(e.key)}
                className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl transition hover:bg-white/[0.06] active:scale-90"
              >
                <img src={e.art} alt="" draggable={false} className="h-14 w-14 object-contain" />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void setUserPrefs({ alerts: { duelEmotes: muted } })}
            aria-label={muted ? "Voltar a ver os emotes do adversário" : "Silenciar emotes do adversário"}
            title={muted ? "Emotes do adversário silenciados" : "Silenciar emotes do adversário"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:text-foreground"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>
        </div>
      )}
    </div>
  );
}

/** Provador: como o adversário vê o emote. */
export function EmoteStage({ art, name }: { art: string | null; name: string }) {
  const [n, setN] = useState(0);
  return (
    <div className="grid min-h-[260px] w-full place-items-center bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.18),transparent_70%),#0d0b14] px-5 py-6">
      <div className="w-full max-w-[300px]">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-6 text-center">
          <p className="text-[18px] font-semibold text-white">although</p>
          <p className="mt-1 text-[12px] text-white/50">Duelo em andamento</p>
        </div>
        <div className="mt-3 flex h-28 items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-[12px] text-white/70">Eu</span>
          {art ? <EmoteBubble key={n} art={art} name={name} size={104} /> : <span className="text-[12px] text-white/50">Arte em breve</span>}
        </div>
        <button
          type="button"
          onClick={() => setN((v) => v + 1)}
          className="mt-2 min-h-9 w-full rounded-lg border border-white/10 bg-white/[0.05] text-[12px] font-semibold text-white/85 transition active:scale-95"
        >
          Mandar de novo
        </button>
      </div>
    </div>
  );
}
