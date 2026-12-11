import { notifyPhones, sendPushNow, type PushResult } from "@/lib/push";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Loader2,
  MousePointerClick,
  Palette,
  Plus,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  UserRound,
  Wand2,
  X,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import {
  createNotification,
  createTag,
  deleteNotification,
  useNotifications,
  type Notification,
} from "@/lib/notifications-store";
import { generateNotification } from "@/lib/notifications-ai.functions";
import { signOutProfile, useCurrentProfile } from "@/lib/profile";
import { PROFILES, PROFILE_IDS } from "@/lib/profile";
import type { ProfileId } from "@/lib/social-store";
import { NOTIFICATION_ICONS, resolveNotificationIcon, type NotificationIconKey } from "@/lib/notification-icons";
import { NotificationRow, personalize, timeAgo } from "@/lib/notification-ui";

export const NOTIFICATION_ROUTES: { path: string; label: string }[] = [
  { path: "/", label: "Início" },
  { path: "/?desafio=1", label: "Desafio (Provações)" },
  { path: "/library", label: "Biblioteca" },
  { path: "/study", label: "Estudos" },
  { path: "/study/reading", label: "Reading" },
  { path: "/study/listening", label: "Listening" },
  { path: "/study/speaking", label: "Speaking" },
  { path: "/study/grammar", label: "Gramática" },
  { path: "/study/writing", label: "Writing" },
  { path: "/study/reading/history", label: "Histórico Reading" },
  { path: "/study/listening/history", label: "Histórico Listening" },
  { path: "/study/speaking/history", label: "Histórico Speaking" },
  { path: "/study/writing/history", label: "Histórico Writing" },
  { path: "/review", label: "Revisão" },
  { path: "/enemies", label: "Cartas inimigas" },
  { path: "/rank", label: "Rank" },
  { path: "/exam", label: "Prova mensal" },
  { path: "/novidades", label: "Novidades" },
  { path: "/perfil", label: "Meu perfil" },
  { path: "/social", label: "Social" },
  { path: "/social/stats", label: "Comparar stats" },
  { path: "/duel", label: "Duelo" },
  { path: "/shop", label: "Loja" },
  { path: "/marketplace", label: "Marketplace" },
  { path: "/settings", label: "Configurações" },
];

/** Rotas mais usadas, mostradas como atalho antes do seletor completo. */
const QUICK_ROUTES = ["/review", "/study", "/duel", "/shop", "/novidades", "/exam"];

const EMOJIS = ["🔥", "✨", "💜", "⚔️", "📚", "🎧", "🎁", "⚡", "🏆", "⏰", "👀", "🚀"];

/** O iPhone corta o título por volta disso numa linha e o corpo em ~4 linhas. */
const TITLE_SOFT_MAX = 40;
const BODY_SOFT_MAX = 180;

type Field = "title" | "body";

const NAME_TOKEN = "{nome}";
const DRAFT_KEY = "airi:admin:notif-draft";
const TEMPLATES_KEY = "airi:admin:notif-templates";
const TAG_COLORS = ["#a78bfa", "#60a5fa", "#34d399", "#f472b6", "#fbbf24", "#fb7185", "#22d3ee", "#c084fc"];

type Draft = {
  title: string;
  body: string;
  idea: string;
  tagId: string;
  iconKey: NotificationIconKey | "";
  actionLabel: string;
  actionRoute: string;
  to: "both" | ProfileId;
};

type SavedTemplate = { id: string; label: string; title: string; body: string; route: string };

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* armazenamento cheio ou bloqueado: ignora */
  }
}

function pushResultText(r: PushResult | null, name: string) {
  if (!r) return "Não deu para falar com o servidor de push.";
  if (r.reason === "no_key") return "O push não está configurado no servidor (falta a chave VAPID_PRIVATE_KEY no Lovable Cloud).";
  if (r.reason === "no_devices") return `Nenhum celular de ${name} está cadastrado. Abra o app instalado no celular e ligue as notificações em Ajustes.`;
  if (r.reason === "disabled") return "Este tipo de push está desligado em Automações.";
  if (r.sent > 0) return `Push entregue para ${r.sent} de ${r.devices} celular(es) de ${name}.`;
  return `O push não chegou a nenhum dos ${r.devices} celular(es) de ${name}. Abra o app no celular para ele se recadastrar.`;
}

