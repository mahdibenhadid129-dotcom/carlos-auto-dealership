import {
  DEFAULT_SITE_SETTINGS,
  FALLBACK_VEHICLES,
} from "@/lib/defaults";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import type { SiteSettings, Testimonial, Vehicle } from "@/types/dealership";

function normalizeTestimonials(raw: unknown): Testimonial[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_SITE_SETTINGS.testimonials;
  }
  const cleaned: Testimonial[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as Partial<Testimonial> | null;
    if (item && typeof item.name === "string" && typeof item.quote === "string") {
      cleaned.push({
        id: typeof item.id === "string" && item.id ? item.id : `t-${i + 1}`,
        name: item.name,
        location: typeof item.location === "string" ? item.location : "United States",
        vehicle: typeof item.vehicle === "string" ? item.vehicle : "Verified Buyer",
        rating:
          typeof item.rating === "number" && item.rating >= 1 && item.rating <= 5
            ? Math.round(item.rating)
            : 5,
        quote: item.quote,
      });
    }
  }
  return cleaned.length > 0 ? cleaned : DEFAULT_SITE_SETTINGS.testimonials;
}

export async function getPublicDealershipData(): Promise<{
  vehicles: Vehicle[];
  settings: SiteSettings;
  usingFallbackData: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return {
      vehicles: FALLBACK_VEHICLES,
      settings: DEFAULT_SITE_SETTINGS,
      usingFallbackData: true,
    };
  }

  try {
    const supabase = await createSupabaseServerClient();

    const [vehiclesRes, settingsRes] = await Promise.all([
      supabase
        .from("vehicles")
        .select("*")
        .eq("is_available", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

    const vehicles =
      !vehiclesRes.error &&
      Array.isArray(vehiclesRes.data) &&
      vehiclesRes.data.length > 0
        ? (vehiclesRes.data as Vehicle[])
        : FALLBACK_VEHICLES;

    const settings: SiteSettings =
      !settingsRes.error && settingsRes.data
        ? {
            ...DEFAULT_SITE_SETTINGS,
            ...(settingsRes.data as Partial<SiteSettings>),
            testimonials: normalizeTestimonials(
              (settingsRes.data as { testimonials?: unknown }).testimonials
            ),
          }
        : DEFAULT_SITE_SETTINGS;

    const usingFallbackData =
      Boolean(vehiclesRes.error) ||
      !vehiclesRes.data ||
      vehiclesRes.data.length === 0;

    return { vehicles, settings, usingFallbackData };
  } catch {
    return {
      vehicles: FALLBACK_VEHICLES,
      settings: DEFAULT_SITE_SETTINGS,
      usingFallbackData: true,
    };
  }
}
