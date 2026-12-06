-- ============================================================
-- Terceiro perfil (Vitor) + duelos 1v1 com escolha de rival.
-- Idempotente: pode rodar mais de uma vez sem efeito colateral.
-- ============================================================

-- 1) Perfil, carteira e dados de estudo -----------------------------
-- pin_hash fica NULL: no primeiro acesso o Vitor cria o próprio PIN
-- (link_profile grava o PIN quando ainda não existe).
INSERT INTO public.app_profiles (id, display_name)
VALUES ('vitor', 'Vitor')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.wallets (profile_id)
VALUES ('vitor')
ON CONFLICT (profile_id) DO NOTHING;

INSERT INTO public.profile_data (profile_id)
VALUES ('vitor')
ON CONFLICT (profile_id) DO NOTHING;

-- 2) Restrições que só aceitavam 'guilherme' e 'arlayne' -----------
-- Remove qualquer CHECK do schema public que cite os perfis fixos
-- (ex.: activity_comments.profile_id IN ('guilherme','arlayne')).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conrelid::regclass AS tbl, c.conname
      FROM pg_constraint c
     WHERE c.contype = 'c'
       AND c.connamespace = 'public'::regnamespace
       AND pg_get_constraintdef(c.oid) ILIKE '%arlayne%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
  END LOOP;
END $$;

-- Comentários passam a validar pelo cadastro de perfis.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'activity_comments_profile_id_fkey'
  ) THEN
    ALTER TABLE public.activity_comments
      ADD CONSTRAINT activity_comments_profile_id_fkey
      FOREIGN KEY (profile_id) REFERENCES public.app_profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 3) Duelos 1v1 --------------------------------------------------------
-- Cada duelo passa a guardar o oponente. Duelos antigos eram sempre
-- Guilherme × Arlayne.
ALTER TABLE public.duels ADD COLUMN IF NOT EXISTS opponent text;

UPDATE public.duels
   SET opponent = CASE WHEN created_by = 'guilherme' THEN 'arlayne' ELSE 'guilherme' END
 WHERE opponent IS NULL;

ALTER TABLE public.duels ALTER COLUMN opponent SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'duels_opponent_fkey') THEN
    ALTER TABLE public.duels
      ADD CONSTRAINT duels_opponent_fkey
      FOREIGN KEY (opponent) REFERENCES public.app_profiles(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'duels_not_self') THEN
    ALTER TABLE public.duels
      ADD CONSTRAINT duels_not_self CHECK (opponent <> created_by);
  END IF;
END $$;

-- Antes: 1 duelo por semana no app inteiro (week_key UNIQUE).
-- Agora: 1 duelo por semana por dupla, em qualquer ordem.
ALTER TABLE public.duels DROP CONSTRAINT IF EXISTS duels_week_key_key;

CREATE UNIQUE INDEX IF NOT EXISTS duels_week_pair_uidx
  ON public.duels (week_key, LEAST(created_by, opponent), GREATEST(created_by, opponent));

CREATE INDEX IF NOT EXISTS duels_opponent_idx ON public.duels (opponent);
