import { useMemo, useState, useCallback } from "react";
import {
  Bell,
  Gift,
  Swords,
  Trophy,
  Flame,
  Sparkles,
  Zap,
  Heart,
  MessageCircle,
  CheckCircle2,
  AlertTriangle,
  Info,
  Megaphone,
  Calendar,
  GraduationCap,
  BookOpen,
  PenLine,
  Headphones,
  Mic,
  Languages,
  Target,
  Rocket,
  Clock,
  Star,
  ChevronRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { RankEmblem } from "@/components/RankBadge";
import { StreakFlame } from "@/components/StreakFlame";
import { ShardArt } from "@/components/hunt/ShardArt";
import { getEquippedArt } from "@/lib/shop-asset-overrides";
import { profileMeta, type ProfileId } from "@/lib/social-store";
import { useCurrentProfile } from "@/lib/profile";
import { PROFILES } from "@/lib/profile";
import type { Notification, NotificationTag } from "@/lib/notifications-store";
import { iconFromKey } from "@/lib/notification-icons";

export type NotifKind =
  | "shard"
  | "duel"
  | "gift"
  | "rank"
  | "streak"
  | "social"
  | "system"
  | "study"
  | "event"
  | "default";

export function inferKind(n: Notification): NotifKind {
  const s = `${n.title} ${n.body} ${n.action_route ?? ""}`.toLowerCase();
  if (/fragmento|shard|relic|cosmetic|skin|forja/.test(s)) return "shard";
  if (/duelo|duel|desafio/.test(s)) return "duel";
  if (/presente|gift|cart.a enviad|recebeu uma carta/.test(s)) return "gift";
  if (/rank|elo|subiu|promovido|tier|division/.test(s)) return "rank";
  if (/streak|sequencia|fogo|chama|dia seguido/.test(s)) return "streak";
  if (/kudos|reagiu|curtiu|comentou|social|feed/.test(s)) return "social";
  if (/prova|exam|estudo|study|licao|lição|reading|listening|writing|speaking|grammar/.test(s)) return "study";
  if (/evento|event|calend|agenda/.test(s)) return "event";
  return "system";
}

export function kindLabel(kind: NotifKind): string {
  switch (kind) {
    case "shard":
      return "Fragmento";
    case "duel":
      return "Duelo";
    case "gift":
      return "Presente";
    case "rank":
      return "Rank";
    case "streak":
      return "Streak";
    case "social":
      return "Social";
    case "study":
      return "Estudo";
    case "event":
      return "Evento";
    default:
      return "Sistema";
  }
}

export function kindIcon(kind: NotifKind): LucideIcon {
  switch (kind) {
    case "shard":
      return Sparkles;
    case "duel":
      return Swords;
    case "gift":
      return Gift;
    case "rank":
      return Trophy;
    case "streak":
      return Flame;
    case "social":
      return Heart;
    case "study":
      return GraduationCap;
    case "event":
      return Calendar;
    default:
      return Bell;
  }
}

export function timeGroup(iso: string): "today" | "yesterday" | "week" | "older" {
  const t = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
  const startOfWeek = new Date(startOfToday.getTime() - (startOfToday.getDay() || 7) * 86400000);

  if (t >= startOfToday) return "today";
  if (t >= startOfYesterday) return "yesterday";
  if (t >= startOfWeek) return "week";
  return "older";
}

export function groupLabel(key: "today" | "yesterday" | "week" | "older"): string {
  switch (key) {
    case "today":
      return "Hoje";
    case "yesterday":
      return "Ontem";
    case "week":
      return "Esta semana";
    default:
      return "Anteriores";
  }
}

export function timeAgo(iso: string) {
  const t = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - t);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} d`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function parseRoute(route?: string | null): { to: string; search?: Record<string, string> } | null {
  if (!route) return null;
  const qIdx = route.indexOf("?");
  if (qIdx < 0) return { to: route };
  const to = route.slice(0, qIdx) || "/";
  const search: Record<string, string> = {};
  new URLSearchParams(route.slice(qIdx + 1)).forEach((v, k) => {
    search[k] = v;
  });
  return { to, search };
}

/** Perfis citados no texto, na ordem em que aparecem. */
function extractProfileIds(text: string): ProfileId[] {
  return PROFILES.map((p) => ({ id: p.id as ProfileId, at: text.toLowerCase().indexOf(p.name.toLowerCase()) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.id);
}

function extractProfileId(text: string): ProfileId | null {
  const ids = extractProfileIds(text);
  return ids.length === 1 ? ids[0] : null;
}

function extractCosmeticId(text: string): string | null {
  // Tenta encontrar ids do tipo cosmetic.* ou bundle.* mencionados no texto.
  const m = text.match(/(cosmetic|bundle)\.[a-z_0-9.]+/);
  return m ? m[0] : null;
}

function extractTier(text: string): { tier?: string; division?: number } | null {
  const tierMatch = text.match(/(iron|bronze|silver|gold|platinum|diamond|master|grandmaster|challenger)/i);
  if (!tierMatch) return null;
  const divMatch = text.match(/(iv|iii|ii|i)\b/i);
  const roman: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4 };
  return { tier: tierMatch[1].toLowerCase(), division: divMatch ? roman[divMatch[1].toLowerCase()] : undefined };
}

/** Troca {nome} pelo nome de quem está lendo (notificações escritas pelo admin). */
export function personalize(text: string, name: string | null | undefined): string {
  return text.replace(/{nome}/gi, name?.trim() || "você");
}

export function NotificationVisual({
  n,
  tag,
  size = 44,
}: {
  n: Notification;
  tag?: NotificationTag | null;
  size?: number;
}) {
  const kind = inferKind(n);
  const accent = tag?.color ?? "var(--primary)";
  const SelectedIcon = iconFromKey(n.icon);
  const isSystemTag = Boolean(tag && !/social|presente|duelo/i.test(tag.name));

  // Notifications created by an admin must always honor the chosen icon.
  // Content inference is only a fallback for older notifications without one.
  if (SelectedIcon) {
    return (
      <div
        className="flex shrink-0 items-center justify-center rounded-full border"
        style={{
          width: size,
          height: size,
          background: `color-mix(in oklab, ${accent} 14%, transparent)`,
          borderColor: `color-mix(in oklab, ${accent} 30%, transparent)`,
        }}
      >
        <SelectedIcon className="h-[16px] w-[16px]" style={{ color: accent }} strokeWidth={2.2} />
      </div>
    );
  }

  if (isSystemTag) {
    const FallbackIcon = kind === "event" ? Calendar : kind === "study" ? GraduationCap : Bell;
    return (
      <div className="flex shrink-0 items-center justify-center rounded-full border" style={{ width: size, height: size, background: `color-mix(in oklab, ${accent} 14%, transparent)`, borderColor: `color-mix(in oklab, ${accent} 30%, transparent)` }}>
        <FallbackIcon className="h-[16px] w-[16px]" style={{ color: accent }} strokeWidth={2.2} />
      </div>
    );
  }

  if (kind === "shard") {
    const cosmeticId = extractCosmeticId(`${n.title} ${n.body} ${n.action_route ?? ""}`);
    const art = cosmeticId ? getEquippedArt(cosmeticId) : null;
    return (
      <div
        className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.08]"
        style={{ width: size, height: size, background: `color-mix(in oklab, ${accent} 12%, transparent)` }}
      >
        {art ? (
          <img src={art} alt="" className="h-full w-full object-cover opacity-80" />
        ) : (
          <Sparkles className="h-5 w-5" style={{ color: accent }} strokeWidth={2.2} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
      </div>
    );
  }

  if (kind === "duel") {
    const named = extractProfileIds(`${n.title} ${n.body ?? ""}`);
    const p1 = named[0] ?? "guilherme";
    const p2 = named[1] ?? (PROFILES.find((p) => p.id !== p1)?.id as ProfileId);
    const m1 = profileMeta(p1);
    const m2 = profileMeta(p2);
    return (
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <ProfileAvatar profileId={p1} initial={m1.initial} gradient={m1.gradient} size={size * 0.62} className="absolute left-0 top-0" />
        <ProfileAvatar
          profileId={p2}
          initial={m2.initial}
          gradient={m2.gradient}
          size={size * 0.62}
          className="absolute bottom-0 right-0"
        />
        <div className="absolute left-1/2 top-1/2 z-10 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background ring-1 ring-white/10">
          <Swords className="h-2.5 w-2.5 text-foreground/80" strokeWidth={2.5} />
        </div>
      </div>
    );
  }

  if (kind === "gift" || kind === "social") {
    const fromId = extractProfileId(n.title) ?? extractProfileId(n.body) ?? "guilherme";
    const meta = profileMeta(fromId);
    return (
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <ProfileAvatar profileId={fromId} initial={meta.initial} gradient={meta.gradient} size={size} />
        <div className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-background ring-1 ring-white/10">
          {kind === "gift" ? (
            <Gift className="h-2.5 w-2.5 text-primary" strokeWidth={2.5} />
          ) : (
            <Heart className="h-2.5 w-2.5 text-rose-400" strokeWidth={2.5} />
          )}
        </div>
      </div>
    );
  }

  if (kind === "rank") {
    const parsed = extractTier(`${n.title} ${n.body}`);
    if (parsed?.tier) {
      return (
        <div className="flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
          <RankEmblem
            tier={parsed.tier as any}
            division={(parsed.division ?? 4) as any}
            size={size * 1.15}
          />
        </div>
      );
    }
  }

  if (kind === "streak") {
    return (
      <div className="flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
        <StreakFlame state="alive" studiedToday={true} theme={null} streak={7} />
      </div>
    );
  }

  const Icon = kindIcon(kind);
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-2xl border"
      style={{
        width: size,
        height: size,
        background: `color-mix(in oklab, ${accent} 14%, transparent)`,
        borderColor: `color-mix(in oklab, ${accent} 30%, transparent)`,
      }}
    >
      <Icon className="h-5 w-5" style={{ color: accent }} strokeWidth={2.2} />
    </div>
  );
}

const REACTION_EMOJIS = ["🔥", "❤️", "👏", "🎁", "😮"];

function reactionsKey(notificationId: string) {
  return `airi.notif.reactions.${notificationId}`;
}

function readReactions(notificationId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(reactionsKey(notificationId));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function writeReactions(notificationId: string, list: string[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(reactionsKey(notificationId), JSON.stringify(list));
}

export function NotificationReactions({ notificationId }: { notificationId: string }) {
  const [picked, setPicked] = useState<string[]>(() => readReactions(notificationId));

  const toggle = useCallback(
    (emoji: string) => {
      const next = picked.includes(emoji) ? picked.filter((e) => e !== emoji) : [...picked, emoji];
      setPicked(next);
      writeReactions(notificationId, next);
    },
    [picked, notificationId],
  );

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {REACTION_EMOJIS.map((emoji) => {
        const active = picked.includes(emoji);
        return (
          <button
            key={emoji}
            onClick={(e) => {
              e.stopPropagation();
              toggle(emoji);
            }}
            className={`inline-flex h-7 items-center justify-center rounded-full px-2 text-[13px] transition ${
              active
                ? "bg-primary/20 text-primary ring-1 ring-primary/40"
                : "bg-white/[0.04] text-foreground/60 hover:bg-white/[0.08] hover:text-foreground"
            }`}
            aria-pressed={active}
          >
            {emoji}
          </button>
        );
      })}
    </div>
  );
}

export function NotificationRow({
  n,
  tag,
  isRead,
  onClick,
  compact = false,
  last = false,
}: {
  n: Notification;
  tag?: NotificationTag | null;
  isRead: boolean;
  onClick?: () => void;
  compact?: boolean;
  /** Último item da lista compacta: sem a linha da linha do tempo. */
  last?: boolean;
}) {
  const kind = inferKind(n);
  const accent = tag?.color ?? "var(--primary)";
  const route = parseRoute(n.action_route);
  const me = useCurrentProfile();

  const body = (
    <div
      className={`group flex w-full items-start gap-3 text-left transition hover:bg-white/[0.035] ${
        compact ? "px-4 py-3.5" : "rounded-2xl px-3 py-3 sm:px-4"
      }`}
    >
      <span className="relative flex shrink-0 justify-center" style={{ width: compact ? 36 : 44 }}>
        {compact && !last && (
          <span aria-hidden className="absolute left-1/2 top-9 h-[calc(100%+14px)] w-px -translate-x-1/2 bg-white/[0.09]" />
        )}
        <span className="relative z-[1]">
          <NotificationVisual n={n} tag={tag} size={compact ? 36 : 44} />
        </span>
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex items-center gap-2">
          <p className={`min-w-0 flex-1 truncate ${compact ? "text-[12.5px]" : "text-[13.5px]"} font-semibold ${isRead ? "text-foreground/75" : "text-foreground"}`}>
            {personalize(n.title, me?.name)}
          </p>
          {!isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="Não lida" />}
        </div>
        <p className={`mt-1 line-clamp-2 ${compact ? "text-[11px]" : "text-[12px]"} leading-[1.55] text-foreground/55`}>
          {personalize(n.body, me?.name)}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] font-semibold uppercase tracking-wide">
          <span style={{ color: accent }}>{tag?.name ?? kindLabel(kind)}</span>
          {tag && tag.name.trim().toLowerCase() !== kindLabel(kind).toLowerCase() && (
            <>
              <span className="text-foreground/25">·</span>
              <span className="text-foreground/40">{kindLabel(kind)}</span>
            </>
          )}
          <span className="text-foreground/30">·</span>
          <span className="font-medium normal-case tracking-normal text-foreground/35">{timeAgo(n.created_at)}</span>
          {n.action_route && (
            <span className="ml-auto inline-flex items-center gap-0.5 normal-case tracking-normal text-[10.5px] font-medium text-foreground/50 transition group-hover:text-foreground">
              {n.action_label?.trim() || "Abrir"}
              <ChevronRight className="h-3 w-3" strokeWidth={2.25} />
            </span>
          )}
        </div>
        {!compact && (kind === "social" || kind === "gift") && <NotificationReactions notificationId={n.id} />}
      </div>
    </div>
  );

  if (route) {
    return (
      <Link
        to={route.to as any}
        search={route.search as any}
        className="block w-full"
        onClick={() => onClick?.()}
      >
        {body}
      </Link>
    );
  }

  return (
    <button onClick={onClick} className="block w-full">
      {body}
    </button>
  );
}
