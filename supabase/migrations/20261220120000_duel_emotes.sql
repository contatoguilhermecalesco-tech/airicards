-- Emotes no duelo: reação da Airi enviada ao adversário.
-- O envio passa por uma função, que confere quem está no duelo, se a pessoa
-- tem o emote e o intervalo entre envios. Pode rodar mais de uma vez.
CREATE TABLE IF NOT EXISTS public.duel_emotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  duel_id uuid NOT NULL REFERENCES public.duels(id) ON DELETE CASCADE,
  from_profile text NOT NULL REFERENCES public.app_profiles(id) ON DELETE CASCADE,
  emote_key text NOT NULL CHECK (char_length(emote_key) <= 80),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS duel_emotes_duel_idx
  ON public.duel_emotes (duel_id, created_at DESC);

ALTER TABLE public.duel_emotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.duel_emotes FROM anon, authenticated;
GRANT SELECT ON public.duel_emotes TO authenticated;
GRANT ALL ON public.duel_emotes TO service_role;

DROP POLICY IF EXISTS "duel_emotes players read" ON public.duel_emotes;
CREATE POLICY "duel_emotes players read" ON public.duel_emotes
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.duels d
     WHERE d.id = duel_id
       AND public.current_profile_id() IN (d.created_by, d.opponent)
  ));

CREATE OR REPLACE FUNCTION public.send_duel_emote(p_duel_id uuid, p_emote_key text)
RETURNS public.duel_emotes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me text := public.current_profile_id();
  d public.duels%ROWTYPE;
  r public.duel_emotes%ROWTYPE;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Não reconheci seu perfil. Saia e entre de novo no app.';
  END IF;

  -- Um envio por vez por pessoa (toque duplo não fura o intervalo).
  PERFORM pg_advisory_xact_lock(hashtext('duel_emote:' || me));

  SELECT * INTO d FROM public.duels WHERE id = p_duel_id;
  IF NOT FOUND OR me NOT IN (d.created_by, d.opponent) THEN
    RAISE EXCEPTION 'Você não está neste duelo.';
  END IF;
  IF d.status = 'completed' AND coalesce(d.completed_at, d.created_at) < now() - interval '48 hours' THEN
    RAISE EXCEPTION 'Este duelo já foi encerrado.';
  END IF;

  -- Emotes grátis (todo mundo tem) ou algum que esteja na carteira.
  IF p_emote_key IS NULL OR NOT (
    p_emote_key IN ('emote:base_gg', 'emote:base_reage')
    OR (p_emote_key LIKE 'emote:%' AND EXISTS (
      SELECT 1 FROM public.wallets w
       WHERE w.profile_id = me
         AND coalesce(w.inventory->'cosmetics', '[]'::jsonb) ? p_emote_key
    ))
  ) THEN
    RAISE EXCEPTION 'Você ainda não tem esse emote.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.duel_emotes e
     WHERE e.from_profile = me AND e.created_at > now() - interval '4 seconds'
  ) THEN
    RAISE EXCEPTION 'Espere um pouquinho para mandar outro.';
  END IF;

  INSERT INTO public.duel_emotes (duel_id, from_profile, emote_key)
  VALUES (p_duel_id, me, p_emote_key)
  RETURNING * INTO r;
  RETURN r;
END;
$$;

REVOKE ALL ON FUNCTION public.send_duel_emote(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_duel_emote(uuid, text) TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'duel_emotes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.duel_emotes;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
