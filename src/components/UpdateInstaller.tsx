// Tela "Instalar atualização": aparece uma vez por versão, por perfil, ao abrir
// o app. A barra leva ~4 s com a Airi contando o que está acontecendo. Por trás,
// limpa o cache antigo do app instalado, para o próximo abrir já vir novinho.
import { useEffect, useRef, useState } from "react";
import { Download, Sparkles } from "lucide-react";

import installingImg from "@/assets/airi-emotes/airi-update-wrench.webp";
import doneImg from "@/assets/airi-emotes/airi-update-done.webp";
import { useAppVersion } from "@/lib/app-version";
import { appSettingsLoaded, useAppSettings } from "@/lib/app-settings";
import { playSuccessSound } from "@/lib/notification-sound";
import { setUpdateScreenOpen } from "@/lib/season-welcome-store";
import { markUpdateInstalled, useWallet } from "@/lib/wallet-store";

const KEY = "airi.installedVersion.v1";
const DURATION = 4000;

type Phase = "ready" | "installing" | "done";

function stepLabel(pct: number, version: string) {
  if (pct < 28) return "Baixando novidades…";
  if (pct < 62) return `Instalando a v${version}…`;
  if (pct < 90) return "Arrumando as coisas da Airi…";
  return "Quase lá…";
}

/** Progresso com cara de instalação de verdade: acelera, dá uma segurada e termina. */
function curve(t: number) {
  if (t < 0.35) return (t / 0.35) * 0.45;
  if (t < 0.55) return 0.45 + ((t - 0.35) / 0.2) * 0.1;
  if (t < 0.85) return 0.55 + ((t - 0.55) / 0.3) * 0.37;
  return 0.92 + ((t - 0.85) / 0.15) * 0.08;
}

async function clearOldCaches() {
  try {
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    const regs = await navigator.serviceWorker?.getRegistrations?.();
    await Promise.all((regs ?? []).map((r) => r.update().catch(() => undefined)));
  } catch {
    /* sem cache para limpar */
  }
}

/** Prévia pelo Admin: abre a tela só neste aparelho, sem marcar como instalada. */
const PREVIEW_EVENT = "airi:update-preview";
export function previewUpdateScreen() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PREVIEW_EVENT));
}

