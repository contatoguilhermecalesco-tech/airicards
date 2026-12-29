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
  CircleHelp,
  X,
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
  PASS_SLOT_LABEL,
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
  type ClaimedLevel,
  passNow,
  pendingClaims,
  usePass,
  weeklyView,
} from "@/lib/battle-pass-store";
import { useWallet } from "@/lib/wallet-store";
import { getDynamicCosmetic, useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";
import { useCurrentProfile } from "@/lib/profile";
import { usePassDuelCredit } from "@/components/battlepass/usePassDuelCredit";
import { usePassConfigVersion } from "@/lib/battle-pass-config";
import { PassItemPreview } from "@/components/battlepass/PassItemPreview";
import { ClaimReveal, type RevealItem } from "@/components/battlepass/ClaimReveal";
import { RARITY_META, type Rarity } from "@/components/shop/shop-visuals";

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

const PASS_FONT = "var(--font-sans)";

type Sel = { level: number; track: Track };
type CellState = "locked" | "ready" | "claimed" | "premium_locked";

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
      return `${PASS_SLOT_LABEL[r.slot] ?? "Cosmético"} · exclusivo do passe`;
  }
}

function cellState(s: ReturnType<typeof usePass>, level: number, track: Track, reached: boolean): CellState {
  if (isClaimed(s, level, track)) return "claimed";
  if (track === "premium" && !s.premium) return reached ? "premium_locked" : "locked";
  return canClaim(s, level, track) ? "ready" : "locked";
}

