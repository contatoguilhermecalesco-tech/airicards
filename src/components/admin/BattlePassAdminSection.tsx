// Admin → Passe da Temporada: criar e editar o passe inteiro de dentro do app.
// O rascunho fica em app_settings.battle_pass_draft (só o Admin vê) e o
// "Publicar" grava em app_settings.battle_pass (vale para todos na hora).
// "Programar" grava em battle_pass_next: entra sozinho no dia de início, e o
// passe que saiu fica em battle_pass_prev para entregar os prêmios esquecidos.
import { useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChevronDown, ExternalLink, ImagePlus, Loader2, Plus, Sparkles, Trash2, Upload, X } from "lucide-react";
import { setSetting, useAppSettings } from "@/lib/app-settings";
import {
  DEFAULT_XP_TABLE,
  DEFAULT_FRAME,
  type ArtFrame,
  PASS_SLOT_LABEL,
  artKey,
  currentPassConfig,
  defaultPassConfig,
  parsePassConfig,
  resolveLivePass,
  rewardLabel,
  type PassConfig,
  type Reward,
  type Track,
  type XpSource,
  type PowerupId,
} from "@/lib/battle-pass";
import { passNow } from "@/lib/battle-pass-config";
import { POWERUPS, POWERUP_ORDER } from "@/lib/powerups";
import { listDynamicCosmetics, refreshCosmeticRegistry, useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";
import { uploadPassArt } from "@/lib/shop-upload";
import { updateShopItem } from "@/lib/shop";
import { confirmAction } from "@/components/ConfirmAction";
import { CosmeticCreatorModal } from "./CosmeticCreatorModal";

type Tab = "geral" | "niveis" | "xp";

const field =
  "h-9 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 text-[13px] text-foreground outline-none focus:border-white/30";
const label = "mb-1 block text-[11px] font-medium text-muted-foreground";
const smallBtn =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-medium text-foreground transition hover:bg-white/[0.08] disabled:opacity-50";

const clone = (c: PassConfig): PassConfig => JSON.parse(JSON.stringify(c));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function nextSeasonId(id: string): string {
  const m = /^(.*?)(\d+)$/.exec(id);
  return m ? `${m[1]}${Number(m[2]) + 1}` : `${id}-2`;
}

export function BattlePassAdminSection() {
  const settings = useAppSettings();
  const published = useMemo(() => parsePassConfig(settings.battle_pass), [settings.battle_pass]);
  const savedDraft = useMemo(() => parsePassConfig(settings.battle_pass_draft), [settings.battle_pass_draft]);
  const next = useMemo(() => parsePassConfig(settings.battle_pass_next), [settings.battle_pass_next]);
  const live = resolveLivePass(published, next, passNow()) ?? defaultPassConfig();
  /** O próximo, se ainda não entrou. */
  const scheduled = next && next.start > live.start ? next : null;

  const [draft, setDraft] = useState<PassConfig>(() => clone(savedDraft ?? published ?? currentPassConfig()));
  const [tab, setTab] = useState<Tab>("geral");
  const [busy, setBusy] = useState<null | "save" | "publish" | "cancel">(null);

  const differsFromLive = !same(draft, live);
  const isScheduled = !!scheduled && same(draft, scheduled);
  const dirtyVsSaved = differsFromLive && !isScheduled && !same(draft, savedDraft ?? live);
  const newSeason = draft.seasonId !== live.seasonId;
  const futureSeason = newSeason && draft.start > live.start && draft.start > todayYmd();

  const update = (fn: (d: PassConfig) => void) =>
    setDraft((prev) => {
      const next = clone(prev);
      fn(next);
      return next;
    });

  function validate(): string | null {
    if (!draft.seasonId.trim()) return "Preencha o ID da temporada.";
    if (!draft.name.trim()) return "Preencha o nome do passe.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.start) || !/^\d{4}-\d{2}-\d{2}$/.test(draft.end)) return "Confira as datas.";
    if (draft.end < draft.start) return "A data de fim está antes do início.";
    if (!draft.levels.length) return "O passe precisa de pelo menos 1 nível.";
    const empty = draft.levels.findIndex((l) => !l.free.length && !l.premium.length);
    if (empty >= 0) return `O nível ${empty + 1} está sem prêmio.`;
    const badCos = draft.levels.findIndex((l) => [...l.free, ...l.premium].some((r) => r.type === "cosmetic" && !r.key));
    if (badCos >= 0) return `O nível ${badCos + 1} tem um cosmético sem chave.`;
    return null;
  }

  async function saveDraft() {
    setBusy("save");
    try {
      await setSetting("battle_pass_draft", draft);
      toast.success("Rascunho salvo", { description: "Os jogadores ainda veem o passe publicado." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(null);
    }
  }

  /** Grava o passe valendo e guarda o anterior, para ninguém perder prêmio não resgatado. */
  async function writeLive(cfg: PassConfig) {
    const old = published ?? defaultPassConfig();
    if (old.seasonId !== cfg.seasonId) await setSetting("battle_pass_prev", old);
    await setSetting("battle_pass", cfg);
  }

  async function schedule() {
    const err = validate();
    if (err) return toast.error(err);
    if (draft.start <= live.end) {
      return toast.error(`O passe atual vai até ${fmt(live.end)}. O próximo precisa começar depois disso.`);
    }
    const ok = await confirmAction({
      title: scheduled ? "Trocar o passe programado?" : "Programar o próximo passe?",
      subject: draft.name,
      description: `Entra sozinho em ${fmt(draft.start)} e vai até ${fmt(draft.end)}. Até lá, o passe atual continua igual. Na virada, o progresso começa do zero, e quem esqueceu prêmios do passe atual recebe tudo.`,
      confirmLabel: "Programar",
      kind: "warn",
    });
    if (!ok) return;
    setBusy("publish");
    try {
      // O atual também pode ter entrado por programação: vira o publicado antes de dar lugar ao novo.
      if (published?.seasonId !== live.seasonId) await writeLive(live);
      await setSetting("battle_pass_next", draft);
      await setSetting("battle_pass_draft", draft);
      toast.success("Passe programado", { description: `Entra sozinho em ${fmt(draft.start)}.` });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível programar.");
    } finally {
      setBusy(null);
    }
  }

  async function cancelSchedule() {
    const ok = await confirmAction({
      title: "Cancelar a programação?",
      subject: scheduled?.name,
      description: "Ele não entra mais sozinho. O conteúdo fica salvo como rascunho.",
      confirmLabel: "Cancelar programação",
      kind: "warn",
    });
    if (!ok || !scheduled) return;
    setBusy("cancel");
    try {
      if (!dirtyVsSaved) {
        await setSetting("battle_pass_draft", scheduled);
        setDraft(clone(scheduled));
      }
      await setSetting("battle_pass_next", {});
      toast.success("Programação cancelada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível cancelar.");
    } finally {
      setBusy(null);
    }
  }

  async function edit(cfg: PassConfig) {
    if (dirtyVsSaved && !(await confirmAction({ title: "Descartar as mudanças não salvas?", description: `Você vai passar a editar ${cfg.name}.`, confirmLabel: "Descartar", kind: "warn" }))) return;
    setDraft(clone(cfg));
    setTab("geral");
  }

  async function publish() {
    const err = validate();
    if (err) return toast.error(err);
    const ok = await confirmAction({
      title: "Publicar o passe?",
      subject: draft.name,
      description: newSeason
        ? `Temporada nova (${draft.seasonId}): o progresso de todos começa do zero neste passe. Vale de ${fmt(draft.start)} a ${fmt(draft.end)}.`
        : `Mesma temporada (${draft.seasonId}): o progresso de todos continua. As mudanças aparecem na hora para os jogadores.`,
      confirmLabel: "Publicar",
      kind: "warn",
    });
    if (!ok) return;
    setBusy("publish");
    try {
      await writeLive(draft);
      // O programado que já entrou (ou que acabou de ser publicado) não precisa mais ficar na fila.
      if (next && !(next.start > draft.start && next.seasonId !== draft.seasonId)) await setSetting("battle_pass_next", {});
      await setSetting("battle_pass_draft", draft);
      toast.success("Passe publicado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível publicar.");
    } finally {
      setBusy(null);
    }
  }

  async function startNew() {
    const ok = await confirmAction({
      title: "Começar um passe novo?",
      description:
        "Cria um rascunho da próxima temporada, copiando os níveis do passe atual para você editar. Quando estiver pronto, toque em Programar: ele entra sozinho no dia.",
      confirmLabel: "Começar",
    });
    if (!ok) return;
    const base = clone(live);
    const end = new Date(`${live.end}T12:00:00`);
    const start = new Date(end);
    start.setDate(start.getDate() + 1);
    const newEnd = new Date(start);
    newEnd.setMonth(newEnd.getMonth() + 3);
    newEnd.setDate(newEnd.getDate() - 1);
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setDraft({
      ...base,
      seasonId: nextSeasonId(live.seasonId),
      name: "Novo passe",
      start: iso(start),
      end: iso(newEnd),
      art: { rewards: {} },
    });
    setTab("geral");
  }

  async function discard() {
    const ok = await confirmAction({
      title: "Descartar o rascunho?",
      description: "Volta para o passe publicado. O que não foi salvo se perde.",
      confirmLabel: "Descartar",
      kind: "warn",
    });
    if (!ok) return;
    setDraft(clone(live));
    try {
      await setSetting("battle_pass_draft", {}); // a coluna não aceita nulo
    } catch {
      /* segue: o rascunho local já foi descartado */
    }
  }

  return (
    <div className="space-y-4 pt-4">
      {/* Situação */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[12.5px]">
        <p className="text-muted-foreground">
          Valendo agora para os jogadores:{" "}
          <span className="font-semibold text-foreground">
            {live.name} ({live.seasonId})
          </span>{" "}
          · {fmt(live.start)} a {fmt(live.end)} · {live.levels.length} níveis
          {!published && " · Passe 1 do código (nada publicado ainda)"}
        </p>
        <p className="mt-1 text-muted-foreground">
          Editando:{" "}
          <span className="font-semibold text-foreground">
            {draft.name} ({draft.seasonId})
          </span>
          {newSeason ? " · temporada nova" : ""}
          {isScheduled ? " · programado" : differsFromLive ? " · com mudanças ainda não publicadas" : " · igual ao publicado"}
        </p>
        {scheduled && (
          <p className="mt-2 rounded-lg bg-sky-400/10 px-3 py-2 text-sky-200">
            Próximo programado: <span className="font-semibold">{scheduled.name}</span> · entra sozinho em {fmt(scheduled.start)}
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="button" className={smallBtn} onClick={() => void startNew()}>
            <Plus className="h-3.5 w-3.5" /> Começar passe novo
          </button>
          {differsFromLive && (
            <button type="button" className={smallBtn} onClick={() => void discard()}>
              <X className="h-3.5 w-3.5" /> Descartar rascunho
            </button>
          )}
          {scheduled && !isScheduled && (
            <button type="button" className={smallBtn} onClick={() => void edit(scheduled)}>
              Editar o programado
            </button>
          )}
          {newSeason && (
            <button type="button" className={smallBtn} onClick={() => void edit(live)}>
              Editar o atual
            </button>
          )}
          {scheduled && (
            <button type="button" className={smallBtn} disabled={!!busy} onClick={() => void cancelSchedule()}>
              <X className="h-3.5 w-3.5" /> Cancelar programação
            </button>
          )}
          <Link to="/passe" className={smallBtn}>
            <ExternalLink className="h-3.5 w-3.5" /> Ver o passe publicado
          </Link>
        </div>
      </div>

      {/* Abas */}
      <div className="flex gap-1 rounded-xl bg-white/[0.04] p-1">
        {(
          [
            ["geral", "Geral e fundo"],
            ["niveis", `Níveis e prêmios (${draft.levels.length})`],
            ["xp", "XP das ações"],
          ] as [Tab, string][]
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`h-9 flex-1 rounded-lg text-[12.5px] font-semibold transition ${tab === k ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "geral" && <GeneralTab draft={draft} update={update} liveSeasonId={live.seasonId} />}
      {tab === "niveis" && <LevelsTab draft={draft} update={update} />}
      {tab === "xp" && <XpTab draft={draft} update={update} />}

      {/* Salvar / publicar */}
      <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#121018]/95 p-2.5 backdrop-blur">
        <p className="mr-auto text-[11.5px] text-muted-foreground">
          {dirtyVsSaved ? "Há mudanças não salvas." : "Tudo salvo."}
        </p>
        <button type="button" className={smallBtn} disabled={!!busy || !dirtyVsSaved} onClick={() => void saveDraft()}>
          {busy === "save" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Salvar rascunho
        </button>
        <button
          type="button"
          disabled={!!busy || !differsFromLive || isScheduled}
          onClick={() => void (futureSeason ? schedule() : publish())}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold text-[#1a1406] disabled:opacity-50"
          style={{ background: "#c4b5fd" }}
        >
          {busy === "publish" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{" "}
          {isScheduled ? "Programado" : futureSeason ? `Programar para ${fmt(draft.start).slice(0, 5)}` : "Publicar"}
        </button>
      </div>
    </div>
  );
}

function todayYmd() {
  const d = passNow();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmt(ymd: string) {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

type EditProps = { draft: PassConfig; update: (fn: (d: PassConfig) => void) => void };

/* -------------------------------- Geral -------------------------------- */

function GeneralTab({ draft, update, liveSeasonId }: EditProps & { liveSeasonId: string }) {
  const totalXp = draft.levels.reduce((s, l) => s + l.xp, 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className={label}>Nome do passe</span>
          <input className={field} value={draft.name} onChange={(e) => update((d) => void (d.name = e.target.value))} />
        </div>
        <div>
          <span className={label}>ID da temporada</span>
          <input className={field} value={draft.seasonId} onChange={(e) => update((d) => void (d.seasonId = e.target.value.trim()))} />
          <p className="mt-1 text-[10.5px] text-muted-foreground">
            {draft.seasonId === liveSeasonId
              ? "Mesmo ID do publicado: o progresso dos jogadores continua."
              : "ID novo: ao publicar, o progresso de todos começa do zero."}
          </p>
        </div>
        <div>
          <span className={label}>Começa em</span>
          <input type="date" className={field} value={draft.start} onChange={(e) => update((d) => void (d.start = e.target.value))} />
        </div>
        <div>
          <span className={label}>Termina em (último dia)</span>
          <input type="date" className={field} value={draft.end} onChange={(e) => update((d) => void (d.end = e.target.value))} />
        </div>
        <div>
          <span className={label}>Preço do Passe Premium (✦)</span>
          <NumberInput value={draft.premiumPrice} min={0} onChange={(v) => update((d) => void (d.premiumPrice = v))} />
        </div>
        <div className="rounded-lg bg-white/[0.03] p-2.5 text-[12px] text-muted-foreground">
          {draft.levels.length} níveis · {totalXp.toLocaleString("pt-BR")} XP para completar
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[12.5px] font-semibold text-foreground">Depois do último nível</p>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <span className={label}>A cada (XP)</span>
            <NumberInput value={draft.bonus.step} min={1} onChange={(v) => update((d) => void (d.bonus.step = v))} />
          </div>
          <div>
            <span className={label}>Ganha (✦)</span>
            <NumberInput value={draft.bonus.arlys} min={0} onChange={(v) => update((d) => void (d.bonus.arlys = v))} />
          </div>
          <div>
            <span className={label}>Até (vezes)</span>
            <NumberInput value={draft.bonus.max} min={0} onChange={(v) => update((d) => void (d.bonus.max = v))} />
          </div>
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[12.5px] font-semibold text-foreground">Fundo da temporada</p>
        <p className="mb-2 text-[11.5px] text-muted-foreground">
          Arte grande atrás do passe (16:9). Prêmios com splash própria trocam o fundo quando são escolhidos.
        </p>
        <ArtSlot
          url={draft.art.background}
          wide
          onUpload={async (file) => {
            const url = await uploadPassArt(draft.seasonId, "fundo", file, "wallpaper");
            update((d) => void (d.art.background = url));
          }}
          onRemove={() => update((d) => void delete d.art.background)}
        />
        {draft.art.background && (
          <FramePicker
            url={draft.art.background}
            value={draft.art.backgroundFrame ?? DEFAULT_FRAME}
            onChange={(v) => update((d) => void (d.art.backgroundFrame = v))}
          />
        )}
      </div>
    </div>
  );
}

/* -------------------------------- Níveis ------------------------------- */

function LevelsTab({ draft, update }: EditProps) {
  const [open, setOpen] = useState<number | null>(0);
  const [bulk, setBulk] = useState({ from: 1, to: draft.levels.length, xp: 750 });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2 rounded-xl bg-white/[0.03] p-2.5">
        <p className="w-full text-[11.5px] text-muted-foreground">XP em massa: muda a barra de vários níveis de uma vez.</p>
        <div className="w-20">
          <span className={label}>Do nível</span>
          <NumberInput value={bulk.from} min={1} onChange={(v) => setBulk((b) => ({ ...b, from: v }))} />
        </div>
        <div className="w-20">
          <span className={label}>Até</span>
          <NumberInput value={bulk.to} min={1} onChange={(v) => setBulk((b) => ({ ...b, to: v }))} />
        </div>
        <div className="w-24">
          <span className={label}>XP cada</span>
          <NumberInput value={bulk.xp} min={1} onChange={(v) => setBulk((b) => ({ ...b, xp: v }))} />
        </div>
        <button
          type="button"
          className={smallBtn}
          onClick={() =>
            update((d) => {
              for (let i = Math.max(1, bulk.from); i <= Math.min(d.levels.length, bulk.to); i++) d.levels[i - 1].xp = bulk.xp;
            })
          }
        >
          Aplicar
        </button>
      </div>

      <ul className="space-y-2">
        {draft.levels.map((lv, i) => {
          const isOpen = open === i;
          const summary = (t: Track) => lv[t].map(rewardLabel).join(" + ") || "—";
          return (
            <li key={i} className="rounded-xl border border-white/10 bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
              >
                <span className="grid h-7 w-9 shrink-0 place-items-center rounded-md bg-white/[0.06] text-[12px] font-semibold tabular-nums">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 text-[12px] leading-tight">
                  <span className="block truncate text-foreground">
                    <span className="text-sky-300">Grátis:</span> {summary("free")}
                  </span>
                  <span className="block truncate text-foreground">
                    <span style={{ color: "#c4b5fd" }}>Premium:</span> {summary("premium")}
                  </span>
                </span>
                <span className="shrink-0 text-[11.5px] tabular-nums text-muted-foreground">{lv.xp} XP</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="space-y-3 border-t border-white/10 p-3">
                  <div className="flex items-end gap-2">
                    <div className="w-28">
                      <span className={label}>XP para liberar</span>
                      <NumberInput value={lv.xp} min={1} onChange={(v) => update((d) => void (d.levels[i].xp = v))} />
                    </div>
                  </div>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {(["free", "premium"] as Track[]).map((t) => (
                      <TrackEditor key={t} draft={draft} update={update} index={i} track={t} />
                    ))}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={smallBtn}
          onClick={() => {
            update((d) => d.levels.push({ xp: d.levels[d.levels.length - 1]?.xp ?? 750, free: [{ type: "arlys", amount: 30 }], premium: [{ type: "arlys", amount: 40 }] }));
            setOpen(draft.levels.length);
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar nível {draft.levels.length + 1}
        </button>
        {draft.levels.length > 1 && (
          <button
            type="button"
            className={smallBtn}
            onClick={async () => {
              const ok = await confirmAction({
                title: `Remover o nível ${draft.levels.length}?`,
                description: "Tira o último nível e os prêmios dele do rascunho.",
                confirmLabel: "Remover",
                kind: "warn",
              });
              if (ok) update((d) => void d.levels.pop());
            }}
          >
            <Trash2 className="h-3.5 w-3.5" /> Remover o último nível
          </button>
        )}
      </div>
    </div>
  );
}

function TrackEditor({ draft, update, index, track }: EditProps & { index: number; track: Track }) {
  const rewards = draft.levels[index][track];
  const key = artKey(index + 1, track);
  const art = draft.art.rewards[key] ?? {};
  const setArt = (patch: { icon?: string | null; splash?: string | null; splashFrame?: ArtFrame }) =>
    update((d) => {
      const cur = { ...(d.art.rewards[key] ?? {}) };
      if (patch.icon !== undefined) {
        if (patch.icon) cur.icon = patch.icon;
        else delete cur.icon;
      }
      if (patch.splash !== undefined) {
        if (patch.splash) cur.splash = patch.splash;
        else {
          delete cur.splash;
          delete cur.splashFrame;
        }
      }
      if (patch.splashFrame !== undefined) cur.splashFrame = patch.splashFrame;
      if (cur.icon || cur.splash) d.art.rewards[key] = cur;
      else delete d.art.rewards[key];
    });
  const accent = track === "premium" ? "#c4b5fd" : "#93c5fd";
  return (
    <div className="rounded-xl bg-white/[0.03] p-2.5" style={{ boxShadow: `inset 0 0 0 1px ${accent}33` }}>
      <p className="mb-2 text-[11px] font-bold uppercase" style={{ color: accent, letterSpacing: "0.1em" }}>
        {track === "premium" ? "Premium" : "Grátis"}
      </p>
      <div className="space-y-2">
        {rewards.map((r, ri) => (
          <RewardEditor
            key={ri}
            reward={r}
            onChange={(nr) => update((d) => void (d.levels[index][track][ri] = nr))}
            onRemove={() => update((d) => void d.levels[index][track].splice(ri, 1))}
          />
        ))}
        {rewards.length < 4 && (
          <button
            type="button"
            className={smallBtn}
            onClick={() => update((d) => void d.levels[index][track].push({ type: "arlys", amount: 30 }))}
          >
            <Plus className="h-3.5 w-3.5" /> Prêmio
          </button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div>
          <span className={label}>Ícone na trilha (PNG transparente)</span>
          <ArtSlot
            url={art.icon}
            onUpload={async (file) => setArt({ icon: await uploadPassArt(draft.seasonId, `${index + 1}-${track}-icone`, file, "icon") })}
            onRemove={() => setArt({ icon: null })}
          />
        </div>
        <div>
          <span className={label}>Splash (fundo quando escolhido)</span>
          <ArtSlot
            url={art.splash}
            wide
            onUpload={async (file) => setArt({ splash: await uploadPassArt(draft.seasonId, `${index + 1}-${track}-splash`, file, "wallpaper") })}
            onRemove={() => setArt({ splash: null })}
          />
        </div>
        {art.splash && (
          <div className="col-span-2">
            <FramePicker url={art.splash} value={art.splashFrame ?? DEFAULT_FRAME} onChange={(v) => setArt({ splashFrame: v })} />
          </div>
        )}
      </div>
    </div>
  );
}

const TYPE_LABEL: Record<Reward["type"], string> = {
  arlys: "Arlys ✦",
  lp: "LP",
  powerup: "Power-up",
  pack: "Pacote de cartas",
  chest: "Baú do passe",
  cosmetic: "Cosmético",
};

function RewardEditor({ reward, onChange, onRemove }: { reward: Reward; onChange: (r: Reward) => void; onRemove: () => void }) {
  useCosmeticRegistryVersion();
  const [creating, setCreating] = useState(false);
  const cosmetics = listDynamicCosmetics().sort((a, b) => a.slot.localeCompare(b.slot) || a.name.localeCompare(b.name));

  function setType(type: Reward["type"]) {
    if (type === reward.type) return;
    if (type === "arlys" || type === "lp") onChange({ type, amount: type === "arlys" ? 30 : 25 });
    else if (type === "powerup") onChange({ type, id: "streak_shield" });
    else if (type === "pack" || type === "chest") onChange({ type });
    else onChange({ type: "cosmetic", slot: "title", key: "", name: "" });
  }

  const regKey = reward.type === "cosmetic" ? `${reward.slot}:${reward.key}` : "";
  const inRegistry = reward.type === "cosmetic" && cosmetics.some((c) => c.walletKey === regKey);

  return (
    <div className="rounded-lg bg-black/20 p-2">
      <div className="flex gap-2">
        <select className={field} value={reward.type} onChange={(e) => setType(e.target.value as Reward["type"])}>
          {(Object.keys(TYPE_LABEL) as Reward["type"][]).map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        {(reward.type === "arlys" || reward.type === "lp") && (
          <div className="w-24 shrink-0">
            <NumberInput value={reward.amount} min={1} onChange={(v) => onChange({ ...reward, amount: v })} />
          </div>
        )}
        <button type="button" aria-label="Remover prêmio" onClick={onRemove} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-white/[0.06] hover:text-foreground">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {reward.type === "powerup" && (
        <select className={`${field} mt-2`} value={reward.id} onChange={(e) => onChange({ type: "powerup", id: e.target.value as PowerupId })}>
          {POWERUP_ORDER.map((id) => (
            <option key={id} value={id}>
              {POWERUPS[id].name}
            </option>
          ))}
        </select>
      )}
      {reward.type === "pack" && (
        <p className="mt-1.5 text-[11px] text-muted-foreground">Um deck da loja que a pessoa ainda não tem (se tiver todos, vira 40 ✦).</p>
      )}
      {reward.type === "chest" && (
        <p className="mt-1.5 text-[11px] text-muted-foreground">Um cosmético comum ou raro que a pessoa ainda não tem (se tiver todos, vira 40 ✦).</p>
      )}

      {reward.type === "cosmetic" && (
        <div className="mt-2 space-y-2">
          <select
            className={field}
            value={inRegistry ? regKey : "__manual"}
            onChange={(e) => {
              const c = cosmetics.find((x) => x.walletKey === e.target.value);
              if (c) onChange({ type: "cosmetic", slot: c.slot, key: c.key, name: c.name });
              else if (inRegistry) onChange({ type: "cosmetic", slot: reward.slot, key: "", name: "" });
            }}
          >
            <option value="__manual">Outro (digitar slot e chave)…</option>
            {cosmetics.map((c) => (
              <option key={c.walletKey} value={c.walletKey}>
                {PASS_SLOT_LABEL[c.slot] ?? c.slot} · {c.name}
              </option>
            ))}
          </select>
          {!inRegistry && (
            <div className="grid grid-cols-2 gap-2">
              <select className={field} value={reward.slot} onChange={(e) => onChange({ ...reward, slot: e.target.value })}>
                {Object.entries(PASS_SLOT_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                className={field}
                placeholder="chave (ex.: s2_cometa)"
                value={reward.key}
                onChange={(e) => onChange({ ...reward, key: e.target.value.trim().replace(/[^a-zA-Z0-9_-]/g, "_") })}
              />
              <input
                className={`${field} col-span-2`}
                placeholder="Nome que aparece no passe"
                value={reward.name}
                onChange={(e) => onChange({ ...reward, name: e.target.value })}
              />
            </div>
          )}
          <button type="button" className={smallBtn} onClick={() => setCreating(true)}>
            <Sparkles className="h-3.5 w-3.5" /> Criar cosmético novo
          </button>
          <p className="text-[10.5px] text-muted-foreground">
            O cosmético criado aqui fica fora da loja: só dá para ganhar pelo passe.
          </p>
        </div>
      )}

      {creating && (
        <CosmeticCreatorModal
          onClose={() => setCreating(false)}
          onCreated={async (item) => {
            setCreating(false);
            const p = item.payload as { slot?: string; key?: string };
            if (p.slot && p.key) onChange({ type: "cosmetic", slot: p.slot, key: p.key, name: item.name });
            try {
              await updateShopItem(item.id, { active: false });
              await refreshCosmeticRegistry();
              toast.success(`${item.name} criado`, { description: "Fora da loja: só pelo passe." });
            } catch {
              toast.error("O cosmético foi criado, mas não consegui tirar da loja. Desative em Itens da Loja.");
            }
          }}
        />
      )}
    </div>
  );
}

/* --------------------------------- XP ---------------------------------- */

function XpTab({ draft, update }: EditProps) {
  return (
    <div className="space-y-2">
      <p className="text-[11.5px] text-muted-foreground">
        Quanto XP cada ação dá e o limite por dia (vazio = sem limite). Vale para o passe que você publicar.
      </p>
      <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/10">
        {(Object.keys(DEFAULT_XP_TABLE) as XpSource[]).map((k) => {
          const r = draft.xpTable[k] ?? { xp: DEFAULT_XP_TABLE[k].xp, dailyCap: DEFAULT_XP_TABLE[k].dailyCap };
          return (
            <li key={k} className="flex items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1 text-[12.5px] text-foreground">{DEFAULT_XP_TABLE[k].label}</span>
              <div className="w-20">
                <NumberInput value={r.xp} min={0} suffix="XP" onChange={(v) => update((d) => void (d.xpTable[k] = { ...r, xp: v }))} />
              </div>
              <div className="w-24">
                <NumberInput
                  value={r.dailyCap ?? 0}
                  min={0}
                  suffix="/dia"
                  emptyZero
                  onChange={(v) => update((d) => void (d.xpTable[k] = { ...r, dailyCap: v > 0 ? v : undefined }))}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------ Componentes ---------------------------- */

function NumberInput({
  value,
  min,
  onChange,
  suffix,
  emptyZero,
}: {
  value: number;
  min: number;
  onChange: (v: number) => void;
  suffix?: string;
  emptyZero?: boolean;
}) {
  return (
    <div className="relative">
      <input
        type="number"
        inputMode="numeric"
        className={`${field} tabular-nums ${suffix ? "pr-9" : ""}`}
        value={emptyZero && value === 0 ? "" : value}
        min={min}
        onChange={(e) => {
          const n = e.target.value === "" ? 0 : Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.max(min, Math.round(n)));
        }}
      />
      {suffix && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10.5px] text-muted-foreground">{suffix}</span>}
    </div>
  );
}

function ArtSlot({
  url,
  wide,
  onUpload,
  onRemove,
}: {
  url?: string;
  wide?: boolean;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <label
        className={`relative grid shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-white/15 bg-black/30 text-muted-foreground hover:border-white/30 ${wide ? "aspect-video w-full max-w-[220px]" : "h-16 w-16"}`}
      >
        {url ? <img src={url} alt="" className={`h-full w-full ${wide ? "object-cover" : "object-contain"}`} /> : busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
        <input
          type="file"
          accept="image/png,image/webp,image/jpeg"
          className="hidden"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            try {
              await onUpload(file);
              toast.success("Imagem enviada", { description: "Salve o rascunho ou publique para guardar." });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Não foi possível enviar a imagem.");
            } finally {
              setBusy(false);
            }
          }}
        />
        {url && busy && (
          <span className="absolute inset-0 grid place-items-center bg-black/60">
            <Loader2 className="h-4 w-4 animate-spin" />
          </span>
        )}
      </label>
      {url ? (
        <button type="button" onClick={onRemove} className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          Tirar
        </button>
      ) : (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground">
          <Upload className="h-3 w-3" /> Toque para enviar
        </span>
      )}
    </div>
  );
}

/** Prévia do recorte, igual ao palco do passe. */
function FramePreview({ url, x, y, z, w, h, fade }: { url: string; x: number; y: number; z: number; w: number; h: number; fade?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-md bg-black" style={{ width: w, height: h }}>
      <img
        src={url}
        alt=""
        draggable={false}
        className="h-full w-full object-cover"
        style={{ objectPosition: `${x}% ${y}%`, transformOrigin: `${x}% ${y}%`, transform: `scale(${z})` }}
      />
      {fade && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-black" />}
    </div>
  );
}

/**
 * Enquadramento da arte larga: posição (horizontal e vertical) e zoom, com
 * ajuste separado para celular e PC. Arrastar a prévia também move a arte.
 */
function FramePicker({ url, value, onChange }: { url: string; value: ArtFrame; onChange: (v: ArtFrame) => void }) {
  const [device, setDevice] = useState<"m" | "d">("m");
  const x = device === "m" ? value.mx : value.dx;
  const y = device === "m" ? value.my : value.dy;
  const z = device === "m" ? value.mz : value.dz;
  const set = (patch: Partial<{ x: number; y: number; z: number }>) =>
    onChange(
      device === "m"
        ? { ...value, mx: patch.x ?? value.mx, my: patch.y ?? value.my, mz: patch.z ?? value.mz }
        : { ...value, dx: patch.x ?? value.dx, dy: patch.y ?? value.dy, dz: patch.z ?? value.dz },
    );
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const pct = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
  // Tamanhos das prévias na mesma proporção do palco (celular ~375×400, PC ~1024×640).
  const sizes = { m: { w: 96, h: 102 }, d: { w: 176, h: 110 } };
  return (
    <div className="mt-2 rounded-lg bg-black/20 p-2.5">
      <div className="mb-2 flex items-center gap-1">
        <span className="mr-auto text-[11px] font-medium text-muted-foreground">Enquadramento</span>
        {(["m", "d"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setDevice(k)}
            className={`h-7 rounded-md px-2.5 text-[11.5px] font-semibold ${device === k ? "bg-white/10 text-foreground" : "text-muted-foreground"}`}
          >
            {k === "m" ? "Celular" : "PC"}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-3">
        {(["m", "d"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setDevice(k)}
            onPointerDown={(e) => {
              if (k !== device) return;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              drag.current = { px: e.clientX, py: e.clientY, x, y };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || k !== device) return;
              // Arrastar para a direita mostra mais da esquerda (como mover a foto).
              const { w, h } = sizes[k];
              set({ x: pct(d.x - ((e.clientX - d.px) / w) * 50 / z), y: pct(d.y - ((e.clientY - d.py) / h) * 50 / z) });
            }}
            onPointerUp={() => (drag.current = null)}
            className={`touch-none rounded-lg p-0.5 ${k === device ? "cursor-move ring-2 ring-[#c4b5fd]" : "opacity-60"}`}
            title={k === device ? "Arraste para mover a arte" : k === "m" ? "Editar o celular" : "Editar o PC"}
          >
            <FramePreview url={url} x={k === "m" ? value.mx : value.dx} y={k === "m" ? value.my : value.dy} z={k === "m" ? value.mz : value.dz} {...sizes[k]} fade={k === "m"} />
            <span className="mt-0.5 block text-center text-[10px] text-muted-foreground">{k === "m" ? "Celular" : "PC"}</span>
          </button>
        ))}
        <div className="min-w-[180px] flex-1 space-y-1.5">
          <FrameSlider label="Horizontal" value={x} min={0} max={100} onChange={(v) => set({ x: v })} format={(v) => (v < 20 ? "esquerda" : v > 80 ? "direita" : v === 50 ? "centro" : `${v}%`)} />
          <FrameSlider label="Vertical" value={y} min={0} max={100} onChange={(v) => set({ y: v })} format={(v) => (v < 20 ? "topo" : v > 80 ? "base" : v === 50 ? "meio" : `${v}%`)} />
          <FrameSlider label="Zoom" value={Math.round(z * 100)} min={100} max={300} step={5} onChange={(v) => set({ z: v / 100 })} format={(v) => `${v}%`} />
          {device === "d" && (
            <div className="flex items-center gap-2 pt-0.5">
              <span className="w-[72px] shrink-0 text-[11px] text-muted-foreground">Texto no PC</span>
              {(["left", "right"] as const).map((sd) => {
                const on = (value.side ?? "left") === sd;
                return (
                  <button
                    key={sd}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      const next = { ...value };
                      if (sd === "right") next.side = "right";
                      else delete next.side;
                      onChange(next);
                    }}
                    className={`h-7 rounded-md px-2.5 text-[11.5px] font-semibold ${on ? "bg-white/10 text-foreground" : "text-muted-foreground"}`}
                  >
                    {sd === "left" ? "Esquerda" : "Direita"}
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={() =>
              onChange(device === "m" ? { ...value, mx: DEFAULT_FRAME.mx, my: DEFAULT_FRAME.my, mz: 1 } : { ...value, dx: DEFAULT_FRAME.dx, dy: DEFAULT_FRAME.dy, dz: 1 })
            }
            className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Voltar ao padrão ({device === "m" ? "celular" : "PC"})
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-[10.5px] text-muted-foreground">Dica: arraste a prévia selecionada para mover a arte.</p>
    </div>
  );
}

function FrameSlider({
  label: text,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <label className="block">
      <span className="flex justify-between text-[11px] text-muted-foreground">
        <span>{text}</span>
        <span className="tabular-nums text-foreground/80">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#c4b5fd]" />
    </label>
  );
}
