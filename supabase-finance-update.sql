-- ==============================================================================
-- CARLOS AUTO DEALERSHIP — Finance Module Update
-- Includes: Payment Toggles, Undo & Audit Trail, Soft Delete, Trash & Reset.
-- Safe to run multiple times (idempotent). Does NOT drop or delete any data.
-- Run this in your Supabase SQL Editor AFTER supabase-finance.sql.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Preserve original scheduled interest/principal snapshots for exact Undo
--    and add Soft Delete columns to sales & payments
-- ------------------------------------------------------------------------------
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by TEXT NULL,
  ADD COLUMN IF NOT EXISTS delete_reason TEXT NULL;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS original_interest_portion NUMERIC(12, 2) NULL,
  ADD COLUMN IF NOT EXISTS original_principal_portion NUMERIC(12, 2) NULL,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by TEXT NULL,
  ADD COLUMN IF NOT EXISTS delete_reason TEXT NULL;

-- Backfill original scheduled snapshots once without altering current snapshots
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

-- Allow paid payments where amount_received exceeds scheduled amount
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_interest_portion_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_interest_portion_check
  CHECK (
    interest_portion >= 0
    AND interest_portion <= GREATEST(amount, COALESCE(amount_received, amount))
  );

-- Allow a vehicle whose active sale was soft-deleted into Trash to be sold again
DROP INDEX IF EXISTS public.idx_sales_one_active_per_vehicle;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_one_active_per_vehicle
  ON public.sales (vehicle_id)
  WHERE status = 'active' AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sales_deleted_at ON public.sales (deleted_at);
CREATE INDEX IF NOT EXISTS idx_payments_deleted_at ON public.payments (deleted_at);

-- ------------------------------------------------------------------------------
-- 2. Immutable Audit Trail table: public.payment_audit_logs
--    Tracks every mark_paid, undo, void, repossess, delete, restore, purge & reset.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NULL REFERENCES public.sales(id) ON DELETE SET NULL,
  payment_id UUID NULL REFERENCES public.payments(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  reason TEXT NULL,
  records_affected INTEGER NOT NULL DEFAULT 1,
  metadata JSONB NULL,
  status_before TEXT NULL,
  status_after TEXT NULL,
  amount_before NUMERIC(12, 2) NULL,
  amount_after NUMERIC(12, 2) NULL,
  interest_before NUMERIC(12, 2) NULL,
  interest_after NUMERIC(12, 2) NULL,
  performed_by TEXT NOT NULL,
  performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safely upgrade existing payment_audit_logs tables from earlier versions
ALTER TABLE public.payment_audit_logs
  ALTER COLUMN sale_id DROP NOT NULL;

ALTER TABLE public.payment_audit_logs
  ADD COLUMN IF NOT EXISTS records_affected INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS metadata JSONB NULL;

-- Ensure FKs use ON DELETE SET NULL so audit logs survive permanent Trash purge
ALTER TABLE public.payment_audit_logs
  DROP CONSTRAINT IF EXISTS payment_audit_logs_sale_id_fkey;
ALTER TABLE public.payment_audit_logs
  ADD CONSTRAINT payment_audit_logs_sale_id_fkey
  FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE SET NULL;

ALTER TABLE public.payment_audit_logs
  DROP CONSTRAINT IF EXISTS payment_audit_logs_payment_id_fkey;
ALTER TABLE public.payment_audit_logs
  ADD CONSTRAINT payment_audit_logs_payment_id_fkey
  FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE SET NULL;

-- Expand allowed audit actions
ALTER TABLE public.payment_audit_logs
  DROP CONSTRAINT IF EXISTS payment_audit_logs_action_check;
ALTER TABLE public.payment_audit_logs
  ADD CONSTRAINT payment_audit_logs_action_check
  CHECK (
    action IN (
      'marked_paid',
      'undone',
      'voided',
      'repossessed',
      'sale_deleted',
      'sale_restored',
      'sale_purged',
      'payment_deleted',
      'payment_restored',
      'payment_purged',
      'finance_reset',
      'finance_restored_all',
      'finance_purged_all'
    )
  );

CREATE INDEX IF NOT EXISTS idx_payment_audit_sale_id
  ON public.payment_audit_logs (sale_id, performed_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_audit_payment_id
  ON public.payment_audit_logs (payment_id, performed_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_audit_performed_at
  ON public.payment_audit_logs (performed_at DESC);

-- ------------------------------------------------------------------------------
-- 3. Strict GRANTs & Row Level Security (Owner-Only, NO anon)
--    Hard DELETE on sales/payments is ONLY allowed by RLS when deleted_at IS NOT NULL
--    (i.e. already soft-deleted inside the Trash). Audit logs remain append-only.
-- ------------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_dealership_owner() TO authenticated;

-- Audit logs: SELECT & INSERT only (immutable; no UPDATE, no DELETE, no anon)
REVOKE ALL ON TABLE public.payment_audit_logs FROM PUBLIC, anon, authenticated;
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

-- Sales & Payments: owner SELECT, INSERT, UPDATE + Trash-only permanent DELETE
REVOKE ALL ON TABLE public.sales FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sales TO authenticated;

DROP POLICY IF EXISTS "Owner can permanently delete trashed sales" ON public.sales;
CREATE POLICY "Owner can permanently delete trashed sales"
  ON public.sales
  FOR DELETE
  TO authenticated
  USING (public.is_dealership_owner() AND deleted_at IS NOT NULL);

REVOKE ALL ON TABLE public.payments FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.payments TO authenticated;

DROP POLICY IF EXISTS "Owner can permanently delete trashed payments" ON public.payments;
CREATE POLICY "Owner can permanently delete trashed payments"
  ON public.payments
  FOR DELETE
  TO authenticated
  USING (public.is_dealership_owner() AND deleted_at IS NOT NULL);

-- ------------------------------------------------------------------------------
-- 4. Refresh PostgREST schema cache
-- ------------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';
