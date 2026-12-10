-- ==============================================================================
-- CARLOS AUTO DEALERSHIP — Supabase Postgres Schema, RLS & Storage Policies
-- Run this entire script ONCE in your Supabase SQL Editor.
--
-- IMPORTANT BEFORE RUNNING:
-- 1. In Supabase Dashboard -> Authentication -> Providers -> Email:
--    DISABLE "Allow new users to sign up" (public sign-up must be OFF).
-- 2. In Supabase Dashboard -> Authentication -> Users -> Add user:
--    Create your SINGLE owner account (email + strong password) and check
--    "Auto Confirm User".
-- 3. Copy that owner user's UUID and replace REPLACE_WITH_OWNER_USER_UUID below.
-- ==============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. Private schema holding the single authorized owner UUID
--    (Not exposed to PostgREST / public API)
-- ------------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
REVOKE ALL ON SCHEMA private FROM authenticated;

CREATE TABLE IF NOT EXISTS private.dealership_owner (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  owner_user_id UUID NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- REPLACE the UUID below with your owner account's UUID from Authentication -> Users
INSERT INTO private.dealership_owner (id, owner_user_id)
VALUES (1, '6387ddae-7827-40ae-b835-11798aa036c7'::uuid)
ON CONFLICT (id) DO UPDATE
  SET owner_user_id = EXCLUDED.owner_user_id,
      updated_at = NOW();

-- Strict owner-check helper used by every RLS policy.
-- Checks that the currently authenticated user is the SPECIFIC owner UUID,
-- NOT merely "any authenticated user".
CREATE OR REPLACE FUNCTION public.is_dealership_owner()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM private.dealership_owner o
      WHERE o.id = 1
        AND o.owner_user_id = auth.uid()
        AND o.owner_user_id <> '00000000-0000-0000-0000-000000000000'::uuid
    );
$$;

REVOKE ALL ON FUNCTION public.is_dealership_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_dealership_owner() TO anon, authenticated;

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. Vehicles table
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 140),
  make TEXT NOT NULL CHECK (char_length(make) BETWEEN 2 AND 60),
  model TEXT NOT NULL CHECK (char_length(model) BETWEEN 1 AND 80),
  body_style TEXT NOT NULL CHECK (body_style IN ('Sedan', 'SUV', 'Truck', 'Coupe', 'Hatchback', 'Van', 'Other')),
  year INTEGER NOT NULL CHECK (year BETWEEN 1990 AND 2030),
  price INTEGER NOT NULL CHECK (price >= 0 AND price <= 500000),
  down_payment INTEGER NOT NULL CHECK (down_payment >= 0 AND down_payment <= 100000),
  monthly_payment INTEGER NULL CHECK (monthly_payment IS NULL OR (monthly_payment >= 0 AND monthly_payment <= 25000)),
  loan_term_months INTEGER NULL CHECK (loan_term_months IS NULL OR (loan_term_months BETWEEN 6 AND 96)),
  mileage INTEGER NOT NULL DEFAULT 0 CHECK (mileage >= 0 AND mileage <= 999999),
  transmission TEXT NOT NULL DEFAULT 'Automatic',
  engine TEXT NOT NULL DEFAULT '2.5L 4-Cylinder',
  drivetrain TEXT NOT NULL DEFAULT 'FWD',
  exterior_color TEXT NOT NULL DEFAULT 'Metallic Charcoal',
  interior_color TEXT NOT NULL DEFAULT 'Black Leather',
  vin TEXT NOT NULL DEFAULT '',
  trim_highlights TEXT[] NOT NULL DEFAULT '{}',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_available_featured
  ON public.vehicles (is_available, is_featured, sort_order, created_at DESC);

DROP TRIGGER IF EXISTS trg_vehicles_updated_at ON public.vehicles;
CREATE TRIGGER trg_vehicles_updated_at
  BEFORE UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view available vehicles" ON public.vehicles;
