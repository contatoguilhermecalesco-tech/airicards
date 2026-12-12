-- Mural de recados da turma (aba Social).
-- Bilhetes curtos; o app mostra só os dos últimos 7 dias.
CREATE TABLE IF NOT EXISTS public.social_notes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id text NOT NULL REFERENCES public.app_profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 160),
  color text NOT NULL DEFAULT 'lilac',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS social_notes_created_idx ON public.social_notes (created_at DESC);

GRANT SELECT, INSERT, DELETE ON public.social_notes TO authenticated;
GRANT ALL ON public.social_notes TO service_role;

ALTER TABLE public.social_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "social_notes_select_all" ON public.social_notes;
CREATE POLICY "social_notes_select_all" ON public.social_notes FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "social_notes_insert_own" ON public.social_notes;
CREATE POLICY "social_notes_insert_own" ON public.social_notes FOR INSERT TO authenticated
WITH CHECK (public.current_profile_id() = profile_id);

DROP POLICY IF EXISTS "social_notes_delete_own" ON public.social_notes;
CREATE POLICY "social_notes_delete_own" ON public.social_notes FOR DELETE TO authenticated
USING (public.current_profile_id() = profile_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.social_notes;
