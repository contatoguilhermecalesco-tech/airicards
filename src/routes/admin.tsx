import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Gift,
  ArrowLeft,
  Bell as BellIcon,
  ChevronRight,
  Clock,
  Coins,
  IdCard,
  Search,
  Crown,
  Database,
  Flame,
  GraduationCap,
  House,
  KeyRound,
  Package,
  ScrollText,
  Shield,
  ShoppingBag,
  Undo2,
  Swords,
  Tag as TagIcon,
  Trophy,
  Users,
  AlertTriangle,
  Wrench,
  Zap,
  Sparkles,
  Download,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { PROFILES, useCurrentProfile, useIsAdmin, useProfileHydrated } from "@/lib/profile";
import { initNotifications } from "@/lib/notifications-store";
import { initChangelog } from "@/lib/changelog-store";
import {
  adminFetchAllProfileSessionsFn,
  adminResetHomeSessionsFn,
} from "@/lib/admin.functions";
import { type ProfileSessionInfo } from "@/lib/flashcards-store";

import { SessionsPanel } from "@/components/admin/SessionsPanel";
import { RankAdminSection } from "@/components/admin/RankAdminSection";
import { ProfilesRankOverview } from "@/components/admin/ProfilesRankOverview";
import { ExamAdminSection } from "@/components/admin/ExamAdminSection";
import { HomeAdminSection } from "@/components/admin/HomeAdminSection";
import { FeaturesAdminSection } from "@/components/admin/FeaturesAdminSection";
import { UpdateScreenAdminSection } from "@/components/admin/UpdateScreenAdminSection";
import { ArlysAdminSection } from "@/components/admin/ArlysAdminSection";
import { DuelsAdminSection } from "@/components/admin/DuelsAdminSection";
import { PinAdminSection } from "@/components/admin/PinAdminSection";
import { TagsSection } from "@/components/admin/TagsSection";
import { NotificationsSection } from "@/components/admin/NotificationsSection";
import { AutomationsSection } from "@/components/admin/AutomationsSection";
import { SystemUpdatesSection } from "@/components/admin/SystemUpdatesSection";
import { initSystemUpdates } from "@/lib/system-updates-store";
import { ChangelogSection } from "@/components/admin/ChangelogSection";
import { BackupSection } from "@/components/admin/BackupSection";
import { StreakAdminSection } from "@/components/admin/StreakAdminSection";
import { MaintenanceAdminSection } from "@/components/admin/MaintenanceAdminSection";
import { LightningAdminSection } from "@/components/admin/LightningAdminSection";
import { ShopMascotAdminSection } from "@/components/admin/ShopMascotAdminSection";

import { ShopItemsSection } from "@/components/admin/ShopItemsSection";
import { BattlePassAdminSection } from "@/components/admin/BattlePassAdminSection";
import { RefundsAdminSection } from "@/components/admin/RefundsAdminSection";
import { GiftsAdminSection } from "@/components/admin/GiftsAdminSection";
import { BundleBuilderSection } from "@/components/admin/BundleBuilderSection";
import { BundleConceptsSection } from "@/components/admin/BundleConceptsSection";
import { initBundleConcepts } from "@/lib/bundle-concepts-store";
import { PlayerSheetSection } from "@/components/admin/PlayerSheetSection";
import { AdminStatusStrip } from "@/components/admin/AdminStatusStrip";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — airi" },
      { name: "description", content: "Painel administrativo do airi." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin — airi" },
      { property: "og:description", content: "Painel administrativo do airi." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminGate,
});

function AdminGate() {
  const hydrated = useProfileHydrated();
  const isAdmin = useIsAdmin();
  const profile = useCurrentProfile();
  if (!hydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-sm text-muted-foreground">
        Carregando…
      </main>
    );
  }
  if (!profile || !isAdmin) {
    if (typeof window !== "undefined") {
      window.location.replace("/");
    }
    return null;
  }
  return <AdminPage />;
}

