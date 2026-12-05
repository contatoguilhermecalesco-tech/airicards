// Rádio (slot `sound`): painel para ouvir os sons de uma estação — usado no
// criador do Admin, no provador da loja e na miniatura do inventário.
import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import {
  SOUND_EVENTS,
  SOUND_PRESETS,
  playCosmeticSound,
  soundConfigByKey,
  type SoundConfig,
  type SoundEvent,
} from "@/lib/cosmetic-sound";
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

const CSS = `
@keyframes radioEq { 0%,100% { transform: scaleY(.25) } 50% { transform: scaleY(1) } }
`;

/** Barras de equalizador; pulsam mais forte por um instante ao tocar. */
function Equalizer({ color, color2, active, bars = 14 }: { color: string; color2: string; active: boolean; bars?: number }) {
  return (
    <div aria-hidden className="flex h-full items-end justify-center gap-[3px]">
      <style>{CSS}</style>
      {Array.from({ length: bars }, (_, i) => {
        const d = 0.55 + ((i * 37) % 10) / 14;
        return (
          <span
            key={i}
            className="w-[5px] origin-bottom rounded-full"
            style={{
              height: `${40 + ((i * 53) % 60)}%`,
              background: `linear-gradient(to top, ${color}, ${color2})`,
              boxShadow: `0 0 8px ${color}`,
              animation: `radioEq ${(active ? d * 0.45 : d * 1.6).toFixed(2)}s ease-in-out ${(-i * 0.13).toFixed(2)}s infinite`,
              opacity: active ? 1 : 0.55,
            }}
          />
        );
      })}
    </div>
  );
}

export function RadioPanel({
  config,
  color,
  color2 = "#94fef9",
  name,
}: {
  config: SoundConfig;
  color: string;
  color2?: string;
  name?: string;
}) {
  const [playing, setPlaying] = useState<SoundEvent | null>(null);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setPlaying(null), 900);
    return () => clearTimeout(t);
  }, [playing]);
  const station = SOUND_PRESETS.find((p) => p.id === config.preset) ?? SOUND_PRESETS[0];

  function play(ev: SoundEvent) {
    playCosmeticSound(config, ev, ev === "combo" ? 3 : 1);
    setPlaying(ev);
  }

  return (
    <div className="w-full max-w-[360px] rounded-2xl border border-white/10 bg-black/40 p-3 shadow-inner">
      <div className="flex items-center gap-2">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ background: `${color}26`, color, boxShadow: `0 0 14px ${color}55` }}
        >
          <Radio className="h-4 w-4" strokeWidth={2.4} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-bold text-white">{name || "Rádio"}</p>
          <p className="truncate font-mono text-[10px] uppercase tracking-widest" style={{ color }}>
            {station.label} · {playing ? "tocando" : "no ar"}
          </p>
        </div>
      </div>
      <div className="mt-3 h-14 rounded-xl bg-black/50 px-2 py-2">
        <Equalizer color={color} color2={color2} active={Boolean(playing)} />
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {SOUND_EVENTS.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => play(e.id)}
            className="min-h-9 rounded-lg border px-1 text-[10.5px] font-semibold text-white/85 transition active:scale-95"
            style={{
              borderColor: playing === e.id ? color : "rgba(255,255,255,0.1)",
              background: playing === e.id ? `${color}33` : "rgba(255,255,255,0.04)",
            }}
          >
            {e.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-center text-[10px] text-white/40">
        Toque para ouvir · toca sozinho durante a revisão
      </p>
    </div>
  );
}

/** Provador da loja: o Rádio de um item pela chave da carteira. */
export function RadioDemo({ walletKey }: { walletKey: string }) {
  const dyn = getDynamicCosmetic(walletKey);
  const cfg = soundConfigByKey(walletKey);
  if (!dyn || !cfg) return null;
  return (
    <div className="grid min-h-[230px] place-items-center bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.18),transparent_70%),#0d0b14] px-5 py-8">
      <RadioPanel config={cfg} color={dyn.config.accent ?? "#ff33a8"} name={dyn.name} />
    </div>
  );
}

/** Miniatura (inventário/bundle): ícone de rádio sobre um equalizador. */
export function RadioThumb({ walletKey }: { walletKey: string | null | undefined }) {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn?.config.sound) return null;
  const color = dyn.config.accent ?? "#ff33a8";
  return (
    <span aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,#2a1f4a,#0d0b14)]">
      <span className="absolute inset-x-[14%] bottom-[16%] top-[42%]">
        <Equalizer color={color} color2="#94fef9" active={false} bars={6} />
      </span>
      <span className="absolute inset-x-0 top-[10%] grid h-[32%] place-items-center" style={{ color }}>
        <Radio className="h-full w-auto" strokeWidth={2.4} />
      </span>
    </span>
  );
}
