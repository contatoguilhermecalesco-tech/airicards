import { useAppVersion } from "@/lib/app-version";
import { useMemo, useState } from "react";
import { PROFILE_IDS } from "@/lib/profile";
import type { ProfileId } from "@/lib/social-store";
import { AlertTriangle, Check, CheckCircle2, Clock3, Loader2, Pencil, Search, Send, Smartphone, Trash2, X } from "lucide-react";
import { NOTIFICATION_ICONS, iconFromKey, type NotificationIconKey } from "@/lib/notification-icons";
import {
  createSystemUpdate, deleteSystemUpdate, updateSystemUpdate, useSystemUpdates,
  type SystemUpdate, type SystemUpdateStatus,
} from "@/lib/system-updates-store";
import { IPhonePushPreview, NOTIFICATION_ROUTES } from "@/components/admin/NotificationsSection";
import { describePushResult, sendPushNow } from "@/lib/push";
import { useCurrentProfile } from "@/lib/profile";
import { confirmAction } from "@/components/ConfirmAction";

const STATUSES: Array<{ key: SystemUpdateStatus; label: string; hint: string; color: string; icon: NotificationIconKey }> = [
  { key: "info", label: "Informativo", hint: "Um aviso geral", color: "#60a5fa", icon: "info" },
  { key: "maintenance", label: "Manutenção", hint: "Mexendo em algo", color: "#f59e0b", icon: "clock" },
  { key: "degraded", label: "Instável", hint: "Funciona, mas com falhas", color: "#fb923c", icon: "zap" },
  { key: "offline", label: "Indisponível", hint: "Fora do ar", color: "#f87171", icon: "alert" },
  { key: "resolved", label: "Normalizado", hint: "Voltou ao normal", color: "#34d399", icon: "check" },
];
const AREAS = ["Geral", "Social", "Revisão", "Biblioteca", "Estudos", "Duelos", "Desafios", "Rank", "Conquistas", "Loja", "Inventário", "Inimigos", "Novidades", "Perfil", "Forja", "Configurações"];

/**
 * Textos prontos por estado. "{area}" vira a área escolhida e "{versao}" a
 * versão atual do app (src/lib/app-version.ts).
 */
const TEMPLATES: Record<SystemUpdateStatus, { name: string; title: string; body: string }[]> = {
  info: [
    { name: "Atualização chegando", title: "NOVA ATUALIZAÇÃO EM BREVE", body: "a atualização v{versao} do airi chega em breve, com novidades para você." },
    { name: "Atualização disponível", title: "ATUALIZAÇÃO DISPONÍVEL", body: "a v{versao} do airi já está no ar. feche e abra o app para atualizar." },
    { name: "Aviso sobre a área", title: "Aviso sobre {area}", body: "Queremos avisar que {area} vai passar por uma mudança. Nada muda no seu progresso." },
  ],
  maintenance: [
    { name: "Atualização em andamento", title: "ATUALIZAÇÃO EM ANDAMENTO", body: "a atualização v{versao} do airi está em andamento." },
    { name: "Atualização agendada", title: "ATUALIZAÇÃO AGENDADA", body: "a atualização v{versao} do airi vai começar em breve. o app pode ficar fora por alguns minutos." },
    { name: "Manutenção na área", title: "Manutenção em {area}", body: "Estamos fazendo uma manutenção em {area}. Pode ficar indisponível por alguns minutos. Seu progresso está salvo." },
    { name: "Manutenção rápida", title: "Manutenção programada", body: "Vamos fazer uma manutenção rápida no app. Se algo não abrir, tente de novo em alguns minutos." },
  ],
  degraded: [
    { name: "Instável após atualização", title: "INSTABILIDADE APÓS ATUALIZAÇÃO", body: "depois da atualização v{versao}, {area} pode ficar lento ou falhar às vezes. já estamos corrigindo." },
    { name: "Área instável", title: "{area} instável", body: "{area} pode ficar lento ou falhar às vezes. Já estamos olhando. Se der erro, tente de novo daqui a pouco." },
  ],
  offline: [
    { name: "Fora do ar na atualização", title: "AIRI EM ATUALIZAÇÃO", body: "o airi está fora do ar enquanto a atualização v{versao} é instalada. seu progresso está salvo." },
    { name: "Área fora do ar", title: "{area} fora do ar", body: "{area} está indisponível no momento. Já estamos resolvendo. Seu progresso está salvo." },
  ],
  resolved: [
    { name: "Atualização concluída", title: "ATUALIZAÇÃO CONCLUÍDA", body: "a atualização v{versao} do airi foi concluída. aproveite as novidades!" },
    { name: "Área normalizada", title: "{area} voltou ao normal", body: "Tudo certo! {area} já está funcionando normalmente. Obrigado pela paciência." },
  ],
};

