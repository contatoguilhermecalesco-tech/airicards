import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Ticket,
  Clock,
  Check,
  Crown,
  Gem,
  Gift,
  Lock,
  Package,
  Sparkles,
  Star,
  Swords,
  Target,
  TrendingUp,
  Wind,
  Zap,
  BookOpen,
  Flame,
  Shield,
  Layers,
} from "lucide-react";
import {
  PASS_LEVELS,
  PASS_NAME,
  PASS_START,
  PASS_END,
  PREMIUM_PRICE,
  PASS_REWARDS,
  rewardsFor,
  DEFAULT_FRAME,
  type ArtFrame,
  PASS_ART,
  artKey,
  trackTotals,
  XP_TABLE,
  BONUS_ARLYS,
  BONUS_XP_STEP,
  BONUS_MAX,
  catchupMultiplier,
  expectedLevel,
  levelFromXp,
  passPhase,
  passWeek,
  rewardLabel,
  walletKeyOfReward,
  type Reward,
  type Track,
  type XpSource,
} from "@/lib/battle-pass";
import {
  bonusAvailable,
  buyPremium,
  canClaim,
  claimAll,
  claimBonus,
  claimLevel,
  isClaimed,
  passNow,
  pendingClaims,
  usePass,
} from "@/lib/battle-pass-store";
import { useWallet } from "@/lib/wallet-store";
import { getDynamicCosmetic, useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";
import { useCurrentProfile } from "@/lib/profile";
import { usePassDuelCredit } from "@/components/battlepass/usePassDuelCredit";
import { usePassConfigVersion } from "@/lib/battle-pass-config";
import { PassItemPreview } from "@/components/battlepass/PassItemPreview";

export const Route = createFileRoute("/passe")({
  component: PassPage,
  head: () => ({
    meta: [
      { title: "Passe da Temporada | airi" },
      { name: "description", content: "Suba de nível estudando e ganhe Arlys, cosméticos, cartas e LP." },
      { name: "robots", content: "noindex" },
    ],
  }),
});

// Paleta "lilás da Airi": neutro, com o lilás só nos detalhes (estilo Riot).
const GOLD = "#c4b5fd"; // destaque lilás
const GOLD_DIM = "rgba(196,181,253,.5)";
const SKY = "#ece8fa"; // trilha grátis: branco-lilás
const MUTED = "#8f89a8";

// Artes locais opcionais: src/assets/passe/<chave>.webp|png (ex.: s1_oi.webp).
const LOCAL_ART = import.meta.glob("../assets/passe/*.{webp,png}", { eager: true, import: "default" }) as Record<
  string,
  string
>;
function localArt(key: string): string | undefined {
  const hit = Object.entries(LOCAL_ART).find(([p]) => p.includes(`/${key}.`));
  return hit?.[1];
}

function daysBetween(a: Date, b: Date) {
  return Math.max(0, Math.ceil((b.getTime() - a.getTime()) / 86_400_000));
}

const SERIF = '"Cinzel", "Cormorant Garamond", Georgia, serif';

type Sel = { level: number; track: Track };
type CellState = "locked" | "ready" | "claimed" | "premium_locked";

const SLOT_LABEL: Record<string, string> = {
  player_card: "Cartão de jogador",
  emote: "Emote da Airi",
  title: "Título",
  nameplate: "Placa de nome",
  enemy_seal: "Selo de inimigo",
  table: "Mesa",
  overlay: "Fundo animado",
  decoration: "Decoração",
};

function kindLabel(r: Reward): string {
  switch (r.type) {
    case "arlys":
      return "Arlys ✦";
    case "lp":
      return "Pontos de rank (LP)";
    case "powerup":
      return "Power-up";
    case "pack":
      return "Pacote de cartas · um deck da loja que você ainda não tem";
    case "chest":
      return "Baú do passe · um cosmético comum ou raro que você ainda não tem";
    case "cosmetic":
      return `${SLOT_LABEL[r.slot] ?? "Cosmético"} · exclusivo do passe`;
  }
}

function cellState(s: ReturnType<typeof usePass>, level: number, track: Track, reached: boolean): CellState {
  if (isClaimed(s, level, track)) return "claimed";
  if (track === "premium" && !s.premium) return reached ? "premium_locked" : "locked";
  return canClaim(s, level, track) ? "ready" : "locked";
}

function PassPage() {
  const me = useCurrentProfile();
  const s = usePass();
  const wallet = useWallet();
  useCosmeticRegistryVersion();
  usePassDuelCredit();
  usePassConfigVersion();
  const [now, setNow] = useState(() => passNow());
  useEffect(() => {
    const id = window.setInterval(() => setNow(passNow()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const phase = passPhase(now);
  const info = levelFromXp(s.xp);
  const pending = pendingClaims(s);
  const boost = phase === "active" && catchupMultiplier(info.level, now) > 1;
  const [busy, setBusy] = useState(false);
  const [confirmBuy, setConfirmBuy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sel, setSel] = useState<Sel>(() => ({ level: Math.min(PASS_LEVELS, info.level + 1), track: "premium" }));
  const trackRef = useRef<HTMLDivElement>(null);

  // Abre a trilha no nível atual.
  useEffect(() => {
    const box = trackRef.current;
    const node = box?.querySelector<HTMLElement>(`[data-level="${Math.min(PASS_LEVELS, info.level + 1)}"]`);
    if (box && node) box.scrollLeft = node.offsetLeft - box.clientWidth / 2 + node.clientWidth / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rodinha do mouse move a trilha para os lados; arrastar com o mouse também.
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const box = trackRef.current;
    if (!box) return;
    const update = () =>
      setEdges({ start: box.scrollLeft <= 4, end: box.scrollLeft + box.clientWidth >= box.scrollWidth - 4 });
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const atStart = box.scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = box.scrollLeft + box.clientWidth >= box.scrollWidth - 1 && e.deltaY > 0;
      if (atStart || atEnd) return; // deixa a página rolar nas pontas
      e.preventDefault();
      box.scrollLeft += e.deltaY;
    };
    update();
    box.addEventListener("wheel", onWheel, { passive: false });
    box.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      box.removeEventListener("wheel", onWheel);
      box.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function scrollTrack(dir: 1 | -1) {
    const box = trackRef.current;
    if (box) box.scrollBy({ left: dir * Math.max(152, box.clientWidth * 0.7), behavior: "smooth" });
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag.current = { x: e.clientX, left: trackRef.current?.scrollLeft ?? 0, moved: false };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const box = trackRef.current;
    if (!d || !box) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 5) d.moved = true;
    if (d.moved) box.scrollLeft = d.left - dx;
  }
  function endDrag() {
    // Mantém "moved" até o clique seguinte ser ignorado.
    window.setTimeout(() => (drag.current = null), 0);
  }

  async function onClaim(level: number, track: Track) {
    if (busy) return;
    setBusy(true);
    try {
      const got = await claimLevel(level, track);
      if (got?.length) toast.success(`Nível ${level}: ${got.join(" · ")}`);
    } finally {
      setBusy(false);
    }
  }

  async function onClaimAll() {
    if (busy) return;
    setBusy(true);
    try {
      const got = await claimAll();
      if (got.length) toast.success(`Resgatado: ${got.length} prêmio(s)`, { description: got.slice(0, 6).join(" · ") });
    } finally {
      setBusy(false);
    }
  }

  async function onBuy() {
    setConfirmBuy(false);
    setBusy(true);
    try {
      const r = await buyPremium();
      if (r === "ok") toast.success("Passe Premium liberado!", { description: "Os prêmios dos níveis já alcançados estão esperando." });
      else if (r === "no_funds") toast.error(`Faltam Arlys: o Passe Premium custa ${PREMIUM_PRICE} ✦.`);
      else if (r === "closed") toast("A temporada já terminou.");
    } finally {
      setBusy(false);
    }
  }

  if (!me) return null;
  const pct = Math.min(100, Math.round((info.into / Math.max(1, info.need)) * 100));
  const week = passWeek(now);
  const weekly = s.weekly.filter((m) => !m.done || m.week === week);

  const selRewards = rewardsFor(sel.level, sel.track);
  const main = selRewards[0];
  const selReached = info.level >= sel.level;
  const selState = cellState(s, sel.level, sel.track, selReached);
  const selArt = PASS_ART.rewards[artKey(sel.level, sel.track)];
  const splash =
    selArt?.splash ??
    (main.type === "cosmetic" ? localArt(`${main.key}-splash`) : undefined) ??
    PASS_ART.background ??
    localArt("fundo");
  const splashFrame =
    (selArt?.splash ? selArt.splashFrame : PASS_ART.background && splash === PASS_ART.background ? PASS_ART.backgroundFrame : undefined) ??
    DEFAULT_FRAME;
  const weeksLeft = Math.max(1, Math.ceil(daysBetween(now, PASS_END) / 7));
  const phaseLabel =
    phase === "before"
      ? `Começa em ${daysBetween(now, PASS_START)} dias`
      : phase === "active"
        ? `Termina em ${weeksLeft} ${weeksLeft === 1 ? "semana" : "semanas"}`
        : "Encerrada";

  const claimSelected = selState === "ready";
  const primaryLabel = claimSelected ? "Resgatar" : pending > 0 ? `Resgatar tudo (${pending})` : "Resgatar";

  return (
    <main className="mx-auto max-w-5xl pb-28 sm:px-4 sm:pb-12">
      {/* ============ Palco (estilo Riot) ============ */}
      <section
        className="relative isolate overflow-hidden sm:mt-4 sm:rounded-md"
        style={{ minHeight: "min(90svh, 640px)", background: "#0a090d" }}
      >
        {/* Fundo: arte da temporada (futura) ou palco escuro com brilho */}
        {splash ? (
          <SplashArt key={splash} src={splash} frame={splashFrame} />
        ) : (
          <div aria-hidden className="absolute inset-0 -z-20 overflow-hidden">
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(55% 60% at 38% 42%, rgba(196,181,253,.20), transparent 70%), radial-gradient(40% 45% at 80% 15%, rgba(147,197,253,.08), transparent 70%), radial-gradient(120% 90% at 50% 40%, #1c1820 0%, #0a090d 75%)",
              }}
            />
            {BOKEH.map((b, i) => (
              <span
                key={i}
                className="absolute rounded-full"
                style={{
                  left: `${b[0]}%`,
                  top: `${b[1]}%`,
                  width: b[2],
                  height: b[2],
                  background: "rgba(196,181,253,.55)",
                  filter: `blur(${b[2] / 3}px)`,
                  opacity: b[3],
                }}
              />
            ))}
            {/* Prêmio escolhido grande no lugar da arte */}
            <div className="absolute left-1/2 top-[22%] -translate-x-1/2 -translate-y-1/2 scale-[.62] opacity-70 sm:left-[36%] sm:top-[42%] sm:scale-100 sm:opacity-100">
              <div style={{ filter: "drop-shadow(0 0 40px rgba(196,181,253,.35))", opacity: 0.9 }}>
                <RewardIcon reward={main} accent={GOLD} size="hero" bare plain art={selArt?.icon} />
              </div>
            </div>
          </div>
        )}
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background:
              "linear-gradient(180deg, rgba(10,9,13,.7) 0%, transparent 14%, transparent 50%, rgba(10,9,13,.88) 74%, #0a090d 100%), linear-gradient(270deg, rgba(10,9,13,.82) 0%, rgba(10,9,13,.5) 30%, transparent 58%)",
          }}
        />

        <div className="flex flex-col" style={{ minHeight: "inherit" }}>
          {/* Barra de cima */}
          <header className="flex items-center gap-2.5 px-3 pt-3 sm:px-5 sm:pt-4">
            <Link to="/" aria-label="Voltar" className="grid h-9 w-7 shrink-0 place-items-center" style={{ color: GOLD }}>
              <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
            </Link>
            <Crown className="h-5 w-5 shrink-0" style={{ color: "#b9a8f0" }} />
            <p className="min-w-0 truncate text-[14px] font-semibold text-[#f3f0fb] sm:text-[16px]" style={{ fontFamily: SERIF }}>
              <span className="hidden sm:inline">Passe da Temporada : </span>
              <span className="uppercase" style={{ letterSpacing: "0.04em" }}>{PASS_NAME}</span>
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] sm:ml-3" style={{ color: "#b9a8f0" }}>
              <Clock className="h-3.5 w-3.5" /> {phaseLabel}
            </span>
          </header>

          {/* Destaque do prêmio escolhido */}
          <div className="flex flex-1 items-end bg-gradient-to-t from-[#0a090d]/80 via-[#0a090d]/35 to-transparent px-5 pb-6 pt-10 sm:items-start sm:justify-end sm:bg-none sm:px-14 sm:pt-[12%]">
            <div className="max-w-[360px]">
              <p className="text-[12px] font-semibold uppercase sm:text-[13px]" style={{ color: "#b9a8f0", letterSpacing: "0.08em", fontFamily: SERIF, textShadow: "0 1px 8px rgba(0,0,0,.9)" }}>
                {PASS_NAME} | Nível {sel.level}
              </p>
              <h2
                className="mt-2 text-[26px] font-semibold uppercase leading-[1.25] text-[#f3f0fb] sm:text-[30px]"
                style={{ fontFamily: SERIF, letterSpacing: "0.03em", textShadow: "0 2px 18px rgba(0,0,0,.6)" }}
              >
                {rewardLabel(main)}
                {selRewards.length > 1 ? ` + ${selRewards.slice(1).map(rewardLabel).join(" + ")}` : ""}
              </h2>
              <p className="mt-2 text-[12.5px] text-[#f3f0fb]/85" style={{ textShadow: "0 1px 8px rgba(0,0,0,.8)" }}>
                {kindLabel(main)}
              </p>
              <p className="mt-1 text-[11.5px] text-[#f3f0fb]/70" style={{ textShadow: "0 1px 8px rgba(0,0,0,.9)" }}>
                <span className="font-semibold uppercase" style={{ letterSpacing: "0.1em", color: sel.track === "premium" ? "#b9a8f0" : SKY }}>
                  {sel.track === "premium" ? "Premium" : "Grátis"}
                </span>
                {" · "}
                {selState === "claimed"
                  ? "resgatado"
                  : selState === "ready"
                    ? "pronto para resgatar"
                    : selState === "premium_locked"
                      ? "precisa do Passe Premium"
                      : `alcance o nível ${sel.level}`}
              </p>
              {main.type === "cosmetic" && (
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 border px-4 text-[11.5px] font-semibold uppercase text-[#f3f0fb] transition hover:bg-white/[0.06] active:scale-95"
                  style={{ borderColor: GOLD_DIM, background: "rgba(10,9,13,.45)", letterSpacing: "0.12em", fontFamily: SERIF }}
                >
                  <Eye className="h-3.5 w-3.5" style={{ color: GOLD }} /> Experimentar
                </button>
              )}
            </div>
          </div>

          {/* Trilha */}
          <div className="relative">
            <div
              ref={trackRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerLeave={endDrag}
              onClickCapture={(e) => {
                if (drag.current?.moved) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              className="flex cursor-grab select-none overflow-x-auto overscroll-x-contain px-9 pt-2 active:cursor-grabbing sm:px-12"
              style={{ scrollbarWidth: "none" }}
            >
              {PASS_REWARDS.map((lv) => {
                const reached = info.level >= lv.level;
                const current = info.level + 1 === lv.level;
                const isSel = sel.level === lv.level;
                return (
                  <div key={lv.level} data-level={lv.level} className="flex w-[132px] shrink-0 flex-col sm:w-[168px]">
                    <div className="flex h-[96px] items-end justify-center gap-3 sm:gap-5">
                      {(["free", "premium"] as Track[]).map((t) => (
                        <TrackNode
                          key={t}
                          reward={lv[t][0]}
                          art={PASS_ART.rewards[artKey(lv.level, t)]?.icon}
                          track={t}
                          state={cellState(s, lv.level, t, reached)}
                          selected={isSel && sel.track === t}
                          onSelect={() => setSel({ level: lv.level, track: t })}
                        />
                      ))}
                    </div>
                    {/* Linha + número em hexágono */}
                    <div className="relative mt-1.5 flex h-7 w-full items-center justify-center">
                      <span
                        aria-hidden
                        className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
                        style={{ background: reached ? "#b9a8f0" : "rgba(243,240,251,.38)" }}
                      />
                      <Hex level={lv.level} reached={reached} current={current || isSel} />
                    </div>
                  </div>
                );
              })}
              <div className="flex shrink-0 items-end pb-[13px] pl-1" aria-hidden>
                <span className="h-px w-5" style={{ background: "rgba(243,240,251,.38)" }} />
                <span className="ml-1.5 h-px w-5" style={{ background: "rgba(243,240,251,.38)" }} />
              </div>
            </div>
            {(["prev", "next"] as const).map((k) => {
              const hidden = k === "prev" ? edges.start : edges.end;
              return (
                <button
                  key={k}
                  type="button"
                  aria-label={k === "prev" ? "Ver níveis anteriores" : "Ver próximos níveis"}
                  onClick={() => scrollTrack(k === "prev" ? -1 : 1)}
                  className={`absolute top-[44px] grid h-12 w-9 place-items-center transition-opacity ${k === "prev" ? "left-0" : "right-0"} ${hidden ? "pointer-events-none opacity-25" : "opacity-100"}`}
                  style={{ color: "#b9a8f0" }}
                >
                  {k === "prev" ? <ChevronLeft className="h-8 w-8" strokeWidth={1.5} /> : <ChevronRight className="h-8 w-8" strokeWidth={1.5} />}
                </button>
              );
            })}
          </div>

          {/* Barra de baixo */}
          <footer className="flex flex-wrap items-center gap-x-3 gap-y-3 px-3 pb-4 pt-3 sm:flex-nowrap sm:px-5">
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[15px] font-semibold tabular-nums text-[#f3f0fb]"
              style={{ boxShadow: `inset 0 0 0 2px ${GOLD_DIM}`, background: "rgba(8,7,12,.6)", fontFamily: SERIF }}
            >
              {info.level}
            </span>
            <div className="min-w-0 flex-1 sm:flex-none">
              <p className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] tabular-nums text-[#f3f0fb]">
                <Gem className="h-3.5 w-3.5" style={{ color: SKY }} /> {info.into} / {info.need} XP
              </p>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10 sm:w-40">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${SKY}, ${GOLD})` }} />
              </div>
              {boost && (
                <p className="mt-1 inline-flex items-center gap-1 text-[10.5px]" style={{ color: SKY }}>
                  <Wind className="h-3 w-3" /> Vento a favor +50%
                </p>
              )}
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto sm:shrink-0">
              <button
                type="button"
                onClick={() => (claimSelected ? void onClaim(sel.level, sel.track) : void onClaimAll())}
                disabled={busy || (!claimSelected && pending === 0)}
                className="h-10 border px-3 text-[11.5px] font-semibold uppercase transition active:scale-95 disabled:opacity-40 sm:px-5"
                style={{
                  borderColor: claimSelected || pending > 0 ? GOLD : "#3b3650",
                  color: claimSelected || pending > 0 ? "#f3f0fb" : MUTED,
                  background: "rgba(8,7,12,.55)",
                  letterSpacing: "0.12em",
                  fontFamily: SERIF,
                }}
              >
                {primaryLabel}
              </button>
              {!s.premium ? (
                <button
                  type="button"
                  onClick={() => setConfirmBuy(true)}
                  disabled={busy || phase !== "active"}
                  className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap border px-3 text-[11.5px] font-semibold uppercase transition active:scale-95 disabled:opacity-50 sm:px-5"
                  style={{
                    borderColor: GOLD,
                    color: "#f3f0fb",
                    background: "rgba(196,181,253,.12)",
                    letterSpacing: "0.12em",
                    fontFamily: SERIF,
                  }}
                  title={phase === "before" ? "Disponível a partir de 1º de janeiro" : undefined}
                >
                  <Ticket className="h-3.5 w-3.5" style={{ color: GOLD }} />
                  {phase === "before" ? "Premium · 1º/jan" : `Premium · ${PREMIUM_PRICE} ✦`}
                </button>
              ) : (
                <span className="inline-flex h-10 items-center gap-1.5 px-1 text-[11.5px] font-semibold uppercase" style={{ color: GOLD, letterSpacing: "0.12em", fontFamily: SERIF }}>
                  <Crown className="h-3.5 w-3.5" /> Premium ativo
                </span>
              )}
            </div>
          </footer>
        </div>
      </section>

      <div className="px-4 sm:px-2">
        {/* Níveis bônus */}
        {bonusAvailable(s) > 0 && (
          <button
            type="button"
            onClick={() => void claimBonus()}
            className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/[0.06] px-4 text-[13px] font-semibold text-foreground"
          >
            <Gem className="h-4 w-4" /> Níveis bônus: +{bonusAvailable(s) * BONUS_ARLYS} ✦
          </button>
        )}

        {/* Missões da semana */}
        {phase === "active" && weekly.length > 0 && (
          <section className="pt-6">
            <SectionTitle icon={<Target className="h-4 w-4" />} title="Missões da semana" hint="300 XP cada · as não feitas continuam até o fim da temporada" />
            <ul className="divide-y divide-white/[0.05] border-y border-white/[0.05]">
              {weekly.map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-3">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${m.done ? "text-[#1d1830]" : "bg-white/[0.05] text-muted-foreground"}`}
                    style={m.done ? { background: GOLD } : undefined}
                  >
                    {m.done ? <Check className="h-4 w-4" strokeWidth={3} /> : <Target className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[13.5px] font-medium ${m.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{m.title}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full" style={{ width: `${(m.progress / m.target) * 100}%`, background: SKY }} />
                    </div>
                  </div>
                  <span className="shrink-0 text-[11.5px] tabular-nums text-muted-foreground">
                    {m.progress}/{m.target}
                    {m.week < week && !m.done ? ` · sem. ${m.week}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-6 text-[12px] text-muted-foreground">
          {s.xp.toLocaleString("pt-BR")} XP no total
          {phase === "active" && expectedLevel(now) > 0 ? ` · ritmo da temporada: nível ${expectedLevel(now)}` : ""}
          {` · depois do nível ${PASS_LEVELS}: +${BONUS_ARLYS} ✦ a cada ${BONUS_XP_STEP.toLocaleString("pt-BR")} XP (até ${BONUS_MAX}×)`}
        </p>

        {/* Como ganhar XP */}
        <section className="mt-6 max-w-2xl rounded-2xl bg-white/[0.035] p-4" style={{ boxShadow: "inset 0 0 0 1px rgba(196,181,253,.18)" }}>
          <h2 className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold uppercase" style={{ color: "#b9a8f0", letterSpacing: "0.12em" }}>
            <TrendingUp className="h-3.5 w-3.5" /> Como ganhar XP
          </h2>
          <XpTable />
        </section>
      </div>

      {previewOpen && main.type === "cosmetic" && (
        <PassItemPreview
          reward={main}
          level={sel.level}
          art={selArt?.icon}
          owned={selState === "claimed" || wallet.cosmetics.includes(walletKeyOfReward(main))}
          canClaim={selState === "ready"}
          lockedLabel={selState === "premium_locked" ? "Precisa do Passe Premium" : `Alcance o nível ${sel.level}`}
          onClaim={() => void onClaim(sel.level, sel.track)}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {confirmBuy && (
        <ConfirmBuy balance={wallet.crystals} onCancel={() => setConfirmBuy(false)} onConfirm={() => void onBuy()} />
      )}
    </main>
  );
}

/**
 * Arte grande do palco. No celular fica no topo e some embaixo; no PC cobre
 * tudo. O Admin escolhe posição e zoom para cada um.
 */
function SplashArt({ src, frame }: { src: string; frame: ArtFrame }) {
  const vars = {
    ["--mx" as string]: `${frame.mx}%`,
    ["--my" as string]: `${frame.my}%`,
    ["--mz" as string]: String(frame.mz),
    ["--dx" as string]: `${frame.dx}%`,
    ["--dy" as string]: `${frame.dy}%`,
    ["--dz" as string]: String(frame.dz),
  } as React.CSSProperties;
  return (
    <div
      aria-hidden
      className="absolute inset-x-0 top-0 -z-20 h-[62%] overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)] sm:inset-0 sm:h-full sm:[mask-image:none]"
      style={vars}
    >
      <img
        src={src}
        alt=""
        className="h-full w-full object-cover [object-position:var(--mx)_var(--my)] [transform-origin:var(--mx)_var(--my)] [transform:scale(var(--mz))] sm:[object-position:var(--dx)_var(--dy)] sm:[transform-origin:var(--dx)_var(--dy)] sm:[transform:scale(var(--dz))]"
      />
    </div>
  );
}

function SectionTitle({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="mb-2">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
        <span style={{ color: GOLD }}>{icon}</span>
        {title}
      </h2>
      {hint && <p className="mt-0.5 text-[11.5px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

// Pontos de luz do fundo provisório: [x%, y%, tamanho px, opacidade]
const BOKEH: [number, number, number, number][] = [
  [8, 30, 26, 0.35],
  [14, 44, 14, 0.5],
  [22, 22, 8, 0.6],
  [70, 12, 18, 0.25],
  [86, 38, 30, 0.18],
  [60, 58, 10, 0.4],
  [30, 64, 20, 0.2],
  [92, 20, 9, 0.5],
];

function Hex({ level, reached, current }: { level: number; reached: boolean; current: boolean }) {
  const clip = "polygon(18% 0, 82% 0, 100% 50%, 82% 100%, 18% 100%, 0 50%)";
  const edge = current ? "#c4b5fd" : reached ? "#b9a8f0" : "rgba(243,240,251,.55)";
  return (
    <span className="relative grid h-[20px] w-[42px] place-items-center" style={{ clipPath: clip, background: edge }}>
      <span
        className="absolute inset-[1.5px] grid place-items-center text-[11px] font-semibold tabular-nums"
        style={{ clipPath: clip, background: "#14131a", color: current ? "#f3f0fb" : "rgba(243,240,251,.8)" }}
      >
        {level}
      </span>
    </span>
  );
}

function TrackNode({
  reward,
  art,
  track,
  state,
  selected,
  onSelect,
}: {
  reward: Reward;
  /** Ícone enviado pelo Admin para este prêmio. */
  art?: string;
  track: Track;
  state: CellState;
  selected: boolean;
  onSelect: () => void;
}) {
  const locked = state === "locked" || state === "premium_locked";
  const amount = reward.type === "arlys" ? `${reward.amount}` : reward.type === "lp" ? `${reward.amount} LP` : null;
  const size = track === "premium" ? 46 : 38;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`${rewardLabel(reward)} · ${track === "premium" ? "Premium" : "Grátis"}`}
      aria-pressed={selected}
      className="group relative flex flex-col items-center"
    >
      {selected ? (
        <span
          className="relative mb-0.5 grid h-[66px] w-[66px] place-items-center"
          style={{ background: "rgba(20,19,26,.85)", boxShadow: "inset 0 0 0 1.5px #b9a8f0, 0 0 22px rgba(196,181,253,.35)" }}
        >
          <span
            aria-hidden
            className="absolute -top-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45"
            style={{ background: "#f3f0fb", boxShadow: "0 0 0 1.5px #14131a" }}
          />
          <RewardIcon reward={reward} accent={GOLD} size="md" bare plain art={art} />
        </span>
      ) : (
        <span
          className="relative grid place-items-center transition-transform group-hover:scale-110 group-active:scale-95"
          style={{
            width: size,
            height: size,
            filter: state === "ready" ? "drop-shadow(0 0 10px rgba(196,181,253,.75))" : "drop-shadow(0 4px 8px rgba(0,0,0,.6))",
            opacity: locked ? 0.8 : 1,
          }}
        >
          <RewardIcon reward={reward} accent={track === "premium" ? GOLD : SKY} size={track === "premium" ? "md" : "sm"} bare plain art={art} />
        </span>
      )}
      {state === "claimed" && (
        <span className="absolute right-0 top-0 grid h-4 w-4 place-items-center rounded-full" style={{ background: "#b9a8f0" }}>
          <Check className="h-3 w-3 text-[#14131a]" strokeWidth={3.5} />
        </span>
      )}
      <span className="mt-1 h-3 text-[11px] font-semibold leading-3 tabular-nums text-[#f3f0fb]">{amount}</span>
      <span className="mt-0.5 flex h-3 items-center text-[9.5px] font-bold uppercase leading-3 text-[#f3f0fb]" style={{ letterSpacing: "0.06em" }}>
        {track === "free" ? (
          <span className="inline-flex items-center gap-1">
            Grátis
            {locked && <Lock className="h-2.5 w-2.5" style={{ color: MUTED }} />}
          </span>
        ) : locked ? (
          <Lock className="h-3 w-3" style={{ color: MUTED }} />
        ) : null}
      </span>
    </button>
  );
}

function RewardIcon({
  reward,
  accent,
  size = "md",
  bare = false,
  plain = false,
  art: adminArt,
}: {
  reward: Reward;
  accent: string;
  size?: "sm" | "md" | "lg" | "hero";
  bare?: boolean;
  /** Sem moldura: ícone solto, como na trilha da Riot. */
  plain?: boolean;
  /** Ícone enviado pelo Admin (tem prioridade). */
  art?: string;
}) {
  const px = size === "hero" ? 220 : size === "lg" ? 96 : size === "md" ? 46 : 38;
  const icon = size === "hero" ? "h-36 w-36" : size === "lg" ? "h-10 w-10" : size === "md" ? "h-8 w-8" : "h-6 w-6";
  const frame: React.CSSProperties = plain
    ? { width: px, height: px }
    : {
        width: px,
        height: px,
        background: bare ? "rgba(8,7,12,.55)" : "rgba(255,255,255,.05)",
        boxShadow: `inset 0 0 0 1px ${accent}55`,
      };
  if (reward.type === "cosmetic") {
    const art = adminArt ?? getDynamicCosmetic(walletKeyOfReward(reward))?.artUrl ?? localArt(reward.key);
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden" style={plain ? frame : { ...frame, background: "rgba(196,181,253,.10)" }}>
        {art ? <img src={art} alt="" className="h-full w-full object-contain" /> : <Star className={icon} style={{ color: accent }} fill="currentColor" strokeWidth={size === "hero" ? 0.6 : 1.5} />}
      </span>
    );
  }
  const Icon =
    reward.type === "arlys"
      ? Gem
      : reward.type === "lp"
        ? TrendingUp
        : reward.type === "pack"
          ? Layers
          : reward.type === "chest"
            ? Package
            : reward.id === "streak_shield"
              ? Shield
              : reward.id === "double_lp" || reward.id === "double_arlys"
                ? Zap
                : Sparkles;
  const art = adminArt ?? localArt(reward.type === "powerup" ? `icone-${reward.id}` : `icone-${reward.type}`);
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden" style={frame}>
      {art ? <img src={art} alt="" className="h-full w-full object-contain" /> : <Icon className={icon} style={{ color: accent }} strokeWidth={size === "hero" ? 0.8 : 1.75} />}
    </span>
  );
}

const XP_ICON: Partial<Record<XpSource, React.ReactNode>> = {
  review: <BookOpen className="h-3.5 w-3.5" />,
  first_study: <Star className="h-3.5 w-3.5" />,
  daily_mission: <Target className="h-3.5 w-3.5" />,
  daily_chest: <Gift className="h-3.5 w-3.5" />,
  duel_played: <Swords className="h-3.5 w-3.5" />,
  duel_won: <Crown className="h-3.5 w-3.5" />,
  streak_milestone: <Flame className="h-3.5 w-3.5" />,
};

function XpTable() {
  const rows = useMemo(
    () =>
      (Object.keys(XP_TABLE) as XpSource[]).map((k) => {
        const d = XP_TABLE[k];
        const cap =
          k === "review"
            ? `até ${d.dailyCap} cartas por dia`
            : d.dailyCap
              ? `até ${d.dailyCap}× por dia`
              : k === "weekly_mission"
                ? "3 por semana"
                : k === "exam_done"
                  ? "1 por mês"
                  : "";
        return { k, label: d.label, xp: d.xp, cap };
      }),
    [],
  );
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
      {rows.map((r) => (
        <li key={r.k} className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/[0.05] text-muted-foreground">
            {XP_ICON[r.k] ?? <Sparkles className="h-3.5 w-3.5" />}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] text-foreground">{r.label}</span>
            {r.cap && <span className="block truncate text-[11px] text-muted-foreground">{r.cap}</span>}
          </span>
          <span className="shrink-0 text-[13px] font-semibold tabular-nums" style={{ color: GOLD }}>
            {r.k === "duel_won" ? "+" : ""}
            {r.xp} XP
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Resumo da trilha Premium, contado do passe publicado. */
function premiumPerks(): string[] {
  const t = trackTotals("premium");
  const out: string[] = [];
  if (t.cosmetics) out.push(`${t.cosmetics} cosmético${t.cosmetics > 1 ? "s" : ""} exclusivo${t.cosmetics > 1 ? "s" : ""}`);
  if (t.arlys) out.push(`${t.arlys} ✦ de volta ao longo da trilha`);
  const rest = [
    t.lp ? `${t.lp} LP` : "",
    t.packs ? `${t.packs} pacote${t.packs > 1 ? "s" : ""} de cartas` : "",
    t.chests ? `${t.chests} baú${t.chests > 1 ? "s" : ""}` : "",
    t.powerups ? `${t.powerups} power-up${t.powerups > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
  if (rest.length) out.push(rest.join(", "));
  out.push("Os prêmios dos níveis já alcançados ficam liberados na hora");
  return out;
}

function ConfirmBuy({ balance, onCancel, onConfirm }: { balance: number; onCancel: () => void; onConfirm: () => void }) {
  const enough = balance >= PREMIUM_PRICE;
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-3xl bg-[#14111c] p-5 shadow-2xl" style={{ boxShadow: `0 0 0 1px ${GOLD_DIM}, 0 30px 80px -20px rgba(0,0,0,.8)` }}>
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase" style={{ color: GOLD, letterSpacing: "0.16em" }}>
          <Crown className="h-3.5 w-3.5" /> Passe Premium
        </p>
        <h3 className="mt-1.5 text-[19px] font-semibold text-foreground">Liberar por {PREMIUM_PRICE} ✦?</h3>
        <ul className="mt-3 space-y-1.5 text-[13px] text-muted-foreground">
          {premiumPerks().map((t) => (
            <li key={t}>• {t}</li>
          ))}
          <li>• Os prêmios dos níveis já alcançados ficam liberados na hora</li>
        </ul>
        <p className="mt-3 text-[12.5px] tabular-nums" style={{ color: enough ? undefined : "#fca5a5" }}>
          Seu saldo: {balance} ✦{enough ? "" : ` · faltam ${PREMIUM_PRICE - balance} ✦`}
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onCancel} className="h-11 flex-1 rounded-full bg-white/[0.06] text-[13.5px] font-semibold text-foreground">
            Agora não
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!enough}
            className="h-11 flex-1 rounded-full text-[13.5px] font-semibold text-[#1d1830] disabled:opacity-50"
            style={{ background: GOLD }}
          >
            Liberar
          </button>
        </div>
      </div>
    </div>
  );
}
