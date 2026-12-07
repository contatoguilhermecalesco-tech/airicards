-- ============================================================
-- Presentes da loja: um perfil compra um item e envia para outro.
-- Quem envia paga e registra; quem recebe resgata (o app de quem recebe
-- marca como "accepted" e coloca o item na própria carteira).
-- Idempotente.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.shop_gifts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  from_profile text NOT NULL REFERENCES public.app_profiles(id) ON DELETE CASCADE,
  to_profile text NOT NULL REFERENCES public.app_profiles(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  item_name text NOT NULL,
  item_kind text NOT NULL DEFAULT 'cosmetic',
  price integer NOT NULL DEFAULT 0,
  note text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CONSTRAINT shop_gifts_not_self CHECK (from_profile <> to_profile),
  CONSTRAINT shop_gifts_status_chk CHECK (status IN ('pending', 'accepted'))
);

CREATE INDEX IF NOT EXISTS shop_gifts_to_status_idx
  ON public.shop_gifts (to_profile, status, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.shop_gifts TO authenticated;
GRANT ALL ON public.shop_gifts TO service_role;

ALTER TABLE public.shop_gifts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "shop_gifts participants read" ON public.shop_gifts;
CREATE POLICY "shop_gifts participants read" ON public.shop_gifts
  FOR SELECT TO authenticated
  USING (from_profile = public.current_profile_id() OR to_profile = public.current_profile_id());

DROP POLICY IF EXISTS "shop_gifts sender insert" ON public.shop_gifts;
CREATE POLICY "shop_gifts sender insert" ON public.shop_gifts
  FOR INSERT TO authenticated
  WITH CHECK (
    from_profile = public.current_profile_id()
    AND to_profile <> public.current_profile_id()
    AND status = 'pending'
  );

DROP POLICY IF EXISTS "shop_gifts recipient update" ON public.shop_gifts;
CREATE POLICY "shop_gifts recipient update" ON public.shop_gifts
  FOR UPDATE TO authenticated
  USING (to_profile = public.current_profile_id())
  WITH CHECK (to_profile = public.current_profile_id());

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'shop_gifts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_gifts;
  END IF;
END $$;
