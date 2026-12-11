import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { enablePush, disablePush, getPushState, type PushState } from "@/lib/push";
import type { ProfileId } from "@/lib/social-store";
import { ChevronLeft, Volume2, Smartphone, Star, Moon, Bell, Play, Sparkles, ChevronRight, Info } from "lucide-react";
import { useAppVersion } from "@/lib/app-version";
import {
  DEFAULT_PREFS,
  setPrefs,
  useNotificationPrefs,
  isQuietNow,
} from "@/lib/notification-prefs";
import { playChime, vibratePulse } from "@/lib/notification-sound";
import { useCurrentProfile } from "@/lib/profile";
import { initChangelog, useChangelogUnread } from "@/lib/changelog-store";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Preferências — airi" },
      { name: "description", content: "Personalize sons, vibração e horário silencioso das notificações." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
});

function Toggle({ checked, onChange, id }: { checked: boolean; onChange: (v: boolean) => void; id: string }) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[28px] w-[46px] shrink-0 items-center rounded-full transition-colors duration-200 ${
        checked ? "bg-primary" : "bg-white/[0.12]"
      }`}
    >
      <span
        className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-200 ${
          checked ? "translate-x-[21px]" : "translate-x-[3px]"
        }`}
      />
    </button>
  );
}

function Row({
  icon,
  title,
  subtitle,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: () => void;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={`flex w-full items-center gap-3 px-4 py-3 text-left ${
        onClick ? "transition-colors hover:bg-white/[0.03]" : ""
      }`}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-foreground">{title}</p>
        {subtitle && (
          <p className="mt-0.5 text-[12px] leading-snug text-foreground/60">
            {subtitle}
          </p>
        )}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </Comp>
  );
}

function Group({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      {label && (
        <p className="mb-2 px-4 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-foreground/45">
          {label}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] divide-y divide-white/[0.04]">
        {children}
      </div>
    </section>
  );
}

function SettingsPage() {
  const appVersion = useAppVersion();
  const profile = useCurrentProfile();
  const prefs = useNotificationPrefs();
  const quiet = isQuietNow(prefs);
  const unreadNews = useChangelogUnread();
  useEffect(() => {
    void initChangelog();
  }, []);

  const testNotification = () => {
    if (prefs.sound) playChime();
    if (prefs.vibration) vibratePulse();
  };

  const reset = () => {
    setPrefs(DEFAULT_PREFS);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <Link
          to="/"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground/70 transition hover:bg-white/[0.06] hover:text-foreground"
          aria-label="Voltar"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.25} />
        </Link>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/50">
            {profile?.name ?? "Perfil"}
          </p>
          <h1 className="text-[26px] font-semibold tracking-tight text-foreground">
            Preferências
          </h1>
        </div>
      </div>

      {/* Status card */}
      <div className="mb-6 overflow-hidden rounded-3xl border border-white/[0.06] bg-gradient-to-br from-primary/[0.12] via-white/[0.02] to-transparent p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/20 text-primary">
              <Bell className="h-5 w-5" strokeWidth={2.25} />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-foreground">
                Notificações {quiet ? "em silêncio" : "ativas"}
              </p>
              <p className="mt-0.5 text-[12px] text-foreground/60">
                {quiet
                  ? "Modo silencioso está no ar agora."
                  : `${prefs.sound ? "Som" : "Sem som"} · ${prefs.vibration ? "vibração" : "sem vibração"}`}
              </p>
            </div>
          </div>
          <button
            onClick={testNotification}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 text-[12px] font-semibold text-foreground/85 transition hover:bg-white/[0.1]"
          >
            <Play className="h-3.5 w-3.5" strokeWidth={2.5} />
            Testar
          </button>
        </div>
      </div>

      <PhonePushCard profileId={profile?.id as ProfileId | undefined} />

      {/* Alerts */}
      <Group label="Alertas">
        <Row
          icon={<Volume2 className="h-4 w-4" strokeWidth={2.25} />}
          title="Som"
          subtitle="Toca um chime discreto ao receber notificações."
        >
          <Toggle
            id="sound"
            checked={prefs.sound}
            onChange={(v) => setPrefs({ sound: v })}
          />
        </Row>
        <Row
          icon={<Smartphone className="h-4 w-4" strokeWidth={2.25} />}
          title="Vibração"
          subtitle="Pulso curto no celular (quando o aparelho suporta)."
        >
          <Toggle
            id="vibration"
            checked={prefs.vibration}
            onChange={(v) => setPrefs({ vibration: v })}
          />
        </Row>
        <Row
          icon={<Star className="h-4 w-4" strokeWidth={2.25} />}
          title="Apenas essenciais"
          subtitle="Mostra só notificações com etiquetas como “importante”, “essencial” ou “urgente”."
        >
          <Toggle
            id="essential"
            checked={prefs.essentialOnly}
            onChange={(v) => setPrefs({ essentialOnly: v })}
          />
        </Row>
      </Group>

      {/* Quiet hours */}
      <Group label="Modo silencioso">
        <Row
          icon={<Moon className="h-4 w-4" strokeWidth={2.25} />}
          title="Horário silencioso"
          subtitle="Durante esse intervalo, sem som nem vibração."
        >
          <Toggle
            id="quiet"
            checked={prefs.quietHoursEnabled}
            onChange={(v) => setPrefs({ quietHoursEnabled: v })}
          />
        </Row>
        {prefs.quietHoursEnabled && (
          <div className="grid grid-cols-2 gap-3 px-4 py-3">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
                Início
              </span>
              <input
                type="time"
                value={prefs.quietStart}
                onChange={(e) => setPrefs({ quietStart: e.target.value })}
                className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-[14px] font-medium text-foreground focus:border-primary/60 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
                Fim
              </span>
              <input
                type="time"
                value={prefs.quietEnd}
                onChange={(e) => setPrefs({ quietEnd: e.target.value })}
                className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-[14px] font-medium text-foreground focus:border-primary/60 focus:outline-none"
              />
            </label>
          </div>
        )}
      </Group>

      {/* About */}
      <Group label="Sobre o app">
        <Link to="/novidades" className="block">
          <Row
            icon={<Sparkles className="h-4 w-4" strokeWidth={2.25} />}
            title="Novidades"
            subtitle="Veja o que chegou de novo no airi."
          >
            <div className="flex items-center gap-2">
              {unreadNews > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                  {unreadNews}
                </span>
              )}
              <ChevronRight className="h-4 w-4 text-foreground/40" strokeWidth={2.25} />
            </div>
          </Row>
        </Link>
        <Link to="/sobre" className="block">
          <Row
            icon={<Info className="h-4 w-4" strokeWidth={2.25} />}
            title="Sobre o airi"
            subtitle={`Versão ${appVersion}`}
          >
            <ChevronRight className="h-4 w-4 text-foreground/40" strokeWidth={2.25} />
          </Row>
        </Link>
      </Group>

      <div className="mt-4 flex items-center justify-between px-1">

        <p className="text-[11px] text-foreground/45">
          Preferências salvas neste dispositivo.
        </p>
        <button
          onClick={reset}
          className="text-[12px] font-medium text-foreground/60 transition hover:text-foreground"
        >
          Restaurar padrões
        </button>
      </div>
    </div>
  );
}

