import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { enablePush, disablePush, getPushState, type PushState } from "@/lib/push";
import type { ProfileId } from "@/lib/social-store";
import {
  ChevronLeft,
  Volume2,
  Smartphone,
  Star,
  Moon,
  Bell,
  Play,
  Sparkles,
  ChevronRight,
  Info,
  Target,
  Layers,
  Mic,
  Gauge,
  Hand,
  BookOpen,
  Gift,
  Smile,
  Swords,
  Eye,
  ScrollText,
  Cloud,
  CloudOff,
  RefreshCw,
} from "lucide-react";
import {
  resetUserPrefs,
  setUserPrefs,
  usePrefsSyncState,
  useUserPrefs,
} from "@/lib/user-prefs";
import { englishVoices, speak, ttsAvailable } from "@/lib/speech";
import { useAppVersion } from "@/lib/app-version";
import {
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
      { name: "description", content: "Estudo, avisos, privacidade da turma, sons e horário silencioso." },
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

function Group({ label, hint, children }: { label?: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      {label && (
        <p className="mb-1 px-4 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-foreground/45">
          {label}
        </p>
      )}
      {hint && <p className="mb-2 px-4 text-[11.5px] leading-snug text-foreground/45">{hint}</p>}
      <div className="divide-y divide-white/[0.05] border-y border-white/[0.05]">{children}</div>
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

  const all = useUserPrefs();
  const sync = usePrefsSyncState();
  const reset = () => {
    if (!window.confirm("Voltar todas as configurações ao padrão?")) return;
    resetUserPrefs();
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

      <StudyGroup study={all.study} />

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

      <Group label="Avisos por tipo" hint="Escolha o que pode te chamar. Vale para o app e para o celular.">
        <Row icon={<Hand className="h-4 w-4" strokeWidth={2.25} />} title="Cutucadas" subtitle="Quando alguém da turma te cutuca.">
          <Toggle id="alert-poke" checked={all.alerts.poke} onChange={(v) => setUserPrefs({ alerts: { poke: v } })} />
        </Row>
        <Row icon={<BookOpen className="h-4 w-4" strokeWidth={2.25} />} title="Chamar pra estudar" subtitle="Quando te chamam para fazer a revisão do dia.">
          <Toggle id="alert-study" checked={all.alerts.studyCall} onChange={(v) => setUserPrefs({ alerts: { studyCall: v } })} />
        </Row>
        <Row icon={<Gift className="h-4 w-4" strokeWidth={2.25} />} title="Presentes" subtitle="Aviso de presente novo. O presente continua esperando na aba Social.">
          <Toggle id="alert-gift" checked={all.alerts.gifts} onChange={(v) => setUserPrefs({ alerts: { gifts: v } })} />
        </Row>
        <Row icon={<Swords className="h-4 w-4" strokeWidth={2.25} />} title="Duelos" subtitle="Lembretes e resultados de duelo no sino.">
          <Toggle id="alert-duel" checked={all.alerts.duels} onChange={(v) => setUserPrefs({ alerts: { duels: v } })} />
        </Row>
        <Row icon={<Smile className="h-4 w-4" strokeWidth={2.25} />} title="Emotes no duelo" subtitle="Ver os emotes que o adversário te manda.">
          <Toggle id="alert-duel-emotes" checked={all.alerts.duelEmotes} onChange={(v) => setUserPrefs({ alerts: { duelEmotes: v } })} />
        </Row>
      </Group>

      <Group label="Privacidade da turma" hint="O que a turma vê e pode fazer com você.">
        <Row icon={<Eye className="h-4 w-4" strokeWidth={2.25} />} title="Mostrar quando estou online" subtitle="Desligado, a turma vê “status oculto”.">
          <Toggle id="priv-online" checked={all.privacy.showOnline} onChange={(v) => setUserPrefs({ privacy: { showOnline: v } })} />
        </Row>
        <Row icon={<Hand className="h-4 w-4" strokeWidth={2.25} />} title="Aceitar cutucadas" subtitle="Desligado, ninguém consegue te cutucar.">
          <Toggle id="priv-poke" checked={all.privacy.acceptPokes} onChange={(v) => setUserPrefs({ privacy: { acceptPokes: v } })} />
        </Row>
        <Row icon={<BookOpen className="h-4 w-4" strokeWidth={2.25} />} title="Aceitar “chamar pra estudar”" subtitle="Desligado, o botão Chamar some para você na Sala.">
          <Toggle id="priv-study" checked={all.privacy.acceptStudyCalls} onChange={(v) => setUserPrefs({ privacy: { acceptStudyCalls: v } })} />
        </Row>
        <Row icon={<ScrollText className="h-4 w-4" strokeWidth={2.25} />} title="Mostrar minhas conquistas no diário" subtitle="Sequências, ranks e marcos novos aparecem no diário da turma.">
          <Toggle id="priv-feed" checked={all.privacy.showInFeed} onChange={(v) => setUserPrefs({ privacy: { showInFeed: v } })} />
        </Row>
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

        <SyncLabel state={sync} />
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

const SYNC_COPY = {
  synced: { icon: Cloud, text: "Salvo na sua conta · vale em todos os aparelhos" },
  syncing: { icon: RefreshCw, text: "Salvando na sua conta…" },
  offline: { icon: CloudOff, text: "Sem conexão · salvo aqui e sobe quando voltar" },
  local: { icon: Smartphone, text: "Salvo neste aparelho" },
} as const;

function SyncLabel({ state }: { state: keyof typeof SYNC_COPY }) {
  const c = SYNC_COPY[state];
  const Icon = c.icon;
  return (
    <p className="inline-flex items-center gap-1.5 text-[11px] text-foreground/50">
      <Icon className={`h-3.5 w-3.5 ${state === "syncing" ? "animate-spin" : ""}`} strokeWidth={2.25} />
      {c.text}
    </p>
  );
}

function Chips<T extends number>({
  value,
  options,
  onChange,
  format,
}: {
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  format: (v: T) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 px-4 pb-3 pl-16">
      {options.map((o) => {
        const on = o === value;
        return (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            aria-pressed={on}
            className={`h-8 min-w-[44px] rounded-full px-3 text-[12.5px] font-semibold tabular-nums transition ${
              on ? "bg-primary text-primary-foreground" : "bg-white/[0.05] text-foreground/75 hover:bg-white/[0.09]"
            }`}
          >
            {format(o)}
          </button>
        );
      })}
    </div>
  );
}

const GOAL_OPTIONS = [10, 20, 30, 50, 100] as const;
const SESSION_OPTIONS = [0, 10, 20, 30, 50] as const;
const RATE_OPTIONS = [0.7, 0.85, 1, 1.15, 1.3] as const;
const RATE_LABEL: Record<number, string> = { 0.7: "Bem devagar", 0.85: "Devagar", 1: "Normal", 1.15: "Rápida", 1.3: "Bem rápida" };

function useEnglishVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!ttsAvailable()) return;
    const load = () => setVoices(englishVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);
  return voices;
}

function StudyGroup({ study }: { study: ReturnType<typeof useUserPrefs>["study"] }) {
  const voices = useEnglishVoices();
  const canSpeak = ttsAvailable();
  const sample = () => speak("Hi! Let's review your cards today. You're doing great.");
  return (
    <Group label="Estudo">
      <div>
        <Row
          icon={<Target className="h-4 w-4" strokeWidth={2.25} />}
          title="Meta diária"
          subtitle={`${study.dailyGoal} revisões por dia. Aparece para a turma na Sala.`}
        />
        <Chips
          value={study.dailyGoal as (typeof GOAL_OPTIONS)[number]}
          options={GOAL_OPTIONS}
          onChange={(v) => setUserPrefs({ study: { dailyGoal: v } })}
          format={(v) => String(v)}
        />
      </div>
      <div>
        <Row
          icon={<Layers className="h-4 w-4" strokeWidth={2.25} />}
          title="Cartas por sessão"
          subtitle={
            study.sessionSize
              ? `Cada revisão traz até ${study.sessionSize} cartas, as mais difíceis primeiro.`
              : "Cada revisão traz todas as cartas pendentes."
          }
        />
        <Chips
          value={study.sessionSize as (typeof SESSION_OPTIONS)[number]}
          options={SESSION_OPTIONS}
          onChange={(v) => setUserPrefs({ study: { sessionSize: v } })}
          format={(v) => (v === 0 ? "Todas" : String(v))}
        />
      </div>
      {canSpeak && (
        <>
          <Row icon={<Mic className="h-4 w-4" strokeWidth={2.25} />} title="Voz da pronúncia" subtitle="Vozes em inglês deste aparelho.">
            <select
              value={study.voiceURI ?? ""}
              onChange={(e) => setUserPrefs({ study: { voiceURI: e.target.value || null } })}
              className="max-w-[150px] truncate rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 py-2 text-[12.5px] font-medium text-foreground focus:border-primary/60 focus:outline-none"
              aria-label="Voz da pronúncia"
            >
              <option value="">Automática</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name.replace(/^(Microsoft|Google)\s+/, "")} ({v.lang})
                </option>
              ))}
            </select>
          </Row>
          <div>
            <Row
              icon={<Gauge className="h-4 w-4" strokeWidth={2.25} />}
              title="Velocidade da fala"
              subtitle={RATE_LABEL[study.speechRate] ?? "Normal"}
            >
              <button
                type="button"
                onClick={sample}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 text-[12px] font-semibold text-foreground/85 transition hover:bg-white/[0.1]"
              >
                <Play className="h-3.5 w-3.5" strokeWidth={2.5} />
                Ouvir
              </button>
            </Row>
            <Chips
              value={study.speechRate as (typeof RATE_OPTIONS)[number]}
              options={RATE_OPTIONS}
              onChange={(v) => setUserPrefs({ study: { speechRate: v } })}
              format={(v) => `${v}x`}
            />
          </div>
        </>
      )}
    </Group>
  );
}