export function UpdateInstaller() {
  const control = useAppSettings().update_screen;
  const ready = appSettingsLoaded();
  const version = useAppVersion();
  // O que fica marcado no perfil: a versão e, se o Admin pediu, a rodada.
  const stamp = control.nonce ? `${version}#${control.nonce}` : version;
  const wallet = useWallet();
  const profileId = wallet.loaded ? wallet.profileId : "";
  const installedOnProfile = wallet.installedUpdate?.version ?? "";
  const localKey = profileId ? `${KEY}:${profileId}` : "";
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [phase, setPhase] = useState<Phase>("ready");
  const [pct, setPct] = useState(0);
  const raf = useRef(0);

  useEffect(() => {
    // Espera as configurações do banco (versão certa) e a carteira do perfil
    // (quem já instalou), para valer por perfil em qualquer aparelho.
    if (!ready || !control.enabled || !profileId) return;
    if (installedOnProfile === stamp) {
      // Já instalou (aqui ou em outro aparelho): não mostra.
      setOpen((o) => (o && !preview && phase === "ready" ? false : o));
      return;
    }
    try {
      if (localStorage.getItem(localKey) === stamp) {
        // Instalou neste aparelho mas o perfil não gravou (sem internet): grava agora.
        void markUpdateInstalled(stamp).catch(() => undefined);
        return;
      }
      if (localStorage.getItem(KEY) === stamp) {
        // Instalou antes de a marca ir para o perfil: passa para o perfil.
        localStorage.setItem(localKey, stamp);
        void markUpdateInstalled(stamp).catch(() => undefined);
        return;
      }
    } catch {
      /* sem localStorage: segue só pelo perfil */
    }
    setPreview(false);
    setPhase("ready");
    setPct(0);
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, control.enabled, profileId, installedOnProfile, stamp]);

  useEffect(() => {
    const onPreview = () => {
      cancelAnimationFrame(raf.current);
      setPreview(true);
      setPhase("ready");
      setPct(0);
      setOpen(true);
    };
    window.addEventListener(PREVIEW_EVENT, onPreview);
    return () => {
      window.removeEventListener(PREVIEW_EVENT, onPreview);
      cancelAnimationFrame(raf.current);
    };
  }, []);

  // As boas-vindas da temporada esperam esta tela fechar.
  useEffect(() => {
    setUpdateScreenOpen(open);
    return () => setUpdateScreenOpen(false);
  }, [open]);

  function install() {
    setPhase("installing");
    if (!preview) void clearOldCaches();
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      setPct(Math.round(curve(t) * 100));
      if (t < 1) {
        raf.current = requestAnimationFrame(tick);
      } else {
        try {
          if (!preview && localKey) localStorage.setItem(localKey, stamp);
        } catch {
          /* ok */
        }
        // Fica no perfil para o Admin ver quem já instalou.
        if (!preview) void markUpdateInstalled(stamp).catch(() => undefined);
        setPhase("done");
        playSuccessSound();
      }
    };
    raf.current = requestAnimationFrame(tick);
  }

  if (!open) return null;

  const img = phase === "done" ? doneImg : installingImg;
  const speech =
    phase === "ready"
      ? "Oi! Tem atualização nova pra você 💜"
      : phase === "installing"
        ? "Instalando… não fecha o app, tá?"
        : "Prontinho! Atualização instalada ✨";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Instalar atualização"
      className="fixed inset-0 z-[400] flex items-center justify-center bg-[#0f0e13] px-6 animate-in fade-in duration-300"
      style={{
        // Janelas do app (ex.: Admin) bloqueiam cliques fora delas; esta tela fica por cima de tudo.
        pointerEvents: "auto",
        backgroundImage:
          "radial-gradient(70% 45% at 50% 30%, color-mix(in oklab, var(--primary) 22%, transparent), transparent 70%)",
      }}
    >
      <div className="flex w-full max-w-[340px] flex-col items-center text-center">
        {/* Fala da Airi */}
        <div
          key={phase}
          className="relative mb-4 rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] leading-snug text-foreground/90 ring-1 ring-white/10 animate-in fade-in zoom-in-95 duration-300"
        >
          {speech}
          <span aria-hidden className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#25232b] ring-1 ring-white/10 [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
        </div>

        {/* Emote */}
        <img
          key={img}
          src={img}
          alt=""
          draggable={false}
          className={`h-44 w-44 select-none object-contain drop-shadow-[0_18px_40px_rgba(167,139,250,0.35)] animate-in zoom-in-90 fade-in duration-500 ${
            phase === "installing" ? "motion-safe:animate-[bounce_1.4s_ease-in-out_infinite]" : ""
          }`}
        />

        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
          {phase === "done" ? "Atualização instalada" : "Nova atualização"}
        </p>
        <h2 className="mt-1.5 text-[26px] font-semibold tracking-tight text-foreground">airi v{version}</h2>

        {phase === "ready" && (
          <>
            <p className="mt-2 text-[13.5px] text-muted-foreground">Leva só alguns segundos. Seu progresso fica salvo.</p>
            <button
              type="button"
              onClick={install}
              className="mt-7 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground shadow-[0_14px_36px_-16px_color-mix(in_oklab,var(--primary)_80%,transparent)] transition active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              Instalar atualização
            </button>
          </>
        )}

        {phase === "installing" && (
          <div className="mt-7 w-full" aria-live="polite">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary/70 via-primary to-[#f0abfc]"
                style={{ width: `${pct}%` }}
              />
              <div
                aria-hidden
                className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/35 to-transparent motion-safe:animate-[update-shine_1.2s_linear_infinite]"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px]">
              <span className="text-muted-foreground">{stepLabel(pct, version)}</span>
              <span className="font-semibold tabular-nums text-foreground">{pct}%</span>
            </div>
          </div>
        )}

        {phase === "done" && (
          <>
            <p className="mt-2 text-[13.5px] text-muted-foreground">Você já está na versão mais nova do airi.</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-7 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground transition active:scale-[0.98] animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <Sparkles className="h-4 w-4" />
              Continuar
            </button>
          </>
        )}
      </div>

      <style>{`@keyframes update-shine { from { left: -4rem } to { left: 100% } }`}</style>
    </div>
  );
}
