import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { sanitizeText, slugify, vehicleInputSchema } from "@/lib/validation";

export async function GET() {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await owner.supabase
    .from("vehicles")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load vehicles." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { vehicles: data || [] },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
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

  const parsed = vehicleInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid vehicle data." },
      { status: 400 }
    );
  }

  const v = parsed.data;
  const uniqueSlug = `${slugify(`${v.year}-${v.title}`)}-${Date.now().toString(36).slice(-4)}`;

  const payload = {
    slug: uniqueSlug,
    title: sanitizeText(v.title, 140),
    make: sanitizeText(v.make, 60),
    model: sanitizeText(v.model, 80),
    body_style: v.body_style,
    year: v.year,
    price: v.price,
    down_payment: v.down_payment,
    monthly_payment: v.monthly_payment,
    loan_term_months: v.loan_term_months,
    mileage: v.mileage,
    transmission: sanitizeText(v.transmission, 80),
    engine: sanitizeText(v.engine, 100),
    drivetrain: sanitizeText(v.drivetrain, 40),
    exterior_color: sanitizeText(v.exterior_color, 60),
    interior_color: sanitizeText(v.interior_color, 60),
    vin: sanitizeText(v.vin, 32).toUpperCase(),
    trim_highlights: v.trim_highlights
      .map((item) => sanitizeText(item, 60))
      .filter(Boolean),
    description: sanitizeText(v.description, 2000),
    image_url: v.image_url,
    gallery_urls:
      v.gallery_urls.length > 0 ? v.gallery_urls : [v.image_url],
    is_featured: v.is_featured,
    is_available: v.is_available,
    sort_order: v.sort_order,
  };

  const { data, error } = await owner.supabase
    .from("vehicles")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to add vehicle." },
      { status: 500 }
    );
  }

  revalidatePath("/");
  return NextResponse.json({ vehicle: data }, { status: 201 });
}
