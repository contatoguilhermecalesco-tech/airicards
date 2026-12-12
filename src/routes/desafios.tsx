import { useFeatureEnabled } from "@/lib/app-settings";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Gem, Shuffle, Timer, Trophy } from "lucide-react";
import { toast } from "sonner";
import { useWallet } from "@/lib/wallet-store";
import {
  CHEST_REWARD,
  claimDailyChest,
  claimMission,
  dailyMissionsTotals,
  onMissionClaimed,
  swapCandidates,
  swapMission,
  useDailyMissions,
  type DailyMission,
  type MissionType,
} from "@/lib/daily-missions";
import { AIRI_FOCUS_CONFIG } from "@/components/AiriMascot";
import { desafioArt, type ArtKey } from "@/lib/desafios-art";

export const Route = createFileRoute("/desafios")({
  component: DailyChallengesPage,
  head: () => ({
    meta: [
      { title: "Desafios diários · airi" },
      {
        name: "description",
        content: "Missões diárias de inglês no airi: revise cartas, treine e ganhe Arlys ✦ e LP.",
      },
      { property: "og:title", content: "Desafios diários · airi" },
      {
        property: "og:description",
        content: "Três missões por dia para treinar inglês e ganhar recompensas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const P = "var(--primary)";
const LINE = "color-mix(in oklab, var(--primary) 50%, transparent)";
const LINE_SOFT = "color-mix(in oklab, var(--primary) 22%, transparent)";
const GLOW = "color-mix(in oklab, var(--primary) 45%, transparent)";

/** Arte de cada tipo de missão (emotes da Airi). */
const ART: Record<MissionType, string> = {
  review_n: AIRI_FOCUS_CONFIG.grammar.img,
  correct_n: AIRI_FOCUS_CONFIG.reading.img,
  defeat_enemies: AIRI_FOCUS_CONFIG.speaking.img,
  writing: AIRI_FOCUS_CONFIG.writing.img,
  study_session: AIRI_FOCUS_CONFIG.listening.img,
  duel: AIRI_FOCUS_CONFIG.speaking.img,
};

const ROUTES: Record<MissionType, string> = {
  review_n: "/review",
  correct_n: "/review",
  defeat_enemies: "/enemies",
  writing: "/study/writing",
  study_session: "/study",
  duel: "/duel",
};

const CTA: Record<MissionType, string> = {
  review_n: "Revisar",
  correct_n: "Revisar",
  defeat_enemies: "Ir para a Arena",
  writing: "Escrever",
  study_session: "Estudar",
  duel: "Duelar",
};

const STYLES = `
@keyframes dq-glow { 0%,100% { box-shadow: 0 0 0 0 ${GLOW} } 50% { box-shadow: 0 0 20px 2px ${GLOW} } }
@keyframes dq-in { from { opacity: 0; transform: translateX(14px) } to { opacity: 1; transform: none } }
`;

/** Tempo até a meia-noite (quando as missões renovam). */
function useUntilMidnight() {
  const calc = () => {
    const now = new Date();
    const mid = new Date(now);
    mid.setHours(24, 0, 0, 0);
    const s = Math.max(0, Math.floor((mid.getTime() - now.getTime()) / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h ${String(m).padStart(2, "0")}min`;
  };
  const [t, setT] = useState(calc);
  useEffect(() => {
    const id = window.setInterval(() => setT(calc()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return t;
}

const pillGhost =
  "inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.08] bg-black/30 px-3.5 text-sm text-white/85 backdrop-blur transition hover:bg-white/[0.08] hover:text-white active:scale-95";
/** Botão emoldurado, como os do cliente do jogo. */
const frameBtn =
  "inline-flex items-center justify-center gap-1.5 border px-5 py-2.5 text-[13px] font-semibold uppercase tracking-[0.08em] transition active:scale-95 disabled:opacity-60";

/* ------------------------------------------------------------------ */

function DailyChallengesPage() {
  const duelsOn = useFeatureEnabled("duels");
  const { missions, loaded, chestClaimed } = useDailyMissions();
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ title: string; reward: number; lp: number } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const timer = useUntilMidnight();
  const router = useRouter();

  useEffect(() => {
    const unsub = onMissionClaimed((m) => {
      setFlash(m);
      setTimeout(() => setFlash(null), 2200);
    });
    return () => { unsub(); };
  }, []);

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
    else void router.navigate({ to: "/" });
  }

  const wallet = useWallet();
  const swaps = wallet.powerups.mission_swap ?? 0;
  const totals = dailyMissionsTotals();
  const visible = missions.filter((m) => duelsOn || m.type !== "duel");
  const allClaimed = missions.length > 0 && missions.every((m) => m.claimed);
  const finalState: "locked" | "ready" | "done" = chestClaimed ? "done" : allClaimed ? "ready" : "locked";

  // Slides do destaque: as missões + a recompensa final (último).
  const slideCount = visible.length + 1;
  const autoIndex = (() => {
    const ready = visible.findIndex((m) => m.progress >= m.target && !m.claimed);
    if (ready >= 0) return ready;
    const open = visible.findIndex((m) => !m.claimed);
    return open >= 0 ? open : visible.length;
  })();
  const sel = Math.min(picked ?? autoIndex, slideCount - 1);
  const selMission: DailyMission | null = sel < visible.length ? visible[sel] : null;

  function pick(i: number, scroll = false) {
    setPicked((i + slideCount) % slideCount);
    if (scroll && typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function claim(m: DailyMission) {
    setBusy(m.id);
    await claimMission(m.id);
    setBusy(null);
  }
  async function openChest() {
    setBusy("chest");
    await claimDailyChest();
    setBusy(null);
  }
  async function swap(m: DailyMission) {
    setBusy(m.id);
    const next = await swapMission(m.id);
    setBusy(null);
    if (next) toast.success("Missão trocada", { description: `Nova missão: ${next.title}` });
    else toast.error("Não foi possível trocar a missão.");
  }

  const heroKey: ArtKey = selMission ? selMission.type : "final";
  const heroCustom = desafioArt(heroKey, "splash");
  const heroArt = heroCustom ?? (selMission ? ART[selMission.type] : AIRI_FOCUS_CONFIG[allClaimed ? "missions_done" : "missions_pending"].img);

  return (
    <main className="home-page mx-auto max-w-6xl pb-32 sm:px-6 sm:pt-4">
      <style>{STYLES}</style>

      <div className="lg:grid lg:grid-cols-[1fr_300px] lg:gap-4">
        {/* ===================== DESTAQUE (splash) ===================== */}
        <section className="relative flex min-h-[560px] flex-col overflow-clip lg:min-h-[620px] lg:border" style={{ borderColor: LINE_SOFT }}>
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(75% 60% at 72% 40%, color-mix(in oklab, var(--primary) 36%, transparent), transparent 70%), linear-gradient(180deg, var(--home-review-top) 0%, var(--background) 100%)",
            }}
          />
          {heroCustom ? (
            /* arte própria (splash 1600×1000): ocupa o destaque inteiro */
            <img
              key={heroArt}
              src={heroArt}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -right-[90px] top-0 h-[400px] w-auto max-w-none lg:inset-0 lg:right-0 lg:h-full lg:w-full lg:object-cover lg:object-[68%_center]"
              style={{ animation: "dq-in .45s ease-out", maskImage: "linear-gradient(180deg, #000 70%, transparent)", WebkitMaskImage: "linear-gradient(180deg, #000 70%, transparent)" }}
            />
          ) : (
          <img
            key={heroArt}
            src={heroArt}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 top-16 h-[360px] w-[360px] object-contain opacity-90 lg:right-0 lg:top-6 lg:h-[520px] lg:w-[520px]"
            style={{
              animation: "dq-in .45s ease-out",
              maskImage: "radial-gradient(closest-side, #000 45%, transparent 95%)",
              WebkitMaskImage: "radial-gradient(closest-side, #000 45%, transparent 95%)",
            }}
          />
          )}
          <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, var(--background) 0%, color-mix(in oklab, var(--background) 65%, transparent) 45%, transparent 80%)" }} />
          <div className="absolute inset-x-0 bottom-0 h-40" style={{ background: "linear-gradient(0deg, var(--background), transparent)" }} />

          {/* topo */}
          <nav className="relative flex items-center justify-between px-5 pt-4">
            <button type="button" onClick={goBack} className={pillGhost}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </button>
            <div className="flex gap-2">
              <Link to="/inventory" title="Troca de Missão nos seus power-ups" className={pillGhost}>
                <Shuffle className="h-4 w-4 text-primary" /> <span className="tabular-nums">{swaps}</span>
              </Link>
              <Link to="/conquistas" aria-label="Conquistas" className={`${pillGhost} w-10 justify-center px-0`}>
                <Trophy className="h-4 w-4 text-primary" />
              </Link>
            </div>
          </nav>

          {/* texto do slide */}
          <div key={sel} className="relative flex-1 px-5 pt-12" style={{ animation: "dq-in .35s ease-out" }}>
            <div className="max-w-[64%] lg:max-w-[46%]">
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-primary">
                {selMission ? `Missão ${sel + 1} de ${visible.length}` : "Recompensa final"}
              </p>
              <h1 className="mt-2 text-[32px] font-bold leading-[1.05] text-white lg:text-[44px]">
                {selMission ? selMission.title : `+${CHEST_REWARD.arlys} ✦ · +${CHEST_REWARD.lp} LP`}
              </h1>
              <p className="mt-3 text-[14px] leading-relaxed text-white/75">
                {selMission
                  ? selMission.description
                  : finalState === "done"
                    ? "Resgatada! Novas missões à meia-noite."
                    : finalState === "ready"
                      ? "Todas as missões completas. Resgate sua recompensa."
                      : `Complete as ${missions.length} missões para liberar.`}
              </p>

              {selMission && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="tabular-nums text-white/80">
                      {selMission.progress}/{selMission.target}
                    </span>
                    <span className="text-white/55">
                      <span className="font-semibold text-primary">+{selMission.reward} ✦</span> · +{selMission.lp} LP
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 bg-white/10">
                    <div
                      className="h-full bg-primary transition-[width] duration-500"
                      style={{ width: `${selMission.claimed ? 100 : Math.min(100, (selMission.progress / selMission.target) * 100)}%`, boxShadow: `0 0 8px ${GLOW}` }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {selMission ? (
                  selMission.claimed ? (
                    <span className={`${frameBtn} text-primary`} style={{ borderColor: LINE_SOFT }}>
                      <Check className="h-4 w-4" strokeWidth={3} /> Completa
                    </span>
                  ) : selMission.progress >= selMission.target ? (
                    <button
                      type="button"
                      onClick={() => void claim(selMission)}
                      disabled={busy === selMission.id}
                      className={`${frameBtn} text-white`}
                      style={{ borderColor: P, background: "color-mix(in oklab, var(--primary) 30%, #120f1a)", animation: "dq-glow 1.8s ease-in-out infinite" }}
                    >
                      {busy === selMission.id ? "…" : `Coletar +${selMission.reward} ✦`}
                    </button>
                  ) : (
                    <Link
                      to={ROUTES[selMission.type]}
                      className={`${frameBtn} text-white hover:brightness-125`}
                      style={{ borderColor: LINE, background: "rgba(10,8,16,.6)" }}
                    >
                      {CTA[selMission.type]}
                    </Link>
                  )
                ) : finalState === "ready" ? (
                  <button
                    type="button"
                    onClick={() => void openChest()}
                    disabled={busy === "chest"}
                    className={`${frameBtn} text-white`}
                    style={{ borderColor: P, background: "color-mix(in oklab, var(--primary) 30%, #120f1a)", animation: "dq-glow 1.8s ease-in-out infinite" }}
                  >
                    <Gem className="h-4 w-4" /> {busy === "chest" ? "Resgatando…" : "Resgatar"}
                  </button>
                ) : (
                  <span className={`${frameBtn} text-white/55`} style={{ borderColor: LINE_SOFT }}>
                    {finalState === "done" ? (<><Check className="h-4 w-4" strokeWidth={3} /> Resgatada</>) : "Bloqueada"}
                  </span>
                )}
                {selMission && !selMission.claimed && selMission.progress < selMission.target && swaps > 0 && swapCandidates(selMission.id).length > 0 && (
                  <button
                    type="button"
                    onClick={() => void swap(selMission)}
                    disabled={busy === selMission.id}
                    title={`Trocar missão (você tem ${swaps})`}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-[12.5px] font-medium text-primary transition hover:text-white disabled:opacity-50"
                  >
                    <Shuffle className="h-3.5 w-3.5" /> Trocar · {swaps}
                  </button>
                )}
              </div>

              <p className="mt-4 inline-flex items-center gap-1.5 text-[12px] text-white/50">
                <Timer className="h-3.5 w-3.5 text-primary" /> Renovam em <span className="font-semibold text-white/80">{timer}</span>
              </p>
            </div>
          </div>

          {/* carrossel de miniaturas */}
          <div className="relative px-3 pb-4 pt-6">
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => pick(sel - 1)} aria-label="Anterior" className="grid h-10 w-6 shrink-0 place-items-center text-white/50 hover:text-white">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="flex min-w-0 flex-1 gap-1.5">
                {(loaded ? visible : []).map((m, i) => (
                  <Thumb key={m.id} active={sel === i} onClick={() => pick(i)} progress={m.claimed ? 100 : Math.min(100, (m.progress / m.target) * 100)} done={m.claimed} ready={m.progress >= m.target && !m.claimed}>
                    <ArtImg custom={desafioArt(m.type, "thumb")} fallback={ART[m.type]} fallbackClass="absolute -right-2 -top-2 h-[76px] w-[76px] object-contain" />
                  </Thumb>
                ))}
                {loaded && (
                  <Thumb active={sel === visible.length} onClick={() => pick(visible.length)} progress={finalState === "locked" ? 0 : 100} done={finalState === "done"} ready={finalState === "ready"}>
                    {desafioArt("final", "thumb") ? (
                      <ArtImg custom={desafioArt("final", "thumb")} fallback="" fallbackClass="" />
                    ) : (
                      <Gem className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2" style={{ color: finalState === "locked" ? "rgba(255,255,255,.45)" : "#fff" }} />
                    )}
                  </Thumb>
                )}
              </div>
              <button type="button" onClick={() => pick(sel + 1)} aria-label="Próximo" className="grid h-10 w-6 shrink-0 place-items-center text-white/50 hover:text-white">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-center text-[12px] tabular-nums text-white/50">
              <span className="font-semibold text-white">{totals.earned} ✦</span> de {totals.total} ✦ hoje
            </p>
          </div>
        </section>

        {/* ===================== CARDS AO LADO ===================== */}
        <aside className="mt-2 space-y-2 px-4 lg:mt-0 lg:flex lg:flex-col lg:space-y-0 lg:gap-2 lg:px-0">
          {!loaded && [0, 1, 2].map((i) => <div key={i} className="h-[132px] animate-pulse border" style={{ borderColor: LINE_SOFT }} />)}
          {loaded &&
            visible.map((m, i) => (
              <SideCard key={m.id} mission={m} active={sel === i} onClick={() => pick(i, true)} />
            ))}
          {loaded && (
            <button
              type="button"
              onClick={() => pick(visible.length, true)}
              className="relative block h-[132px] w-full overflow-hidden border text-left transition hover:brightness-125 lg:flex-1"
              style={{
                borderColor: sel === visible.length || finalState === "ready" ? P : LINE,
                background: finalState === "locked" ? "linear-gradient(135deg, #191523, #0f0d15)" : "linear-gradient(135deg, color-mix(in oklab, var(--primary) 32%, #191523), #0f0d15)",
                animation: finalState === "ready" ? "dq-glow 1.8s ease-in-out infinite" : undefined,
              }}
            >
              {desafioArt("final", "card") && (
                <>
                  <ArtImg custom={desafioArt("final", "card")} fallback="" fallbackClass="" />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(10,8,15,.95) 10%, rgba(10,8,15,.35) 55%, transparent)" }} />
                </>
              )}
              <Gem className={`absolute -right-4 -top-4 h-32 w-32 ${desafioArt("final", "card") ? "hidden" : ""}`} strokeWidth={1} style={{ color: finalState === "locked" ? "rgba(255,255,255,.07)" : "color-mix(in oklab, var(--primary) 50%, transparent)" }} />
              <div className="absolute inset-x-0 bottom-0 p-3.5">
                <p className="text-[14px] font-semibold text-white">Recompensa final</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-white/70">
                  <Gem className="h-3.5 w-3.5 text-primary" /> {CHEST_REWARD.arlys} ✦ · {CHEST_REWARD.lp} LP
                  {finalState === "done" && <span className="ml-1 text-primary">· resgatada</span>}
                  {finalState === "ready" && <span className="ml-1 font-semibold text-primary">· liberada!</span>}
                </p>
              </div>
            </button>
          )}
        </aside>
      </div>

      {flash && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 sm:bottom-10">
          <div className="animate-fade-in border bg-[#141019]/95 px-4 py-2 text-[12.5px] font-medium text-white shadow-lg backdrop-blur" style={{ borderColor: P }}>
            Missão completa · {flash.title} · +{flash.reward} ✦ · +{flash.lp} LP
          </div>
        </div>
      )}
    </main>
  );
}

/** Arte própria (preenche o espaço todo) ou o emote atual como reserva. */
function ArtImg({ custom, fallback, fallbackClass }: { custom: string | null; fallback: string; fallbackClass: string }) {
  if (custom) return <img src={custom} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />;
  if (!fallback) return null;
  return <img src={fallback} alt="" aria-hidden="true" className={fallbackClass} />;
}

function Thumb({
  active,
  onClick,
  progress,
  done,
  ready,
  children,
}: {
  active: boolean;
  onClick: () => void;
  progress: number;
  done: boolean;
  ready: boolean;
  children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} className="min-w-0 flex-1">
      <span
        className="relative block h-14 overflow-hidden border transition"
        style={{
          borderColor: active ? P : ready ? LINE : "rgba(255,255,255,.1)",
          background: "linear-gradient(180deg, #221b33, #141020)",
          opacity: active ? 1 : 0.6,
          transform: active ? "translateY(-3px)" : undefined,
          boxShadow: active ? `0 6px 18px ${GLOW}` : undefined,
        }}
      >
        {children}
        {done && (
          <span className="absolute inset-0 grid place-items-center bg-black/50">
            <Check className="h-4 w-4 text-white" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="mt-1.5 block h-[3px] bg-white/10">
        <span className="block h-full bg-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
      </span>
    </button>
  );
}

/** Card da coluna lateral (como os cards da loja): arte, nome e "preço". */
function SideCard({ mission, active, onClick }: { mission: DailyMission; active: boolean; onClick: () => void }) {
  const ready = mission.progress >= mission.target && !mission.claimed;
  const pct = mission.claimed ? 100 : Math.min(100, (mission.progress / mission.target) * 100);
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative block h-[132px] w-full overflow-hidden border text-left transition hover:brightness-125 lg:flex-1"
      style={{
        borderColor: active || ready ? P : LINE,
        background: "linear-gradient(135deg, #241c36, #0f0d15)",
        animation: ready ? "dq-glow 1.8s ease-in-out infinite" : undefined,
        opacity: mission.claimed && !active ? 0.6 : 1,
      }}
    >
      <ArtImg custom={desafioArt(mission.type, "card")} fallback={ART[mission.type]} fallbackClass="absolute -right-3 -top-4 h-[150px] w-[150px] object-contain" />
      <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(10,8,15,.95) 10%, rgba(10,8,15,.35) 55%, transparent)" }} />
      <div className="absolute inset-x-0 bottom-0 p-3.5">
        <p className="text-[14px] font-semibold text-white">{mission.title}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-white/70">
          <Gem className="h-3.5 w-3.5 text-primary" /> {mission.reward}
          <span className="text-white/40">· {mission.progress}/{mission.target}</span>
          {mission.claimed && <span className="ml-1 inline-flex items-center gap-0.5 text-primary"><Check className="h-3 w-3" strokeWidth={3} /> feita</span>}
          {ready && <span className="ml-1 font-semibold text-primary">· coletar!</span>}
        </p>
      </div>
      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
        <span className="block h-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
    </button>
  );
}