/** Monta os cartões da tela de resgate a partir do que foi entregue. */
function revealItems(claimed: ClaimedLevel[]): RevealItem[] {
  return claimed.flatMap(({ level, track, got }) => {
    if (level === 0) {
      // O bônus não tem arte própria: usa a gema de Arlys que já está na trilha.
      const gem = PASS_REWARDS.find((lv) => lv.free[0]?.type === "arlys" && PASS_ART.rewards[artKey(lv.level, "free")]?.icon);
      const gemArt = gem && PASS_ART.rewards[artKey(gem.level, "free")]?.icon;
      return got.map((name, i) => ({ id: `bonus:${i}`, name, kind: "Arlys", eyebrow: "Níveis bônus", icon: <RewardIcon reward={{ type: "arlys", amount: 0 }} accent={GOLD} bare plain fill art={gemArt} /> }));
    }
    const art = PASS_ART.rewards[artKey(level, track)];
    return rewardsFor(level, track).map((r, i) => {
      const walletKey = r.type === "cosmetic" ? walletKeyOfReward(r) : undefined;
      const rarity = walletKey ? getDynamicCosmetic(walletKey)?.rarity : undefined;
      return {
        id: `${level}:${track}:${i}`,
        name: got[i] ?? rewardLabel(r),
        kind: kindLabel(r),
        eyebrow: `Nível ${level} | ${track === "premium" ? "Premium" : "Grátis"}`,
        icon: <RewardIcon reward={r} accent={track === "premium" ? GOLD : SKY} bare plain fill art={i === 0 ? art?.icon : undefined} />,
        splash: art?.splash,
        walletKey,
        rarity: walletKey ? (rarity && rarity in RARITY_META ? (rarity as Rarity) : "epic") : undefined,
      };
    });
  });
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
  const [xpHelpOpen, setXpHelpOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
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

  // Efeito de brilho nos prêmios que acabaram de ser resgatados.
  const [bursts, setBursts] = useState<Set<string>>(() => new Set());
  const burstTimer = useRef<number | undefined>(undefined);
  function flash(keys: string[]) {
    if (!keys.length) return;
    window.clearTimeout(burstTimer.current);
    setBursts(new Set(keys));
    burstTimer.current = window.setTimeout(() => setBursts(new Set()), 900);
  }
  useEffect(() => () => window.clearTimeout(burstTimer.current), []);

  // Tela de resgate (o brilho na trilha toca quando ela fecha).
  const [reveal, setReveal] = useState<ClaimedLevel[] | null>(null);
  function closeReveal() {
    if (reveal) flash(reveal.map((c) => `${c.level}:${c.track}`));
    setReveal(null);
  }

  async function onClaim(level: number, track: Track) {
    if (busy) return;
    setBusy(true);
    try {
      const got = await claimLevel(level, track);
      if (got?.length) setReveal([{ level, track, got }]);
    } catch {
      toast.error("Não deu para resgatar agora. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function onClaimAll() {
    if (busy) return;
    setBusy(true);
    try {
      const claimed = await claimAll();
      if (claimed.length) setReveal(claimed);
    } catch {
      toast.error("Não deu para resgatar tudo agora. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function onClaimBonus() {
    if (busy) return;
    setBusy(true);
    try {
      const got = await claimBonus();
      if (got.length) setReveal([{ level: 0, track: "free", got }]);
    } finally {
      setBusy(false);
    }
  }

  async function onBuy() {
    setConfirmBuy(false);
    setBusy(true);
    try {
      const r = await buyPremium();
      if (r === "ok") toast.success("Passe comprado!", { description: "Os prêmios dos níveis já alcançados estão esperando." });
      else if (r === "no_funds") toast.error(`Faltam Arlys: o Passe Premium custa ${PREMIUM_PRICE} ✦.`);
      else if (r === "offline") toast.error("Você está sem internet. Nada foi cobrado.");
      else if (r === "closed") toast("A temporada já terminou.");
    } catch {
      toast.error("Não deu para comprar agora. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (!me) return null;
  const pct = Math.min(100, Math.round((info.into / Math.max(1, info.need)) * 100));
  const week = passWeek(now);
  const weekly = weeklyView(s, me.id, now).filter((m) => !m.done || m.week === week);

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
  // PC: o nome do prêmio fica do lado oposto ao desenho (definido no Admin).
  const textRight = splashFrame.side === "right";
  const weeksLeft = Math.max(1, Math.ceil(daysBetween(now, PASS_END) / 7));
  const startLabel = PASS_START.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const phaseLabel =
    phase === "before"
      ? `Começa em ${daysBetween(now, PASS_START)} dias`
      : phase === "active"
        ? `Termina em ${weeksLeft} ${weeksLeft === 1 ? "semana" : "semanas"}`
        : "Encerrada";

  const claimSelected = selState === "ready";
  const primaryLabel = claimSelected ? "Resgatar" : pending > 0 ? `Resgatar tudo (${pending})` : "Resgatar";

  return (
    <main className="w-full">
      {/* ============ Palco (estilo Riot) ============ */}
      <section
        className="relative isolate flex h-[calc(100svh-154px-env(safe-area-inset-bottom))] flex-col overflow-hidden sm:h-[calc(100svh-92px)]"
        style={{ background: "#0a090d" }}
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
              `linear-gradient(180deg, rgba(10,9,13,.7) 0%, transparent 14%, transparent 52%, rgba(10,9,13,.85) 78%, #0a090d 100%), linear-gradient(${textRight ? 270 : 90}deg, rgba(10,9,13,.7) 0%, rgba(10,9,13,.3) 26%, transparent 45%)`,
          }}
        />

        <div className="flex flex-1 flex-col">
          {/* Barra de cima */}
          <header className="flex items-start gap-2 px-3 pt-3 sm:items-center sm:gap-3 sm:px-10 sm:pt-5 lg:px-14">
            <Link
              to="/"
              aria-label="Voltar"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition hover:bg-white/[0.08]"
              style={{ color: GOLD }}
            >
              <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-1.5 sm:flex-row sm:items-center sm:gap-4 sm:pt-0">
              <p className="flex min-w-0 items-center gap-2 text-[15px] font-semibold leading-tight text-[#f3f0fb] sm:text-[17px]" style={{ fontFamily: PASS_FONT, textShadow: "0 1px 10px rgba(0,0,0,.8)" }}>
                <Crown className="h-[18px] w-[18px] shrink-0" style={{ color: GOLD }} />
                <span className="min-w-0 uppercase" style={{ letterSpacing: "0.05em" }}>{PASS_NAME}</span>
              </p>
              <span
                className="inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-medium backdrop-blur-sm"
                style={{ borderColor: GOLD_DIM, background: "rgba(10,9,13,.55)", color: "#e4dcff" }}
              >
                <Clock className="h-3.5 w-3.5" style={{ color: GOLD }} /> {phaseLabel}
              </span>
            </div>
            {phase === "active" && weekly.length > 0 && (
              <HeaderIcon label="Missões da semana" onClick={() => setMissionsOpen(true)}>
                <Target className="h-[18px] w-[18px]" />
                {weekly.some((m) => !m.done) && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#c4b5fd] px-1 text-[9.5px] font-bold text-[#1d1830]">
                    {weekly.filter((m) => !m.done).length}
                  </span>
                )}
              </HeaderIcon>
            )}
            <HeaderIcon label="Como ganhar XP" onClick={() => setXpHelpOpen(true)}>
              <CircleHelp className="h-[18px] w-[18px]" />
            </HeaderIcon>
          </header>

          {/* Destaque do prêmio escolhido */}
          <div
            className={`flex min-h-0 flex-1 items-end bg-gradient-to-t from-[#0a090d]/80 via-[#0a090d]/35 to-transparent px-5 pb-6 pt-10 [@media(max-height:700px)]:pb-2 [@media(max-height:700px)]:pt-2 sm:bg-none sm:px-12 sm:pb-8 lg:px-16 ${textRight ? "sm:justify-end" : ""}`}
          >
            <div key={`${sel.level}-${sel.track}`} className="pass-fade-up relative max-w-[420px]">
              <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase sm:text-[13px]" style={{ color: "#d6ccff", letterSpacing: "0.1em", fontFamily: PASS_FONT, textShadow: "0 1px 8px rgba(0,0,0,.9)" }}>
                Nível {sel.level}
                <span aria-hidden className="h-3 w-px bg-current opacity-50" />
                <span className="inline-flex items-center gap-1" style={{ color: sel.track === "premium" ? GOLD : SKY }}>
                  {sel.track === "premium" && <Crown className="h-3.5 w-3.5" />}
                  {sel.track === "premium" ? "Premium" : "Grátis"}
                </span>
              </p>
              <h2
                className="mt-2 text-[26px] font-semibold uppercase leading-[1.2] text-[#f3f0fb] sm:text-[34px] [@media(max-height:700px)]:text-[22px]"
                style={{ fontFamily: PASS_FONT, letterSpacing: "0.03em", textShadow: "0 2px 18px rgba(0,0,0,.65)" }}
              >
                {rewardLabel(main)}
                {selRewards.length > 1 ? ` + ${selRewards.slice(1).map(rewardLabel).join(" + ")}` : ""}
              </h2>
              <p className="mt-2 text-[13.5px] leading-snug text-[#f3f0fb]/90 sm:text-[14px]" style={{ textShadow: "0 1px 8px rgba(0,0,0,.85)" }}>
                {kindLabel(main)}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5 [@media(max-height:700px)]:mt-2">
                <StatusPill state={selState} level={sel.level} />
                {main.type === "cosmetic" && (
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-[11.5px] font-semibold uppercase text-[#f3f0fb] backdrop-blur-sm transition hover:bg-white/[0.08] active:scale-95"
                    style={{ borderColor: GOLD_DIM, background: "rgba(10,9,13,.5)", letterSpacing: "0.12em", fontFamily: PASS_FONT }}
                  >
                    <Eye className="h-3.5 w-3.5" style={{ color: GOLD }} /> Experimentar
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Trilha */}
          <div className="relative" style={{ background: "linear-gradient(180deg, rgba(10,9,13,0) 0%, rgba(10,9,13,.7) 18%, rgba(10,9,13,.88) 100%)" }}>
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
              className="flex cursor-grab select-none overflow-x-auto overscroll-x-contain pr-10 pt-2 active:cursor-grabbing sm:pr-14"
              style={{ scrollbarWidth: "none" }}
            >
              {/* Nomes das fileiras: ficam presos à esquerda enquanto a trilha corre */}
              <div
                aria-hidden
                className="sticky left-0 z-10 flex w-[58px] shrink-0 flex-col sm:w-[140px] lg:w-[160px]"
                style={{ background: "linear-gradient(90deg, #0a090d 0%, rgba(10,9,13,.96) 86%, rgba(10,9,13,0) 100%)" }}
              >
                <RowLabel track="premium" />
                <div className={ROW_MID} />
                <RowLabel track="free" />
              </div>
              {PASS_REWARDS.map((lv) => {
                const reached = info.level >= lv.level;
                const current = info.level + 1 === lv.level;
                const isSel = sel.level === lv.level;
                // Linha de progresso: cheia até o nível alcançado e parcial no próximo.
                const fill = reached ? 100 : current ? pct : 0;
                const node = (t: Track) => (
                  <TrackNode
                    reward={lv[t][0]}
                    art={PASS_ART.rewards[artKey(lv.level, t)]?.icon}
                    track={t}
                    state={cellState(s, lv.level, t, reached)}
                    selected={isSel && sel.track === t}
                    burst={bursts.has(`${lv.level}:${t}`)}
                    premiumMissing={t === "premium" && !s.premium}
                    onSelect={() => setSel({ level: lv.level, track: t })}
                  />
                );
                return (
                  <div key={lv.level} data-level={lv.level} className="flex w-[88px] shrink-0 flex-col sm:w-[118px]">
                    <div className={`${ROW_CELL} bg-[#c4b5fd]/[0.07]`}>{node("premium")}</div>
                    <div className={`relative flex w-full items-center justify-center ${ROW_MID}`}>
                      <span aria-hidden className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2" style={{ background: "rgba(243,240,251,.16)" }} />
                      <span
                        aria-hidden
                        className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 transition-[width] duration-700"
                        style={{ width: `${fill}%`, background: "linear-gradient(90deg,#a78bfa,#c4b5fd)", boxShadow: fill ? "0 0 8px rgba(196,181,253,.7)" : undefined }}
                      />
                      <Hex level={lv.level} reached={reached} current={current} selected={isSel} />
                    </div>
                    <div className={`${ROW_CELL} bg-white/[0.025]`}>{node("free")}</div>
                  </div>
                );
              })}
            </div>
            {(["prev", "next"] as const).map((k) => {
              const hidden = k === "prev" ? edges.start : edges.end;
              return (
                <button
                  key={k}
                  type="button"
                  aria-label={k === "prev" ? "Ver níveis anteriores" : "Ver próximos níveis"}
                  onClick={() => scrollTrack(k === "prev" ? -1 : 1)}
                  className={`absolute top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border backdrop-blur-sm transition ${k === "prev" ? "left-12 sm:left-[134px] lg:left-[154px]" : "right-2"} ${hidden ? "pointer-events-none opacity-0" : "opacity-100 hover:scale-110"}`}
                  style={{ color: GOLD, borderColor: GOLD_DIM, background: "rgba(10,9,13,.7)", marginTop: 4 }}
                >
                  {k === "prev" ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </button>
              );
            })}
          </div>

          {/* Barra de baixo */}
          <footer className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 pb-5 pt-3 sm:flex-nowrap sm:px-12 lg:px-16 [@media(max-height:700px)]:gap-y-2 [@media(max-height:700px)]:pb-2 [@media(max-height:700px)]:pt-1">
            <span
              className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full text-[19px] [@media(max-height:700px)]:h-11 [@media(max-height:700px)]:w-11 font-semibold tabular-nums text-[#f3f0fb]"
              style={{ background: "rgba(8,7,12,.6)", fontFamily: PASS_FONT }}
              role="img"
              aria-label={`Nível ${info.level}, ${pct}% do próximo`}
            >
              <svg aria-hidden viewBox="0 0 56 56" className="absolute inset-0 -rotate-90">
                <circle cx="28" cy="28" r="25" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3" />
                <circle
                  cx="28"
                  cy="28"
                  r="25"
                  fill="none"
                  stroke="#c4b5fd"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 25}
                  strokeDashoffset={2 * Math.PI * 25 * (1 - pct / 100)}
                  style={{ transition: "stroke-dashoffset .7s", filter: "drop-shadow(0 0 4px rgba(196,181,253,.6))" }}
                />
              </svg>
              {info.level}
            </span>
            <div className="min-w-0 flex-1 sm:max-w-[360px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold uppercase text-[#f3f0fb]" style={{ fontFamily: PASS_FONT, letterSpacing: "0.08em" }}>
                  Nível {info.level}
                  <span className="text-[#f3f0fb]/45"> / {PASS_LEVELS}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setXpHelpOpen(true)}
                  title="Como ganhar XP"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] tabular-nums text-[#f3f0fb]/80 hover:text-white"
                >
                  {info.into.toLocaleString("pt-BR")} / {info.need.toLocaleString("pt-BR")} XP
                  <CircleHelp className="h-3 w-3 opacity-60" />
                </button>
              </div>
              <div
                className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.09]"
                role="progressbar"
                aria-label="XP até o próximo nível"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{ width: `${pct}%`, background: "linear-gradient(90deg,#a78bfa,#c4b5fd 70%,#ece8fa)", boxShadow: "0 0 10px rgba(196,181,253,.6)" }}
                />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-[#f3f0fb]/55 [@media(max-height:700px)]:mt-1">
                <span className="[@media(max-height:700px)]:hidden">
                  {s.xp.toLocaleString("pt-BR")} XP no total
                  {phase === "active" && expectedLevel(now) > 0 ? ` · ritmo: nível ${expectedLevel(now)}` : ""}
                </span>
                {bonusAvailable(s) > 0 && (
                  <button type="button" onClick={() => void onClaimBonus()} disabled={busy} className="inline-flex items-center gap-1 font-semibold" style={{ color: GOLD }}>
                    <Gem className="h-3 w-3" /> Níveis bônus: +{bonusAvailable(s) * BONUS_ARLYS} ✦
                  </button>
                )}
                {boost && (
                  <span className="inline-flex items-center gap-1" style={{ color: SKY }}>
                    <Wind className="h-3 w-3" /> Vento a favor +50%
                  </span>
                )}
              </div>
            </div>
            <div className="flex w-full gap-2 sm:ml-auto sm:w-auto sm:shrink-0">
              {(claimSelected || pending > 0) && (
                <button
                  type="button"
                  onClick={() => (claimSelected ? void onClaim(sel.level, sel.track) : void onClaimAll())}
                  disabled={busy}
                  className="pass-fade-up relative inline-flex h-11 flex-1 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-3 text-[11px] font-bold uppercase text-[#1d1830] tracking-[0.04em] sm:px-5 sm:text-[12px] sm:tracking-[0.12em] transition hover:brightness-110 active:scale-95 disabled:opacity-60 sm:flex-none"
                  style={{ background: "#f3f0fb", fontFamily: PASS_FONT, boxShadow: "0 0 22px rgba(236,232,250,.35)" }}
                >
                  <Gift className="hidden h-4 w-4 shrink-0 min-[380px]:block" /> {primaryLabel}
                </button>
              )}
              {!s.premium ? (
                <button
                  type="button"
                  onClick={() => setConfirmBuy(true)}
                  disabled={busy || phase !== "active"}
                  className={`relative inline-flex h-11 flex-1 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-3 text-[11px] tracking-[0.04em] sm:px-5 sm:text-[12px] sm:tracking-[0.12em] font-bold uppercase text-[#1d1830] transition hover:brightness-110 active:scale-95 disabled:cursor-default disabled:opacity-75 disabled:hover:brightness-100 sm:flex-none ${phase === "active" ? "pass-shine" : ""}`}
                  style={{
                    background: "linear-gradient(135deg,#ddd3ff 0%,#c4b5fd 45%,#a78bfa 100%)",
                    fontFamily: PASS_FONT,
                    boxShadow: "0 0 24px rgba(167,139,250,.45), inset 0 1px 0 rgba(255,255,255,.5)",
                  }}
                  title={phase === "before" ? `Disponível a partir de ${startLabel}` : undefined}
                >
                  <Crown className="h-4 w-4" />
                  Comprar passe
                  {/* Com o "Resgatar" ao lado, o preço não cabe no celular: ele aparece na janela. */}
                  {phase === "active" && <span className={claimSelected || pending > 0 ? "hidden sm:inline" : undefined}>· {PREMIUM_PRICE} ✦</span>}
                </button>
              ) : (
                <span
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[11px] font-semibold uppercase tracking-[0.04em] sm:px-4 sm:text-[11.5px] sm:tracking-[0.12em]"
                  style={{ color: GOLD, borderColor: GOLD_DIM, background: "rgba(196,181,253,.08)", fontFamily: PASS_FONT }}
                >
                  <Crown className="h-3.5 w-3.5" /> Premium ativo
                </span>
              )}
            </div>
          </footer>
        </div>
      </section>

      {missionsOpen && (
        <PassSheet title="Missões da semana" onClose={() => setMissionsOpen(false)}>
          <p className="mb-3 text-[12px] text-white/55">300 XP cada · as não feitas continuam até o fim da temporada</p>
          <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
        </PassSheet>
      )}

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
          backdrop={splash}
          trackLabel={sel.track === "premium" ? "Premium" : "Grátis"}
        />
      )}

      {reveal && <ClaimReveal items={revealItems(reveal)} onClose={closeReveal} />}

      {xpHelpOpen && <XpHelp onClose={() => setXpHelpOpen(false)} />}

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
      className="pass-splash-in absolute inset-x-0 top-0 -z-20 h-[62%] overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)] sm:inset-0 sm:h-full sm:[mask-image:none]"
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

// Alturas das fileiras da trilha (Premium em cima, nível no meio, Grátis embaixo).
const ROW_CELL =
  "flex h-[78px] w-full items-center justify-center sm:h-[94px] [@media(max-height:700px)]:h-[62px]";
const ROW_MID = "h-8 shrink-0 [@media(max-height:700px)]:h-6";

function RowLabel({ track }: { track: Track }) {
  const premium = track === "premium";
  return (
    <div
      className={`flex h-[78px] flex-col items-center justify-center gap-1 sm:h-[94px] sm:flex-row sm:justify-start sm:gap-2 sm:pl-10 lg:pl-14 [@media(max-height:700px)]:h-[62px] ${premium ? "bg-[#c4b5fd]/[0.07]" : "bg-white/[0.025]"}`}
    >
      {premium ? (
        <Crown className="h-4 w-4 shrink-0" style={{ color: GOLD }} />
      ) : (
        <Gift className="h-4 w-4 shrink-0" style={{ color: SKY }} />
      )}
      <span
        className="text-[9px] font-semibold uppercase sm:text-[11px]"
        style={{ color: premium ? GOLD : SKY, letterSpacing: "0.12em", fontFamily: PASS_FONT }}
      >
        {premium ? "Premium" : "Grátis"}
      </span>
    </div>
  );
}

function HeaderIcon({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full border backdrop-blur-sm transition hover:scale-105 hover:bg-white/[0.08]"
      style={{ color: GOLD, borderColor: "rgba(196,181,253,.25)", background: "rgba(10,9,13,.45)" }}
    >
      {children}
    </button>
  );
}

function StatusPill({ state, level }: { state: CellState; level: number }) {
  const cfg =
    state === "claimed"
      ? { icon: <Check className="h-3.5 w-3.5" strokeWidth={3} />, text: "Resgatado", color: "#ece8fa", bg: "rgba(236,232,250,.12)" }
      : state === "ready"
        ? { icon: <Sparkles className="h-3.5 w-3.5" />, text: "Pronto para resgatar", color: "#1d1830", bg: GOLD }
        : state === "premium_locked"
          ? { icon: <Crown className="h-3.5 w-3.5" />, text: "Precisa do Passe Premium", color: GOLD, bg: "rgba(196,181,253,.14)" }
          : { icon: <Lock className="h-3.5 w-3.5" />, text: `Alcance o nível ${level}`, color: "rgba(243,240,251,.85)", bg: "rgba(10,9,13,.55)" };
  return (
    <span
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold backdrop-blur-sm"
      style={{ color: cfg.color, background: cfg.bg, boxShadow: state === "ready" ? "0 0 18px rgba(196,181,253,.55)" : "inset 0 0 0 1px rgba(255,255,255,.08)" }}
    >
      {cfg.icon} {cfg.text}
    </span>
  );
}

function Hex({ level, reached, current, selected }: { level: number; reached: boolean; current: boolean; selected: boolean }) {
  const clip = "polygon(18% 0, 82% 0, 100% 50%, 82% 100%, 18% 100%, 0 50%)";
  const edge = selected ? "#f3f0fb" : current || reached ? "#c4b5fd" : "rgba(243,240,251,.35)";
  return (
    <span
      className="relative grid h-[22px] w-[44px] place-items-center transition-transform"
      style={{ clipPath: clip, background: edge, transform: selected || current ? "scale(1.12)" : undefined }}
    >
      <span
        className="absolute inset-[1.5px] grid place-items-center text-[11.5px] font-semibold tabular-nums"
        style={{
          clipPath: clip,
          background: reached ? "#2a2342" : "#14131a",
          color: selected || current || reached ? "#f3f0fb" : "rgba(243,240,251,.6)",
        }}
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
  burst,
  premiumMissing,
  onSelect,
}: {
  reward: Reward;
  /** Ícone enviado pelo Admin para este prêmio. */
  art?: string;
  track: Track;
  state: CellState;
  selected: boolean;
  /** Acabou de ser resgatado: mostra o brilho. */
  burst: boolean;
  /** Item da fileira Premium e a pessoa ainda não tem o Premium. */
  premiumMissing: boolean;
  onSelect: () => void;
}) {
  const ready = state === "ready";
  const claimed = state === "claimed";
  const amount = reward.type === "arlys" || reward.type === "lp" ? reward.amount : null;
  const stateLabel = claimed ? "resgatado" : ready ? "pronto para resgatar" : state === "premium_locked" ? "precisa do Premium" : "bloqueado";
  // Bloqueado: apagado e sem cor. Precisa do Premium: um pouco apagado. Resgatado: suave.
  const iconStyle: React.CSSProperties =
    state === "locked"
      ? { opacity: 0.72, filter: "grayscale(.3)" }
      : state === "premium_locked"
        ? { opacity: 0.75 }
        : claimed
          ? { opacity: 0.55 }
          : {};
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`${rewardLabel(reward)} · ${track === "premium" ? "Premium" : "Grátis"} · ${stateLabel}`}
      aria-pressed={selected}
      className="group relative grid h-[64px] w-[64px] place-items-center rounded-xl transition-transform active:scale-95 sm:h-[80px] sm:w-[80px] [@media(max-height:700px)]:h-[52px] [@media(max-height:700px)]:w-[52px]"
      style={{
        boxShadow: selected ? "inset 0 0 0 1.5px #f3f0fb, 0 0 18px rgba(243,240,251,.18)" : undefined,
        background: selected ? "rgba(243,240,251,.06)" : undefined,
      }}
    >
      {burst && (
        <span aria-hidden className="pass-burst pointer-events-none absolute inset-[-6px] rounded-full" style={{ boxShadow: "0 0 0 3px #c4b5fd, 0 0 30px 6px rgba(196,181,253,.8)" }} />
      )}
      <span
        className={`relative grid h-[84%] w-[84%] place-items-center transition-transform group-hover:scale-110 ${ready ? "pass-ready" : ""}`}
        style={ready ? undefined : { filter: "drop-shadow(0 4px 8px rgba(0,0,0,.6))" }}
      >
        <span className="grid h-full w-full place-items-center transition-[opacity,filter] duration-500" style={iconStyle}>
          <RewardIcon reward={reward} accent={track === "premium" ? GOLD : SKY} size="md" bare plain art={art} fill />
        </span>
      </span>
      {amount != null && (
        <span
          className="absolute -bottom-0.5 right-0 text-[12px] font-semibold leading-none tabular-nums text-[#f3f0fb]"
          style={{ textShadow: "0 1px 4px rgba(0,0,0,.95)" }}
        >
          {amount}
        </span>
      )}
      {claimed ? (
        <span key={burst ? "novo" : "ok"} className={`absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full ${burst ? "pass-pop" : ""}`} style={{ background: "#c4b5fd", boxShadow: "0 0 0 2px #0a090d" }}>
          <Check className="h-3 w-3 text-[#14131a]" strokeWidth={3.5} />
        </span>
      ) : ready ? (
        <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full" style={{ background: "#f3f0fb", boxShadow: "0 0 0 2px #0a090d, 0 0 10px rgba(243,240,251,.7)" }}>
          <Gift className="h-3 w-3 text-[#1d1830]" strokeWidth={2.5} />
        </span>
      ) : premiumMissing ? (
        // Cadeado só onde falta o Premium; o resto bloqueado fica apenas mais apagado.
        <span
          className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full"
          style={{ background: "#14131a", boxShadow: `0 0 0 1px ${GOLD_DIM}` }}
          title="Precisa do Premium"
        >
          <Lock className="h-2.5 w-2.5" style={{ color: GOLD }} strokeWidth={2.5} />
        </span>
      ) : null}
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
  fill = false,
}: {
  reward: Reward;
  accent: string;
  size?: "sm" | "md" | "lg" | "hero";
  bare?: boolean;
  /** Sem moldura: ícone solto, como na trilha da Riot. */
  plain?: boolean;
  /** Ícone enviado pelo Admin (tem prioridade). */
  art?: string;
  /** Ocupa todo o espaço do pai (peças da trilha). */
  fill?: boolean;
}) {
  const px = size === "hero" ? 220 : size === "lg" ? 96 : size === "md" ? 46 : 38;
  const icon = size === "hero" ? "h-36 w-36" : size === "lg" ? "h-10 w-10" : size === "md" ? "h-8 w-8" : "h-6 w-6";
  const frame: React.CSSProperties = fill
    ? { width: "100%", height: "100%" }
    : plain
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

/** Janela do passe (abre de baixo no celular, centralizada no PC). */
function PassSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/80 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className="relative max-h-[88svh] w-full max-w-xl overflow-y-auto bg-[#0f0d14] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:rounded-md sm:px-7 sm:pb-6"
        style={{ boxShadow: `0 0 0 1px ${GOLD_DIM}, 0 30px 80px -20px rgba(0,0,0,.85)` }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" aria-label="Fechar" onClick={onClose} className="absolute right-3 top-3 grid h-9 w-9 place-items-center text-white/60 hover:text-white">
          <X className="h-4 w-4" />
        </button>
        <p className="text-[11.5px] font-semibold uppercase" style={{ color: "#b9a8f0", letterSpacing: "0.1em", fontFamily: PASS_FONT }}>
          {PASS_NAME}
        </p>
        <h3 className="mb-4 mt-1 text-[22px] font-semibold uppercase text-[#f3f0fb]" style={{ fontFamily: PASS_FONT, letterSpacing: "0.03em" }}>
          {title}
        </h3>
        {children}
      </div>
    </div>
  );
}

/** Janela "Como ganhar XP" (abre pelo ícone de ajuda, estilo Riot). */
function XpHelp({ onClose }: { onClose: () => void }) {
  return (
    <PassSheet title="Como ganhar XP" onClose={onClose}>
      <div className="border-t border-white/10 pt-4">
        <XpTable />
      </div>
      <p className="mt-4 border-t border-white/10 pt-3 text-[12px] text-white/55">
        Depois do nível {PASS_LEVELS}: +{BONUS_ARLYS} ✦ a cada {BONUS_XP_STEP.toLocaleString("pt-BR")} XP (até {BONUS_MAX}×).
      </p>
    </PassSheet>
  );
}

function ConfirmBuy({ balance, onCancel, onConfirm }: { balance: number; onCancel: () => void; onConfirm: () => void }) {
  const enough = balance >= PREMIUM_PRICE;
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-3xl bg-[#14111c] p-5 shadow-2xl" style={{ boxShadow: `0 0 0 1px ${GOLD_DIM}, 0 30px 80px -20px rgba(0,0,0,.8)` }}>
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase" style={{ color: GOLD, letterSpacing: "0.16em" }}>
          <Crown className="h-3.5 w-3.5" /> Passe Premium
        </p>
        <h3 className="mt-1.5 text-[19px] font-semibold text-foreground">Comprar o passe por {PREMIUM_PRICE} ✦?</h3>
        <ul className="mt-3 space-y-1.5 text-[13px] text-muted-foreground">
          {premiumPerks().map((t) => (
            <li key={t}>• {t}</li>
          ))}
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
            Comprar
          </button>
        </div>
      </div>
    </div>
  );
}
