import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Check, CheckSquare, Clock3, Eye, Loader2, Power, Save, Square, X } from "lucide-react";
import { adminFetchAreaMaintenanceFn, adminSetAreaMaintenanceFn, type AppAreaMaintenanceRow } from "@/lib/admin.functions";
import { APP_WIDE_KEY, MAINTENANCE_AREAS, areaLabel, isActive, isExpired } from "@/lib/maintenance";
import { MaintenanceScreen } from "@/components/MaintenanceGate";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";

type AreaKey = string;

const DEFAULT_MESSAGE = "Esta seção está passando por uma manutenção temporária para melhorar sua experiência no AIRI. Voltaremos em breve!";

const PRESETS = [
  { label: "Correção de bug", text: "Encontramos um probleminha aqui e já estamos corrigindo. Volta rapidinho!" },
  { label: "Melhorias", text: "Estamos deixando esta área ainda melhor para você. Voltamos em breve com novidades!" },
  { label: "Conteúdo novo", text: "Estamos colocando conteúdo novo por aqui. Já já está de volta!" },
  { label: "Instabilidade", text: "Esta área está instável no momento. Pausamos para proteger seu progresso enquanto resolvemos." },
  { label: "Padrão", text: DEFAULT_MESSAGE },
];

type Draft = {
  message: string;
  /** valor do input datetime-local (horário local) */
  expectedReturn: string;
  internalNote: string;
  blockAdmins: boolean;
  autoRelease: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");
/** ISO → valor do datetime-local no horário local (antes ficava em UTC e mudava a hora). */
function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function localInputToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value); // interpretado como horário local
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function draftFrom(row: AppAreaMaintenanceRow | undefined): Draft {
  return {
    message: row?.message || DEFAULT_MESSAGE,
    expectedReturn: isoToLocalInput(row?.expected_return_at),
    internalNote: row?.internal_note ?? "",
    blockAdmins: row?.block_admins ?? false,
    autoRelease: row?.auto_release ?? true,
  };
}
const sameDraft = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b);

function getActionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    for (const candidate of [value.message, value.error, value.data, value.cause, value.statusText]) {
      if (typeof candidate === "string" && candidate.trim()) return candidate;
      if (candidate && typeof candidate === "object") {
        const nested = candidate as Record<string, unknown>;
        for (const key of ["message", "error", "description"]) {
          if (typeof nested[key] === "string" && nested[key]) return nested[key] as string;
        }
      }
    }
  }
  return fallback;
}

