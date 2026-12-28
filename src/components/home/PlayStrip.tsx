// Início → "Jogar agora": tudo o que dá para jogar hoje, cada um com a sua situação.
import type { ReactNode } from "react";

import { AiriLightningCard } from "@/components/AiriLightningChallenge";
import { GameTile, type GameTileProps } from "@/components/home/GameTile";
import type { AgendaItem } from "@/components/home/TodayAgenda";
import { useFeatureEnabled } from "@/lib/app-settings";
import { PASS_ART, PASS_LEVELS, PASS_START, levelFromXp } from "@/lib/battle-pass";
import { usePassConfigVersion } from "@/lib/battle-pass-config";
import { currentPassPhase, passNow, pendingClaims, usePass } from "@/lib/battle-pass-store";
import { useAreaInMaintenance } from "@/lib/maintenance";
import duelArt from "@/assets/desafios/duel-splash.webp";
import passArt from "@/assets/desafios/final-splash.webp";
import missionsArt from "@/assets/desafios/defeat_enemies-splash.webp";
import examArt from "@/assets/desafios/writing-splash.webp";

export function PlayStrip({ agenda }: { agenda: AgendaItem[] }) {
  const duelsOn = useFeatureEnabled("duels");
  const item = (key: AgendaItem["key"]) => agenda.find((i) => i.key === key);
  const duel = item("duel");
  const missions = item("missions");
  const exam = item("exam");

  return (
    <section aria-labelledby="home-play-title">
      <h2 id="home-play-title" className="text-[15px] font-semibold">Jogar agora</h2>
      <ul className="-mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:auto-cols-fr lg:grid-flow-col lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        <AiriLightningCard tile />
        <Tile area="pass">
          <PassTile />
        </Tile>
        <Tile area="challenges">
          <GameTile
            to="/desafios"
            art={missionsArt}
            focus="60% 40%"
            title="Missões diárias"
            status={missions?.done ? "Tudo feito hoje" : missions?.label.startsWith("Baú") ? "Baú para abrir" : (missions?.detail ?? "Ver as de hoje")}
            ready={missions?.label.startsWith("Baú")}
            done={missions?.done}
          />
        </Tile>
        {duelsOn && (
          <Tile area="duels">
            <GameTile to="/duel" art={duelArt} focus="70% 40%" title="Duelo" status={duel?.label ?? "Desafie um amigo"} ready={duel ? !duel.done : false} />
          </Tile>
        )}
        <Tile area="exam">
          <GameTile
            to="/exam"
            art={examArt}
            focus="68% 40%"
            title="Prova do mês"
            status={exam ? (exam.cta === "Continuar prova" ? exam.detail : `Aberta · ${exam.detail}`) : "Feita neste mês"}
            ready={Boolean(exam)}
            done={!exam}
          />
        </Tile>
      </ul>
    </section>
  );
}

/** Em manutenção o cartaz continua lá, com o aviso no lugar da situação. */
function Tile({ area, children }: { area: string; children: React.ReactElement<Partial<GameTileProps>> }) {
  const closed = useAreaInMaintenance(area);
  return <li className="contents">{closed ? <ClosedTile area={area} /> : (children as ReactNode)}</li>;
}

const CLOSED: Record<string, Pick<GameTileProps, "art" | "title" | "to">> = {
  pass: { art: passArt, title: "Passe", to: "/passe" },
  challenges: { art: missionsArt, title: "Missões diárias", to: "/desafios" },
  duels: { art: duelArt, title: "Duelo", to: "/duel" },
  exam: { art: examArt, title: "Prova do mês", to: "/exam" },
};
function ClosedTile({ area }: { area: string }) {
  return <GameTile {...CLOSED[area]} status="Em manutenção" off />;
}

function PassTile() {
  usePassConfigVersion();
  const pass = usePass();
  const phase = currentPassPhase();
  const claims = pendingClaims(pass);
  const { level } = levelFromXp(pass.xp);
  const days = Math.max(1, Math.ceil((PASS_START.getTime() - passNow().getTime()) / 86_400_000));
  const status =
    phase === "before"
      ? `Começa em ${days} ${days === 1 ? "dia" : "dias"}`
      : claims > 0
        ? `${claims} ${claims === 1 ? "prêmio" : "prêmios"} para resgatar`
        : phase === "ended"
          ? "Temporada encerrada"
          : `Nível ${level} de ${PASS_LEVELS}`;
  const bg = PASS_ART.background;
  return (
    <GameTile
      to="/passe"
      art={bg ?? passArt}
      focus={bg ? `${PASS_ART.backgroundFrame?.mx ?? 50}% ${PASS_ART.backgroundFrame?.my ?? 50}%` : "70% 40%"}
      title="Passe"
      status={status}
      ready={claims > 0 && phase !== "before"}
    />
  );
}
