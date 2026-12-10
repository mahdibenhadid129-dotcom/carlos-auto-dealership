# Carlos Auto Dealership

A modern, dark-luxury, fully responsive, and production-secured used & repossessed car dealership web application built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase** (Auth, Postgres with strict Row Level Security, and Storage).

## Features

- **Dark Luxury Showroom Design**: Deep navy/slate palette (`#09111E`, `#131C2E`), royal blue action highlights (`#2563EB`), emerald WhatsApp indicators (`#10B981`), subtle glowing blue line accents, and responsive 1-to-4 column inventory cards.
- **Full Single-Page Navigation**: Smooth-scrolling sections for **Inventory**, **Special Deals**, **Financing** (3 steps + no-credit-needed pre-approval form), **Testimonials** (3 owner-editable reviews), **About Carlos**, and **Contact Us**.
- **Search & Filter Bar**: Instant filtering by Price Range, Down Payment, Make / Model, and Body Style.
- **Owner-Controlled Financing Terms**: Read-only financing summary box (Full Price, Down Payment, optional Monthly Payment, and Loan Term) with zero editable customer calculators and mandatory legal disclaimers. Monthly payments only display when entered by the owner.
- **Direct WhatsApp Integration**: Every WhatsApp CTA opens `https://wa.me/12272092682` (or the owner's configured WhatsApp number) with a pre-filled message containing the selected vehicle's name.
- **Private Owner-Only Management Console**: Accessible only at `/carlos-manage-8x42kp` (never linked or exposed in public UI, sitemap, or `robots.txt`, and marked `noindex, nofollow`). Manage vehicles with live card preview, upload images to Supabase Storage (JPG/PNG/WebP, max 5 MB), review leads, and edit hero background, logo, headlines, About text, phone/WhatsApp, and testimonials.
- **Production Security**:
  - Server-side middleware + server component + API route owner verification via Supabase Auth (`getUser()`).
  - Single pre-created owner account only; RLS policies check that specific owner UUID (`public.is_dealership_owner()`), never "any authenticated user".
  - Zero `service_role` key in frontend or application code — uses only the `anon` key with enforced RLS.
  - Sliding inactivity session timeout (`ADMIN_SESSION_TIMEOUT_MINUTES`) and brute-force login rate limiting.
  - Magic-byte file validation on uploads, Zod input validation, XSS sanitization, silent honeypot anti-spam on lead forms, and strict HTTP security headers (CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).

---

## Setup Instructions

### 1. Install Dependencies & Local Run

```bash
npm install
cp .env.example .env.local
npm run dev
```

Even before connecting Supabase, the public storefront renders immediately using the 8 built-in sample vehicles and placeholder showroom media.

### 2. Configure Supabase (Manual Steps)

1. **Create a Supabase Project** at [supabase.com](https://supabase.com).
2. **Disable Public Sign-Up** (Required):
   - Go to **Authentication -> Providers -> Email**.
   - Turn **OFF** **"Allow new users to sign up"** and save.
3. **Create the Single Owner Account**:
   - Go to **Authentication -> Users -> Add user -> Create new user**.
   - Enter the owner's email and a strong password, check **Auto Confirm User**, and click **Create user**.
   - Copy the newly created user's **UUID** (User UID).
4. **Run the Database Schema, RLS Policies & Storage Policies**:
   - Open **SQL Editor -> New query**.
   - Paste the entire contents of `supabase/schema.sql`.
   - Replace `'00000000-0000-0000-0000-000000000000'` in the `INSERT INTO private.dealership_owner` block with your owner user's actual UUID.
   - Click **Run**.
5. **Seed the 8 Sample Vehicles & Site Settings**:
   - Open a new SQL query, paste the contents of `supabase/seed.sql`, and click **Run**.

### 3. Configure Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local` and fill in your real values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
NEXT_PUBLIC_SITE_URL=https://your-domain.com

# Server-side only (NEVER prefix with NEXT_PUBLIC_)
OWNER_USER_ID=YOUR_OWNER_USER_UUID
OWNER_EMAIL=owner@carlosautodealership.com
ADMIN_SESSION_TIMEOUT_MINUTES=30

# Optional: Owner lead email notifications via Resend
RESEND_API_KEY=
OWNER_NOTIFICATION_EMAIL=
EMAIL_FROM="Carlos Auto Dealership <notifications@yourdomain.com>"
```

### 4. Production Deployment Notes

- Set all `.env.local` variables in your hosting provider (Vercel, etc.).
- Deploy over **HTTPS** so `Strict-Transport-Security` and `Secure` HttpOnly cookies are enforced.
- Never add `SUPABASE_SERVICE_ROLE_KEY` to client-exposed variables.
- Access the private owner management panel directly at `/carlos-manage-8x42kp`.
