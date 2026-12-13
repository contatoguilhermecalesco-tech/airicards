import { setIconBadge } from "@/lib/push";
import { useUserPrefs } from "@/lib/user-prefs";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronRight,
  Inbox,
  Settings2,
  Moon,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import {
  initNotifications,
  markAllAsRead,
  markAsRead,
  useNotifications,
  isDuelNotification,
  type Notification,
} from "@/lib/notifications-store";
import { subscribeProfile } from "@/lib/profile";
import { isQuietNow, useNotificationPrefs } from "@/lib/notification-prefs";
import { playChime, preloadChime, vibratePulse } from "@/lib/notification-sound";
import { NotificationRow, inferKind } from "@/lib/notification-ui";

function isSocial(n: Notification) {
  const k = inferKind(n);
  return k === "social" || k === "gift" || k === "duel";
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { notifications: allNotifications, tags, readIds } = useNotifications();
  const duelAlerts = useUserPrefs().alerts.duels;
  // Configurações → Avisos: "Duelos" desligado esconde os avisos de duelo.
  const notifications = useMemo(
    () => (duelAlerts ? allNotifications : allNotifications.filter((n) => !isDuelNotification(n))),
    [allNotifications, duelAlerts],
  );
  const prefs = useNotificationPrefs();
  // Baixa o som de notificação cedo, para a primeira tocar sem atraso.
  useEffect(() => {
    preloadChime();
  }, []);

  useEffect(() => {
    void initNotifications();
    const unsub = subscribeProfile(() => {
      void initNotifications();
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const visible = useMemo(() => {
    if (!prefs.essentialOnly) return notifications;
    const ESSENTIAL_PATTERN = /essenc|import|urg|alerta|critico|crítico/i;
    return notifications.filter((n) => {
      const tag = n.tag_id ? tagMap.get(n.tag_id) : null;
      return tag ? ESSENTIAL_PATTERN.test(tag.name) : false;
    });
  }, [notifications, prefs.essentialOnly, tagMap]);

  const unread = useMemo(() => visible.filter((n) => !readIds.has(n.id)).length, [visible, readIds]);
  useEffect(() => setIconBadge(unread), [unread]);

  const { news, older } = useMemo(() => {
    const news: Notification[] = [];
    const older: Notification[] = [];
    for (const n of visible) {
      if (readIds.has(n.id)) older.push(n);
      else news.push(n);
    }
    return { news, older };
  }, [visible, readIds]);

  // Chime + vibrate when a truly new notification arrives (after first mount).
  const lastIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    const current = new Set(visible.map((n) => n.id));
    const prev = lastIdsRef.current;
    lastIdsRef.current = current;
    if (!prev) return;
    let hasNew = false;
    current.forEach((id) => {
      if (!prev.has(id)) hasNew = true;
    });
    if (!hasNew) return;
    if (isQuietNow(prefs)) return;
    if (prefs.sound) playChime();
    if (prefs.vibration) vibratePulse();
  }, [visible, prefs]);

  const quiet = isQuietNow(prefs);

  const handleClick = (n: Notification) => {
    void markAsRead(n.id);
    setOpen(false);
  };

  const rows = (list: Notification[], isRead: boolean) =>
    list.map((n, index) => (
      <NotificationRow
        key={n.id}
        n={n}
        tag={n.tag_id ? tagMap.get(n.tag_id) ?? null : null}
        isRead={isRead}
        onClick={() => handleClick(n)}
        compact
        last={index === list.length - 1}
      />
    ));

  const label = (text: string) => (
    <p className="px-4 pb-0.5 pt-2.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-foreground/35">{text}</p>
  );

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
          unread > 0
            ? "text-foreground hover:bg-accent"
            : "text-muted-foreground hover:bg-accent hover:text-foreground"
        }`}
        aria-label={`Notificações${unread > 0 ? ` (${unread} não lidas)` : ""}`}
        aria-expanded={open}
      >
        {quiet ? (
          <BellOff className="h-[18px] w-[18px]" strokeWidth={2.2} />
        ) : (
          <Bell className="h-[18px] w-[18px]" strokeWidth={2.2} />
        )}
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
        )}
      </button>

      {open && (
        <div className="fixed left-1/2 top-[64px] z-50 flex max-h-[min(78vh,620px)] w-[min(94vw,390px)] -translate-x-1/2 flex-col overflow-hidden rounded-[22px] border border-white/[0.09] bg-[oklch(0.17_0.018_290/0.97)] shadow-[0_24px_70px_-22px_rgba(0,0,0,0.8)] backdrop-blur-2xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:translate-x-0">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[14px] font-semibold tracking-tight text-foreground">Notificações</p>
              <p className="mt-0.5 text-[11px] text-foreground/50">
                {unread > 0 ? `${unread} notificaç${unread === 1 ? "ão nova" : "ões novas"}` : "Você está em dia"}
                {prefs.essentialOnly && " · só essenciais"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllAsRead()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[10.5px] font-medium text-foreground/65 transition hover:bg-white/[0.07] hover:text-foreground"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Marcar tudo
                </button>
              )}
              <Link
                to="/settings"
                onClick={() => setOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground/55 transition hover:bg-white/[0.07] hover:text-foreground"
                title="Preferências"
              >
                <Settings2 className="h-4 w-4" strokeWidth={2.1} />
              </Link>
            </div>
          </div>
          <div className="h-px shrink-0 bg-white/[0.07]" />
          {quiet && (
            <div className="flex items-center gap-2 border-b border-white/[0.05] bg-primary/[0.05] px-4 py-2">
              <Moon className="h-3.5 w-3.5 shrink-0 text-primary" />
              <p className="text-[10px] text-foreground/65">Modo silencioso ativo — sem som nem vibração agora</p>
            </div>
          )}

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto py-1">
            {visible.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <span className="grid h-11 w-11 place-items-center rounded-full border border-white/[0.1] bg-white/[0.04]">
                  <Inbox className="h-5 w-5 text-foreground/55" />
                </span>
                <p className="text-[12px] font-semibold text-foreground/90">Sua caixa está limpa</p>
                <p className="text-[11px] text-foreground/45">
                  {prefs.essentialOnly
                    ? "Nenhuma notificação essencial no momento."
                    : "Presentes, duelos e novidades aparecerão nesta área."}
                </p>
              </div>
            ) : (
              <>
                {news.length > 0 && (
                  <>
                    {older.length > 0 && label("Novas")}
                    {rows(news.slice(0, 5), false)}
                  </>
                )}
                {older.length > 0 && (
                  <>
                    {news.length > 0 && <div className="mx-4 my-1 h-px bg-white/[0.05]" />}
                    {label("Anteriores")}
                    {rows(older.slice(0, 4), true)}
                  </>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t border-white/[0.07] px-3 py-2">
            <Link
              to="/notificacoes"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-xl px-2 py-2 text-[11px] font-medium text-foreground/65 transition hover:bg-white/[0.045] hover:text-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <ArrowUpRight className="h-3.5 w-3.5" /> Ver central completa
              </span>
              <ChevronRight className="h-4 w-4 text-foreground/35" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
