ALTER POLICY "social_notes_select_all"
ON public.social_notes
TO authenticated
USING ((SELECT public.current_profile_id()) IS NOT NULL);

COMMENT ON POLICY "social_notes_select_all" ON public.social_notes IS
'Mural compartilhado entre perfis vinculados; sessões sem perfil não podem ler recados.';