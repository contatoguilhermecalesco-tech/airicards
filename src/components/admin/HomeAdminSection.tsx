// Admin → Início: cartazes do "Jogar agora", destaque, blocos e acesso às áreas.
// Artes, nomes e ordem são um rascunho local até "Publicar" (app_settings.home).
// Os acessos usam a mesma manutenção do app (e o modo do Relâmpago): valem na hora.
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, ExternalLink, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";

import { ArtSlot, FramePicker } from "@/components/admin/ArtFields";
import { confirmAction } from "@/components/ConfirmAction";
import { GameTile } from "@/components/home/GameTile";
import { HERO_DEFAULTS, HERO_FRAME, TILE_DEFAULTS, TILE_FRAME, heroLook, tileLook } from "@/components/home/home-art";
import { Switch } from "@/components/ui/switch";
import { adminFetchAreaMaintenanceFn, adminSetAreaMaintenanceFn } from "@/lib/admin.functions";
import { appSettingsLoaded, setSetting, useAppSettings } from "@/lib/app-settings";
import { usePassConfigVersion } from "@/lib/battle-pass-config";
import {
  HERO_STATES,
  HOME_NOTE_MAX,
  HOME_TITLE_MAX,
  defaultHomeConfig,
  parseHomeConfig,
  sameHomeConfig,
  type HeroState,
  type HomeBlockKey,
  type HomeConfig,
  type HomeHeroConfig,
  type HomeTileConfig,
  type HomeTileKey,
} from "@/lib/home-config";
import { APP_WIDE_KEY, isActive, reloadMaintenance, useMaintenance } from "@/lib/maintenance";
import { uploadHomeArt } from "@/lib/shop-upload";

type Tab = "cartazes" | "destaque" | "acessos";

const field =
  "h-9 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 text-[13px] text-foreground outline-none placeholder:text-foreground/35 focus:border-white/30";
const label = "mb-1 block text-[11.5px] font-medium text-muted-foreground";
const smallBtn =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[12.5px] font-medium text-foreground transition hover:bg-white/[0.08] disabled:opacity-40";

const HERO_LABEL: Record<HeroState, { name: string; hint: string }> = {
  review: { name: "Com cartas", hint: "Quando há cartas para revisar." },
  pending: { name: "Falta algo", hint: "Revisões em dia, mas falta missão, prova ou duelo." },
  done: { name: "Tudo feito", hint: "Quando a pessoa terminou o dia." },
};

const BLOCKS: { key: HomeBlockKey; name: string }[] = [
  { key: "friends", name: "Amigos" },
  { key: "airi", name: "Airi diz" },
  { key: "trail", name: "Sua trilha" },
];

const ACCESS: { area: string; name: string; hint: string }[] = [
  { area: "review", name: "Revisão", hint: "O botão Começar a estudar" },
  { area: "pass", name: "Passe", hint: "Níveis, prêmios e Premium" },
  { area: "challenges", name: "Missões diárias", hint: "Missões e baú do dia" },
  { area: "duels", name: "Duelo", hint: "Partidas entre amigos" },
  { area: "exam", name: "Prova do mês", hint: "Prova e histórico" },
  { area: "study", name: "Estudo", hint: "Trilha, leitura, escuta, fala e escrita" },
];

const LOCK_MESSAGE = "Esta área está fechada por enquanto. Voltamos em breve!";

/** Rascunho guardado fora da tela: fechar o painel sem publicar não perde a edição. */
let keptDraft: HomeConfig | null = null;

