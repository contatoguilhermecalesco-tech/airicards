// Rádio — cosmético de som (slot `sound`), criado no Admin.
//
// Os sons são sintetizados ao vivo com WebAudio (nenhum arquivo de áudio):
// cada "estação" é uma receita de timbre + melodias curtas para os momentos
// da revisão (acerto, erro, sequência, inimigo derrotado, fim da sessão).
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

export type SoundPreset = "synthwave" | "arcade" | "chime" | "lofi";
export type SoundEvent = "hit" | "miss" | "combo" | "defeat" | "finish";

export type SoundConfig = {
  preset: SoundPreset;
  /** 0–1 (padrão 0.7) */
  volume?: number;
  /** Tom em semitons (-12 a +12). */
  pitch?: number;
};

export const SOUND_PRESETS: { id: SoundPreset; label: string; hint: string }[] = [
  { id: "synthwave", label: "Synthwave", hint: "Sintetizador anos 80 com eco" },
  { id: "arcade", label: "Arcade", hint: "Chiptune de fliperama" },
  { id: "chime", label: "Cristal", hint: "Sinos suaves e brilhantes" },
  { id: "lofi", label: "Lo-fi", hint: "Teclas macias e quentes" },
];

export const SOUND_EVENTS: { id: SoundEvent; label: string }[] = [
  { id: "hit", label: "Acerto" },
  { id: "miss", label: "Erro" },
  { id: "combo", label: "Sequência" },
  { id: "defeat", label: "Inimigo" },
  { id: "finish", label: "Fim" },
];

let ctx: AudioContext | null = null;
function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/* ------------------------------ Timbres ------------------------------ */

type Timbre = {
  wave: OscillatorType;
  /** segunda voz levemente desafinada (coro) */
  detune?: number;
  /** filtro passa-baixa (Hz) */
  cutoff?: number;
  attack: number;
  release: number;
  /** eco (s) e retorno (0–1) */
  echo?: { time: number; feedback: number; mix: number };
  gain: number;
};

const TIMBRES: Record<SoundPreset, Timbre> = {
  synthwave: {
    wave: "sawtooth",
    detune: 9,
    cutoff: 2600,
    attack: 0.01,
    release: 0.32,
    echo: { time: 0.19, feedback: 0.38, mix: 0.4 },
    gain: 0.11,
  },
  arcade: { wave: "square", cutoff: 5200, attack: 0.002, release: 0.09, gain: 0.07 },
  chime: {
    wave: "sine",
    attack: 0.004,
    release: 0.9,
    echo: { time: 0.23, feedback: 0.25, mix: 0.25 },
    gain: 0.2,
  },
  lofi: { wave: "triangle", detune: 5, cutoff: 1500, attack: 0.012, release: 0.45, gain: 0.2 },
};

// Melodias em semitons a partir de Lá 440 Hz: [semitom, início (s), duração (s)].
type Note = [number, number, number];
const MELODIES: Record<SoundPreset, Record<Exclude<SoundEvent, "combo">, Note[]>> = {
  synthwave: {
    hit: [[3, 0, 0.12], [10, 0.09, 0.22]],
    miss: [[-2, 0, 0.16], [-7, 0.12, 0.32]],
    defeat: [[-9, 0, 0.5], [-2, 0, 0.5], [3, 0.08, 0.45], [10, 0.16, 0.6], [15, 0.24, 0.7]],
    finish: [[3, 0, 0.16], [7, 0.12, 0.16], [10, 0.24, 0.16], [15, 0.36, 0.55], [22, 0.36, 0.55]],
  },
  arcade: {
    hit: [[12, 0, 0.06], [19, 0.06, 0.1]],
    miss: [[0, 0, 0.09], [-5, 0.09, 0.09], [-10, 0.18, 0.18]],
    defeat: [[12, 0, 0.07], [16, 0.07, 0.07], [19, 0.14, 0.07], [24, 0.21, 0.07], [28, 0.28, 0.07], [31, 0.35, 0.25]],
    finish: [[12, 0, 0.1], [12, 0.12, 0.1], [12, 0.24, 0.1], [16, 0.36, 0.36], [19, 0.48, 0.5]],
  },
  chime: {
    hit: [[19, 0, 0.5], [24, 0.08, 0.7]],
    miss: [[10, 0, 0.5], [9, 0.14, 0.7]],
    defeat: [[12, 0, 0.9], [16, 0.07, 0.9], [19, 0.14, 0.9], [24, 0.21, 1.1], [28, 0.28, 1.2]],
    finish: [[19, 0, 0.6], [24, 0.12, 0.6], [28, 0.24, 0.6], [31, 0.36, 1.3]],
  },
  lofi: {
    hit: [[4, 0, 0.3], [11, 0.07, 0.4]],
    miss: [[2, 0, 0.3], [-3, 0.1, 0.5]],
    defeat: [[-8, 0, 0.8], [-1, 0.05, 0.8], [4, 0.1, 0.8], [11, 0.15, 0.9], [14, 0.2, 1]],
    finish: [[4, 0, 0.3], [7, 0.12, 0.3], [11, 0.24, 0.3], [14, 0.36, 0.9]],
  },
};

