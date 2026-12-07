-- ============================================================
-- Extrato de Arlys: cada ganho (+) e gasto (−) do perfil, para a Carteira.
-- O app grava as próprias movimentações; ajustes do Admin são gravados
-- pelo servidor (service role). Idempotente.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.arlys_ledger (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id text NOT NULL REFERENCES public.app_profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL,
  reason text NOT NULL DEFAULT '',
  balance integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS arlys_ledger_profile_created_idx
  ON public.arlys_ledger (profile_id, created_at DESC);

GRANT SELECT, INSERT ON public.arlys_ledger TO authenticated;
GRANT ALL ON public.arlys_ledger TO service_role;

ALTER TABLE public.arlys_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "arlys_ledger owner read" ON public.arlys_ledger;
CREATE POLICY "arlys_ledger owner read" ON public.arlys_ledger
  FOR SELECT TO authenticated
  USING (profile_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "arlys_ledger owner insert" ON public.arlys_ledger;
CREATE POLICY "arlys_ledger owner insert" ON public.arlys_ledger
  FOR INSERT TO authenticated
  WITH CHECK (profile_id = public.current_profile_id());