/** Previsão de retorno em um toque. */
const RETURN_PRESETS: { label: string; minutes: number }[] = [
  { label: "30 min", minutes: 30 },
  { label: "1 h", minutes: 60 },
  { label: "3 h", minutes: 180 },
  { label: "Amanhã", minutes: -1 },
];

function localDateValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function presetDate(minutes: number) {
  const d = new Date();
  if (minutes < 0) {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
  } else {
    d.setMinutes(d.getMinutes() + minutes, 0, 0);
  }
  return localDateValue(d.toISOString());
}
function dateLabel(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}
function fillArea(text: string, area: string, version = "") {
  const name = area === "Geral" ? "O app" : area;
  return text.split("{area}").join(name).split("{versao}").join(version);
}

const STATUS_EMOJI: Record<SystemUpdateStatus, string> = {
  maintenance: "🛠️", offline: "⛔", degraded: "⚠️", info: "📣", resolved: "✅",
};
function pushTitle(status: SystemUpdateStatus, title: string) {
  return `${STATUS_EMOJI[status] ?? "📣"} ${title}`;
}

const FIELD = "w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary/60";

export function SystemUpdatesSection() {
  const appVersion = useAppVersion();
  const me = useCurrentProfile();
  const [testing, setTesting] = useState(false);
  const { updates, loading } = useSystemUpdates();
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = updates.find((item) => item.id === editingId) ?? null;
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [affectedArea, setAffectedArea] = useState("Geral");
  const [status, setStatus] = useState<SystemUpdateStatus>("info");
  const [icon, setIcon] = useState<NotificationIconKey>("info");
  const [color, setColor] = useState("#60a5fa");
  const [expectedReturnAt, setExpectedReturnAt] = useState("");
  const [actionLabel, setActionLabel] = useState("");
  const [actionRoute, setActionRoute] = useState("");
  const [relatedUpdateId, setRelatedUpdateId] = useState("");
  const [busy, setBusy] = useState(false);
  const [pushPhones, setPushPhones] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "active" | "resolved">("all");
  const [search, setSearch] = useState("");
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const selectedStatus = useMemo(() => STATUSES.find((item) => item.key === status) ?? STATUSES[0], [status]);
  const PreviewIcon = iconFromKey(icon) ?? AlertTriangle;
  const activeUpdates = updates.filter((item) => item.status !== "resolved");
  const visibleUpdates = updates.filter((item) => {
    const matchesFilter = filter === "all" || (filter === "active" ? item.status !== "resolved" : item.status === "resolved");
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return matchesFilter && (!term || `${item.title} ${item.body} ${item.affected_area ?? ""}`.toLocaleLowerCase("pt-BR").includes(term));
  });

  function resetForm() {
    setEditingId(null); setTitle(""); setBody(""); setAffectedArea("Geral"); setStatus("info");
    setIcon("info"); setColor("#60a5fa"); setExpectedReturnAt(""); setActionLabel(""); setActionRoute(""); setRelatedUpdateId("");
    setPushPhones(true);
  }
  function selectStatus(next: typeof STATUSES[number]) {
    setStatus(next.key); setColor(next.color); setIcon(next.icon);
    if (next.key === "resolved" && !relatedUpdateId && activeUpdates.length) setRelatedUpdateId(activeUpdates[0].id);
  }
  function applyTemplate(t: { name: string; title: string; body: string }) {
    setTitle(fillArea(t.title, affectedArea, appVersion));
    setBody(fillArea(t.body, affectedArea, appVersion));
  }
  function startEdit(update: SystemUpdate) {
    setEditingId(update.id); setTitle(update.title); setBody(update.body);
    setAffectedArea(update.affected_area ?? "Geral"); setStatus(update.status);
    setIcon((update.icon || "info") as NotificationIconKey); setColor(update.color || "#60a5fa");
    setExpectedReturnAt(localDateValue(update.expected_return_at));
    setActionLabel(update.action_label ?? ""); setActionRoute(update.action_route ?? "");
    setRelatedUpdateId(update.related_update_id ?? "");
    setMessage(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function publish() {
    if (!title.trim() || !body.trim()) return;
    setBusy(true); setMessage(null);
    try {
      const payload = {
        title: title.trim(), body: body.trim(), status,
        affected_area: affectedArea === "Geral" ? null : affectedArea,
        icon, color, action_label: actionLabel.trim() || null, action_route: actionRoute || null,
        expected_return_at: expectedReturnAt ? new Date(expectedReturnAt).toISOString() : null,
        related_update_id: relatedUpdateId || null,
      };
      if (editingId) await updateSystemUpdate(editingId, payload);
      else await createSystemUpdate(payload);
      let pushMsg = "";
      if (pushPhones) {
        const r = await sendPushNow({
          to: PROFILE_IDS as ProfileId[],
          title: pushTitle(status, payload.title),
          body: payload.body,
          url: actionRoute?.startsWith("/") ? actionRoute : "/atualizacoes",
        });
        pushMsg = " " + describePushResult(r, "todos");
      }
      setMessage((editingId ? "Atualização editada." : "Publicada no app.") + pushMsg);
      resetForm();
    } catch (error) {
      setMessage((error as Error).message);
    } finally { setBusy(false); }
  }

  /** Um toque: publica "voltou ao normal" ligado à ocorrência, e avisa no celular. */
  async function resolveQuick(update: SystemUpdate) {
    const area = update.affected_area ?? "Geral";
    const ok = await confirmAction({
      title: "Marcar como normalizado?",
      subject: update.title,
      description: `Publica "${fillArea("{area} voltou ao normal", area)}" e avisa no celular de todos.`,
      confirmLabel: "Normalizar",
      kind: "warn",
      accent: "#34d399",
    });
    if (!ok) return;
    setResolvingId(update.id); setMessage(null);
    try {
      const t = TEMPLATES.resolved.find((x) => x.name === "Área normalizada") ?? TEMPLATES.resolved[0];
      const payload = {
        title: fillArea(t.title, area), body: fillArea(t.body, area), status: "resolved" as const,
        affected_area: update.affected_area, icon: "check" as NotificationIconKey, color: "#34d399",
        action_label: null, action_route: null, expected_return_at: null,
        related_update_id: update.related_update_id ?? update.id,
      };
      await createSystemUpdate(payload);
      const r = await sendPushNow({ to: PROFILE_IDS as ProfileId[], title: pushTitle("resolved", payload.title), body: payload.body, url: "/atualizacoes" });
      setMessage("Normalizado. " + describePushResult(r, "todos"));
    } catch (error) {
      setMessage((error as Error).message);
    } finally { setResolvingId(null); }
  }

  /** Só o push, só para você: não publica a atualização. */
  async function testPush() {
    if (!me || !title.trim() || !body.trim()) return;
    setTesting(true); setMessage(null);
    const r = await sendPushNow({
      to: [me.id as ProfileId],
      title: pushTitle(status, title.trim()),
      body: body.trim(),
      url: actionRoute?.startsWith("/") ? actionRoute : "/atualizacoes",
    });
    setMessage("Teste: " + describePushResult(r, me.name));
    setTesting(false);
  }

  async function remove(update: SystemUpdate) {
    const ok = await confirmAction({
      title: "Excluir esta atualização?",
      subject: update.title,
      description: "Ela some da lista de todos. Isso não pode ser desfeito.",
      confirmLabel: "Excluir",
      kind: "warn",
      accent: "#f87171",
    });
    if (ok) void deleteSystemUpdate(update.id);
  }

  // Ocorrências ativas "mãe" (as etapas ficam ligadas a elas).
  const openIncidents = activeUpdates.filter((item) => !item.related_update_id);

  return (
    <section className="space-y-6 py-1">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{editing ? "Editar atualização" : "Nova atualização"}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Conte o estado dos recursos. Isso não liga nem desliga a manutenção.</p>
      </div>

      {/* 1. Estado */}
      <div>
        <p className="mb-2 text-[11px] font-medium text-muted-foreground">1 · O que está acontecendo?</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STATUSES.map((item) => {
            const on = status === item.key;
            const Ico = iconFromKey(item.icon) ?? AlertTriangle;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectStatus(item)}
                aria-pressed={on}
                className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left transition ${item.key === "resolved" ? "col-span-2 sm:col-span-1" : ""}`}
                style={{
                  background: on ? `${item.color}1f` : "rgb(255 255 255 / 0.02)",
                  boxShadow: on ? `inset 0 0 0 1.5px ${item.color}` : "inset 0 0 0 1px rgb(255 255 255 / 0.06)",
                }}
              >
                <Ico className="h-4 w-4 shrink-0" style={{ color: item.color }} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-foreground">{item.label}</span>
                  <span className="block truncate text-[10.5px] text-muted-foreground">{item.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Onde */}
      <div>
        <p className="mb-2 text-[11px] font-medium text-muted-foreground">2 · Onde?</p>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-hide">
          {AREAS.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setAffectedArea(area)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs transition ${affectedArea === area ? "bg-foreground text-background font-semibold" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"}`}
            >
              {area}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-xs text-muted-foreground">
          {status === "resolved" ? "Qual ocorrência voltou ao normal?" : "Vincular a uma ocorrência (opcional)"}
          <select value={relatedUpdateId} onChange={(e) => setRelatedUpdateId(e.target.value)} className={`${FIELD} mt-1`}>
            <option value="">Nova ocorrência / sem vínculo</option>
            {openIncidents.filter((item) => item.id !== editingId).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          <span className="mt-1 block text-[10px] text-muted-foreground/75">Use o mesmo vínculo para publicar etapas como identificação, investigação e normalização na mesma linha do tempo.</span>
        </label>
      </div>

      {/* 3. Mensagem */}
      <div>
        <p className="mb-2 text-[11px] font-medium text-muted-foreground">3 · Mensagem</p>
        <div className="mb-2.5 flex flex-wrap gap-1.5" aria-label="Textos prontos">
          {TEMPLATES[status].map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => applyTemplate(t)}
              className="rounded-full px-2.5 py-1 text-[11px] font-medium transition hover:brightness-125"
              style={{ color: selectedStatus.color, background: `${selectedStatus.color}14` }}
            >
              {t.name}
            </button>
          ))}
        </div>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Título curto" className={FIELD} />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={3} placeholder="O que está acontecendo e o que a pessoa pode fazer" className={`${FIELD} mt-2 resize-y`} />
        <p className="mt-1 text-right text-[10px] text-muted-foreground/60 tabular-nums">{body.length}/1000</p>

        {(
          <div className="mt-2">
            <p className="mb-1.5 flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="h-3 w-3" /> Previsão de retorno (opcional)</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {RETURN_PRESETS.map((p) => (
                <button key={p.label} type="button" onClick={() => setExpectedReturnAt(presetDate(p.minutes))} className="rounded-full bg-white/[0.04] px-3 py-1.5 text-xs text-muted-foreground transition hover:text-foreground">
                  {p.label}
                </button>
              ))}
              <input type="datetime-local" value={expectedReturnAt} onChange={(e) => setExpectedReturnAt(e.target.value)} className="min-w-0 flex-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-foreground" />
              {expectedReturnAt && (
                <button type="button" onClick={() => setExpectedReturnAt("")} aria-label="Sem previsão" className="rounded-full p-1.5 text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Botão, ícone e cor */}
      <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">Botão (opcional)</p>
              <input value={actionLabel} onChange={(e) => setActionLabel(e.target.value)} placeholder="Texto do botão" className={`${FIELD} mb-2`} />
              <div className="flex flex-wrap gap-1.5">{NOTIFICATION_ROUTES.map((route) => <button type="button" key={route.path} onClick={() => setActionRoute(actionRoute === route.path ? "" : route.path)} className={`rounded-full px-2.5 py-1 text-xs transition ${actionRoute === route.path ? "bg-primary/15 text-primary" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"}`}>{route.label}</button>)}</div>
            </div>
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">Ícone e cor</p>
              <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-12">{NOTIFICATION_ICONS.map((item) => <button type="button" key={item.key} title={item.label} aria-label={item.label} onClick={() => setIcon(item.key)} className="flex aspect-square items-center justify-center rounded-xl transition" style={{ color: icon === item.key ? color : undefined, boxShadow: icon === item.key ? `inset 0 0 0 1.5px ${color}` : "inset 0 0 0 1px rgb(255 255 255 / 0.06)", backgroundColor: icon === item.key ? `${color}20` : "transparent" }}><item.Icon className="h-4 w-4" /></button>)}</div>
              <div className="mt-2 flex items-center gap-2"><input aria-label="Cor do aviso" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1" /><span className="text-xs text-muted-foreground">Cor do aviso</span></div>
            </div>
      </div>

      {/* Prévia + envio */}
      <div className="space-y-3 border-t border-white/[0.06] pt-5">
        <p className="text-[11px] font-medium text-muted-foreground">Como vai aparecer</p>
        <div className="flex gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ color, backgroundColor: `${color}1f` }}><PreviewIcon className="h-4 w-4" /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{title || "Título curto"}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body || "A mensagem aparece aqui."}</p>
            <p className="mt-1 text-[10.5px] font-medium" style={{ color }}>
              {selectedStatus.label}{affectedArea !== "Geral" ? ` · ${affectedArea}` : ""}{expectedReturnAt ? ` · Previsão: ${dateLabel(new Date(expectedReturnAt).toISOString())}` : ""}
            </p>
            {actionLabel.trim() && actionRoute && <span className="mt-2 inline-block rounded-full px-3 py-1 text-[11px] font-semibold" style={{ color, background: `${color}1f` }}>{actionLabel}</span>}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 py-1 text-sm">
          <span>Avisar no celular<span className="block text-[11px] text-muted-foreground">Chega na tela de bloqueio do iPhone</span></span>
          <input type="checkbox" checked={pushPhones} onChange={(e) => setPushPhones(e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
        </label>
        {pushPhones && <IPhonePushPreview title={title.trim() ? pushTitle(status, title.trim()) : ""} body={body} />}
        {pushPhones && me && (
          <button
            type="button"
            onClick={() => void testPush()}
            disabled={testing || !title.trim() || !body.trim()}
            title="Só o push, só para você. Não publica a atualização."
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Smartphone className="h-3.5 w-3.5" />}
            Testar no meu celular
          </button>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-xs text-muted-foreground">{message}</p>
          <div className="flex gap-2">
            {(editing || title || body) && <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /> {editing ? "Cancelar" : "Limpar"}</button>}
            <button type="button" onClick={() => void publish()} disabled={busy || !title.trim() || !body.trim()} className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-[#141318] transition disabled:opacity-40" style={{ background: color }}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              {editing ? "Salvar edição" : "Publicar"}
            </button>
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="border-t border-white/[0.06] pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-sm font-semibold">Comunicados</p><p className="text-[11px] text-muted-foreground">{activeUpdates.length} em andamento · {updates.length - activeUpdates.length} normalizados</p></div>
          <div className="flex gap-1">{(["all", "active", "resolved"] as const).map((key) => <button type="button" key={key} onClick={() => setFilter(key)} className={`rounded-full px-2.5 py-1.5 text-[10px] font-semibold ${filter === key ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/[0.05]"}`}>{key === "all" ? "Todos" : key === "active" ? "Ativos" : "Normalizados"}</button>)}</div>
        </div>
        <div className="relative mb-3"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por título, descrição ou área" className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] py-2 pl-9 pr-3 text-xs outline-none focus:border-primary/60" /></div>
        {loading ? <p className="py-5 text-center text-xs text-muted-foreground">Carregando histórico…</p> : visibleUpdates.length ? <ul className="divide-y divide-white/[0.06]">{visibleUpdates.map((update) => {
          const meta = STATUSES.find((item) => item.key === update.status) ?? STATUSES[0];
          const related = update.related_update_id ? updates.find((item) => item.id === update.related_update_id) : null;
          const isOpenIncident = update.status !== "resolved" && !updates.some((u) => u.status === "resolved" && u.related_update_id === (update.related_update_id ?? update.id));
          return (
            <li key={update.id} className="flex items-start gap-3 py-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-medium">{update.title}</p><span className="text-[10px] font-semibold" style={{ color: meta.color }}>{meta.label}</span></div>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{update.body}</p>
                <p className="mt-1 text-[10px] text-foreground/40">{update.affected_area ?? "Geral"} · {dateLabel(update.created_at)}{update.expected_return_at ? ` · Previsão ${dateLabel(update.expected_return_at)}` : ""}</p>
                {related && <p className="mt-1 text-[10px] text-primary">Etapa de: {related.title}</p>}
                {isOpenIncident && (
                  <button type="button" disabled={resolvingId === update.id} onClick={() => void resolveQuick(update)} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-400/20 disabled:opacity-50">
                    {resolvingId === update.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                    Voltou ao normal
                  </button>
                )}
              </div>
              <button type="button" onClick={() => startEdit(update)} aria-label="Editar atualização" className="rounded-full p-2 text-muted-foreground hover:bg-white/[0.05] hover:text-foreground"><Pencil className="h-4 w-4" /></button>
              <button type="button" onClick={() => void remove(update)} aria-label="Excluir atualização" className="rounded-full p-2 text-muted-foreground hover:bg-white/[0.05] hover:text-foreground"><Trash2 className="h-4 w-4" /></button>
            </li>
          );
        })}</ul> : <div className="flex items-center gap-2 py-5 text-xs text-muted-foreground"><AlertTriangle className="h-4 w-4" /> Nenhuma atualização aqui.</div>}
      </div>
    </section>
  );
}