function relTime(iso: string | null | undefined) {
  if (!iso) return null;
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (Number.isNaN(mins)) return null;
  if (mins <= 0) return "previsão passou";
  if (mins < 60) return `volta em ${mins}min`;
  if (mins < 1440) return `volta em ${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}min` : ""}`;
  return `volta em ${Math.floor(mins / 1440)}d`;
}

export function MaintenanceAdminSection() {
  const fetchSettings = useServerFn(adminFetchAreaMaintenanceFn);
  const saveSetting = useServerFn(adminSetAreaMaintenanceFn);
  const [rows, setRows] = useState<AppAreaMaintenanceRow[]>([]);
  const [selected, setSelected] = useState<AreaKey>("social");
  const [draft, setDraft] = useState<Draft>(draftFrom(undefined));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "warn" | "err"; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [picked, setPicked] = useState<Set<AreaKey>>(new Set());

  const rowOf = (key: AreaKey) => rows.find((r) => r.area_key === key);
  const current = rowOf(selected);
  const currentOn = isActive(current);
  const dirty = !sameDraft(draft, draftFrom(current));
  const appWideOn = isActive(rowOf(APP_WIDE_KEY));
  const activeCount = useMemo(() => rows.filter((r) => r.area_key !== APP_WIDE_KEY && isActive(r)).length, [rows]);
  const appWideKnown = !!rowOf(APP_WIDE_KEY);

  // Áreas em manutenção primeiro; o resto na ordem de sempre.
  const ordered = useMemo(() => {
    const on = MAINTENANCE_AREAS.filter((a) => isActive(rows.find((r) => r.area_key === a.key)));
    const off = MAINTENANCE_AREAS.filter((a) => !isActive(rows.find((r) => r.area_key === a.key)));
    return [...on, ...off];
  }, [rows]);

  async function save(key: AreaKey, enabled: boolean, d: Draft) {
    const saved = await saveSetting({
      data: {
        areaKey: key as never,
        enabled,
        message: d.message.trim() || DEFAULT_MESSAGE,
        expectedReturnAt: localInputToIso(d.expectedReturn),
        internalNote: d.internalNote.trim() || null,
        blockAdmins: d.blockAdmins,
        autoRelease: d.autoRelease,
      },
    });
    setRows((prev) => [...prev.filter((r) => r.area_key !== saved.area_key), saved]);
    return saved;
  }

  async function load() {
    setLoading(true);
    try {
      let data: AppAreaMaintenanceRow[];
      try {
        data = await fetchSettings();
      } catch (serverError) {
        // Sem o servidor: lê direto (só leitura) para ao menos mostrar o estado atual.
        const { data: direct, error } = await supabase.from("app_area_maintenance").select("*");
        if (error || !direct) throw serverError;
        data = direct as AppAreaMaintenanceRow[];
        setFeedback({ tone: "err", text: `Só leitura: ${getActionErrorMessage(serverError, "o servidor não respondeu")}` });
        setRows(data);
        const first = data.find((r) => r.area_key !== APP_WIDE_KEY && isActive(r))?.area_key ?? selected;
        setSelected(first);
        setDraft(draftFrom(data.find((r) => r.area_key === first)));
        return;
      }
      // Libera de verdade as que passaram da previsão (liberação automática).
      const expired = data.filter((r) => r.enabled && isExpired(r));
      for (const r of expired) {
        try {
          await saveSetting({
            data: {
              areaKey: r.area_key as never,
              enabled: false,
              message: r.message || DEFAULT_MESSAGE,
              expectedReturnAt: r.expected_return_at,
              internalNote: r.internal_note,
              blockAdmins: r.block_admins ?? false,
              autoRelease: r.auto_release ?? true,
            },
          });
        } catch {
          /* segue: para o usuário ela já está liberada pela previsão */
        }
      }
      if (expired.length) data = await fetchSettings();
      setRows(data);
      const first = data.find((r) => r.area_key !== APP_WIDE_KEY && isActive(r))?.area_key ?? selected;
      setSelected(first);
      setDraft(draftFrom(data.find((r) => r.area_key === first)));
      if (expired.length) {
        setFeedback({ tone: "ok", text: `${expired.map((r) => areaLabel(r.area_key)).join(", ")} voltou sozinha (passou da previsão).` });
      }
    } catch (error) {
      setFeedback({ tone: "err", text: getActionErrorMessage(error, "Não foi possível carregar as áreas.") });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function chooseArea(key: AreaKey) {
    if (key === selected) return;
    if (dirty && !window.confirm(`Você mudou ${areaLabel(selected)} e não salvou. Descartar as mudanças?`)) return;
    setSelected(key);
    setDraft(draftFrom(rowOf(key)));
    setFeedback(null);
  }

  async function persist(enabled: boolean) {
    if (enabled && !currentOn && selected === APP_WIDE_KEY && !window.confirm("Colocar o APP INTEIRO em manutenção? Todo mundo vai ver a tela de manutenção.")) return;
    setSaving(true);
    setFeedback(null);
    try {
      await save(selected, enabled, draft);
      setFeedback(
        enabled
          ? { tone: "warn", text: currentOn ? "Alterações salvas." : `${areaLabel(selected)} em manutenção. ${draft.blockAdmins ? "Bloqueada também para o Admin." : "O Admin continua entrando."}` }
          : { tone: "ok", text: `${areaLabel(selected)} liberada.` },
      );
    } catch (error) {
      setFeedback({ tone: "err", text: getActionErrorMessage(error, "Não foi possível salvar. Veja o console do navegador.") });
    } finally {
      setSaving(false);
    }
  }

  async function persistBulk(enabled: boolean) {
    const keys = [...picked];
    if (!keys.length) return;
    if (enabled && !window.confirm(`Colocar ${keys.length} áreas em manutenção com esta mensagem?`)) return;
    setSaving(true);
    setFeedback(null);
    const failed: string[] = [];
    for (const key of keys) {
      try {
        await save(key, enabled, enabled ? draft : draftFrom(rowOf(key)));
      } catch {
        failed.push(areaLabel(key));
      }
    }
    setSaving(false);
    setPicked(new Set());
    setBulk(false);
    setFeedback(
      failed.length
        ? { tone: "err", text: `Não salvou: ${failed.join(", ")}.` }
        : { tone: enabled ? "warn" : "ok", text: enabled ? `${keys.length} áreas em manutenção.` : `${keys.length} áreas liberadas.` },
    );
  }

  function quickReturn(kind: "30m" | "1h" | "3h" | "tomorrow" | "clear") {
    if (kind === "clear") return setDraft((d) => ({ ...d, expectedReturn: "" }));
    const d = new Date();
    if (kind === "30m") d.setMinutes(d.getMinutes() + 30);
    if (kind === "1h") d.setHours(d.getHours() + 1);
    if (kind === "3h") d.setHours(d.getHours() + 3);
    if (kind === "tomorrow") { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); }
    setDraft((prev) => ({ ...prev, expectedReturn: isoToLocalInput(d.toISOString()) }));
  }

  const editor = (
    <div className="space-y-5 border-l-2 py-1 pl-4" style={{ borderColor: currentOn ? "rgb(251 191 36 / .5)" : "color-mix(in oklab, var(--primary) 40%, transparent)" }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-foreground">{areaLabel(selected)}</h3>
          <p className={`mt-0.5 text-[12px] ${currentOn ? "text-amber-300" : "text-emerald-300"}`}>
            {currentOn ? `Em manutenção${relTime(current?.expected_return_at) ? ` · ${relTime(current?.expected_return_at)}` : ""}` : "Disponível"}
          </p>
        </div>
        <button type="button" onClick={() => setPreview(true)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-[12px] font-medium text-foreground transition hover:bg-white/[0.1]">
          <Eye className="h-3.5 w-3.5" /> Prévia
        </button>
      </div>

      {/* mensagem */}
      <div className="space-y-2">
        <p className="text-[12.5px] font-medium text-foreground">Mensagem para os usuários</p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setDraft((d) => ({ ...d, message: p.text }))}
              className={`rounded-full px-2.5 py-1 text-[11.5px] transition ${draft.message === p.text ? "bg-primary text-primary-foreground" : "bg-white/[0.06] text-muted-foreground hover:bg-white/[0.1] hover:text-foreground"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <textarea value={draft.message} onChange={(e) => setDraft((d) => ({ ...d, message: e.target.value }))} maxLength={500} rows={3} className="w-full resize-y rounded-xl border border-border bg-surface px-3 py-2.5 text-[13px] leading-relaxed outline-none focus:border-primary/60" />
        <p className="text-right text-[10.5px] text-muted-foreground">{draft.message.length}/500</p>
      </div>

      {/* previsão */}
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-foreground"><Clock3 className="h-3.5 w-3.5 text-muted-foreground" /> Previsão de retorno</p>
        <div className="flex flex-wrap gap-1.5">
          {([["30m", "+30 min"], ["1h", "+1h"], ["3h", "+3h"], ["tomorrow", "Amanhã 9h"], ["clear", "Sem previsão"]] as const).map(([k, label]) => (
            <button key={k} type="button" onClick={() => quickReturn(k)} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11.5px] text-muted-foreground transition hover:bg-white/[0.1] hover:text-foreground">
              {label}
            </button>
          ))}
        </div>
        <input type="datetime-local" value={draft.expectedReturn} onChange={(e) => setDraft((d) => ({ ...d, expectedReturn: e.target.value }))} className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-[13px] outline-none focus:border-primary/60" />
        <label className={`flex items-center justify-between gap-3 py-1 ${draft.expectedReturn ? "" : "opacity-50"}`}>
          <span>
            <span className="block text-[12.5px] font-medium text-foreground">Liberar sozinha na previsão</span>
            <span className="block text-[11.5px] text-muted-foreground">Quando chegar a hora, a área volta sem você precisar entrar aqui.</span>
          </span>
          <Switch checked={draft.autoRelease} disabled={!draft.expectedReturn} onCheckedChange={(v) => setDraft((d) => ({ ...d, autoRelease: v }))} />
        </label>
      </div>

      {/* bloquear admin */}
      <label className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
        <span>
          <span className="block text-[12.5px] font-medium text-foreground">Bloquear para admin</span>
          <span className="block text-[11.5px] text-muted-foreground">
            {draft.blockAdmins ? "Nem o Admin entra: todo mundo vê a tela de manutenção." : "Desligado: o Admin entra normalmente para testar."}
          </span>
        </span>
        <Switch checked={draft.blockAdmins} onCheckedChange={(v) => setDraft((d) => ({ ...d, blockAdmins: v }))} />
      </label>

      {/* nota interna */}
      <label className="block space-y-1.5">
        <span className="text-[12.5px] font-medium text-foreground">Nota interna (só Admin)</span>
        <textarea value={draft.internalNote} onChange={(e) => setDraft((d) => ({ ...d, internalNote: e.target.value }))} maxLength={1000} rows={2} placeholder="Motivo, o que está sendo investigado…" className="w-full resize-y rounded-xl border border-border bg-surface px-3 py-2.5 text-[13px] outline-none focus:border-primary/60" />
      </label>

      {feedback && (
        <p role="status" className={`text-[12.5px] ${feedback.tone === "err" ? "text-rose-300" : feedback.tone === "warn" ? "text-amber-300" : "text-emerald-300"}`}>
          {feedback.text}
        </p>
      )}
      {dirty && !saving && <p className="text-[11.5px] text-muted-foreground">Mudanças não salvas.</p>}

      <div className="flex flex-wrap gap-2">
        {currentOn ? (
          <>
            <button disabled={saving || !dirty} onClick={() => void persist(true)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white/[0.08] px-4 py-2.5 text-[13px] font-semibold text-foreground transition hover:bg-white/[0.12] disabled:opacity-40">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar
            </button>
            <button disabled={saving} onClick={() => void persist(false)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-emerald-400/15 px-4 py-2.5 text-[13px] font-semibold text-emerald-200 transition hover:bg-emerald-400/25 disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Liberar
            </button>
          </>
        ) : (
          <button disabled={saving || !draft.message.trim()} onClick={() => void persist(true)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-amber-400/15 px-4 py-2.5 text-[13px] font-semibold text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />} Colocar em manutenção
          </button>
        )}
      </div>
    </div>
  );

  return (
    <section className="space-y-5 py-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Manutenção</h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">Bloqueie uma área sem tirá-la da navegação. O usuário vê a Airi consertando e a contagem até voltar.</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${activeCount || appWideOn ? "bg-amber-400/10 text-amber-300" : "bg-emerald-400/10 text-emerald-300"}`}>
          {appWideOn ? "App inteiro em manutenção" : activeCount ? `${activeCount} em manutenção` : "Tudo disponível"}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</div>
      ) : (
        <>
          {/* emergência: app inteiro */}
          <button
            type="button"
            onClick={() => (appWideKnown ? chooseArea(APP_WIDE_KEY) : setFeedback({ tone: "err", text: "O modo App inteiro precisa da migration 20261212120000_manutencao_v2.sql aplicada no banco." }))}
            className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition ${selected === APP_WIDE_KEY ? "bg-rose-500/15 ring-1 ring-rose-400/40" : appWideOn ? "bg-rose-500/15" : "bg-white/[0.03] hover:bg-white/[0.06]"} ${appWideKnown ? "" : "opacity-50"}`}
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${appWideOn ? "bg-rose-500 text-white" : "bg-rose-500/15 text-rose-300"}`}><Power className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-foreground">App inteiro</span>
              <span className="block text-[11.5px] text-muted-foreground">{appWideOn ? `Ligado · ${relTime(rowOf(APP_WIDE_KEY)?.expected_return_at) ?? "sem previsão"}` : "Emergência: bloqueia todas as áreas de uma vez. O Admin sempre abre."}</span>
            </span>
            <span className={`text-[11px] font-bold uppercase tracking-wide ${appWideOn ? "text-rose-300" : "text-muted-foreground"}`}>{appWideOn ? "Ligado" : "Desligado"}</span>
          </button>
          {selected === APP_WIDE_KEY && !bulk && <div className="md:hidden">{editor}</div>}
          {feedback && !current && <p className="text-[12.5px] text-rose-300">{feedback.text}</p>}

          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            {/* lista */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[12px] font-medium text-muted-foreground">Áreas</p>
                <button type="button" onClick={() => { setBulk((b) => !b); setPicked(new Set()); }} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary">
                  {bulk ? <><X className="h-3.5 w-3.5" /> Cancelar</> : <><CheckSquare className="h-3.5 w-3.5" /> Selecionar várias</>}
                </button>
              </div>

              {bulk && (
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.03] p-2.5">
                  <span className="text-[12px] text-muted-foreground">{picked.size} selecionadas · usa a mensagem e as opções de {areaLabel(selected)}</span>
                  <div className="ml-auto flex gap-1.5">
                    <button disabled={!picked.size || saving} onClick={() => void persistBulk(true)} className="rounded-full bg-amber-400/15 px-3 py-1.5 text-[12px] font-semibold text-amber-200 disabled:opacity-40">Manutenção</button>
                    <button disabled={!picked.size || saving} onClick={() => void persistBulk(false)} className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-[12px] font-semibold text-emerald-200 disabled:opacity-40">Liberar</button>
                  </div>
                </div>
              )}

              <ul className="divide-y divide-white/[0.05]">
                {ordered.map((area) => {
                  const row = rowOf(area.key);
                  const on = isActive(row);
                  const missing = !row;
                  const isSel = selected === area.key && !bulk;
                  const isPicked = picked.has(area.key);
                  return (
                    <li key={area.key}>
                      <button
                        type="button"
                        onClick={() => {
                          if (missing) {
                            setFeedback({ tone: "err", text: `${area.label} precisa da migration 20261212120000_manutencao_v2.sql aplicada no banco.` });
                          } else if (bulk) {
                            setPicked((prev) => {
                              const next = new Set(prev);
                              if (next.has(area.key)) next.delete(area.key); else next.add(area.key);
                              return next;
                            });
                          } else chooseArea(area.key);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition ${isSel ? "bg-primary/[0.08]" : "hover:bg-white/[0.03]"} ${missing ? "opacity-50" : ""}`}
                      >
                        {bulk ? (
                          isPicked ? <CheckSquare className="h-4 w-4 shrink-0 text-primary" /> : <Square className="h-4 w-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${on ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,.6)]" : "bg-emerald-400/70"}`} />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-foreground">{area.label}</span>
                            {on && row?.block_admins && <span className="rounded-full bg-rose-500/15 px-1.5 py-px text-[9.5px] font-bold uppercase text-rose-300">admin bloqueado</span>}
                          </span>
                          <span className="block truncate text-[11.5px] text-muted-foreground">
                            {on ? (relTime(row?.expected_return_at) ?? "em manutenção · sem previsão") : missing ? "precisa da migration nova" : area.description}
                          </span>
                        </span>
                        {on && !bulk && <span className="text-[10.5px] font-bold uppercase tracking-wide text-amber-300">Manutenção</span>}
                      </button>
                      {/* no celular o editor abre logo abaixo da área tocada */}
                      {isSel && <div className="pb-4 pt-2 md:hidden">{editor}</div>}
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* editor (computador) */}
            <div className="hidden md:block">
              {!bulk ? editor : <p className="text-[12.5px] text-muted-foreground">Marque as áreas na lista. A mensagem, a previsão e as opções usadas são as de {areaLabel(selected)}.</p>}
            </div>
          </div>
        </>
      )}

      {preview && (
        <div className="fixed inset-0 z-[90] overflow-y-auto bg-background" style={{ pointerEvents: "auto" }}>
          <button type="button" onClick={() => setPreview(false)} className="fixed right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/[0.1] px-3.5 py-2 text-[13px] font-medium text-white backdrop-blur">
            <X className="h-4 w-4" /> Fechar prévia
          </button>
          <MaintenanceScreen areaKey={selected} message={draft.message.trim() || DEFAULT_MESSAGE} expectedReturnAt={localInputToIso(draft.expectedReturn)} preview />
        </div>
      )}
    </section>
  );
}
