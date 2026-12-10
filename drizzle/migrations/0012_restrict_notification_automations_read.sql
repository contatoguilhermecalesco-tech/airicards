DROP POLICY IF EXISTS "notification_automations read" ON public.notification_automations;
DROP POLICY IF EXISTS "notification_automations admin write" ON public.notification_automations;

CREATE POLICY "notification_automations read"
ON public.notification_automations FOR SELECT TO authenticated
USING ((SELECT public.current_profile_id()) IS NOT NULL OR (SELECT public.is_admin()));

CREATE POLICY "notification_automations admin insert"
ON public.notification_automations FOR INSERT TO authenticated
WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "notification_automations admin update"
ON public.notification_automations FOR UPDATE TO authenticated
USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "notification_automations admin delete"
ON public.notification_automations FOR DELETE TO authenticated
USING ((SELECT public.is_admin()));

-- Regression tests run against real policies without changing any application rows.
DO $test$
DECLARE
  player_user uuid;
  admin_user uuid;
  total_rows bigint;
  visible_rows bigint;
BEGIN
  SELECT count(*) INTO total_rows FROM public.notification_automations;
  SELECT s.auth_user_id INTO player_user FROM public.profile_auth_sessions s
  WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.profile_id = s.profile_id AND r.role = 'admin') LIMIT 1;
  SELECT s.auth_user_id INTO admin_user FROM public.profile_auth_sessions s
  WHERE EXISTS (SELECT 1 FROM public.user_roles r WHERE r.profile_id = s.profile_id AND r.role = 'admin') LIMIT 1;

  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',gen_random_uuid(),'role','authenticated','is_anonymous',true)::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO visible_rows FROM public.notification_automations;
  IF visible_rows <> 0 THEN RAISE EXCEPTION 'Unlinked sessions must not read notification automations'; END IF;
  EXECUTE 'RESET ROLE';

  IF player_user IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',player_user,'role','authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    SELECT count(*) INTO visible_rows FROM public.notification_automations;
    IF visible_rows <> total_rows THEN RAISE EXCEPTION 'Linked players must retain automation reads'; END IF;
    EXECUTE 'RESET ROLE';
  END IF;

  IF admin_user IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',admin_user,'role','authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    SELECT count(*) INTO visible_rows FROM public.notification_automations;
    IF visible_rows <> total_rows THEN RAISE EXCEPTION 'Administrators must retain automation reads'; END IF;
    EXECUTE 'RESET ROLE';
  END IF;
  PERFORM set_config('request.jwt.claims','{}',true);
END;
$test$;