import { getPrefs } from "@/lib/notification-prefs";
// Som de notificação do app: arquivo public/sounds/notification.mp3 (Pixabay),
// decodificado uma vez via WebAudio. Se ainda não carregou, toca o ping sintetizado.
// Also handles a short vibration pulse on supported devices.
let ctx: AudioContext | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

const SOUND_URL = "/sounds/notification.mp3";
let soundBuffer: AudioBuffer | null = null;
let soundLoading: Promise<void> | null = null;
let soundFailed = false;

function loadSound(ac: AudioContext): Promise<void> {
  if (soundBuffer || soundLoading) return soundLoading ?? Promise.resolve();
  soundLoading = fetch(SOUND_URL)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((data) => ac.decodeAudioData(data))
    .then((buf) => {
      soundBuffer = buf;
    })
    .catch(() => {
      soundLoading = null; // tenta de novo na próxima
      soundFailed = true;
    });
  return soundLoading;
}

/** Deixa o som pronto antes da primeira notificação. */
export function preloadChime() {
  const ac = ensureCtx();
  if (ac) void loadSound(ac);
}

export function playChime() {
  const ac = ensureCtx();
  if (!ac) return;
  if (soundBuffer) {
    const src = ac.createBufferSource();
    const gain = ac.createGain();
    gain.gain.value = 0.9;
    src.buffer = soundBuffer;
    src.connect(gain).connect(ac.destination);
    src.start();
    return;
  }
  if (soundFailed) {
    // Arquivo não veio (offline?): ping sintetizado e nova tentativa ao fundo.
    soundFailed = false;
    void loadSound(ac);
    playSynthChime(ac);
    return;
  }
  void loadSound(ac).then(() => {
    if (soundBuffer) playChime();
  });
  // Enquanto o arquivo carrega, espera por ele em vez de tocar dois sons.
}

function playSynthChime(ac: AudioContext) {
  const now = ac.currentTime;
  const notes = [880, 1320]; // A5, E6 — gentle two-note ping
  notes.forEach((freq, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = now + i * 0.11;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + 0.4);
  });
}

export function vibratePulse() {
  if (typeof navigator === "undefined") return;
  try {
    navigator.vibrate?.([12, 40, 18]);
  } catch {
    /* ignore */
  }
}

/**
 * Som de abertura (logo da AIRI). Navegadores só deixam tocar som sem toque
 * na tela quando o site já é bem usado ou instalado como app; se bloquearem,
 * a abertura segue em silêncio.
 */
let introPlayed = false;
export function playIntro() {
  if (introPlayed || typeof window === "undefined") return;
  introPlayed = true;
  try {
    const audio = new Audio("/sounds/intro.mp3");
    audio.volume = 0.7;
    void audio.play().catch(() => {
      /* bloqueado pelo navegador: sem som */
    });
  } catch {
    /* ignore */
  }
}

/** Som de sucesso: compra feita, presente enviado, aposta registrada. */
let successAudio: HTMLAudioElement | null = null;
export function playSuccessSound() {
  if (typeof window === "undefined") return;
  try {
    if (!getPrefs().sound) return;
    successAudio ??= new Audio("/sounds/success.mp3");
    successAudio.volume = 0.7;
    successAudio.currentTime = 0;
    void successAudio.play().catch(() => {
      /* sem som se o navegador bloquear */
    });
  } catch {
    /* ignore */
  }
}

/** Som de aviso das confirmações ("Comprar este item?"). */
let confirmAudio: HTMLAudioElement | null = null;
export function playConfirmSound() {
  if (typeof window === "undefined") return;
  try {
    confirmAudio ??= new Audio("/sounds/confirm.mp3");
    confirmAudio.volume = 0.6;
    confirmAudio.currentTime = 0;
    void confirmAudio.play().catch(() => {
      /* sem som se o navegador bloquear */
    });
  } catch {
    /* ignore */
  }
}
