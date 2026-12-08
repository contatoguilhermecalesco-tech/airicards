-- ============================================================
-- Duelo v2: partida justa.
-- * Múltipla escolha corrigida no banco (pontos, combo, velocidade).
-- * Uma tentativa só: respostas gravadas carta a carta, sem refazer.
-- * Resultado do rival escondido até você terminar a sua rodada.
-- * Vencedor decidido por trigger, não pelo aparelho de quem joga.
-- * Deck misto: metade das cartas de cada duelista.
-- * Revanche: duelo amistoso extra, fora do placar semanal.
-- Duelos antigos (format = 1) continuam funcionando como antes.
-- Idempotente.
-- ============================================================

-- 1) Colunas novas -------------------------------------------------------
ALTER TABLE public.duels ADD COLUMN IF NOT EXISTS format smallint NOT NULL DEFAULT 1;
ALTER TABLE public.duels ADD COLUMN IF NOT EXISTS phase text NOT NULL DEFAULT 'ready';
ALTER TABLE public.duels ADD COLUMN IF NOT EXISTS seconds_per_card smallint NOT NULL DEFAULT 10;
ALTER TABLE public.duels ADD COLUMN IF NOT EXISTS opponent_deck_name text;
ALTER TABLE public.duels ADD COLUMN IF NOT EXISTS is_friendly boolean NOT NULL DEFAULT false;
ALTER TABLE public.duels ADD COLUMN IF NOT EXISTS finished_by text[] NOT NULL DEFAULT '{}';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'duels_phase_chk') THEN
    ALTER TABLE public.duels
      ADD CONSTRAINT duels_phase_chk CHECK (phase IN ('awaiting_deck', 'ready'));
  END IF;
END $$;

ALTER TABLE public.duel_results ADD COLUMN IF NOT EXISTS answers jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.duel_results ADD COLUMN IF NOT EXISTS score integer NOT NULL DEFAULT 0;
ALTER TABLE public.duel_results ADD COLUMN IF NOT EXISTS best_combo smallint NOT NULL DEFAULT 0;
ALTER TABLE public.duel_results ADD COLUMN IF NOT EXISTS finished boolean NOT NULL DEFAULT true;
ALTER TABLE public.duel_results ADD COLUMN IF NOT EXISTS started_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.duel_results ADD COLUMN IF NOT EXISTS open_index smallint;

-- Quem já terminou nos duelos antigos (o rival continua sabendo que você jogou).
UPDATE public.duels d
   SET finished_by = sub.ids
  FROM (
    SELECT duel_id, array_agg(DISTINCT profile_id) AS ids
      FROM public.duel_results
     GROUP BY duel_id
  ) sub
 WHERE sub.duel_id = d.id AND d.finished_by = '{}';

-- 2) 1 duelo semanal por dupla; revanches não contam ---------------------
DROP INDEX IF EXISTS public.duels_week_pair_uidx;
CREATE UNIQUE INDEX IF NOT EXISTS duels_week_pair_uidx
  ON public.duels (week_key, LEAST(created_by, opponent), GREATEST(created_by, opponent))
  WHERE NOT is_friendly;

-- 3) Pontuação no banco ----------------------------------------------------
-- Acerto: 100 + até 50 de velocidade; a partir do 3º acerto seguido, +25.
CREATE OR REPLACE FUNCTION public.duel_score_answers(
  p_cards jsonb,
  p_answers jsonb,
  p_limit_ms integer,
  OUT score integer,
  OUT correct integer,
  OUT time_ms integer,
  OUT best_combo integer
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  a jsonb;
  i integer := 0;
  ms integer;
  hit boolean;
  combo integer := 0;
BEGIN
  score := 0; correct := 0; time_ms := 0; best_combo := 0;
  FOR a IN SELECT value FROM jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) LOOP
    EXIT WHEN i >= jsonb_array_length(p_cards);
    ms := LEAST(GREATEST(coalesce((a->>'ms')::integer, p_limit_ms), 0), p_limit_ms);
    hit := (a->>'choice') IS NOT NULL AND (a->>'choice') = (p_cards->i->>'back');
    time_ms := time_ms + ms;
    IF hit THEN
      combo := combo + 1;
      correct := correct + 1;
      score := score + 100 + floor(50.0 * (p_limit_ms - ms) / p_limit_ms)::integer
               + CASE WHEN combo >= 3 THEN 25 ELSE 0 END;
      best_combo := GREATEST(best_combo, combo);
    ELSE
      combo := 0;
    END IF;
    i := i + 1;
  END LOOP;
END;
$$;

-- 4) Antes de gravar: trava, valida e recalcula -----------------------------
CREATE OR REPLACE FUNCTION public.duel_results_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d public.duels%ROWTYPE;
  n integer;
  s record;