function profileName(id: ProfileId) {
  return PROFILES.find((p) => p.id === id)?.name ?? id;
}

export function NotificationsSection() {
  const { notifications, tags } = useNotifications();
  const generate = useServerFn(generateNotification);

  const [idea, setIdea] = useState("");
  const [tagId, setTagId] = useState<string>("");
  const [iconKey, setIconKey] = useState<NotificationIconKey | "">("");
  const [actionLabel, setActionLabel] = useState("");
  const [actionRoute, setActionRoute] = useState<string>("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [genBusy, setGenBusy] = useState(false);
  const [sendBusy, setSendBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [relinkBusy, setRelinkBusy] = useState(false);
  const [to, setTo] = useState<"both" | ProfileId>("both");
  const [iconsOpen, setIconsOpen] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [saved, setSaved] = useState<SavedTemplate[]>([]);
  const [tagFormOpen, setTagFormOpen] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[0]);
  const [tagBusy, setTagBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const me = useCurrentProfile();

  // Rascunho e modelos ficam no aparelho (localStorage); carrega depois de montar
  // para não divergir da renderização do servidor.
  useEffect(() => {
    const d = readJson<Partial<Draft> | null>(DRAFT_KEY, null);
    if (d) {
      setTitle(d.title ?? "");
      setBody(d.body ?? "");
      setIdea(d.idea ?? "");
      setTagId(d.tagId ?? "");
      setIconKey(d.iconKey ?? "");
      setActionLabel(d.actionLabel ?? "");
      setActionRoute(d.actionRoute ?? "");
      if (d.to) setTo(d.to);
      if (d.title || d.body) setDraftRestored(true);
    }
    setSaved(readJson<SavedTemplate[]>(TEMPLATES_KEY, []));
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    const t = window.setTimeout(() => {
      const empty = !title && !body && !idea && !tagId && !iconKey && !actionLabel && !actionRoute && to === "both";
      writeJson(DRAFT_KEY, empty ? null : ({ title, body, idea, tagId, iconKey, actionLabel, actionRoute, to } satisfies Draft));
    }, 300);
    return () => window.clearTimeout(t);
  }, [draftLoaded, title, body, idea, tagId, iconKey, actionLabel, actionRoute, to]);

  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const lastField = useRef<Field>("title");
  const topRef = useRef<HTMLDivElement>(null);

  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const selectedTag = tagId ? tagMap.get(tagId) ?? null : null;
  const tagColor = selectedTag?.color ?? "#a78bfa";
  const AutoIcon = resolveNotificationIcon(iconKey || null, selectedTag?.name, title);
  const routeLabel = NOTIFICATION_ROUTES.find((r) => r.path === actionRoute)?.label;
  const hasDraft = !!(title || body || idea || iconKey || actionLabel || actionRoute || tagId);
  const canSend = !sendBusy && !!title.trim() && !!body.trim();
  const audienceLabel = to === "both" ? "todos" : profileName(to);
  const usesName = `${title} ${body}`.toLowerCase().includes(NAME_TOKEN);
  const previewName = to === "both" ? me?.name : profileName(to);

  const previewNotification: Notification = {
    id: "preview",
    title: title.trim() || "Título da notificação",
    body: body.trim() || "A mensagem aparece aqui.",
    tag_id: tagId || null,
    icon: iconKey || null,
    action_label: actionLabel || null,
    action_route: actionRoute || null,
    created_at: new Date().toISOString(),
  };

  function showAdminActionError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    const authProblem = /unauthorized|forbidden|jwt|token|session|sessão|admin/i.test(message);
    setErr(
      authProblem
        ? "Sua sessão de administrador expirou. Digite seu PIN novamente para continuar."
        : message,
    );
  }

  async function handleRelink() {
    setRelinkBusy(true);
    try {
      await signOutProfile();
    } finally {
      setRelinkBusy(false);
    }
  }

  async function handleDeleteNotification(id: string) {
    setErr(null);
    try {
      await deleteNotification(id);
    } catch (error) {
      showAdminActionError(error);
    }
  }

  async function handleGenerate() {
    if (!idea.trim()) return;
    setGenBusy(true);
    setErr(null);
    try {
      const tagName = tags.find((t) => t.id === tagId)?.name;
      const draft = await generate({ data: { prompt: idea, tag: tagName } });
      setTitle(draft.title);
      setBody(draft.body);
    } catch (e) {
      showAdminActionError(e);
    } finally {
      setGenBusy(false);
    }
  }

  function resetDraft() {
    setTitle("");
    setBody("");
    setIdea("");
    setIconKey("");
    setActionLabel("");
    setActionRoute("");
  }

  async function handleSend() {
    if (!title.trim() || !body.trim()) return;
    setSendBusy(true);
    setErr(null);
    setOk(null);
    try {
      await createNotification({
        title,
        body,
        tag_id: tagId || null,
        icon: iconKey || null,
        action_label: actionLabel || null,
        action_route: actionRoute || null,
      });
      sendPush(to === "both" ? (PROFILE_IDS as ProfileId[]) : [to]);
      resetDraft();
      setDraftRestored(false);
      setOk("Notificação enviada para os perfis.");
      setTimeout(() => setOk(null), 2000);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSendBusy(false);
    }
  }

  /** Push no celular. Com {nome}, cada pessoa recebe o próprio nome no texto. */
  function sendPush(recipients: ProfileId[]) {
    const url = actionRoute?.startsWith("/") ? actionRoute : "/notificacoes";
    if (!usesName) {
      notifyPhones({ to: recipients, title: title.trim(), body: body.trim(), url });
      return;
    }
    for (const id of recipients) {
      const name = profileName(id);
      notifyPhones({ to: [id], title: personalize(title.trim(), name), body: personalize(body.trim(), name), url });
    }
  }

  async function handleTestPush() {
    if (!me || !title.trim() || !body.trim()) return;
    setTestBusy(true);
    setErr(null);
    setOk(null);
    const url = actionRoute?.startsWith("/") ? actionRoute : "/notificacoes";
    const name = profileName(me.id as ProfileId);
    const r = await sendPushNow({
      to: [me.id as ProfileId],
      title: usesName ? personalize(title.trim(), name) : title.trim(),
      body: usesName ? personalize(body.trim(), name) : body.trim(),
      url,
    });
    const msg = pushResultText(r, me.name);
    if (r && r.sent > 0) setOk(msg);
    else setErr(msg);
    void refreshDevices();
    window.setTimeout(() => {
      setOk(null);
      setTestBusy(false);
    }, 4000);
  }

  const [devices, setDevices] = useState<Record<string, number> | null>(null);
  async function refreshDevices() {
    const { data, error } = await supabase.from("push_subscriptions").select("profile_id");
    if (error) return;
    const next: Record<string, number> = {};
    for (const r of (data ?? []) as { profile_id: string }[]) next[r.profile_id] = (next[r.profile_id] ?? 0) + 1;
    setDevices(next);
  }
  useEffect(() => {
    void refreshDevices();
  }, []);

  function saveTemplate() {
    if (!title.trim() || !body.trim()) return;
    const label = title.trim().length > 22 ? `${title.trim().slice(0, 21)}…` : title.trim();
    const next = [{ id: crypto.randomUUID(), label, title: title.trim(), body: body.trim(), route: actionRoute }, ...saved].slice(0, 20);
    setSaved(next);
    writeJson(TEMPLATES_KEY, next);
    setOk("Modelo salvo neste aparelho.");
    window.setTimeout(() => setOk(null), 2000);
  }

  function removeTemplate(id: string) {
    const next = saved.filter((t) => t.id !== id);
    setSaved(next);
    writeJson(TEMPLATES_KEY, next.length ? next : null);
  }

  async function handleCreateTag() {
    if (!newTagName.trim()) return;
    setTagBusy(true);
    setErr(null);
    try {
      const tag = await createTag(newTagName, newTagColor);
      setTagId(tag.id);
      setNewTagName("");
      setTagFormOpen(false);
    } catch (e) {
      showAdminActionError(e);
    } finally {
      setTagBusy(false);
    }
  }

  function insertEmoji(emoji: string) {
    const field = lastField.current;
    const el = field === "title" ? titleRef.current : bodyRef.current;
    const value = field === "title" ? title : body;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + emoji + value.slice(end);
    if (field === "title") setTitle(next);
    else setBody(next);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = start + emoji.length;
      el?.setSelectionRange(pos, pos);
    });
  }

  function reuse(n: Notification) {
    setTitle(n.title);
    setBody(n.body);
    setTagId(n.tag_id ?? "");
    setIconKey((n.icon as NotificationIconKey | null) ?? "");
    setActionLabel(n.action_label ?? "");
    setActionRoute(n.action_route ?? "");
    setErr(null);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSend) {
      e.preventDefault();
      void handleSend();
    }
  }

  const history = showAllHistory ? notifications.slice(0, 30) : notifications.slice(0, 6);

  return (
    <section ref={topRef} className="ios-card rounded-3xl p-4 sm:p-5" onKeyDown={onKeyDown}>
      <div className="mb-4 flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Bell className="h-4 w-4" strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Notificações</h2>
          <p className="text-xs text-muted-foreground">
            Comece por um modelo ou pela IA, ajuste e veja a prévia ao lado.
          </p>
        </div>
        {hasDraft && (
          <button
            type="button"
            onClick={() => {
              resetDraft();
              setTagId("");
              setDraftRestored(false);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
            Limpar
          </button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ===== Editor ===== */}
        <div className="space-y-3">
          {draftRestored && (
            <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-primary">
              <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
              <span className="flex-1">Rascunho recuperado de onde você parou.</span>
              <button
                type="button"
                onClick={() => setDraftRestored(false)}
                className="rounded-full p-0.5 transition hover:bg-primary/10"
                aria-label="Fechar aviso"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
            </div>
          )}
          <Step
            n={1}
            icon={Wand2}
            title="Começar com"
            action={
              title.trim() &&
              body.trim() && (
                <button
                  type="button"
                  onClick={saveTemplate}
                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition hover:text-foreground"
                  title="Guarda o texto atual nos seus modelos (neste aparelho)"
                >
                  <Bookmark className="h-3 w-3" strokeWidth={2.5} />
                  Salvar como modelo
                </button>
              )
            }
          >
            {saved.length > 0 && (
              <div className="mb-1.5 flex flex-wrap gap-1.5">
                {saved.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 text-xs text-primary"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setTitle(t.title);
                        setBody(t.body);
                        setActionRoute(t.route);
                      }}
                      className="inline-flex items-center gap-1 py-1 pl-2.5 pr-1"
                      title={`${t.title}\n${t.body}`}
                    >
                      <Bookmark className="h-3 w-3" strokeWidth={2.5} />
                      {t.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTemplate(t.id)}
                      className="mr-1 rounded-full p-0.5 opacity-60 transition hover:bg-primary/20 hover:opacity-100"
                      aria-label={`Apagar modelo ${t.label}`}
                    >
                      <X className="h-3 w-3" strokeWidth={2.5} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {PUSH_TEMPLATES.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => {
                    setTitle(t.title);
                    setBody(t.body);
                    setActionRoute(t.route);
                  }}
                  className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                    e.preventDefault();
                    void handleGenerate();
                  }
                }}
                placeholder="ou descreva a ideia para a IA (ex: lembrar da revisão da tarde)"
                className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary/60"
              />
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={genBusy || !idea.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-2 text-sm font-medium text-primary transition hover:bg-primary/20 disabled:opacity-50"
              >
                {genBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
                ) : (
                  <Sparkles className="h-4 w-4" strokeWidth={2.5} />
                )}
                <span className="hidden sm:inline">Gerar</span>
              </button>
            </div>
          </Step>

          <Step n={2} icon={Type} title="Texto">
            <div className="space-y-2">
              <div className="relative">
                <input
                  ref={titleRef}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onFocus={() => (lastField.current = "title")}
                  placeholder="Título"
                  className="w-full rounded-xl border border-border bg-surface py-2 pl-3 pr-14 text-sm font-medium outline-none focus:border-primary/60"
                />
                <Counter value={title.length} soft={TITLE_SOFT_MAX} className="absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
              <div className="relative">
                <textarea
                  ref={bodyRef}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onFocus={() => (lastField.current = "body")}
                  placeholder="Mensagem"
                  rows={3}
                  className="w-full resize-none rounded-xl border border-border bg-surface px-3 pb-6 pt-2 text-sm outline-none focus:border-primary/60"
                />
                <Counter value={body.length} soft={BODY_SOFT_MAX} className="absolute bottom-2 right-3" />
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={() => insertEmoji(NAME_TOKEN)}
                  className="mr-1 inline-flex h-7 items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2 text-[11px] font-medium text-primary transition hover:bg-primary/20"
                  title="Cada pessoa vê o próprio nome no lugar de {nome}"
                >
                  <UserRound className="h-3 w-3" strokeWidth={2.5} />
                  {NAME_TOKEN}
                </button>
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onMouseDown={(ev) => ev.preventDefault()}
                    onClick={() => insertEmoji(e)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-sm transition hover:bg-white/[0.06]"
                    title="Inserir no campo selecionado"
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          </Step>

          <Step n={3} icon={Palette} title="Visual">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTagId("")}
                className={`rounded-full border px-2.5 py-1 text-xs transition ${
                  tagId === ""
                    ? "border-primary/50 bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                Sem tag
              </button>
              {tags.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTagId(t.id)}
                  className="rounded-full border px-2.5 py-1 text-xs font-medium transition"
                  style={{
                    backgroundColor: tagId === t.id ? `${t.color}33` : `${t.color}18`,
                    color: t.color,
                    borderColor: tagId === t.id ? `${t.color}99` : `${t.color}44`,
                  }}
                >
                  {t.name}
                </button>
              ))}
              {!tagFormOpen && (
                <button
                  type="button"
                  onClick={() => setTagFormOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
                >
                  <Plus className="h-3 w-3" strokeWidth={2.5} />
                  Nova tag
                </button>
              )}
            </div>
            {tagFormOpen && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-2">
                <input
                  autoFocus
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleCreateTag();
                    } else if (e.key === "Escape") {
                      setTagFormOpen(false);
                    }
                  }}
                  placeholder="Nome da tag"
                  className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-primary/60"
                  style={newTagName ? { color: newTagColor } : undefined}
                />
                <div className="flex gap-1">
                  {TAG_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewTagColor(c)}
                      className={`h-5 w-5 rounded-full transition ${newTagColor === c ? "ring-2 ring-white/70 ring-offset-1 ring-offset-transparent" : "opacity-70 hover:opacity-100"}`}
                      style={{ backgroundColor: c }}
                      aria-label={`Cor ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCreateTag()}
                  disabled={tagBusy || !newTagName.trim()}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground transition disabled:opacity-50"
                  aria-label="Criar tag"
                >
                  {tagBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                </button>
                <button
                  type="button"
                  onClick={() => setTagFormOpen(false)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-white/[0.06]"
                  aria-label="Cancelar"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIconsOpen((v) => !v)}
              className="mt-2.5 flex w-full items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.02] px-2.5 py-2 text-left transition hover:border-white/15"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{ color: tagColor, borderColor: `${tagColor}55`, backgroundColor: `${tagColor}1f` }}
              >
                <AutoIcon className="h-4 w-4" strokeWidth={2.25} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium">
                  Ícone: {iconKey ? NOTIFICATION_ICONS.find((i) => i.key === iconKey)?.label : "automático"}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {iconKey ? "Clique para trocar" : "Escolhido pela tag e pelo título"}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition ${iconsOpen ? "rotate-180" : ""}`}
                strokeWidth={2.25}
              />
            </button>
            {iconsOpen && (
              <div className="mt-2 grid grid-cols-8 gap-1.5 sm:grid-cols-12">
                <button
                  type="button"
                  onClick={() => {
                    setIconKey("");
                    setIconsOpen(false);
                  }}
                  title="Automático"
                  className={`flex aspect-square items-center justify-center rounded-xl border text-[10px] font-semibold transition ${
                    iconKey === ""
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-white/5 bg-white/[0.02] text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Auto
                </button>
                {NOTIFICATION_ICONS.map(({ key, Icon, label }) => {
                  const active = iconKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setIconKey(key);
                        setIconsOpen(false);
                      }}
                      title={label}
                      aria-label={label}
                      className={`flex aspect-square items-center justify-center rounded-xl border transition ${
                        active
                          ? "border-primary/60 bg-primary/15"
                          : "border-white/5 bg-white/[0.02] text-muted-foreground hover:border-white/15 hover:text-foreground"
                      }`}
                      style={active ? { color: tagColor, borderColor: `${tagColor}88`, backgroundColor: `${tagColor}22` } : undefined}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2.25} />
                    </button>
                  );
                })}
              </div>
            )}
          </Step>

          <Step
            n={4}
            icon={MousePointerClick}
            title="Botão de ação"
            hint="opcional"
            action={
              (actionRoute || actionLabel) && (
                <button
                  type="button"
                  onClick={() => {
                    setActionRoute("");
                    setActionLabel("");
                  }}
                  className="text-[11px] text-muted-foreground transition hover:text-foreground"
                >
                  Remover
                </button>
              )
            }
          >
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ROUTES.map((path) => {
                const r = NOTIFICATION_ROUTES.find((x) => x.path === path);
                if (!r) return null;
                const active = actionRoute === r.path;
                return (
                  <button
                    key={r.path}
                    type="button"
                    onClick={() => setActionRoute(active ? "" : r.path)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition ${
                      active
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <select
                value={actionRoute}
                onChange={(e) => setActionRoute(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary/60"
              >
                <option value="">Sem botão</option>
                {NOTIFICATION_ROUTES.map((r) => (
                  <option key={r.path} value={r.path}>
                    {r.label}
                  </option>
                ))}
              </select>
              <input
                value={actionLabel}
                onChange={(e) => setActionLabel(e.target.value)}
                disabled={!actionRoute && !actionLabel}
                placeholder={routeLabel ? `Texto do botão (padrão: Abrir)` : "Escolha a aba primeiro"}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary/60 disabled:opacity-50"
              />
            </div>
          </Step>
        </div>

        {/* ===== Prévia + envio ===== */}
        <aside className="space-y-3 lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-3">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              No app
            </p>
            <div className="pointer-events-none rounded-2xl bg-black/20" aria-hidden>
              <NotificationRow n={previewNotification} tag={selectedTag} isRead={false} compact />
            </div>
            <p className="mb-1.5 mt-3 flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              <Smartphone className="h-3 w-3" strokeWidth={2.5} />
              No iPhone
            </p>
            <PushBubble title={personalize(title, previewName)} body={personalize(body, previewName)} />
          </div>

          <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-3">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Push para
            </p>
            <div className="flex flex-wrap gap-1.5">
              {([["both", "Todos"], ...PROFILES.map((p) => [p.id as ProfileId, p.name] as const)] as const).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTo(k)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition ${to === k ? "border-primary/50 bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
                >
                  {l}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!canSend}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {sendBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.5} />
              ) : (
                <Send className="h-4 w-4" strokeWidth={2.5} />
              )}
              Enviar
            </button>
            {me && (
              <button
                type="button"
                onClick={handleTestPush}
                disabled={testBusy || !title.trim() || !body.trim()}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground disabled:opacity-50"
                title="Só o push, só para você. Não cria a notificação no app."
              >
                <Smartphone className="h-3.5 w-3.5" strokeWidth={2.5} />
                {testBusy ? "Teste enviado" : "Testar no meu celular"}
              </button>
            )}
            {devices && (
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                Celulares que recebem push:{" "}
                {PROFILES.map((p, i) => {
                  const n = devices[p.id] ?? 0;
                  return (
                    <span key={p.id}>
                      {i > 0 && " · "}
                      <span className={n ? "text-foreground" : "text-amber-300"}>
                        {p.name} {n}
                      </span>
                    </span>
                  );
                })}
              </p>
            )}
            <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
              {title.trim() && body.trim()
                ? `Push para ${audienceLabel}${routeLabel ? ` · abre ${routeLabel}` : ""}${usesName ? " · com nome de cada um" : ""} · Ctrl+Enter`
                : "Preencha título e mensagem para enviar"}
            </p>
            {err && (
              <div className="mt-2 space-y-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                <p className="text-xs text-red-400">{err}</p>
                {err.startsWith("Sua sessão de administrador expirou") && (
                  <button
                    type="button"
                    onClick={() => void handleRelink()}
                    disabled={relinkBusy}
                    className="rounded-full border border-primary/30 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/10 disabled:opacity-50"
                  >
                    {relinkBusy ? "Saindo..." : "Vincular PIN novamente"}
                  </button>
                )}
              </div>
            )}
            {ok && <p className="mt-2 text-center text-xs text-emerald-400">{ok}</p>}
          </div>
        </aside>
      </div>

      {notifications.length > 0 && (
        <>
          <div className="my-4 h-px bg-border" />
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Últimas enviadas
            </p>
            {notifications.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllHistory((v) => !v)}
                className="text-[11px] text-muted-foreground transition hover:text-foreground"
              >
                {showAllHistory ? "Mostrar menos" : "Ver mais"}
              </button>
            )}
          </div>
          <ul className="space-y-2">
            {history.map((n) => {
              const tag = n.tag_id ? tagMap.get(n.tag_id) : null;
              const accent = tag?.color ?? "#a78bfa";
              const Icon = resolveNotificationIcon(n.icon, tag?.name, n.title);
              return (
                <li
                  key={n.id}
                  className="flex items-start gap-3 rounded-2xl border border-white/5 bg-white/[0.02] p-3"
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: `${accent}22`,
                      borderColor: `${accent}44`,
                      color: accent,
                    }}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2.25} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">{n.title}</p>
                      {tag && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: `${tag.color}22`,
                            color: tag.color,
                            border: `1px solid ${tag.color}44`,
                          }}
                        >
                          {tag.name}
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground">{timeAgo(n.created_at)}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => reuse(n)}
                      className="rounded-full p-1.5 text-muted-foreground opacity-70 transition hover:bg-accent hover:text-foreground hover:opacity-100"
                      aria-label="Usar de novo"
                      title="Usar de novo (copia para o editor)"
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNotification(n.id)}
                      className="rounded-full p-1.5 text-muted-foreground opacity-70 transition hover:bg-accent hover:text-foreground hover:opacity-100"
                      aria-label="Excluir"
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2.25} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

function Step({
  n,
  icon: Icon,
  title,
  hint,
  action,
  children,
}: {
  n: number;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
          {n}
        </span>
        <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={2.25} />
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{title}</span>
        {hint && <span className="text-[11px] text-muted-foreground/60">· {hint}</span>}
        <span className="ml-auto">{action}</span>
      </div>
      {children}
    </div>
  );
}

function Counter({ value, soft, className = "" }: { value: number; soft: number; className?: string }) {
  if (value === 0) return null;
  const over = value > soft;
  return (
    <span
      className={`pointer-events-none text-[10px] tabular-nums ${over ? "text-amber-400" : "text-muted-foreground/60"} ${className}`}
      title={over ? "Pode ser cortado no iPhone" : undefined}
    >
      {value}/{soft}
    </span>
  );
}

const PUSH_TEMPLATES = [
  { label: "🔥 Streak em risco", title: "Sua chama tá quase apagando 🔥", body: "Faltam poucas horas. 5 cartinhas e ela continua viva.", route: "/review" },
  { label: "🎧 Foco do dia", title: "Foco de hoje: Listening 🎧", body: "Seus 5 minutos te esperam. Coloca o fone e vem.", route: "/study" },
  { label: "⚡ Duelo", title: "Duelo aberto ⚔️", body: "Tem alguém tentando passar você no placar. Vai deixar?", route: "/duel" },
  { label: "📚 Revisão", title: "Cartas esperando por você 📚", body: "Uma revisão rapidinha agora e o dia tá ganho.", route: "/review" },
  { label: "✨ Novidades", title: "Novidade no airi ✨", body: "Tem coisa nova te esperando. Abre pra ver.", route: "/novidades" },
  { label: "💜 Recado", title: "Um recadinho pra você 💜", body: "Passando só pra dizer que você tá mandando bem.", route: "/" },
];

function PushBubble({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[22px] bg-muted/70 p-3 backdrop-blur">
      <img src="/icons/airi-icon-192.png" alt="" className="h-9 w-9 shrink-0 rounded-[9px]" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[13px] font-semibold text-foreground">{title.trim() || "Título"}</p>
          <span className="shrink-0 text-[11px] text-muted-foreground">agora</span>
        </div>
        <p className="text-[11px] text-muted-foreground">from airi</p>
        <p className="line-clamp-4 text-[13px] leading-snug text-foreground/90">{body.trim() || "Mensagem"}</p>
      </div>
    </div>
  );
}

export function IPhonePushPreview({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-3">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Como chega no iPhone</p>
      <PushBubble title={title} body={body} />
      <p className="mt-1.5 text-[11px] text-muted-foreground">Dica: título e mensagem diferentes deixam com cara de app de verdade. O “from airi” é colocado pela Apple e não pode ser removido.</p>
    </div>
  );
}
