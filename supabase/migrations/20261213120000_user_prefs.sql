-- Preferências de cada perfil (Configurações), sincronizadas entre aparelhos.
-- Leitura liberada para a turma: o app precisa saber, por exemplo, se a
-- pessoa aceita cutucadas ou esconde o "online" antes de mostrar/enviar.
CREATE TABLE IF NOT EXISTS public.user_prefs (
  profile_id text NOT NULL PRIMARY KEY REFERENCES public.app_profiles(id) ON DELETE CASCADE,
  prefs jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.user_prefs TO authenticated;
GRANT ALL ON public.user_prefs TO service_role;

ALTER TABLE public.user_prefs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_prefs_select_all" ON public.user_prefs;
CREATE POLICY "user_prefs_select_all" ON public.user_prefs FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "user_prefs_insert_own" ON public.user_prefs;
CREATE POLICY "user_prefs_insert_own" ON public.user_prefs FOR INSERT TO authenticated
WITH CHECK (public.current_profile_id() = profile_id);

DROP POLICY IF EXISTS "user_prefs_update_own" ON public.user_prefs;
CREATE POLICY "user_prefs_update_own" ON public.user_prefs FOR UPDATE TO authenticated
USING (public.current_profile_id() = profile_id)
WITH CHECK (public.current_profile_id() = profile_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.user_prefs;
