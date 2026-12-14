-- ==============================================================================
-- CARLOS AUTO DEALERSHIP — Finance Module Update (Payment Toggles, Undo & Audit Trail)
-- Safe to run multiple times (idempotent). Does NOT drop or delete any data.
-- Run this in your Supabase SQL Editor AFTER supabase-finance.sql.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Preserve original scheduled interest/principal snapshots for exact Undo
-- ------------------------------------------------------------------------------
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS original_interest_portion NUMERIC(12, 2) NULL,
  ADD COLUMN IF NOT EXISTS original_principal_portion NUMERIC(12, 2) NULL;

-- Backfill existing rows once without altering current snapshots
UPDATE public.payments
   SET original_interest_portion = COALESCE(original_interest_portion, interest_portion),
       original_principal_portion = COALESCE(original_principal_portion, principal_portion)
 WHERE original_interest_portion IS NULL
    OR original_principal_portion IS NULL;

-- Auto-snapshot original scheduled interest/principal on every future payment insert
CREATE OR REPLACE FUNCTION public.preserve_payment_original_snapshot()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.original_interest_portion IS NULL THEN
    NEW.original_interest_portion := NEW.interest_portion;
  END IF;
  IF NEW.original_principal_portion IS NULL THEN
    NEW.original_principal_portion := NEW.principal_portion;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_preserve_original ON public.payments;
CREATE TRIGGER trg_payments_preserve_original
  BEFORE INSERT ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.preserve_payment_original_snapshot();

-- Ensure payments.interest_portion constraint supports paid payments where
-- amount_received differs from scheduled amount (interest snapshot <= GREATEST(amount, amount_received))
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_interest_portion_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_interest_portion_check
  CHECK (
    interest_portion >= 0
    AND interest_portion <= GREATEST(amount, COALESCE(amount_received, amount))
  );

-- ------------------------------------------------------------------------------
-- 2. Immutable Audit Trail table: public.payment_audit_logs
--    Records who, when, what, and why for every Mark Paid, Undo, Void, or Repossess.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  payment_id UUID NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK (action IN ('marked_paid', 'undone', 'voided', 'repossessed')),
  reason TEXT NULL,
  status_before TEXT NULL,
  status_after TEXT NULL,
  amount_before NUMERIC(12, 2) NULL,
  amount_after NUMERIC(12, 2) NULL,
  interest_before NUMERIC(12, 2) NULL,
  interest_after NUMERIC(12, 2) NULL,
  performed_by TEXT NOT NULL,
  performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_audit_sale_id
  ON public.payment_audit_logs (sale_id, performed_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_audit_payment_id
  ON public.payment_audit_logs (payment_id, performed_at DESC);

-- ------------------------------------------------------------------------------
-- 3. Strict GRANTs & Row Level Security (Owner-Only, NO anon, NO UPDATE/DELETE on audit)
-- ------------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_dealership_owner() TO authenticated;

REVOKE ALL ON TABLE public.payment_audit_logs FROM PUBLIC;
REVOKE ALL ON TABLE public.payment_audit_logs FROM anon;
REVOKE ALL ON TABLE public.payment_audit_logs FROM authenticated;
GRANT SELECT, INSERT ON TABLE public.payment_audit_logs TO authenticated;

ALTER TABLE public.payment_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_audit_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner can view payment audit logs" ON public.payment_audit_logs;
CREATE POLICY "Owner can view payment audit logs"
  ON public.payment_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can insert payment audit logs" ON public.payment_audit_logs;
CREATE POLICY "Owner can insert payment audit logs"
  ON public.payment_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_dealership_owner());

-- Re-verify grants on sales & payments (no anon, no DELETE)
REVOKE ALL ON TABLE public.sales FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sales TO authenticated;

REVOKE ALL ON TABLE public.payments FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.payments TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Refresh PostgREST schema cache
-- ------------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';
