import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { DEFAULT_SITE_SETTINGS } from "@/lib/defaults";
import { sanitizeText, siteSettingsSchema } from "@/lib/validation";

export async function GET() {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await owner.supabase
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to load settings." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { settings: data ? { ...DEFAULT_SITE_SETTINGS, ...data } : DEFAULT_SITE_SETTINGS },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: Request) {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = siteSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid site settings." },
      { status: 400 }
    );
  }

  const s = parsed.data;
  const payload = {
    id: 1,
    dealership_name: sanitizeText(s.dealership_name, 120),
    dealership_tagline: sanitizeText(s.dealership_tagline, 160),
    phone_display: sanitizeText(s.phone_display, 40),
    whatsapp_digits: s.whatsapp_digits,
    contact_email: sanitizeText(s.contact_email, 160).toLowerCase(),
    hero_badge: sanitizeText(s.hero_badge, 140),
    hero_headline: sanitizeText(s.hero_headline, 140),
    hero_subheadline: sanitizeText(s.hero_subheadline, 140),
    hero_subtext: sanitizeText(s.hero_subtext, 220),
    hero_image_url: s.hero_image_url,
    logo_url: s.logo_url,
    about_title: sanitizeText(s.about_title, 140),
    about_body: sanitizeText(s.about_body, 2000),
    testimonials: s.testimonials.map((t, index) => ({
      id: sanitizeText(t.id || `t-${index + 1}`, 40),
      name: sanitizeText(t.name, 80),
      location: sanitizeText(t.location, 80),
      vehicle: sanitizeText(t.vehicle, 100),
      rating: t.rating,
      quote: sanitizeText(t.quote, 500),
    })),
    footer_text: sanitizeText(s.footer_text, 300),
    legal_disclaimer: sanitizeText(s.legal_disclaimer, 500),
  };

  const { data, error } = await owner.supabase
    .from("site_settings")
    .upsert(payload, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to save site settings." },
      { status: 500 }
    );
  }

  revalidatePath("/");
  return NextResponse.json({ settings: data });
}
