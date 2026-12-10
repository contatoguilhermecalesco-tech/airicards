import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Clock, ShieldCheck, ShoppingBag, Swords } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { activatePowerup, consumePowerup, useWallet } from "@/lib/wallet-store";
import {
  POWERUPS,
  POWERUP_ORDER,
  formatRemaining,
  type PowerupDef,
  type PowerupId,
} from "@/lib/powerups";
import { isDefeated, isEnemy, isLearned, purgeEnemy, useStore } from "@/lib/flashcards-store";
import { PowerupEmblem } from "@/components/shop/ShopEmblems";
import { powerupPalette } from "@/components/shop/shop-visuals";

type Wallet = ReturnType<typeof useWallet>;

/** Relógio que atualiza a cada 30s (contagem do Dobrador de Arlys). */
function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

const USE_LABEL: Record<PowerupDef["use"], string> = {
  auto: "Automático",
  session: "Próxima revisão",
  timed: "Por tempo",
  instant: "Uso imediato",
  review: "Durante a revisão",
  missions: "Desafios diários",
};

function Emblem({ def, size = 52, dim = false }: { def: PowerupDef; size?: number; dim?: boolean }) {
  const p = powerupPalette(def.accent);
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-2xl ring-1 ring-inset ring-white/10 ${dim ? "opacity-45 grayscale-[0.6]" : ""}`}
      style={{ width: size + 12, height: size + 12, background: p.base }}
    >
      <PowerupEmblem effect={def.id} icon={def.icon} c={{ light: p.spark, mid: p.ring, glow: p.halo }} size={size} />
    </span>
  );
}

const PRIMARY =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-foreground px-4 text-[12.5px] font-semibold text-background transition hover:opacity-90 active:scale-[0.98] disabled:opacity-40";
const GHOST =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-white/10 px-4 text-[12.5px] font-medium text-foreground/80 transition hover:bg-white/[0.06] hover:text-foreground disabled:opacity-40";

export function PowerupShelf({ wallet }: { wallet: Wallet }) {
  const now = useNow();
  const cards = useStore((s) => s.cards);
  const [busy, setBusy] = useState<PowerupId | null>(null);
  const [confirm, setConfirm] = useState<PowerupId | null>(null);
  const [purgeOpen, setPurgeOpen] = useState(false);

  const count = (id: PowerupId) => wallet.powerups[id] ?? 0;
  const lpActive = wallet.activePowerup === "double_lp";
  const arlysUntil = wallet.boosts.double_arlys_until ?? 0;
  const arlysActive = arlysUntil > now;
  const shields = count("streak_shield");
  const freezeUntil = wallet.boosts.time_freeze_until ?? 0;
  const frozen = freezeUntil > now;

  const enemies = useMemo(
    () => cards.filter((c) => isEnemy(c) && !isDefeated(c) && !isLearned(c)),
    [cards],
  );

  const owned = POWERUP_ORDER.filter(
    (id) => count(id) > 0 || (id === "double_lp" && lpActive) || (id === "double_arlys" && arlysActive) || (id === "time_warp" && frozen),
  );
  const missing = POWERUP_ORDER.filter((id) => !owned.includes(id));

  async function run(id: PowerupId) {
    const def = POWERUPS[id];
    setBusy(id);
    try {
      const ok = await activatePowerup(id);
      if (!ok) throw new Error("not_activated");
      toast.success(`${def.name} ativado!`, {
        description:
          id === "double_lp"
            ? "Vale na sua próxima sessão de revisão."
            : id === "time_warp"
              ? "Tempo congelado por 72h: nada de perder LP por ficar sem estudar."
              : "Todo Arlys ganho nas próximas 24h vem em dobro.",
      });
    } catch {
      toast.error("Não foi possível usar agora", { description: "Confira se ainda há unidades no inventário." });
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  }

  async function purge(cardId: string) {
    setBusy("enemy_purge");
    const ok = await consumePowerup("enemy_purge");
    if (ok && purgeEnemy(cardId)) {
      toast.success("Inimiga purificada!", { description: "A carta voltou a ser uma carta comum." });
      setPurgeOpen(false);
    } else {
      toast.error("Não foi possível purificar essa carta.");
    }
    setBusy(null);
  }

  /** Estado + botão de cada power-up. */
  function actionFor(def: PowerupDef): { status?: React.ReactNode; button?: React.ReactNode } {
    const n = count(def.id);
    switch (def.id) {
      case "double_lp":
        if (lpActive)
          return {
            status: <Status tone="active" icon={<Check className="h-3 w-3" />}>Ativo · vale na próxima revisão</Status>,
            button: (
              <Link to="/review" className={PRIMARY}>
                Revisar agora <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ),
          };
        return {
          button: (
            <button className={PRIMARY} disabled={busy !== null || !!wallet.activePowerup} onClick={() => setConfirm(def.id)}>
              Ativar
            </button>
          ),
        };
      case "double_arlys":
        return {
          status: arlysActive ? (
            <Status tone="active" icon={<Clock className="h-3 w-3" />}>
              Ativo · {formatRemaining(arlysUntil - now)} restantes
            </Status>
          ) : undefined,
          button:
            n > 0 ? (
              <button className={arlysActive ? GHOST : PRIMARY} disabled={busy !== null} onClick={() => setConfirm(def.id)}>
                {arlysActive ? "+24h" : "Ativar"}
              </button>
            ) : undefined,
        };
      case "streak_shield":
        return {
          status: (
            <Status tone="active" icon={<ShieldCheck className="h-3 w-3" />}>
              Protegendo {n === 1 ? "1 dia" : `${n} dias`} · máx. {def.max}
            </Status>
          ),
        };
      case "second_chance":
        return {
          status: <Status tone="muted">Aparece quando você erra uma carta</Status>,
          button: (
            <Link to="/review" className={GHOST}>
              Revisar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ),
        };
      case "time_warp":
        return {
          status: frozen ? (
            <Status tone="active" icon={<Clock className="h-3 w-3" />}>
              Tempo congelado · {formatRemaining(freezeUntil - now)} restantes
            </Status>
          ) : undefined,
          button:
            n > 0 ? (
              <button className={frozen ? GHOST : PRIMARY} disabled={busy !== null} onClick={() => setConfirm(def.id)}>
                {frozen ? "+72h" : "Ativar"}
              </button>
            ) : undefined,
        };
      case "enemy_purge":
        return {
          status: (
            <Status tone="muted">
              {enemies.length === 0
                ? "Você não tem cartas inimigas"
                : `${enemies.length} inimiga${enemies.length === 1 ? "" : "s"} no baralho`}
            </Status>
          ),
          button: (
            <button className={PRIMARY} disabled={busy !== null || enemies.length === 0} onClick={() => setPurgeOpen(true)}>
              Escolher carta
            </button>
          ),
        };
      case "hint_arcana":
        return {
          status: <Status tone="muted">Botão “Dica” aparece antes de responder</Status>,
          button: (
            <Link to="/review" className={GHOST}>
              Revisar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ),
        };
      case "promo_amulet":
        return {
          status: (
            <Status tone="active" icon={<ShieldCheck className="h-3 w-3" />}>
              Protegendo sua próxima série · máx. {def.max}
            </Status>
          ),
        };
      case "mission_swap":
        return {
          status: <Status tone="muted">Toque em “Trocar” numa missão</Status>,
          button: (
            <Link to="/desafios" className={GHOST}>
              Ver desafios <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ),
        };
    }
  }

  const activeChips = [
    lpActive && { key: "lp", def: POWERUPS.double_lp, text: "LP em dobro na próxima revisão" },
    arlysActive && { key: "arlys", def: POWERUPS.double_arlys, text: `Arlys em dobro · ${formatRemaining(arlysUntil - now)}` },
    frozen && { key: "freeze", def: POWERUPS.time_warp, text: `Tempo congelado · ${formatRemaining(freezeUntil - now)}` },
    shields > 0 && {
      key: "shield",
      def: POWERUPS.streak_shield,
      text: `Sequência protegida · ${shields} ${shields === 1 ? "escudo" : "escudos"}`,
    },
  ].filter(Boolean) as { key: string; def: PowerupDef; text: string }[];

  const confirmDef = confirm ? POWERUPS[confirm] : null;

  return (
    <div className="space-y-7">
      {/* Ativos agora */}
      <section>
        <SectionTitle>Ativos agora</SectionTitle>
        {activeChips.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/[0.08] px-4 py-3.5 text-[12px] text-foreground/45">
            Nenhum bônus ligado. Ative um power-up abaixo para começar.
          </p>
        ) : (
          <div className="space-y-2">
            {activeChips.map((c) => (
              <div key={c.key} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
                <Emblem def={c.def} size={26} />
                <span className="min-w-0 flex-1 text-[12.5px] font-medium text-foreground/85">{c.text}</span>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Inventário */}
      <section>
        <SectionTitle count={owned.length}>Seus power-ups</SectionTitle>
        {owned.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-6 py-9 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-full border border-white/[0.1] bg-white/[0.04]">
              <ShoppingBag className="h-5 w-5 text-foreground/55" />
            </span>
            <p className="text-[13px] font-semibold text-foreground/90">Você ainda não tem power-ups</p>
            <p className="text-[11.5px] text-foreground/45">Compre na loja e eles aparecem aqui, prontos para usar.</p>
            <Link to="/shop" search={{ b: undefined }} className={`${PRIMARY} mt-2`}>
              Ir para a loja <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
            {owned.map((id, i) => {
              const def = POWERUPS[id];
              const { status, button } = actionFor(def);
              return (
                <div key={id} className={`flex gap-3.5 px-4 py-4 ${i > 0 ? "border-t border-white/[0.06]" : ""}`}>
                  <Emblem def={def} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[14px] font-semibold text-foreground">{def.name}</p>
                      <span className="shrink-0 rounded-full bg-white/[0.07] px-1.5 text-[10.5px] font-bold tabular-nums text-foreground/70">
                        ×{count(id)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] leading-[1.5] text-foreground/60">{def.effect}</p>
                    <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-foreground/35">{USE_LABEL[def.use]}</p>
                    {(status || button) && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">{status}</div>
                        {button}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Na loja */}
      {missing.length > 0 && (
        <section>
          <SectionTitle>Disponíveis na loja</SectionTitle>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {missing.map((id) => {
              const def = POWERUPS[id];
              return (
                <Link
                  key={id}
                  to="/shop" search={{ b: undefined }}
                  className="group flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-2.5 transition hover:border-white/[0.12] hover:bg-white/[0.04]"
                >
                  <Emblem def={def} size={28} dim />
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-semibold text-foreground/75 group-hover:text-foreground">
                      {def.name}
                    </span>
                    <span className="block text-[10.5px] text-foreground/40">{USE_LABEL[def.use]}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Confirmação (Dobrador de LP, Dobrador de Arlys, Portal Temporal) */}
      <Dialog open={!!confirmDef} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="max-w-[360px] rounded-[22px] border-white/[0.09] bg-[oklch(0.17_0.018_290/0.97)]">
          {confirmDef && (
            <>
              <DialogHeader className="items-center text-center">
                <Emblem def={confirmDef} size={64} />
                <DialogTitle className="pt-2 text-[17px]">
                  Ativar {confirmDef.name}?
                </DialogTitle>
                <DialogDescription className="text-[12.5px] leading-relaxed">
                  {confirmDef.id === "double_arlys" && arlysActive
                    ? `Soma mais 24h ao bônus (hoje faltam ${formatRemaining(arlysUntil - now)}).`
                    : confirmDef.id === "time_warp" && frozen
                      ? `Soma mais 72h ao tempo congelado (hoje faltam ${formatRemaining(freezeUntil - now)}).`
                      : confirmDef.effect}
                  <span className="mt-2 block text-foreground/45">Gasta 1 unidade. Depois de usado, não dá para desfazer.</span>
                </DialogDescription>
              </DialogHeader>
              <div className="mt-2 grid gap-2">
                <button
                  className="h-11 rounded-full bg-foreground text-[13.5px] font-semibold text-background transition hover:opacity-90 disabled:opacity-50"
                  disabled={busy !== null}
                  onClick={() => void run(confirmDef.id)}
                >
                  Ativar
                </button>
                <button
                  className="h-10 rounded-full text-[12.5px] font-medium text-foreground/60 transition hover:bg-white/[0.05] hover:text-foreground"
                  onClick={() => setConfirm(null)}
                >
                  Agora não
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Purga Inimiga: escolher a carta */}
      <Dialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <DialogContent className="max-w-[400px] rounded-[22px] border-white/[0.09] bg-[oklch(0.17_0.018_290/0.97)] p-0">
          <DialogHeader className="px-5 pb-3 pt-5 text-left">
            <DialogTitle className="text-[16px]">Qual inimiga purificar?</DialogTitle>
            <DialogDescription className="text-[12px]">
              A carta escolhida volta a ser comum. Gasta 1 Purga Inimiga.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto border-t border-white/[0.07] py-1">
            {enemies.map((c) => (
              <button
                key={c.id}
                disabled={busy !== null}
                onClick={() => void purge(c.id)}
                className="group flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-white/[0.04] disabled:opacity-50"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-rose-400/30 bg-rose-500/10 text-rose-300">
                  <Swords className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-foreground">{c.front}</span>
                  <span className="block truncate text-[11px] text-foreground/50">{c.back}</span>
                </span>
                <span className="shrink-0 text-[10.5px] tabular-nums text-foreground/40">{c.lapses ?? 0} erros</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SectionTitle({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div className="mb-2.5 flex items-center gap-2 px-1">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground/40">{children}</p>
      {typeof count === "number" && count > 0 && (
        <span className="rounded-full bg-white/[0.06] px-1.5 text-[9.5px] font-semibold tabular-nums text-foreground/50">
          {count}
        </span>
      )}
    </div>
  );
}

function Status({ children, icon, tone }: { children: React.ReactNode; icon?: React.ReactNode; tone: "active" | "muted" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11.5px] ${
        tone === "active" ? "font-medium text-emerald-300" : "text-foreground/45"
      }`}
    >
      {icon}
      {children}
    </span>
  );
}