BEGIN
  SELECT * INTO d FROM public.duels WHERE id = NEW.duel_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Duelo não encontrado';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.finished THEN
      RAISE EXCEPTION 'Rodada já enviada';
    END IF;
    IF NEW.profile_id <> OLD.profile_id OR NEW.duel_id <> OLD.duel_id THEN
      RAISE EXCEPTION 'Não dá para trocar o dono da rodada';
    END IF;
  END IF;

  IF d.format < 2 THEN
    RETURN NEW; -- duelos antigos: regra antiga
  END IF;

  IF d.status <> 'active' OR d.phase <> 'ready' THEN
    RAISE EXCEPTION 'Este duelo não está aberto para jogar';
  END IF;
  IF NEW.profile_id NOT IN (d.created_by, d.opponent) THEN
    RAISE EXCEPTION 'Você não está neste duelo';
  END IF;

  -- Respostas só podem crescer (sem reescrever o que já foi respondido).
  IF TG_OP = 'UPDATE' THEN
    n := jsonb_array_length(OLD.answers);
    IF jsonb_array_length(NEW.answers) < n
       OR coalesce((SELECT jsonb_agg(e ORDER BY ord)
                      FROM jsonb_array_elements(NEW.answers) WITH ORDINALITY t(e, ord)
                     WHERE ord <= n), '[]'::jsonb) IS DISTINCT FROM OLD.answers THEN
      RAISE EXCEPTION 'Respostas já enviadas não podem mudar';
    END IF;
    NEW.started_at := OLD.started_at;
  ELSE
    NEW.started_at := now();
  END IF;

  IF jsonb_array_length(NEW.answers) > jsonb_array_length(d.cards_snapshot) THEN
    RAISE EXCEPTION 'Respostas demais';
  END IF;

  SELECT * INTO s
    FROM public.duel_score_answers(d.cards_snapshot, NEW.answers, d.seconds_per_card * 1000);
  NEW.score := s.score;
  NEW.correct := s.correct;
  NEW.time_ms := s.time_ms;
  NEW.best_combo := s.best_combo;
  NEW.total := jsonb_array_length(d.cards_snapshot);
  NEW.accuracy := CASE WHEN NEW.total > 0 THEN round(s.correct::numeric / NEW.total, 4) ELSE 0 END;
  -- Termina sozinho quando todas as cartas foram respondidas.
  IF jsonb_array_length(NEW.answers) >= jsonb_array_length(d.cards_snapshot) THEN
    NEW.finished := true;
  END IF;
  IF NEW.finished THEN
    NEW.completed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS duel_results_before_write ON public.duel_results;
CREATE TRIGGER duel_results_before_write
  BEFORE INSERT OR UPDATE ON public.duel_results
  FOR EACH ROW EXECUTE FUNCTION public.duel_results_before_write();

-- 5) Depois de gravar: marca quem terminou e decide o vencedor ---------------
CREATE OR REPLACE FUNCTION public.duel_results_after_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d public.duels%ROWTYPE;
  a public.duel_results%ROWTYPE;
  b public.duel_results%ROWTYPE;
  w text;
BEGIN
  IF NOT NEW.finished THEN
    RETURN NULL;
  END IF;

  UPDATE public.duels
     SET finished_by = CASE WHEN NEW.profile_id = ANY(finished_by) THEN finished_by
                            ELSE array_append(finished_by, NEW.profile_id) END
   WHERE id = NEW.duel_id
   RETURNING * INTO d;

  IF d.format < 2 OR d.status <> 'active' THEN
    RETURN NULL;
  END IF;

  SELECT * INTO a FROM public.duel_results
   WHERE duel_id = d.id AND profile_id = d.created_by AND finished;
  SELECT * INTO b FROM public.duel_results
   WHERE duel_id = d.id AND profile_id = d.opponent AND finished;
  IF a.id IS NULL OR b.id IS NULL THEN
    RETURN NULL;
  END IF;

  IF a.score <> b.score THEN
    w := CASE WHEN a.score > b.score THEN a.profile_id ELSE b.profile_id END;
  ELSIF a.correct <> b.correct THEN
    w := CASE WHEN a.correct > b.correct THEN a.profile_id ELSE b.profile_id END;
  ELSIF a.time_ms <> b.time_ms THEN
    w := CASE WHEN a.time_ms < b.time_ms THEN a.profile_id ELSE b.profile_id END;
  ELSE
    w := NULL;
  END IF;

  UPDATE public.duels
     SET status = 'completed', winner = w, completed_at = now()
   WHERE id = d.id AND status = 'active';
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS duel_results_after_write ON public.duel_results;
CREATE TRIGGER duel_results_after_write
  AFTER INSERT OR UPDATE ON public.duel_results
  FOR EACH ROW EXECUTE FUNCTION public.duel_results_after_write();

-- 6) Resultado do rival escondido até você terminar ------------------------
CREATE OR REPLACE FUNCTION public.duel_result_visible(p_duel uuid, p_owner text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_owner = public.current_profile_id()
      OR public.is_admin()
      OR EXISTS (SELECT 1 FROM public.duels d
                  WHERE d.id = p_duel AND (d.status = 'completed' OR d.format < 2))
      OR EXISTS (SELECT 1 FROM public.duel_results r
                  WHERE r.duel_id = p_duel
                    AND r.profile_id = public.current_profile_id()
                    AND r.finished);
$$;

DROP POLICY IF EXISTS "duel_results shared read" ON public.duel_results;
DROP POLICY IF EXISTS "duel_results visible read" ON public.duel_results;
CREATE POLICY "duel_results visible read"
  ON public.duel_results FOR SELECT TO authenticated
  USING (public.duel_result_visible(duel_id, profile_id));

DROP POLICY IF EXISTS "duel_results own update" ON public.duel_results;
CREATE POLICY "duel_results own update"
  ON public.duel_results FOR UPDATE TO authenticated
  USING (profile_id = public.current_profile_id())
  WITH CHECK (profile_id = public.current_profile_id());