CREATE POLICY "Public can view available vehicles"
  ON public.vehicles
  FOR SELECT
  TO anon, authenticated
  USING (is_available = TRUE OR public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can insert vehicles" ON public.vehicles;
CREATE POLICY "Owner can insert vehicles"
  ON public.vehicles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can update vehicles" ON public.vehicles;
CREATE POLICY "Owner can update vehicles"
  ON public.vehicles
  FOR UPDATE
  TO authenticated
  USING (public.is_dealership_owner())
  WITH CHECK (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can delete vehicles" ON public.vehicles;
CREATE POLICY "Owner can delete vehicles"
  ON public.vehicles
  FOR DELETE
  TO authenticated
  USING (public.is_dealership_owner());

-- ------------------------------------------------------------------------------
-- 3. Customer Leads / Pre-Approval Inquiries table
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
  phone TEXT NOT NULL CHECK (char_length(phone) BETWEEN 7 AND 30),
  email TEXT NOT NULL CHECK (char_length(email) BETWEEN 5 AND 160),
  vehicle_id UUID NULL REFERENCES public.vehicles(id) ON DELETE SET NULL,
  vehicle_title TEXT NULL CHECK (vehicle_title IS NULL OR char_length(vehicle_title) <= 160),
  message TEXT NOT NULL DEFAULT '' CHECK (char_length(message) <= 1500),
  lead_type TEXT NOT NULL DEFAULT 'pre_approval' CHECK (lead_type IN ('pre_approval', 'contact', 'inquiry')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'approved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads (created_at DESC);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads FORCE ROW LEVEL SECURITY;

-- Public visitors can ONLY insert new leads (cannot read, update, or delete any leads)
DROP POLICY IF EXISTS "Public can submit leads" ON public.leads;
CREATE POLICY "Public can submit leads"
  ON public.leads
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND char_length(full_name) >= 2
    AND char_length(phone) >= 7
    AND char_length(email) >= 5
  );

DROP POLICY IF EXISTS "Owner can view leads" ON public.leads;
CREATE POLICY "Owner can view leads"
  ON public.leads
  FOR SELECT
  TO authenticated
  USING (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can update leads" ON public.leads;
CREATE POLICY "Owner can update leads"
  ON public.leads
  FOR UPDATE
  TO authenticated
  USING (public.is_dealership_owner())
  WITH CHECK (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can delete leads" ON public.leads;
CREATE POLICY "Owner can delete leads"
  ON public.leads
  FOR DELETE
  TO authenticated
  USING (public.is_dealership_owner());

-- ------------------------------------------------------------------------------
-- 4. Site Settings table (singleton row id = 1)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  dealership_name TEXT NOT NULL DEFAULT 'CARLOS AUTO DEALERSHIP',
  dealership_tagline TEXT NOT NULL DEFAULT 'AFFORDABLE QUALITY CARS • NATIONWIDE',
  phone_display TEXT NOT NULL DEFAULT '+1 (227) 209-2682',
  whatsapp_digits TEXT NOT NULL DEFAULT '12272092682',
  contact_email TEXT NOT NULL DEFAULT 'carlosautosaledealership@gmail.com',
  hero_badge TEXT NOT NULL DEFAULT 'ESTABLISHED DEALERSHIP • FINANCING AVAILABLE',
  hero_headline TEXT NOT NULL DEFAULT 'PREMIUM QUALITY CARS.',
  hero_subheadline TEXT NOT NULL DEFAULT 'AFFORDABLE DOWN PAYMENTS.',
  hero_subtext TEXT NOT NULL DEFAULT 'GET YOUR RELIABLE CAR OR TRUCK • EASY FINANCING FOR EVERYONE',
  hero_image_url TEXT NOT NULL DEFAULT '/images/hero-showroom.jpg',
  logo_url TEXT NULL,
  about_title TEXT NOT NULL DEFAULT 'About Carlos Auto Dealership',
  about_body TEXT NOT NULL DEFAULT 'At Carlos Auto Dealership, we believe everyone deserves a dependable, fully inspected vehicle without bank roadblocks or hidden fees. Whether you are shopping for a sleek daily sedan, a family SUV, or a hard-working truck, we specialize in quality used and repossessed vehicles with affordable down payments starting at $500 and seamless nationwide delivery.',
  testimonials JSONB NOT NULL DEFAULT '[]'::jsonb,
  footer_text TEXT NOT NULL DEFAULT '© Carlos Auto Dealership · Financing Available · Send a DM for Info · WhatsApp: +1 (227) 209-2682 · Nationwide Delivery',
  legal_disclaimer TEXT NOT NULL DEFAULT 'Estimated monthly payments are for illustrative purposes only and do not constitute an official financing offer; final terms depend on down payment and verification.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe migration for existing databases missing contact_email
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS contact_email TEXT NOT NULL DEFAULT 'carlosautosaledealership@gmail.com';

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Owner can insert site settings" ON public.site_settings;
CREATE POLICY "Owner can insert site settings"
  ON public.site_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_dealership_owner());

DROP POLICY IF EXISTS "Owner can update site settings" ON public.site_settings;
CREATE POLICY "Owner can update site settings"
  ON public.site_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_dealership_owner())
  WITH CHECK (public.is_dealership_owner());

-- ------------------------------------------------------------------------------
-- 5. Supabase Storage Bucket & Policies (dealership-media)
--    Public can view images; ONLY the authenticated owner can upload or delete.
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'dealership-media',
  'dealership-media',
  TRUE,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = TRUE,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Public can view dealership media" ON storage.objects;
CREATE POLICY "Public can view dealership media"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'dealership-media');

DROP POLICY IF EXISTS "Owner can upload dealership media" ON storage.objects;
CREATE POLICY "Owner can upload dealership media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'dealership-media'
    AND public.is_dealership_owner()
  );

DROP POLICY IF EXISTS "Owner can update dealership media" ON storage.objects;
CREATE POLICY "Owner can update dealership media"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'dealership-media'
    AND public.is_dealership_owner()
  )
  WITH CHECK (
    bucket_id = 'dealership-media'
    AND public.is_dealership_owner()
  );

DROP POLICY IF EXISTS "Owner can delete dealership media" ON storage.objects;
CREATE POLICY "Owner can delete dealership media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'dealership-media'
    AND public.is_dealership_owner()
  );