type PanelKey =
  | "home"
  | "update-screen"
  | "features"
  | "players"
  | "gifts"
  | "sessions"
  | "rank-self"
  | "rank-all"
  | "exam"
  | "arlys"
  | "duels"
  | "pin"
  | "tags"
  | "notifications"
  | "system-updates"
  | "changelog"
  | "backup"
  | "streak"
  | "bundles"
  | "shop-items"
  | "refunds"
  | "concepts"
  | "maintenance"
  | "lightning"
  | "shop-mascot"
  | "battle-pass";

type PanelDef = {
  key: PanelKey;
  label: string;
  hint: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  color: string;
  wide?: boolean;
  group: GroupKey;
  /** Palavras extras para a busca. */
  keywords?: string;
};

type GroupKey = "jogadores" | "loja" | "comunicacao" | "eventos" | "sistema";

const GROUPS: Array<{ key: GroupKey; label: string; hint: string }> = [
  { key: "jogadores", label: "Jogadores", hint: "Saldo, rank, streak e acesso de cada perfil" },
  { key: "loja", label: "Loja", hint: "Itens, bundles, vitrine e reembolsos" },
  { key: "eventos", label: "Eventos", hint: "Duelos, provas e desafios" },
  { key: "comunicacao", label: "Comunicação", hint: "Avisos, patch notes e status" },
  { key: "sistema", label: "Sistema", hint: "Início, manutenção e backup" },
];

const RECENT_KEY = "airi.admin.recent";

const ADMIN_PANELS: PanelDef[] = [
  { key: "players", label: "Ficha do jogador", hint: "Tudo de um perfil numa tela: Arlys, rank, streak e cosméticos", Icon: IdCard, color: "#a78bfa", wide: true, group: "jogadores", keywords: "perfil carteira inventario cosmeticos itens saldo historico" },
  { key: "gifts", label: "Presentear", hint: "Dar um item para alguém, com aviso de quem mandou", Icon: Gift, color: "#e879f9", wide: true, group: "jogadores", keywords: "presente dar cosmetico bundle item enviar gift" },
  { key: "arlys", label: "Arlys ✦", hint: "Conceder / ajustar saldo", Icon: Coins, color: "#e879f9", group: "jogadores", keywords: "saldo moeda cristais carteira" },
  { key: "rank-all", label: "Ranks", hint: "Ver e definir o elo de cada perfil", Icon: Trophy, color: "#fb923c", group: "jogadores", keywords: "elo lp tier" },
  { key: "rank-self", label: "Meu rank", hint: "Ver / zerar o seu progresso", Icon: Crown, color: "#f5b301", group: "jogadores", keywords: "temporada simular" },
  { key: "streak", label: "Streak", hint: "Ajustar sequência de dias", Icon: Flame, color: "#fb923c", group: "jogadores", keywords: "sequencia dias fogo" },
  { key: "sessions", label: "Sessões", hint: "Zerar contadores por perfil", Icon: Users, color: "#a78bfa", group: "jogadores", keywords: "contador home" },
  { key: "pin", label: "PIN", hint: "Redefinir / desvincular perfis", Icon: KeyRound, color: "#94a3b8", group: "jogadores", keywords: "senha acesso login" },
  { key: "shop-items", label: "Itens da Loja", hint: "Habilitar, preço, remover", Icon: ShoppingBag, color: "#c084fc", wide: true, group: "loja", keywords: "cosmetico criar preco" },
  { key: "bundles", label: "Bundles", hint: "Pacotes + vitrine da loja (destaque)", Icon: Package, color: "#a855f7", wide: true, group: "loja", keywords: "pacote vitrine destaque rotacao" },
  { key: "concepts", label: "Bundle concepts", hint: "Diário criativo dos bundles", Icon: ScrollText, color: "#e879f9", wide: true, group: "loja", keywords: "ideia arte conceito" },
  { key: "refunds", label: "Reembolsos", hint: "Devolver Arlys e remover itens", Icon: Undo2, color: "#fb7185", wide: true, group: "loja", keywords: "devolver compra estorno" },
  { key: "shop-mascot", label: "Airi da Loja", hint: "Normal ou Black Friday", Icon: Sparkles, color: "#e879f9", group: "loja", keywords: "mascote black friday" },
  { key: "battle-pass", label: "Passe da Temporada", hint: "Criar e editar o passe: níveis, prêmios, XP e artes", Icon: Crown, color: "#c4b5fd", wide: true, group: "eventos", keywords: "passe batalha temporada premium niveis premios xp arte splash" },
  { key: "duels", label: "Duelos", hint: "Encerrar por WO / cancelar", Icon: Swords, color: "#f87171", wide: true, group: "eventos", keywords: "wo partida" },
  { key: "lightning", label: "Desafio Relâmpago", hint: "Abrir, fechar ou liberar nova rodada", Icon: Zap, color: "#c084fc", group: "eventos", keywords: "relampago desafio rodada" },
  { key: "exam", label: "Provas", hint: "Habilitar e resetar prova mensal", Icon: GraduationCap, color: "#22d3ee", group: "eventos", keywords: "simulado exame mensal" },
  { key: "notifications", label: "Notificações", hint: "Enviar avisos e alertas", Icon: BellIcon, color: "#34d399", group: "comunicacao", keywords: "aviso push alerta" },
  { key: "changelog", label: "Patch notes", hint: "Publicar / editar novidades", Icon: ScrollText, color: "#c084fc", wide: true, group: "comunicacao", keywords: "novidades changelog atualizacao" },
  { key: "system-updates", label: "Atualizações", hint: "Informar estado dos recursos", Icon: AlertTriangle, color: "#f59e0b", wide: true, group: "comunicacao", keywords: "status recurso problema" },
  { key: "tags", label: "Tags", hint: "Criar tags de notificação", Icon: TagIcon, color: "#60a5fa", group: "comunicacao", keywords: "etiqueta" },
  { key: "home", label: "Início", hint: "Artes, ordem dos cartazes, blocos e acessos da home", Icon: House, color: "#c4b5fd", wide: true, group: "sistema", keywords: "home inicio tela arte cartaz destaque bloquear acesso jogar agora ordem esconder" },
  { key: "update-screen", label: "Tela de atualização", hint: "Versão do app e a tela Instalar atualização", Icon: Download, color: "#a78bfa", group: "sistema", keywords: "versao atualizacao instalar lancar tela airi" },
  { key: "features", label: "Recursos do app", hint: "Ligar ou desligar Duelos, Marketplace, Presentes e Forja", Icon: Sparkles, color: "#d8b4fe", group: "sistema", keywords: "forja fragmentos duelo aposta marketplace presente desativar desligar funcao recurso" },
  { key: "maintenance", label: "Manutenção", hint: "Bloquear temporariamente áreas do app", Icon: Wrench, color: "#f59e0b", wide: true, group: "sistema", keywords: "bloquear area fora do ar" },
  { key: "backup", label: "Backup", hint: "Exportar / importar decks (JSON)", Icon: Database, color: "#38bdf8", wide: true, group: "sistema", keywords: "exportar importar json decks" },
];

