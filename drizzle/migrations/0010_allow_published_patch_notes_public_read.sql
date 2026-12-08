-- Public patch-note routes need a table grant as well as the scoped SELECT policy.
GRANT SELECT ON public.changelog_entries TO anon;

DO $$
DECLARE
  visible_rows bigint;
BEGIN
  PERFORM set_config('request.jwt.claims', '{}', true);
  PERFORM set_config('role', 'anon', true);
  SELECT count(*) INTO visible_rows FROM public.changelog_entries WHERE created_at > now();
  IF visible_rows <> 0 THEN
    RAISE EXCEPTION 'Public session can read future patch notes';
  END IF;
  PERFORM set_config('role', 'none', true);
END $$;