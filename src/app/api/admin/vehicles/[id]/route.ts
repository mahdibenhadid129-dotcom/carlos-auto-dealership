import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { sanitizeText, vehicleInputSchema } from "@/lib/validation";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid vehicle ID." }, { status: 400 });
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
  const payload = {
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
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to update vehicle." },
      { status: 500 }
    );
  }

  revalidatePath("/");
  return NextResponse.json({ vehicle: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid vehicle ID." }, { status: 400 });
  }

  const { error } = await owner.supabase.from("vehicles").delete().eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to delete vehicle." },
      { status: 500 }
    );
  }

  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
