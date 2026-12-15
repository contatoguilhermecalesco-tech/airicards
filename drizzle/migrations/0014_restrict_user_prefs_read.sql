ALTER POLICY "user_prefs_select_all"
ON public.user_prefs
TO authenticated
USING ((SELECT public.current_profile_id()) IS NOT NULL);