// Início → "Jogar agora": tudo o que dá para jogar hoje, cada um com a sua situação.
// Ordem, artes, nomes e o que aparece vêm do Admin → Início (home-config.ts).
import type { ReactNode } from "react";

import { AiriLightningCard } from "@/components/AiriLightningChallenge";
import { GameTile, type GameTileProps } from "@/components/home/GameTile";
import { tileLook, type TileLook } from "@/components/home/home-art";
import type { AgendaItem } from "@/components/home/TodayAgenda";
import { useFeatureEnabled } from "@/lib/app-settings";
import { PASS_LEVELS, PASS_START, levelFromXp } from "@/lib/battle-pass";
import { usePassConfigVersion } from "@/lib/battle-pass-config";
import { currentPassPhase, passNow, pendingClaims, usePass } from "@/lib/battle-pass-store";
import type { HomeConfig, HomeTileKey } from "@/lib/home-config";
import { useAreaInMaintenance } from "@/lib/maintenance";
import { useParabelHistory } from "@/lib/parabel-store";

export function PlayStrip({ agenda, config }: { agenda: AgendaItem[]; config: HomeConfig }) {
  usePassConfigVersion(); // o fundo da temporada pode ser a arte do Passe
  const duelsOn = useFeatureEnabled("duels");
  const item = (key: AgendaItem["key"]) => agenda.find((i) => i.key === key);
  const duel = item("duel");
  const missions = item("missions");
  const exam = item("exam");

  const render: Record<HomeTileKey, (look: TileLook) => ReactNode> = {
    lightning: (look) => <AiriLightningCard key="lightning" tile={look} />,
    pass: (look) => (
      <Tile key="pass" area="pass" to="/passe" look={look}>
        <PassTile look={look} />
      </Tile>
    ),
    missions: (look) => (
      <Tile key="missions" area="challenges" to="/desafios" look={look}>
        <GameTile
          to="/desafios"
          {...look}
          status={missions?.done ? "Tudo feito hoje" : missions?.label.startsWith("Baú") ? "Baú para abrir" : (missions?.detail ?? "Ver as de hoje")}
          ready={missions?.label.startsWith("Baú")}
          done={missions?.done}
        />
      </Tile>
    ),
    parabel: (look) => (
      <Tile key="parabel" area="study" to="/study/parabel" look={look}>
        <ParabelTile look={look} />
      </Tile>
    ),
    duel: (look) =>
      duelsOn && (
        <Tile key="duel" area="duels" to="/duel" look={look}>
          <GameTile to="/duel" {...look} status={duel?.label ?? "Desafie um amigo"} ready={duel ? !duel.done : false} />
        </Tile>
      ),
    exam: (look) => (
      <Tile key="exam" area="exam" to="/exam" look={look}>
        <GameTile
          to="/exam"
          {...look}
          status={exam ? (exam.cta === "Continuar prova" ? exam.detail : `Aberta · ${exam.detail}`) : "Feita neste mês"}
          ready={Boolean(exam)}
          done={!exam}
        />
      </Tile>
    ),
  };

  const shown = config.order.filter((k) => !config.tiles[k]?.hidden && (k !== "duel" || duelsOn));
  if (shown.length === 0) return null;

  return (
    <section aria-labelledby="home-play-title">
      <h2 id="home-play-title" className="text-[15px] font-semibold">Jogar agora</h2>
      <ul className="-mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:auto-cols-[minmax(0,220px)] lg:grid-flow-col lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {shown.map((k) => render[k](tileLook(config, k)))}
      </ul>
    </section>
  );
}

/** Em manutenção o cartaz continua lá, com o aviso no lugar da situação. */
function Tile({ area, to, look, children }: { area: string; to: GameTileProps["to"]; look: TileLook; children: ReactNode }) {
  const closed = useAreaInMaintenance(area);
  return <li className="contents">{closed ? <GameTile to={to} {...look} note={undefined} status="Em manutenção" off /> : children}</li>;
}

function ParabelTile({ look }: { look: TileLook }) {
  const last = useParabelHistory()[0];
  const today = Boolean(last) && new Date(last.createdAt).toDateString() === new Date().toDateString();
  return <GameTile to="/study/parabel" {...look} status={today ? "Praticado hoje" : "Converse em inglês"} done={today} />;
}

function PassTile({ look }: { look: TileLook }) {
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
  return <GameTile to="/passe" {...look} status={status} ready={claims > 0 && phase !== "before"} />;
}
