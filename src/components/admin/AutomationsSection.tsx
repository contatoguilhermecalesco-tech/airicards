import { useState } from "react";
import { Bell, ChevronDown, Smartphone, Zap } from "lucide-react";
import {
  AUTOMATIONS,
  automationEnabled,
  setAutomation,
  useAutomations,
  type AutomationKey,
} from "@/lib/notification-automations";
import { useNotifications, type Notification } from "@/lib/notifications-store";
import { timeAgo } from "@/lib/notification-ui";

/** Títulos que as automáticas de duelo usam, para mostrar a última vez que saíram. */
const LAST_SENT_MATCH: Partial<Record<AutomationKey, (n: Notification) => boolean>> = {
  duel_reminder: (n) => n.title.startsWith("⚔️ Duelo termina"),
  duel_ended: (n) => n.title.startsWith("🏆 Duelo encerrado") || n.title.startsWith("⌛ Duelo expirado"),
};

export function AutomationsSection() {
  const auto = useAutomations();
  const { notifications } = useNotifications();
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState<AutomationKey | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const onCount = AUTOMATIONS.filter((a) => automationEnabled(auto, a.key)).length;

  async function toggle(key: AutomationKey) {
    setBusy(key);
    setErr(null);
    try {
      await setAutomation(key, !automationEnabled(auto, key));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="ios-card mb-4 rounded-3xl p-4 sm:p-5">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 text-left">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
          <Zap className="h-4 w-4" strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Automáticas</h2>
          <p className="text-xs text-muted-foreground">
            {auto.missing
              ? "Aguardando a migração no banco: por enquanto todas estão ligadas."
              : `${onCount} de ${AUTOMATIONS.length} ligadas · disparam sozinhas, sem você enviar`}
          </p>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition ${open ? "rotate-180" : ""}`} strokeWidth={2.25} />
      </button>

      {open && (
        <ul className="mt-3 space-y-2">
          {AUTOMATIONS.map((a) => {
            const on = automationEnabled(auto, a.key);
            const match = LAST_SENT_MATCH[a.key];
            const last = match ? notifications.find(match) : undefined;
            const Channel = a.channel === "push" ? Smartphone : Bell;
            return (
              <li
                key={a.key}
                className={`flex items-start gap-3 rounded-2xl border p-3 transition ${
                  on ? "border-white/5 bg-white/[0.02]" : "border-white/5 bg-transparent opacity-60"
                }`}
              >
                <span className="mt-0.5 text-lg leading-none" aria-hidden>
                  {a.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{a.title}</p>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      <Channel className="h-2.5 w-2.5" strokeWidth={2.5} />
                      {a.channel === "push" ? "Push" : "No app"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{a.when}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground/80">
                    {a.audience} · ex.: “{a.example}”
                    {match && (last ? ` · última: ${timeAgo(last.created_at)}` : " · ainda não saiu")}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${on ? "Desligar" : "Ligar"} ${a.title}`}
                  onClick={() => void toggle(a.key)}
                  disabled={busy === a.key || auto.missing || !auto.loaded}
                  className={`relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    on ? "bg-emerald-500" : "bg-white/15"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {err && <p className="mt-2 text-xs text-red-400">{err}</p>}
      {open && auto.missing && (
        <p className="mt-2 text-[11px] text-amber-300/90">
          Peça no chat do Lovable para aplicar <code>supabase/migrations/20261208180000_notification_automations.sql</code> e os
          interruptores passam a funcionar.
        </p>
      )}
    </section>
  );
}