const PUSH_COPY: Record<PushState, { title: string; sub: string; cta?: string }> = {
  unsupported: { title: "Notificações no celular indisponíveis", sub: "Este navegador não aceita avisos fora do app." },
  "needs-install": {
    title: "Instale o airi no iPhone",
    sub: "No Safari, toque em Compartilhar → “Adicionar à Tela de Início”. Depois abra pelo ícone da Airi e volte aqui.",
  },
  denied: { title: "Avisos bloqueados", sub: "Libere em Ajustes do iPhone → Notificações → airi." },
  off: { title: "Avisos no celular", sub: "Receba cutucadas e lembretes na tela de bloqueio.", cta: "Ativar" },
  on: { title: "Avisos no celular ativos", sub: "Cutucadas e avisos chegam mesmo com o app fechado.", cta: "Desativar" },
};

function PhonePushCard({ profileId }: { profileId?: ProfileId }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void getPushState().then(setState);
  }, []);
  if (!state) return null;
  const c = PUSH_COPY[state];
  const act = async () => {
    if (!profileId) return;
    setBusy(true);
    try {
      setState(state === "on" ? await disablePush() : await enablePush(profileId));
    } catch (e) {
      console.error(e);
      setState(await getPushState());
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-6 flex items-center gap-3 rounded-3xl border border-white/[0.06] bg-white/[0.03] p-4">
      <img src="/icons/airi-icon-180.png" alt="" className="h-12 w-12 shrink-0 rounded-[14px]" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-foreground">{c.title}</p>
        <p className="mt-0.5 text-[12px] leading-snug text-foreground/60">{c.sub}</p>
      </div>
      {c.cta && (
        <button
          onClick={act}
          disabled={busy || !profileId}
          className={`h-9 shrink-0 rounded-full px-4 text-[12px] font-semibold transition disabled:opacity-50 ${state === "on" ? "bg-white/[0.06] text-foreground/85" : "bg-primary text-primary-foreground"}`}
        >
          {busy ? "…" : c.cta}
        </button>
      )}
    </div>
  );
}
