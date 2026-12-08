-- Scope: only the three selected permissive-read findings.
ALTER POLICY "changelog public read" ON public.changelog_entries
  USING (created_at <= now());
ALTER POLICY "changelog read" ON public.changelog_entries
  USING (created_at <= now());

-- The existing admin ALL policies continue to allow unpublished/admin reads.
-- Inactive cosmetics and bundles must remain readable by linked profiles:
-- they power owned inventory, equipped effects, and bundle-child previews.
ALTER POLICY "shop_items read" ON public.shop_items
  USING (public.current_profile_id() IS NOT NULL);

ALTER POLICY "featured_slots read" ON public.shop_featured_slots
  USING (
    public.current_profile_id() IS NOT NULL
    AND active
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at IS NULL OR ends_at >= now())
  );

-- Runtime regression checks run under the same database roles as the API.
-- Empty claims represent a session without a linked application profile.
DO $$
DECLARE
  visible_rows bigint;
BEGIN
  PERFORM set_config('request.jwt.claims', '{}', true);
  PERFORM set_config('role', 'authenticated', true);
  SELECT count(*) INTO visible_rows FROM public.shop_items;
  IF visible_rows <> 0 THEN
    RAISE EXCEPTION 'Unlinked session can read shop items';
  END IF;
  SELECT count(*) INTO visible_rows FROM public.shop_featured_slots;
  IF visible_rows <> 0 THEN
    RAISE EXCEPTION 'Unlinked session can read featured slots';
  END IF;
  PERFORM set_config('role', 'none', true);

  PERFORM set_config('role', 'anon', true);
  SELECT count(*) INTO visible_rows
    FROM public.changelog_entries WHERE created_at > now();
  IF visible_rows <> 0 THEN
    RAISE EXCEPTION 'Public session can read future patch notes';
  END IF;
  PERFORM set_config('role', 'none', true);
END $$;