export function HomeAdminSection({ onOpenMaintenance }: { onOpenMaintenance: () => void }) {
  const settings = useAppSettings();
  usePassConfigVersion();
  const published = parseHomeConfig(settings.home);
  const [edited, setEdited] = useState<HomeConfig | null>(keptDraft);
  const [tab, setTab] = useState<Tab>("cartazes");
  const [busy, setBusy] = useState(false);
  const draft = edited ?? published;
  const dirty = !!edited && !sameHomeConfig(edited, published);

  const change = (next: HomeConfig | null) => {
    keptDraft = next;
    setEdited(next);
  };
  /** Parte sempre do rascunho mais novo (o envio de uma arte demora e outra edição pode vir antes). */
  const update = (fn: (d: HomeConfig) => void) => {
    const next = structuredClone(keptDraft ?? parseHomeConfig(settings.home));
    fn(next);
    change(next);
  };

  async function publish() {
    setBusy(true);
    try {
      await setSetting("home", parseHomeConfig(draft));
      change(null);
      toast.success("Início atualizado", { description: "Já vale para todos." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível publicar.");
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (await confirmAction({ title: "Descartar as mudanças?", description: "O Início volta ao que está publicado.", confirmLabel: "Descartar", kind: "warn" }))
      change(null);
  }

  async function reset() {
    const ok = await confirmAction({
      title: "Voltar tudo ao padrão?",
      description: "Artes, nomes, ordem e blocos originais. Só vale para todos depois de publicar.",
      confirmLabel: "Voltar ao padrão",
      kind: "warn",
    });
    if (ok) change(defaultHomeConfig());
  }

  if (!appSettingsLoaded()) return <p className="py-10 text-center text-sm text-muted-foreground">Carregando…</p>;

  return (
    <div className="pt-3">
      <div role="tablist" className="flex gap-5 border-b border-white/[0.08]">
        {([["cartazes", "Cartazes"], ["destaque", "Destaque e blocos"], ["acessos", "Acessos"]] as [Tab, string][]).map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`-mb-px h-11 border-b-2 text-[13.5px] font-semibold transition ${tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "cartazes" && <TilesTab draft={draft} update={update} />}
      {tab === "destaque" && <HeroTab draft={draft} update={update} />}
      {tab === "acessos" && <AccessTab onOpenMaintenance={onOpenMaintenance} />}

      {tab !== "acessos" && (
        <div className="sticky -bottom-[22px] z-10 -mx-5 mt-6 flex flex-wrap items-center gap-2 border-t border-white/[0.08] bg-background px-5 py-3">
          <p className="mr-auto text-[12px] text-muted-foreground">{dirty ? "Mudanças ainda não publicadas." : "Igual ao que está no app."}</p>
          <Link to="/" className={smallBtn}>
            <ExternalLink className="h-3.5 w-3.5" /> Ver o Início
          </Link>
          {dirty ? (
            <button type="button" className={smallBtn} onClick={() => void discard()}>Descartar</button>
          ) : (
            <button type="button" className={smallBtn} disabled={sameHomeConfig(draft, defaultHomeConfig())} onClick={() => void reset()}>Voltar ao padrão</button>
          )}
          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() => void publish()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-[13px] font-semibold text-primary-foreground disabled:opacity-40"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Publicar
          </button>
        </div>
      )}
    </div>
  );
}

type EditProps = { draft: HomeConfig; update: (fn: (d: HomeConfig) => void) => void };

/* ------------------------------- Cartazes ------------------------------- */

function TilesTab({ draft, update }: EditProps) {
  const [key, setKey] = useState<HomeTileKey>(draft.order[0]);
  const duelsOn = useAppSettings().duels_enabled;
  const tile = draft.tiles[key];
  const look = tileLook(draft, key);
  const pos = draft.order.indexOf(key);
  const set = (patch: Partial<HomeTileConfig>) => update((d) => void (d.tiles[key] = { ...d.tiles[key], ...patch }));
  const move = (by: number) =>
    update((d) => {
      const from = d.order.indexOf(key);
      d.order.splice(from, 1);
      d.order.splice(from + by, 0, key);
    });

  return (
    <div className="pt-4">
      <p className="text-[12.5px] text-muted-foreground">Toque em um cartaz para editar. A ordem aqui é a ordem no Início.</p>
      <ul className="-mx-5 mt-2 flex gap-3 overflow-x-auto px-5 py-1.5">
        {draft.order.map((k) => {
          const hidden = draft.tiles[k]?.hidden;
          return (
            <li key={k} className="w-[148px] shrink-0">
              <button
                type="button"
                aria-pressed={k === key}
                onClick={() => setKey(k)}
                className={`block w-full rounded-xl outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-primary ${k === key ? "ring-2 ring-primary" : ""}`}
              >
                <GameTile preview {...tileLook(draft, k)} status={hidden ? "Escondido" : "Situação do dia"} note={hidden ? undefined : draft.tiles[k]?.note} off={hidden} />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-[16px] font-semibold">{TILE_DEFAULTS[key].title}</h3>
        <button type="button" aria-label="Mover para a esquerda" className={smallBtn} disabled={pos === 0} onClick={() => move(-1)}><ArrowLeft className="h-4 w-4" /></button>
        <button type="button" aria-label="Mover para a direita" className={smallBtn} disabled={pos === draft.order.length - 1} onClick={() => move(1)}><ArrowRight className="h-4 w-4" /></button>
        <button type="button" className={smallBtn} onClick={() => set({ hidden: !tile?.hidden })}>
          {tile?.hidden ? <><Eye className="h-4 w-4" /> Mostrar</> : <><EyeOff className="h-4 w-4" /> Esconder</>}
        </button>
      </div>
      {key === "duel" && !duelsOn && <p className="mt-2 text-[12px] text-warning">Os duelos estão desligados em Recursos do app: este cartaz não aparece.</p>}
      {tile?.hidden && <p className="mt-2 text-[12px] text-muted-foreground">Escondido só do Início. Para impedir a entrada, use a aba Acessos.</p>}

      <div key={key} className="mt-4 grid gap-6 lg:grid-cols-2">
        <div>
          <span className={label}>Arte (em pé, 3:4, rosto no alto)</span>
          <ArtSlot
            url={look.art}
            removable={!!tile?.art}
            savedHint="Toque em Publicar para valer."
            onUpload={async (file) => {
              const art = await uploadHomeArt(`cartaz-${key}`, file, "tile");
              set({ art, frame: undefined });
            }}
            onRemove={() => set({ art: undefined, frame: undefined })}
          />
          <FramePicker url={look.art} value={look.frame} base={TILE_FRAME} sizes={{ m: { w: 111, h: 147 } }} onChange={(frame) => set({ frame })} />
        </div>
        <div className="space-y-4">
          <label className="block">
            <span className={label}>Nome</span>
            <input className={field} maxLength={HOME_TITLE_MAX} value={tile?.title ?? ""} placeholder={TILE_DEFAULTS[key].title} onChange={(e) => set({ title: e.target.value || undefined })} />
          </label>
          <label className="block">
            <span className={label}>Frase embaixo do nome</span>
            <input className={field} maxLength={HOME_NOTE_MAX} value={tile?.note ?? ""} placeholder="Automática" onChange={(e) => set({ note: e.target.value || undefined })} />
            <span className="mt-1.5 block text-[11.5px] leading-relaxed text-muted-foreground">
              Vazia, mostra a situação de cada pessoa, como prêmios para resgatar ou missões feitas. Com texto seu, essa informação some.
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Destaque e blocos --------------------------- */

function HeroTab({ draft, update }: EditProps) {
  const [state, setState] = useState<HeroState>("review");
  const hero = draft.hero[state];
  const look = heroLook(draft, state);
  const set = (patch: Partial<HomeHeroConfig>) => update((d) => void (d.hero[state] = { ...d.hero[state], ...patch }));

  return (
    <div className="pt-4">
      <p className="text-[12.5px] text-muted-foreground">A arte do topo muda com o dia da pessoa. Escolha a situação:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {HERO_STATES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === state}
            onClick={() => setState(s)}
            className={`h-9 rounded-lg px-3.5 text-[13px] font-semibold transition ${s === state ? "bg-white/12 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {HERO_LABEL[s].name}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-muted-foreground">{HERO_LABEL[state].hint}</p>

      <div key={state} className="mt-4 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <span className={label}>Arte (deitada, 16:10, personagem à direita)</span>
          <ArtSlot
            wide
            url={look.art}
            removable={!!hero?.art}
            savedHint="Toque em Publicar para valer."
            onUpload={async (file) => {
              const art = await uploadHomeArt(`destaque-${state}`, file, "hero");
              set({ art, frame: undefined });
            }}
            onRemove={() => set({ art: undefined, frame: undefined })}
          />
          <FramePicker url={look.art} value={look.frame} base={HERO_FRAME} textSide={false} sizes={{ m: { w: 104, h: 143 }, d: { w: 252, h: 115 } }} onChange={(frame) => set({ frame })} />
        </div>
        <label className="block">
          <span className={label}>Título</span>
          <input className={field} maxLength={HOME_TITLE_MAX} value={hero?.title ?? ""} placeholder={HERO_DEFAULTS[state].title} onChange={(e) => set({ title: e.target.value || undefined })} />
          <span className="mt-1.5 block text-[11.5px] leading-relaxed text-muted-foreground">A frase de baixo e o botão continuam automáticos.</span>
        </label>
      </div>

      <h3 className="mt-7 text-[14px] font-semibold">Blocos abaixo dos cartazes</h3>
      <ul className="mt-1 divide-y divide-white/[0.07]">
        {BLOCKS.map((b) => (
          <li key={b.key}>
            <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 text-[13.5px]">
              {b.name}
              <Switch
                checked={!draft.hiddenBlocks.includes(b.key)}
                onCheckedChange={(on) => update((d) => void (d.hiddenBlocks = on ? d.hiddenBlocks.filter((k) => k !== b.key) : [...d.hiddenBlocks, b.key]))}
              />
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------- Acessos -------------------------------- */

function AccessTab({ onOpenMaintenance }: { onOpenMaintenance: () => void }) {
  const { lightning, duels_enabled } = useAppSettings();
  const { rows, loaded } = useMaintenance();
  const fetchAreas = useServerFn(adminFetchAreaMaintenanceFn);
  const saveArea = useServerFn(adminSetAreaMaintenanceFn);
  const [busy, setBusy] = useState<string | null>(null);
  const appWide = isActive(rows.find((r) => r.area_key === APP_WIDE_KEY));

  useEffect(() => void reloadMaintenance(), []);

  async function run(id: string, name: string, open: boolean, save: () => Promise<unknown>) {
    if (!open) {
      const ok = await confirmAction({
        title: `Bloquear ${name}?`,
        description:
          id === "lightning"
            ? "Vale na hora: ninguém joga até você liberar, nem o Admin."
            : "Vale na hora, no app inteiro: quem abrir vê a tela de manutenção. Você, como Admin, continua entrando.",
        confirmLabel: "Bloquear",
        kind: "warn",
      });
      if (!ok) return;
    }
    setBusy(id);
    try {
      await save();
      toast.success(open ? `${name} liberado` : `${name} bloqueado`);
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(null);
    }
  }

  async function setArea(area: string, open: boolean) {
    // Lê do servidor para manter a mensagem e a nota interna já escritas em Manutenção.
    const row = (await fetchAreas()).find((r) => r.area_key === area);
    const back = row?.expected_return_at ? new Date(row.expected_return_at) : null;
    // Uma previsão que já passou liberaria a área sozinha na mesma hora.
    const keepBack = back && !Number.isNaN(back.getTime()) && back.getTime() > Date.now();
    await saveArea({
      data: {
        areaKey: area,
        enabled: !open,
        message: row?.message?.trim() || LOCK_MESSAGE,
        expectedReturnAt: keepBack ? back.toISOString() : null,
        internalNote: row?.internal_note ?? null,
        blockAdmins: row?.block_admins ?? false,
        autoRelease: row?.auto_release ?? true,
      },
    });
    await reloadMaintenance();
  }

  if (!loaded) return <p className="py-10 text-center text-sm text-muted-foreground">Carregando…</p>;
  const lightningOpen = lightning.mode !== "closed";

  return (
    <div className="pt-4">
      <p className="text-[12.5px] text-muted-foreground">Vale na hora, sem publicar. O cartaz continua no Início, apagado e com o aviso.</p>
      {appWide && <p className="mt-2 text-[12.5px] text-warning">O app inteiro está em manutenção agora: tudo aparece bloqueado para os jogadores.</p>}
      <ul className="mt-2 divide-y divide-white/[0.07]">
        <AccessRow
          name="Desafio relâmpago"
          hint={lightning.mode === "open" ? "Liberado sem limite de jogadas" : "Uma jogada por dia"}
          open={lightningOpen}
          busy={busy === "lightning"}
          disabled={busy !== null}
          onChange={(open) => void run("lightning", "Desafio relâmpago", open, () => setSetting("lightning", { ...lightning, mode: open ? "auto" : "closed" }))}
        />
        {ACCESS.map((a) => (
          <AccessRow
            key={a.area}
            name={a.name}
            hint={a.area === "duels" && !duels_enabled ? "Desligado em Recursos do app" : a.hint}
            open={!isActive(rows.find((r) => r.area_key === a.area))}
            busy={busy === a.area}
            disabled={busy !== null}
            onChange={(open) => void run(a.area, a.name, open, () => setArea(a.area, open))}
          />
        ))}
      </ul>
      <button type="button" className={`${smallBtn} mt-5`} onClick={onOpenMaintenance}>
        Mensagem, previsão de volta e outras áreas
      </button>
    </div>
  );
}

function AccessRow({ name, hint, open, busy, disabled, onChange }: { name: string; hint: string; open: boolean; busy: boolean; disabled: boolean; onChange: (open: boolean) => void }) {
  return (
    <li className="flex min-h-[60px] items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium">{name}</p>
        <p className="text-[12px] text-muted-foreground">{hint}</p>
      </div>
      <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${open ? "text-emerald-300" : "text-warning"}`}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : !open && <Lock className="h-3.5 w-3.5" />}
        {open ? "Aberto" : "Bloqueado"}
      </span>
      <Switch aria-label={`Acesso: ${name}`} checked={open} disabled={disabled} onCheckedChange={onChange} />
    </li>
  );
}
