-- ==============================================================================
-- CARLOS AUTO DEALERSHIP — Sales & Profit Finance Module (Phase 1)
-- Run this script in your Supabase SQL Editor AFTER supabase/schema.sql.
--
-- Security guarantees:
-- - Reuses public.is_dealership_owner() from supabase/schema.sql.
-- - ZERO access for anon or non-owner authenticated users.
-- - Explicit GRANT SELECT, INSERT, UPDATE only (NO DELETE granted; use void).
-- - Atomic create_sale_with_schedule() runs as SECURITY INVOKER so RLS is
--   always enforced as the authenticated owner.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Extend public.vehicles with sale_status ('available' | 'sold')
-- ------------------------------------------------------------------------------
ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS sale_status TEXT NOT NULL DEFAULT 'available'
    CHECK (sale_status IN ('available', 'sold'));

-- ------------------------------------------------------------------------------
-- 2. Table: public.sales
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  vehicle_title TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL CHECK (char_length(btrim(customer_name)) BETWEEN 2 AND 120),
  customer_phone TEXT NOT NULL CHECK (char_length(btrim(customer_phone)) BETWEEN 7 AND 30),
  cost_price NUMERIC(12, 2) NULL CHECK (cost_price IS NULL OR cost_price >= 0),
  contract_price NUMERIC(12, 2) NOT NULL CHECK (contract_price > 0 AND contract_price <= 1000000),
  interest_amount NUMERIC(12, 2) NOT NULL CHECK (interest_amount >= 0 AND interest_amount <= contract_price),
  interest_margin_percent NUMERIC(8, 4) NOT NULL CHECK (interest_margin_percent >= 0 AND interest_margin_percent <= 100),
  markup_percent NUMERIC(10, 4) NULL CHECK (markup_percent IS NULL OR markup_percent >= 0),
  interest_mode TEXT NOT NULL DEFAULT 'included' CHECK (interest_mode IN ('included', 'on_top')),
  down_payment NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (down_payment >= 0 AND down_payment <= contract_price),
  installments_count INTEGER NOT NULL CHECK (installments_count BETWEEN 1 AND 120),
  installment_amount NUMERIC(12, 2) NOT NULL CHECK (installment_amount >= 0),
  first_due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'repossessed')),
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_vehicle_id ON public.sales (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_sales_status_created_at ON public.sales (status, created_at DESC);

-- Prevent two simultaneous active sales for the same vehicle
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_one_active_per_vehicle
  ON public.sales (vehicle_id)
  WHERE status = 'active';

DROP TRIGGER IF EXISTS trg_sales_updated_at ON public.sales;
CREATE TRIGGER trg_sales_updated_at
  BEFORE UPDATE ON public.sales
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. Table: public.payments
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('down', 'installment')),
  sequence INTEGER NOT NULL CHECK (sequence >= 0),
  due_date DATE NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  interest_portion NUMERIC(12, 2) NOT NULL CHECK (interest_portion >= 0 AND interest_portion <= amount),
  principal_portion NUMERIC(12, 2) NOT NULL CHECK (principal_portion >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'void')),
  paid_at DATE NULL,
  amount_received NUMERIC(12, 2) NULL CHECK (amount_received IS NULL OR amount_received >= 0),
  void_reason TEXT NULL,
  marked_by TEXT NULL,
  marked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_payments_sequence_type CHECK (
    (type = 'down' AND sequence = 0)
    OR (type = 'installment' AND sequence >= 1)
  ),
  CONSTRAINT chk_payments_void_reason CHECK (
    status <> 'void' OR (void_reason IS NOT NULL AND char_length(btrim(void_reason)) >= 3)
  ),
  CONSTRAINT chk_payments_paid_fields CHECK (
    status <> 'paid' OR (paid_at IS NOT NULL AND amount_received IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_sale_sequence ON public.payments (sale_id, sequence);
CREATE INDEX IF NOT EXISTS idx_payments_due_status ON public.payments (status, due_date);
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON public.payments (paid_at) WHERE status = 'paid';

DROP TRIGGER IF EXISTS trg_payments_updated_at ON public.payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. Strict GRANTs & Row Level Security (Owner-Only, NO anon, NO DELETE)
-- ------------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_dealership_owner() TO authenticated;

-- Sales permissions: owner SELECT / INSERT / UPDATE only (no anon, no DELETE)
REVOKE ALL ON TABLE public.sales FROM PUBLIC;
REVOKE ALL ON TABLE public.sales FROM anon;
REVOKE ALL ON TABLE public.sales FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sales TO authenticated;

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner can view sales" ON public.sales;
CREATE POLICY "Owner can view sales"
  ON public.sales
  FOR SELECT
  TO authenticated
  USING (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can insert sales" ON public.sales;
CREATE POLICY "Owner can insert sales"
  ON public.sales
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can update sales" ON public.sales;
CREATE POLICY "Owner can update sales"
  ON public.sales
  FOR UPDATE
  TO authenticated
  USING (public.is_dealership_owner())
  WITH CHECK (public.is_dealership_owner());

-- Payments permissions: owner SELECT / INSERT / UPDATE only (no anon, no DELETE)
REVOKE ALL ON TABLE public.payments FROM PUBLIC;
REVOKE ALL ON TABLE public.payments FROM anon;
REVOKE ALL ON TABLE public.payments FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.payments TO authenticated;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner can view payments" ON public.payments;
CREATE POLICY "Owner can view payments"
  ON public.payments
  FOR SELECT
  TO authenticated
  USING (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can insert payments" ON public.payments;
CREATE POLICY "Owner can insert payments"
  ON public.payments
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can update payments" ON public.payments;
CREATE POLICY "Owner can update payments"
  ON public.payments
  FOR UPDATE
  TO authenticated
  USING (public.is_dealership_owner())
  WITH CHECK (public.is_dealership_owner());

-- ------------------------------------------------------------------------------
-- 5. Atomic Owner-Only RPC to create sale + schedule + mark vehicle Sold
--    SECURITY INVOKER ensures all RLS policies run as the caller.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_sale_with_schedule(
  p_vehicle_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_cost_price NUMERIC,
  p_contract_price NUMERIC,
  p_interest_amount NUMERIC,
  p_interest_margin_percent NUMERIC,
  p_markup_percent NUMERIC,
  p_interest_mode TEXT,
  p_down_payment NUMERIC,
  p_installments_count INTEGER,
  p_installment_amount NUMERIC,
  p_first_due_date DATE,
  p_notes TEXT,
  p_payments JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sale_id UUID;
  v_vehicle_title TEXT;
  v_vehicle_status TEXT;
  v_item JSONB;
BEGIN
  IF NOT public.is_dealership_owner() THEN
    RAISE EXCEPTION 'Forbidden: owner authentication required';
  END IF;

  SELECT title, sale_status
    INTO v_vehicle_title, v_vehicle_status
    FROM public.vehicles
   WHERE id = p_vehicle_id
   FOR UPDATE;

  IF v_vehicle_title IS NULL THEN
    RAISE EXCEPTION 'Vehicle not found';
  END IF;

  IF v_vehicle_status = 'sold' THEN
    RAISE EXCEPTION 'Vehicle is already marked as sold';
  END IF;

  IF p_payments IS NULL OR jsonb_typeof(p_payments) <> 'array' OR jsonb_array_length(p_payments) = 0 THEN
    RAISE EXCEPTION 'Payment schedule cannot be empty';
  END IF;

  INSERT INTO public.sales (
    vehicle_id,
    vehicle_title,
    customer_name,
    customer_phone,
    cost_price,
    contract_price,
    interest_amount,
    interest_margin_percent,
    markup_percent,
    interest_mode,
    down_payment,
    installments_count,
    installment_amount,
    first_due_date,
    status,
    notes
  )
  VALUES (
    p_vehicle_id,
    v_vehicle_title,
    btrim(p_customer_name),
    btrim(p_customer_phone),
    p_cost_price,
    p_contract_price,
    p_interest_amount,
    p_interest_margin_percent,
    p_markup_percent,
    p_interest_mode,
    p_down_payment,
    p_installments_count,
    p_installment_amount,
    p_first_due_date,
    'active',
    COALESCE(p_notes, '')
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_payments)
  LOOP
    INSERT INTO public.payments (
      sale_id,
      type,
      sequence,
      due_date,
      amount,
      interest_portion,
      principal_portion,
      status
    )
    VALUES (
      v_sale_id,
      v_item->>'type',
      (v_item->>'sequence')::INTEGER,
      (v_item->>'due_date')::DATE,
      (v_item->>'amount')::NUMERIC(12, 2),
      (v_item->>'interest_portion')::NUMERIC(12, 2),
      (v_item->>'principal_portion')::NUMERIC(12, 2),
      'pending'
    );
  END LOOP;

  UPDATE public.vehicles
     SET sale_status = 'sold',
         is_available = FALSE
   WHERE id = p_vehicle_id;

  RETURN v_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_sale_with_schedule(
  UUID, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, TEXT, NUMERIC, INTEGER, NUMERIC, DATE, TEXT, JSONB
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_sale_with_schedule(
  UUID, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, TEXT, NUMERIC, INTEGER, NUMERIC, DATE, TEXT, JSONB
) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_sale_with_schedule(
  UUID, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, TEXT, NUMERIC, INTEGER, NUMERIC, DATE, TEXT, JSONB
) TO authenticated;
