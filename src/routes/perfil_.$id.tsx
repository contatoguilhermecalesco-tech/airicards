import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Flame,
  
  Sparkles,
  Star,
  Swords,
  Trophy,
  BookOpen,
  Zap,
  Crown,
  Shield,
  Palette,
  Plane,
  Briefcase,
  Plus,
  Moon,
  Sun,
  Target,
  Heart,
  Gift,
  IdCard,
} from "lucide-react";
import { PROFILES, useCurrentProfile } from "@/lib/profile";
import type { ProfileId } from "@/lib/social-store";
import { ProfileCard, StudySections } from "@/components/profile/ProfileCard";
import { ProfileTabs, ProfileWall } from "@/components/profile/ProfileWall";
import { FriendsList } from "@/components/profile/FriendsList";
import { useProfileSnapshot } from "@/lib/profile-view";
import { useShowcaseStats } from "@/lib/app-settings";
import { listCosmeticCatalog, type ShopItem } from "@/lib/shop";
import type { CosmeticSlot } from "@/lib/wallet-store";
import { TIER_LABEL, DIVISION_ROMAN, TIER_COLORS } from "@/lib/rank-store";
import { RankEmblem } from "@/components/RankBadge";
import { ProfileActivityFeed } from "@/components/ProfileActivityFeed";
import { formatPresence } from "@/lib/presence";
import { PokeButton } from "@/components/PokeButton";
import { useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";
import { PlayerCardTall, playerCardByKey } from "@/components/cosmetics/PlayerCard";
import { PlayerCardLightbox } from "@/components/cosmetics/PlayerCardShowcase";
import { emoteForSpot } from "@/lib/emote-spots";
import { PROFILE_ACCENT, type BadgeEntry } from "@/components/profile/ProfileBits";

export const Route = createFileRoute("/perfil_/$id")({
  head: () => ({
    meta: [
      { title: "Perfil — airi" },
      { name: "description", content: "Veja o perfil airi do outro estudante: rank, streak, bio e cosméticos equipados." },
      { property: "og:title", content: "Perfil — airi" },
      { property: "og:description", content: "Perfil compartilhado no airi." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PerfilViewer,
});

// ---------- palette (Discord-inspired) — mirror perfil.tsx ----------
const DISCORD_PALETTE: Record<string, { gradient: string; ring: string; tag: string }> = {
  sky: { gradient: "linear-gradient(135deg,#38bdf8 0%,#0ea5e9 45%,#1e3a8a 100%)", ring: "#38bdf8", tag: "Ártico" },
  amber: { gradient: "linear-gradient(135deg,#fde68a 0%,#f59e0b 45%,#b45309 100%)", ring: "#f59e0b", tag: "Solar" },
  pink: { gradient: "linear-gradient(135deg,#fbcfe8 0%,#ec4899 40%,#831843 100%)", ring: "#f472b6", tag: "Blossom" },
  violet: { gradient: "linear-gradient(135deg,#c4b5fd 0%,#8b5cf6 40%,#4c1d95 100%)", ring: "#a78bfa", tag: "Nebulosa" },
  emerald: { gradient: "linear-gradient(135deg,#a7f3d0 0%,#10b981 40%,#065f46 100%)", ring: "#34d399", tag: "Bosque" },
  lavender: { gradient: "linear-gradient(135deg,#e0e7ff 0%,#818cf8 40%,#3730a3 100%)", ring: "#a5b4fc", tag: "Lilás" },
};

const ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  plane: Plane, briefcase: Briefcase, sparkles: Sparkles, crown: Crown, shield: Shield,
  zap: Zap, plus: Plus, palette: Palette, flame: Flame, moon: Moon, sun: Sun,
  book: BookOpen, swords: Swords, star: Star, target: Target, trophy: Trophy,
  heart: Heart, gift: Gift,
};

function paletteFor(accent: string) {
  return DISCORD_PALETTE[accent] ?? DISCORD_PALETTE.violet;
}
function keyOf(item: ShopItem) {
  return `${String(item.payload.slot ?? "cosmetic")}:${String(item.payload.key ?? item.id)}`;
}

function PerfilViewer() {
  const { id } = useParams({ from: "/perfil_/$id" });
  const profile = useMemo(() => PROFILES.find((p) => p.id === id) ?? null, [id]);
  const { snapshot: realSnap, loading } = useProfileSnapshot(profile?.id);
  const showcase = useShowcaseStats(profile?.id);
  const snapshot = realSnap && showcase ? { ...realSnap, ...showcase } : realSnap;
  const [items, setItems] = useState<ShopItem[] | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [tab, setTab] = useState<"mural" | "atividade" | "amigos">("mural");
  const me = useCurrentProfile();
  useEffect(() => setTab("mural"), [id]);
  // Redesenha quando chegam os cosméticos criados no Admin.
  useCosmeticRegistryVersion();

  useEffect(() => {
    listCosmeticCatalog().then(setItems);
  }, []);

  const byKey = useMemo(() => {
    const m = new Map<string, ShopItem>();
    (items ?? []).filter((i) => i.kind === "cosmetic").forEach((i) => m.set(keyOf(i), i));
    return m;
  }, [items]);

  if (!profile) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 text-center">
        <p className="text-white/60">Perfil não encontrado.</p>
        <Link to="/perfil" className="mt-4 inline-block text-violet-300 hover:text-violet-200">
          ← Voltar ao meu perfil
        </Link>
      </main>
    );
  }

  const equipped = snapshot?.wallet.equipped ?? {};
  const equippedItems: Partial<Record<CosmeticSlot, ShopItem>> = {};
  (Object.keys(equipped) as CosmeticSlot[]).forEach((s) => {
    const k = equipped[s];
    if (k) {
      const it = byKey.get(k);
      if (it) equippedItems[s] = it;
    }
  });

  const handleUser = profile.name.toLowerCase().replace(/\s+/g, "");
  // `rank` pode chegar como `{}` quando o perfil existe em profile_data mas
  // ainda não iniciou o ranqueado — trate como "sem rank" para não quebrar
  // a leitura de TIER_COLORS[tier].ring.
  const rawRank = snapshot?.rank;
  const rank = rawRank && rawRank.tier && (rawRank.tier in TIER_COLORS) ? rawRank : null;
  const streak = snapshot?.streak;
  const bio = snapshot?.wallet.bio?.trim();
  const playerCard = playerCardByKey(equipped.player_card);
  const accent = playerCard?.accent ?? PROFILE_ACCENT;
  const presence = formatPresence(snapshot?.lastSeenAt, id);
  const badges: BadgeEntry[] = [
    ...(rank ? [{ key: "rank", title: rankLabel0(), node: <RankEmblem tier={rank.tier} division={rank.division} size={22} /> }] : []),
    ...(streak?.current
      ? [{ key: "streak", title: `${streak.current} dias seguidos`, node: <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-orange-300"><Flame className="h-3.5 w-3.5" strokeWidth={2.5} />{streak.current}</span> }]
      : []),
    { key: "arlys", title: "Arlys ✦", node: <span className="text-[11px] font-bold text-violet-200">✦{snapshot?.wallet.crystals ?? 0}</span> },
    ...((snapshot?.mastered ?? 0) >= 50 ? [{ key: "mastery", title: "50+ cartas dominadas", node: <Star className="h-4 w-4 text-emerald-300" strokeWidth={2.5} /> }] : []),
  ];
  function rankLabel0() {
    return rank ? `${TIER_LABEL[rank.tier]}${rank.division !== null ? ` ${DIVISION_ROMAN[rank.division]}` : ""}` : "Sem rank";
  }
  const rankLabel = rank
    ? `${TIER_LABEL[rank.tier]}${rank.division !== null ? ` ${DIVISION_ROMAN[rank.division]}` : ""}`
    : "Sem rank";
  const renderCard = (width: number) =>
    playerCard ? (
      <PlayerCardTall
        card={playerCard}
        name={profile.name}
        subtitle={rankLabel}
        footer={rank ? <RankEmblem tier={rank.tier} division={rank.division} size={width > 200 ? 40 : 30} /> : null}
        width={width}
      />
    ) : null;


  const mutual = PROFILES.filter((p) => p.id !== profile.id && p.id !== me?.id);

  return (
    <main className="profile-page mx-auto max-w-6xl px-[clamp(0.75rem,4vw,1.5rem)] py-6">
      <Link
        to="/perfil"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={2.25} />
        Meu perfil
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[390px_minmax(0,1fr)]">
        <div className="min-w-0 lg:sticky lg:top-24">
          <ProfileCard
            name={profile.name}
            handle={handleUser}
            presence={{ online: presence.online, label: loading ? "…" : presence.label }}
            look={equipped}
            lookItem={equippedItems}
            paletteFor={paletteFor}
            iconFor={(i) => ICONS[i]}
            avatarUrl={snapshot?.wallet.avatarUrl || undefined}
            avatarFallback={profile.gradient}
            emoteKey={emoteForSpot(snapshot?.wallet, "profile")}
            status={snapshot?.wallet.status ?? ""}
            badges={badges}
            actions={
              <>
                <PokeButton targetId={profile.id as ProfileId} />
                {playerCard && (
                  <button
                    type="button"
                    onClick={() => setCardOpen(true)}
                    aria-label="Ver cartão de jogador"
                    title="Ver cartão de jogador"
                    className="grid h-10 w-10 place-items-center rounded-lg bg-white/[0.09] text-white/85 transition hover:bg-white/[0.16]"
                  >
                    <IdCard className="h-[18px] w-[18px]" />
                  </button>
                )}
              </>
            }
          >
            <p className={`mt-4 whitespace-pre-wrap break-words text-[13.5px] leading-snug ${bio ? "text-white/90" : "text-white/50"}`}>
              {loading ? "Carregando…" : bio || "Este perfil ainda não escreveu uma bio."}
            </p>
            <StudySections
              accent={accent}
              emblem={rank ? <RankEmblem tier={rank.tier} division={rank.division} size={28} /> : null}
              rankLabel={rankLabel}
              lp={rank ? rank.lp : null}
              cards={snapshot?.cardsTotal ?? 0}
              mastered={snapshot?.mastered ?? 0}
              enemies={snapshot?.enemies ?? 0}
            />
          </ProfileCard>
          <PlayerCardLightbox open={cardOpen} onClose={() => setCardOpen(false)} render={renderCard} />
        </div>

        <div className="min-w-0">
          <ProfileTabs
            tabs={[
              { id: "mural", label: "Mural" },
              { id: "atividade", label: "Atividade" },
              ...(mutual.length > 0
                ? [{ id: "amigos" as const, label: `${mutual.length} ${mutual.length === 1 ? "amigo em comum" : "amigos em comum"}` }]
                : []),
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "mural" ? (
            <ProfileWall
              card={playerCard}
              onViewCard={() => setCardOpen(true)}
              items={Object.values(equippedItems).filter((it): it is ShopItem => !!it)}
            />
          ) : tab === "atividade" ? (
            <ProfileActivityFeed profileId={id} limit={8} />
          ) : (
            <FriendsList friends={mutual} />
          )}
          <p className="mt-6 text-[12.5px] text-white/50">
            Dados de estudo, cosméticos e bio são visíveis entre os perfis.{" "}
            <Link to="/social/stats" className="font-semibold text-white/75 hover:text-white">
              Comparar estatísticas
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