function normalize(t: string) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function readRecent(): PanelKey[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
    return raw.filter((k): k is PanelKey => ADMIN_PANELS.some((p) => p.key === k)).slice(0, 4);
  } catch {
    return [];
  }
}

function PanelTile({ p, onOpen, compact = false }: { p: PanelDef; onOpen: (k: PanelKey) => void; compact?: boolean }) {
  return (
    <button
      onClick={() => onOpen(p.key)}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3 text-left transition hover:border-white/15 hover:bg-white/[0.05] active:scale-[0.98]",
        compact ? "min-h-[64px]" : "min-h-[92px]",
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
        style={{ background: `linear-gradient(90deg, transparent, ${p.color}66, transparent)` }}
      />
      <div className="flex items-center justify-between gap-2">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border"
          style={{ backgroundColor: `${p.color}18`, borderColor: `${p.color}3d`, color: p.color }}
        >
          <p.Icon className="h-4 w-4" strokeWidth={2.25} />
        </span>
        {compact && <p className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight text-foreground">{p.label}</p>}
        <ChevronRight
          className="h-3.5 w-3.5 shrink-0 text-foreground/25 transition group-hover:translate-x-0.5 group-hover:text-foreground/60"
          strokeWidth={2.5}
        />
      </div>
      {!compact && (
        <div className="mt-2">
          <p className="text-[13px] font-semibold tracking-tight text-foreground">{p.label}</p>
          <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-foreground/45">{p.hint}</p>
        </div>
      )}
    </button>
  );
}

function AdminPage() {
  const [rows, setRows] = useState<ProfileSessionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openPanel, setOpenPanelState] = useState<PanelKey | null>(null);
  const [giftTarget, setGiftTarget] = useState<string | undefined>(undefined);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<PanelKey[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => setRecent(readRecent()), []);

  /** Abre um painel e o coloca no topo dos "usados recentemente". */
  function setOpenPanel(key: PanelKey | null) {
    setOpenPanelState(key);
    if (!key) return;
    setRecent((prev) => {
      const next = [key, ...prev.filter((k) => k !== key)].slice(0, 4);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* sem espaço: só não lembra */
      }
      return next;
    });
  }

  // Ctrl+K (ou ⌘K) foca a busca de painéis.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return null;
    return ADMIN_PANELS.filter((p) => normalize(`${p.label} ${p.hint} ${p.keywords ?? ""}`).includes(q));
  }, [query]);

  async function load() {
    setLoading(true);
    const data = (await adminFetchAllProfileSessionsFn()).map((r) => ({
      profileId: r.profile_id,
      day: r.home_sessions?.day ?? "",
      count: r.home_sessions?.count ?? 0,
      reviewed: r.home_sessions?.reviewed ?? 0,
    }));
    setRows(data);
    setLoading(false);
  }

  useEffect(() => {
    void load();
    void initNotifications();
    void initSystemUpdates();
    void initChangelog();
    void initBundleConcepts();
  }, []);

  function nameFor(profileId: string) {
    return PROFILES.find((p) => p.id === profileId)?.name ?? profileId;
  }
  function gradientFor(profileId: string) {
    return (
      PROFILES.find((p) => p.id === profileId)?.gradient ??
      "linear-gradient(135deg, oklch(0.6 0.05 260), oklch(0.4 0.05 260))"
    );
  }

  const merged: ProfileSessionInfo[] = PROFILES.map((p) => {
    const found = rows.find((r) => r.profileId === p.id);
    return found ?? { profileId: p.id, day: "", count: 0, reviewed: 0 };
  });
  rows.forEach((r) => {
    if (!merged.find((m) => m.profileId === r.profileId)) merged.push(r);
  });

  async function handleReset(profileId: string) {
    setBusyId(profileId);
    try {
      await adminResetHomeSessionsFn({ data: { profileId } });
      await load();
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  }

  const activePanel = ADMIN_PANELS.find((p) => p.key === openPanel) ?? null;

  return (
    <main className="mx-auto max-w-4xl px-5 pt-8 pb-24 sm:pt-14">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <Shield className="h-4 w-4" strokeWidth={2.25} />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Admin</h1>
            <p className="text-sm text-muted-foreground">Painel de controle</p>
          </div>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-sm text-foreground transition hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
          Voltar
        </Link>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 focus-within:border-primary/50">
        <Search className="h-4 w-4 shrink-0 text-foreground/40" strokeWidth={2.25} />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results && results[0]) {
              setOpenPanel(results[0].key);
              setQuery("");
            }
            if (e.key === "Escape") setQuery("");
          }}
          placeholder="Buscar painel (ex.: saldo, bundle, manutenção)"
          aria-label="Buscar painel do admin"
          className="min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground/35"
        />
        <kbd className="hidden shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10.5px] font-semibold text-foreground/45 sm:inline">
          Ctrl K
        </kbd>
      </div>

      {results ? (
        <section aria-label="Resultados da busca">
          {results.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-foreground/50">
              Nenhum painel com “{query}”.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {results.map((p) => (
                <PanelTile key={p.key} p={p} onOpen={(k) => { setOpenPanel(k); setQuery(""); }} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <AdminStatusStrip onOpen={(k) => setOpenPanel(k)} />

          {recent.length > 0 && (
            <section className="mb-5">
              <h2 className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.16em] text-foreground/45">
                <Clock className="h-3.5 w-3.5" /> Usados recentemente
              </h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {recent.map((k) => {
                  const p = ADMIN_PANELS.find((x) => x.key === k);
                  return p ? <PanelTile key={k} p={p} onOpen={setOpenPanel} compact /> : null;
                })}
              </div>
            </section>
          )}

          <div className="space-y-6">
            {GROUPS.map((g) => (
              <section key={g.key}>
                <div className="mb-2 px-1">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-foreground/60">{g.label}</h2>
                  <p className="text-[11.5px] text-foreground/40">{g.hint}</p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {ADMIN_PANELS.filter((p) => p.group === g.key).map((p) => (
                    <PanelTile key={p.key} p={p} onOpen={setOpenPanel} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <Dialog open={openPanel !== null} onOpenChange={(o) => !o && setOpenPanel(null)}>
        <DialogContent className={cn("gap-3 p-0 sm:max-w-2xl max-h-[95vh] overflow-hidden flex flex-col", activePanel?.wide && "sm:max-w-5xl lg:max-w-6xl")}>
          {activePanel && (
            <>
              <DialogHeader className="border-b border-white/[0.06] px-5 pb-3 pt-5">
                <div className="flex items-center gap-3">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border"
                    style={{
                      backgroundColor: `${activePanel.color}18`,
                      borderColor: `${activePanel.color}3d`,
                      color: activePanel.color,
                    }}
                  >
                    <activePanel.Icon className="h-4 w-4" strokeWidth={2.25} />
                  </span>
                  <div className="min-w-0 flex-1 pr-8 text-left">
                    <DialogTitle className="truncate text-[15px] font-semibold">
                      {activePanel.label}
                    </DialogTitle>
                    <DialogDescription className="mt-0.5 truncate text-[11.5px] text-foreground/50">
                      {activePanel.hint}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto px-5 pb-5">
                {openPanel === "players" && (
                  <PlayerSheetSection
                    onOpenPanel={(k, profileId) => {
                      setGiftTarget(k === "gifts" ? profileId : undefined);
                      setOpenPanel(k);
                    }}
                  />
                )}
                {openPanel === "gifts" && <GiftsAdminSection key={giftTarget ?? "none"} initialTo={giftTarget} />}
                {openPanel === "sessions" && (
                  <SessionsPanel
                    merged={merged}
                    loading={loading}
                    load={() => void load()}
                    busyId={busyId}
                    onAskReset={setConfirmId}
                    nameFor={nameFor}
                    gradientFor={gradientFor}
                  />
                )}
                {openPanel === "rank-self" && <RankAdminSection onSeasonSimulated={() => setOpenPanel(null)} />}
                {openPanel === "rank-all" && <ProfilesRankOverview />}
                {openPanel === "exam" && <ExamAdminSection />}
                {openPanel === "home" && <HomeAdminSection onOpenMaintenance={() => setOpenPanel("maintenance")} />}
                {openPanel === "features" && <FeaturesAdminSection />}
                {openPanel === "update-screen" && <UpdateScreenAdminSection />}
                {openPanel === "arlys" && <ArlysAdminSection />}
                {openPanel === "duels" && <DuelsAdminSection />}
                {openPanel === "pin" && <PinAdminSection />}
                {openPanel === "tags" && <TagsSection />}
                {openPanel === "notifications" && (<><AutomationsSection /><NotificationsSection /></>)}
                {openPanel === "system-updates" && <SystemUpdatesSection />}
                {openPanel === "changelog" && <ChangelogSection />}
                {openPanel === "backup" && <BackupSection />}
                {openPanel === "streak" && <StreakAdminSection />}
                {openPanel === "shop-items" && <ShopItemsSection />}
                {openPanel === "refunds" && <RefundsAdminSection />}
                {openPanel === "bundles" && <BundleBuilderSection />}
                {openPanel === "concepts" && <BundleConceptsSection />}
                {openPanel === "maintenance" && <MaintenanceAdminSection />}
                {openPanel === "lightning" && <LightningAdminSection />}
                {openPanel === "battle-pass" && <BattlePassAdminSection />}
                {openPanel === "shop-mascot" && <ShopMascotAdminSection />}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmId !== null} onOpenChange={(o) => !o && setConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Zerar sessões?</AlertDialogTitle>
            <AlertDialogDescription>
              O contador de sessões de <strong>{confirmId ? nameFor(confirmId) : ""}</strong> volta
              para zero. As cartas em si não são afetadas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmId && void handleReset(confirmId)}>
              Zerar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
