-- Desafio da semana cancelado sem partida (ninguém escolheu o deck, sem
-- vencedor e sem WO) não ocupa mais a vaga do duelo semanal da dupla.
-- Antes, encerrar um desafio travado no Admin deixava a dupla sem poder
-- duelar valendo placar até a semana seguinte; só sobrava a revanche amistosa.
DROP INDEX IF EXISTS public.duels_week_pair_uidx;
CREATE UNIQUE INDEX IF NOT EXISTS duels_week_pair_uidx
  ON public.duels (week_key, LEAST(created_by, opponent), GREATEST(created_by, opponent))
  WHERE NOT is_friendly
    AND NOT (status = 'completed' AND phase = 'awaiting_deck' AND winner IS NULL AND forfeit_by IS NULL);
