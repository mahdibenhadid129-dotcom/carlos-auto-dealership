import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { softDeleteSaleSchema } from "@/lib/finance";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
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

  const limit = checkRateLimit(
    "finance-destructive",
    `${owner.user.id}:${getClientIp(request)}`,
    20,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a few minutes and try again." },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      }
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

  const parsed = softDeleteSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid confirmation input." },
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
      { error: "Sale not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const sale = saleRow as Sale;
  if (sale.deleted_at) {
    return NextResponse.json(
      { error: "This sale is already in the Trash." },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  // Must type exact customer name (case-insensitive) OR "DELETE"
  const typed = parsed.data.confirm_text.trim();
  const matchesDeleteWord = typed === "DELETE";
  const matchesCustomer =
    typed.toLowerCase() === sale.customer_name.trim().toLowerCase();

  if (!matchesDeleteWord && !matchesCustomer) {
    return NextResponse.json(
      {
        error: `Please type "${sale.customer_name}" or "DELETE" to confirm.`,
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const cleanReason = sanitizeText(parsed.data.reason, 500);
  if (cleanReason.length < 3) {
    return NextResponse.json(
      { error: "Please enter a valid deletion reason." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  // 1. Soft-delete all non-deleted payments for this sale
  const { data: deletedPayments, error: payErr } = await owner.supabase
    .from("payments")
    .update({
      deleted_at: nowIso,
      deleted_by: actor,
      delete_reason: `Sale deleted: ${cleanReason}`,
    })
    .eq("sale_id", sale.id)
    .is("deleted_at", null)
    .select("id");

  if (payErr) {
    return NextResponse.json(
      {
        error:
          payErr.message?.includes("deleted_at")
            ? "Run supabase-finance-update.sql in Supabase SQL Editor first to enable soft delete and Trash."
            : "Failed to soft-delete sale payments.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // 2. Soft-delete the sale
  const { data: updatedSale, error: updateErr } = await owner.supabase
    .from("sales")
    .update({
      deleted_at: nowIso,
      deleted_by: actor,
      delete_reason: cleanReason,
    })
    .eq("id", sale.id)
    .select("*")
    .single();

  if (updateErr || !updatedSale) {
    return NextResponse.json(
      { error: "Failed to move sale to Trash." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // 3. Optionally return vehicle to Available if requested
  if (parsed.data.return_vehicle_to_available && sale.status !== "repossessed") {
    await owner.supabase
      .from("vehicles")
      .update({
        sale_status: "available",
        is_available: true,
      })
      .eq("id", sale.vehicle_id);
  }

  const affectedCount = 1 + (deletedPayments?.length || 0);

  // 4. Record immutable audit trail
  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: sale.id,
      payment_id: null,
      action: "sale_deleted",
      reason: cleanReason,
      records_affected: affectedCount,
      metadata: {
        vehicle_title: sale.vehicle_title,
        returned_vehicle_to_available: parsed.data.return_vehicle_to_available,
        payments_moved_to_trash: deletedPayments?.length || 0,
      },
      status_before: sale.status,
      status_after: "deleted",
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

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
