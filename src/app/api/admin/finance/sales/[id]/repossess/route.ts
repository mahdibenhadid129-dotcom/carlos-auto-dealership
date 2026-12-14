import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { repossessSaleSchema } from "@/lib/finance";
import { sanitizeText } from "@/lib/validation";
import type { Sale } from "@/types/finance";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "Invalid sale ID." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = repossessSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Repossession reason required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const cleanReason = sanitizeText(parsed.data.reason, 500);
  if (cleanReason.length < 3) {
    return NextResponse.json(
      { error: "Please provide a valid repossession reason." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { data: saleRow, error: saleErr } = await owner.supabase
    .from("sales")
    .select("*")
    .eq("id", id)
    .single();

  if (saleErr || !saleRow) {
    return NextResponse.json(
      { error: "Sale record not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const sale = saleRow as Sale;
  if (sale.status === "repossessed") {
    return NextResponse.json(
      { error: "This sale is already marked as repossessed." },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  // 1. Stop future pending installments (void them with reason) while keeping paid rows intact
  const { error: voidErr } = await owner.supabase
    .from("payments")
    .update({
      status: "void",
      void_reason: `Repossessed: ${cleanReason}`,
      marked_by: actor,
      marked_at: nowIso,
    })
    .eq("sale_id", sale.id)
    .eq("status", "pending");

  if (voidErr) {
    return NextResponse.json(
      { error: "Failed to stop remaining pending installments." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // 2. Mark sale as repossessed
  const updatedNotes = sale.notes
    ? `${sale.notes}\n[Repossessed ${nowIso.slice(0, 10)}] ${cleanReason}`
    : `[Repossessed ${nowIso.slice(0, 10)}] ${cleanReason}`;

  const { data: updatedSale, error: saleUpdateErr } = await owner.supabase
    .from("sales")
    .update({
      status: "repossessed",
      notes: updatedNotes.slice(0, 2000),
    })
    .eq("id", sale.id)
    .select("*")
    .single();

  if (saleUpdateErr || !updatedSale) {
    return NextResponse.json(
      { error: "Failed to update sale status." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // 3. Return vehicle to Available on inventory & public website
  await owner.supabase
    .from("vehicles")
    .update({
      sale_status: "available",
      is_available: true,
    })
    .eq("id", sale.vehicle_id);

  // 4. Write audit log entry
  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: sale.id,
      payment_id: null,
      action: "repossessed",
      reason: cleanReason,
      status_before: sale.status,
      status_after: "repossessed",
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  // 5. Return refreshed payments for this sale
  const { data: refreshedPayments } = await owner.supabase
    .from("payments")
    .select("*")
    .eq("sale_id", sale.id)
    .order("sequence", { ascending: true });

  revalidatePath("/");
  revalidatePath("/carlos-manage-8x42kp");
  revalidatePath("/carlos-manage-8x42kp/finance");

  return NextResponse.json(
    {
      sale: {
        ...updatedSale,
        payments: refreshedPayments || [],
      },
      audit_log: auditLog || null,
    },
    { headers: NO_STORE_HEADERS }
  );
}
