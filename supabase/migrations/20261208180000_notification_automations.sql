-- Liga/desliga das notificações automáticas, uma por uma.
-- Sem a linha (ou antes desta migração) tudo continua ligado.

CREATE TABLE IF NOT EXISTS public.notification_automations (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_automations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.notification_automations TO authenticated;

DROP POLICY IF EXISTS "notification_automations read" ON public.notification_automations;
CREATE POLICY "notification_automations read"
  ON public.notification_automations FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "notification_automations admin write" ON public.notification_automations;
CREATE POLICY "notification_automations admin write"
  ON public.notification_automations FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO public.notification_automations (key, enabled) VALUES
  ('duel_reminder', true),
  ('duel_ended', true),
  ('poke_push', true),
  ('player_gift_push', true)
ON CONFLICT (key) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notification_automations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_automations;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.notification_automation_enabled(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT enabled FROM public.notification_automations WHERE key = p_key), true);
$$;

-- Avisos de duelo: qualquer jogador logado pode disparar (a manutenção roda no
-- app de quem estiver aberto), mas só os dois tipos de duelo, com rota fixa,
-- uma vez por duelo, e respeitando o liga/desliga.
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS auto_key text;
CREATE UNIQUE INDEX IF NOT EXISTS notifications_auto_key_uidx
  ON public.notifications (auto_key) WHERE auto_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public.post_duel_notification(
  p_kind text,
  p_duel_id uuid,
  p_title text,
  p_body text,
  p_action_label text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted int;
BEGIN
  IF p_kind NOT IN ('duel_reminder', 'duel_ended') THEN
    RAISE EXCEPTION 'tipo de aviso inválido';
  END IF;
  IF public.current_profile_id() IS NULL THEN
    RAISE EXCEPTION 'sem perfil';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.duels WHERE id = p_duel_id) THEN
    RAISE EXCEPTION 'duelo não encontrado';
  END IF;
  IF NOT public.notification_automation_enabled(p_kind) THEN
    RETURN false;
  END IF;

  INSERT INTO public.notifications (title, body, icon, action_label, action_route, auto_key)
  VALUES (
    left(p_title, 120),
    left(p_body, 400),
    'swords',
    left(p_action_label, 40),
    '/duel',
    p_kind || ':' || p_duel_id::text
  )
  ON CONFLICT (auto_key) WHERE auto_key IS NOT NULL DO NOTHING;

  GET DIAGNOSTICS inserted = ROW_COUNT;
  RETURN inserted > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.post_duel_notification(text, uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_duel_notification(text, uuid, text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.notification_automation_enabled(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notification_automation_enabled(text) TO authenticated;
