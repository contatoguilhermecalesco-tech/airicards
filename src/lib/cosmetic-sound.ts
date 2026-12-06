// Rádio — cosmético de som (slot `sound`), criado no Admin.
//
// Os sons são sintetizados ao vivo com WebAudio (nenhum arquivo de áudio):
// cada "estação" é uma receita de timbre + melodias curtas para os momentos
// da revisão (acerto, erro, sequência, inimigo derrotado, fim da sessão).
import { getDynamicCosmetic } from "@/lib/cosmetic-registry";

export type SoundPreset = "synthwave" | "arcade" | "chime" | "lofi" | "mythic";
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
  { id: "mythic", label: "Lâmina Carmesim", hint: "Guzheng, lâminas, taiko e gongo" },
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
  // Lâmina Carmesim usa o motor próprio (playMythic); isto é só o fallback.
  mythic: { wave: "triangle", attack: 0.003, release: 0.5, gain: 0.18 },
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
  mythic: {
    hit: [[12, 0, 0.2], [17, 0.07, 0.3]],
    miss: [[-7, 0, 0.4]],
    defeat: [[0, 0.15, 0.4], [5, 0.15, 0.4]],
    finish: [[5, 0.25, 0.4], [9, 0.34, 0.4], [12, 0.43, 0.4], [17, 0.52, 0.8]],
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
  if (preset === "mythic") {
    playMythic(ac, event, level, volume, pitch);
    return;
  }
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

/* ------------------------- Lâmina Carmesim ------------------------- */
// Estação "mítica" do bundle Criadora Mítica: escala pentatônica de Ré
// (Ré, Mi, Fá#, Lá, Si) dedilhada como um guzheng, com o "shiiing" de uma
// lâmina, tambor taiko e gongo. Tudo sintetizado, sem arquivos.

/** Pentatônica de Ré em semitons a partir de Lá 440. */
const PENTA = [-7, -5, -3, 0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24];

function noiseBuffer(ac: AudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function playMythic(
  ac: AudioContext,
  event: SoundEvent,
  level: number,
  volume: number,
  pitch: number,
) {
  const now = ac.currentTime + 0.01;
  const ratio = Math.pow(2, pitch / 12);
  const master = ac.createGain();
  master.gain.value = volume;
  master.connect(ac.destination);
  // Eco curto e "de madeira" (sala de templo), não o eco longo de sintetizador.
  const delay = ac.createDelay(1);
  delay.delayTime.value = 0.11;
  const fb = ac.createGain();
  fb.gain.value = 0.22;
  const wet = ac.createGain();
  wet.gain.value = event === "miss" ? 0.06 : 0.24;
  const tone = ac.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 3200;
  master.connect(delay);
  delay.connect(tone).connect(fb).connect(delay);
  tone.connect(wet).connect(ac.destination);
  const nodes: AudioNode[] = [master, delay, fb, wet, tone];
  let end = now;

  /** Corda dedilhada de guzheng: ataque seco, decaimento rápido, leve curva. */
  const pluck = (semi: number, at: number, dur: number, vel = 1, bend = -0.25) => {
    const start = now + at;
    const stop = start + dur + 0.6;
    end = Math.max(end, stop);
    const f = freq(semi + pitch);
    const out = ac.createGain();
    out.gain.value = vel;
    out.connect(master);
    // Corpo: triângulo + oitava em seno + quinta suave.
    const partials: [OscillatorType, number, number][] = [
      ["triangle", 1, 0.17],
      ["sine", 2, 0.07],
      ["sine", 3, 0.025],
    ];
    for (const [wave, mult, peak] of partials) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(f * mult, start);
      // A corda "afunda" um pouco no fim, como a mão pressionando o guzheng.
      osc.frequency.setValueAtTime(f * mult, start + dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(
        f * mult * Math.pow(2, bend / 12),
        start + dur + 0.3,
      );
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + 0.004);
      g.gain.exponentialRampToValueAtTime(peak * 0.35, start + dur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, stop);
      osc.connect(g).connect(out);
      osc.start(start);
      osc.stop(stop + 0.02);
    }
    // Atrito da unha na corda.
    const n = ac.createBufferSource();
    n.buffer = noiseBuffer(ac, 0.04);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = Math.min(9000, f * 4);
    bp.Q.value = 1.2;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.09, start);
    ng.gain.exponentialRampToValueAtTime(0.0001, start + 0.035);
    n.connect(bp).connect(ng).connect(out);
    n.start(start);
  };

  /** "Shiiing": lâmina saindo da bainha (desce = golpe). */
  const blade = (at: number, vel = 1, down = false) => {
    const start = now + at;
    const len = 0.55;
    end = Math.max(end, start + len);
    const out = ac.createGain();
    out.gain.value = vel;
    out.connect(master);
    const n = ac.createBufferSource();
    n.buffer = noiseBuffer(ac, 0.3);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 6;
    const [f0, f1] = down ? [9000, 3500] : [4500, 9500];
    bp.frequency.setValueAtTime(f0, start);
    bp.frequency.exponentialRampToValueAtTime(f1, start + 0.22);
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, start);
    ng.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    n.connect(bp).connect(ng).connect(out);
    n.start(start);
    // Ressonância metálica (parciais inarmônicas).
    for (const [hz, peak] of [
      [3520, 0.03],
      [5274, 0.02],
      [7458, 0.012],
    ] as const) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.value = hz * ratio;
      g.gain.setValueAtTime(0.0001, start + 0.03);
      g.gain.exponentialRampToValueAtTime(peak, start + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, start + len);
      osc.connect(g).connect(out);
      osc.start(start + 0.03);
      osc.stop(start + len + 0.02);
    }
  };

  /** Tambor taiko: grave com queda de afinação + estalo de pele. */
  const taiko = (at: number, vel = 1) => {
    const start = now + at;
    end = Math.max(end, start + 0.8);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(120 * ratio, start);
    osc.frequency.exponentialRampToValueAtTime(48 * ratio, start + 0.35);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.55 * vel, start + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + 0.8);
    const n = ac.createBufferSource();
    n.buffer = noiseBuffer(ac, 0.08);
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.22 * vel, start);
    ng.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
    n.connect(lp).connect(ng).connect(master);
    n.start(start);
  };

  /** Gongo suave: parciais inarmônicos com ataque macio e cauda longa. */
  const gong = (at: number, vel = 1) => {
    const start = now + at;
    const len = 2.6;
    end = Math.max(end, start + len);
    const base = 98 * ratio;
    for (const [mult, peak, decay] of [
      [1, 0.12, 1],
      [1.48, 0.07, 0.85],
      [2.09, 0.05, 0.7],
      [2.76, 0.035, 0.55],
      [3.41, 0.022, 0.45],
      [4.53, 0.012, 0.35],
    ] as const) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(base * mult * 1.004, start);
      osc.frequency.exponentialRampToValueAtTime(base * mult, start + 0.4);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak * vel, start + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, start + len * decay);
      osc.connect(g).connect(master);
      osc.start(start);
      osc.stop(start + len + 0.02);
    }
  };

  switch (event) {
    case "hit":
      pluck(12, 0, 0.16, 0.9);
      pluck(17, 0.07, 0.26, 1);
      blade(0.1, 0.35);
      break;
    case "miss":
      // Corda frouxa: nota grave que cai, seca, sem brilho.
      pluck(-7, 0, 0.3, 0.9, -2);
      break;
    case "combo": {
      const startIdx = PENTA.indexOf(5);
      const n = Math.min(PENTA.length - startIdx, 3 + Math.max(0, level - 1));
      const gap = 0.065;
      for (let i = 0; i < n; i++) {
        const last = i === n - 1;
        pluck(PENTA[startIdx + i], i * gap, last ? 0.35 : 0.12, last ? 1 : 0.8);
      }
      blade(n * gap, 0.6);
      break;
    }
    case "defeat":
      taiko(0, 1);
      blade(0.1, 0.8, true);
      pluck(0, 0.18, 0.4, 0.8);
      pluck(5, 0.2, 0.45, 0.8);
      break;
    case "finish":
      gong(0, 1);
      [5, 9, 12, 17].forEach((s, i) => pluck(s, 0.25 + i * 0.09, i === 3 ? 0.8 : 0.4, 0.85));
      break;
  }

  const tail = (end - ac.currentTime + 1.2) * 1000;
  window.setTimeout(() => {
    nodes.forEach((nd) => {
      try {
        nd.disconnect();
      } catch {
        /* já desconectado */
      }
    });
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