/** Sequência: arpejo que sobe mais quanto maior o nível (3, 5, 10…). */
function comboMelody(preset: SoundPreset, level: number): Note[] {
  const base = preset === "arcade" || preset === "chime" ? 12 : 3;
  const steps = [0, 4, 7, 12, 16, 19];
  const n = Math.min(steps.length, 3 + Math.max(0, level - 1));
  const gap = preset === "arcade" ? 0.055 : 0.075;
  return steps.slice(0, n).map((s, i) => [base + s, i * gap, i === n - 1 ? 0.4 : 0.14]);
}

const freq = (semi: number) => 440 * Math.pow(2, semi / 12);

/* ------------------------------- Tocar ------------------------------- */

export function playCosmeticSound(cfg: SoundConfig | undefined | null, event: SoundEvent, level = 1) {
  if (!cfg) return;
  const ac = ensureCtx();
  if (!ac) return;
  const preset: SoundPreset = TIMBRES[cfg.preset] ? cfg.preset : "synthwave";
  const t = TIMBRES[preset];
  const volume = Math.max(0, Math.min(1, cfg.volume ?? 0.7));
  if (volume <= 0) return;
  const pitch = Math.max(-12, Math.min(12, Math.round(cfg.pitch ?? 0)));
  const notes = event === "combo" ? comboMelody(preset, level) : MELODIES[preset][event];

  const now = ac.currentTime + 0.01;
  const master = ac.createGain();
  master.gain.value = volume;
  let out: AudioNode = master;
  if (t.cutoff) {
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = t.cutoff;
    lp.Q.value = 0.7;
    master.connect(lp);
    out = lp;
  }
  out.connect(ac.destination);
  const extra: AudioNode[] = [];
  if (t.echo) {
    const delay = ac.createDelay(1);
    delay.delayTime.value = t.echo.time;
    const fb = ac.createGain();
    fb.gain.value = t.echo.feedback;
    const wet = ac.createGain();
    wet.gain.value = t.echo.mix;
    out.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(ac.destination);
    extra.push(delay, fb, wet);
  }

  let end = now;
  // Erro no synthwave/arcade: um leve "glide" para baixo dá a sensação de falha.
  const glide = event === "miss" && (preset === "synthwave" || preset === "arcade");
  for (const [semi, at, dur] of notes) {
    const start = now + at;
    const stop = start + dur + t.release;
    end = Math.max(end, stop);
    const voices = t.detune ? [-t.detune, t.detune] : [0];
    for (const cents of voices) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = t.wave;
      osc.frequency.setValueAtTime(freq(semi + pitch), start);
      if (glide) osc.frequency.exponentialRampToValueAtTime(freq(semi + pitch - 1), start + dur);
      osc.detune.value = cents;
      const peak = t.gain / voices.length;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + t.attack);
      g.gain.setValueAtTime(peak, start + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, stop);
      osc.connect(g).connect(master);
      osc.start(start);
      osc.stop(stop + 0.02);
    }
  }
  // Solta os nós depois que o som (e o eco) acabam.
  const tail = (end - ac.currentTime + (t.echo ? 1.6 : 0.2)) * 1000;
  window.setTimeout(() => {
    try {
      master.disconnect();
      out.disconnect();
      extra.forEach((n) => n.disconnect());
    } catch {
      /* já desconectado */
    }
  }, tail);
}

/** Config do Rádio equipado (`sound:<key>`), se for um cosmético do Admin. */
export function soundConfigByKey(walletKey: string | null | undefined): SoundConfig | null {
  return getDynamicCosmetic(walletKey)?.config.sound ?? null;
}

/** Toca o som do Rádio equipado; não faz nada se nenhum estiver equipado. */
export function playEquippedSound(
  walletKey: string | null | undefined,
  event: SoundEvent,
  level = 1,
) {
  playCosmeticSound(soundConfigByKey(walletKey), event, level);
}
