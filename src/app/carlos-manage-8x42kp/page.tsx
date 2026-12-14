import React from "react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { getVerifiedOwner } from "@/lib/auth";
import { DEFAULT_SITE_SETTINGS } from "@/lib/defaults";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import type { Lead, SiteSettings, Vehicle } from "@/types/dealership";

export const dynamic = "force-dynamic";

export default async function PrivateOwnerConsolePage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const supabaseReady = isSupabaseConfigured();
  const owner = await getVerifiedOwner();

  // Strictly gate dashboard rendering & data fetching on server-side owner verification.
  if (!owner) {
    return (
      <AdminLoginForm
        supabaseReady={supabaseReady}
        timedOut={params.reason === "timeout"}
      />
    );
  }

  const initialTab =
    params.tab === "leads" || params.tab === "site" ? params.tab : "inventory";

  const [vehiclesRes, leadsRes, settingsRes] = await Promise.all([
    owner.supabase
      .from("vehicles")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    owner.supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false }),
    owner.supabase
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const initialVehicles = (vehiclesRes.data || []) as Vehicle[];
  const initialLeads = (leadsRes.data || []) as Lead[];
  const initialSettings: SiteSettings = settingsRes.data
    ? {
        ...DEFAULT_SITE_SETTINGS,
        ...(settingsRes.data as Partial<SiteSettings>),
        testimonials:
          Array.isArray(settingsRes.data.testimonials) &&
          settingsRes.data.testimonials.length > 0
            ? settingsRes.data.testimonials
            : DEFAULT_SITE_SETTINGS.testimonials,
      }
    : DEFAULT_SITE_SETTINGS;

  return (
    <AdminDashboard
      ownerEmail={owner.user.email || "Owner"}
      initialVehicles={initialVehicles}
      initialLeads={initialLeads}
      initialSettings={initialSettings}
      initialTab={initialTab}
    />
  );
}
