// Boas-vindas da temporada: a Airi chega batendo na tela. Aparece uma vez por
// pessoa, depois da tela de atualização e antes da cerimônia do rank.
import { useEffect, useRef, useState } from "react";

import fallbackArt from "@/assets/airi-emotes/airi-duel-champion.png";
import { useCurrentProfile } from "@/lib/profile";
import { LATEST_WELCOME_ID, welcomeById, type SeasonWelcome } from "@/lib/season-welcome";
import { markWelcomeSeen, useSeasonWelcome } from "@/lib/season-welcome-store";

/** A arte entra sozinha quando existe src/assets/season/<temporada>.webp (9:16). */
const ART = import.meta.glob<string>("/src/assets/season/*.{webp,png,jpg}", { eager: true, query: "?url", import: "default" });
function artOf(season: string): string | null {
  const hit = Object.keys(ART).find((k) => k.split("/").pop()?.replace(/\.\w+$/, "") === season);
  return hit ? ART[hit] : null;
}

/** Prévia pelo Admin: abre só neste aparelho, sem marcar como vista. */
const PREVIEW_EVENT = "airi:season-welcome-preview";
export function previewSeasonWelcome() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PREVIEW_EVENT));
}

export function SeasonWelcomeOverlay() {
  const me = useCurrentProfile();
  const { pending, ready } = useSeasonWelcome();
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    const on = () => setPreview(true);
    window.addEventListener(PREVIEW_EVENT, on);
    return () => window.removeEventListener(PREVIEW_EVENT, on);
  }, []);

  const welcome = preview ? welcomeById(LATEST_WELCOME_ID) : ready ? pending : null;
  if (!welcome) return null;
  return (
    <WelcomeScreen
      key={welcome.season}
      welcome={welcome}
      onClose={() => {
        if (preview) setPreview(false);
        else if (me) markWelcomeSeen(me.id, welcome.season);
      }}
    />
  );
}

const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 53) % 30) / 10,
  duration: 3.4 + ((i * 29) % 22) / 10,
  size: 5 + (i % 4) * 2,
  color: ["#c4b5fd", "#f9a8d4", "#67e8f9", "#f5f3ff"][i % 4],
}));

function WelcomeScreen({ welcome, onClose }: { welcome: SeasonWelcome; onClose: () => void }) {
  const art = artOf(welcome.season);
  const button = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const back = document.activeElement as HTMLElement | null;
    button.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      // Só há um botão: o Tab não sai da tela.
      if (e.key === "Tab") {
        e.preventDefault();
        button.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
      back?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-welcome-title"
      aria-describedby="season-welcome-body"
      className="fixed inset-0 z-[390] overflow-hidden bg-[#0b0814]"
      style={{ pointerEvents: "auto" }}
    >
      {/* PC: a mesma arte desfocada preenche as laterais */}
      {art && <img src={art} alt="" aria-hidden className="absolute inset-0 hidden h-full w-full scale-110 object-cover opacity-50 blur-2xl sm:block" />}

      <div className="season-welcome-frame season-welcome-shake relative mx-auto h-full w-full overflow-hidden">
        {art ? (
          <img src={art} alt="" draggable={false} className="season-welcome-art season-welcome-hit absolute inset-0 h-full w-full select-none object-cover object-[50%_35%]" />
        ) : (
          <>
            <div
              aria-hidden
              className="absolute inset-0"
              style={{ background: "radial-gradient(90% 55% at 50% 36%, #5b3fb0 0%, #2a1a5c 45%, #0b0814 85%)" }}
            />
            <img src={fallbackArt} alt="" draggable={false} className="season-welcome-art season-welcome-hit absolute left-[4%] top-[10%] h-[52%] w-[92%] select-none object-contain" />
          </>
        )}

        <div aria-hidden className="season-welcome-shade absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#0b0814] via-[#0b0814]/80 to-transparent" />

        <div aria-hidden className="season-welcome-confetti pointer-events-none absolute inset-0">
          {CONFETTI.map((c, i) => (
            <span
              key={i}
              className="absolute -top-4 rounded-[1px]"
              style={{ left: `${c.left}%`, width: c.size, height: c.size * 1.7, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.duration}s` }}
            />
          ))}
        </div>

        <div className="season-welcome-text absolute inset-x-0 bottom-0 px-6 pb-[max(1.75rem,calc(env(safe-area-inset-bottom)+1rem))] text-center">
          <p className="text-balance text-[15px] font-medium leading-snug text-[#d9cdfb]">“{welcome.speech}”</p>
          <h2 id="season-welcome-title" className="mt-2 text-[clamp(2.4rem,11.5vw,3.4rem)] font-extrabold uppercase leading-none tracking-tight text-white sm:text-[3.2rem]">
            {welcome.title}
          </h2>
          <p id="season-welcome-body" className="mx-auto mt-3 max-w-[30ch] text-balance text-[14.5px] leading-snug text-white/75">
            {welcome.body}
          </p>
          <button
            ref={button}
            type="button"
            onClick={onClose}
            className="mt-6 h-[52px] w-full rounded-full bg-primary text-[16px] font-bold text-primary-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-white/80 active:scale-[0.98]"
          >
            {welcome.button}
          </button>
        </div>
      </div>

      <style>{`
        .season-welcome-confetti { opacity: 0; }
        /* PC e tablet: cartaz 9:16 no centro */
        @media (min-width: 640px) and (min-height: 560px) {
          .season-welcome-frame { aspect-ratio: 9 / 16; width: auto; }
        }
        /* Celular deitado: arte à esquerda, texto à direita */
        @media (orientation: landscape) and (max-height: 559px) {
          .season-welcome-art { left: 0; top: 0; width: 50%; height: 100%; }
          .season-welcome-shade { display: none; }
          .season-welcome-text { left: 50%; top: 0; display: flex; flex-direction: column; justify-content: center; padding: 1rem max(1.5rem, env(safe-area-inset-right)) 1rem 1.5rem; background: #0b0814; }
          .season-welcome-text h2 { font-size: 2.1rem; }
        }
        @media (prefers-reduced-motion: no-preference) {
          .season-welcome-confetti { opacity: 1; }
          .season-welcome-confetti span { animation: sw-fall 4s linear infinite both; }
          .season-welcome-hit { animation: sw-hit .62s cubic-bezier(.2,.9,.25,1) both; }
          .season-welcome-shake { animation: sw-shake .42s .3s linear both; }
          .season-welcome-text { animation: sw-up .5s .7s ease-out both; }
        }
        @keyframes sw-hit { 0% { scale: .12; rotate: -14deg; opacity: 0 } 25% { opacity: 1 } 55% { scale: 1.16; rotate: 3deg } 78% { scale: .98; rotate: -1deg } 100% { scale: 1; rotate: 0deg } }
        @keyframes sw-shake { 0%, 100% { transform: none } 20% { transform: translate(-9px, 5px) } 40% { transform: translate(8px, -6px) } 60% { transform: translate(-5px, 3px) } 80% { transform: translate(3px, -2px) } }
        @keyframes sw-up { from { opacity: 0; transform: translateY(18px) } to { opacity: 1; transform: none } }
        @keyframes sw-fall { from { transform: translateY(-5vh) rotate(0) } to { transform: translateY(108vh) rotate(540deg) } }
      `}</style>
    </div>
  );
}
