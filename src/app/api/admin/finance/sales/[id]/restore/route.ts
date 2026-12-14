import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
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
    25,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many restore requests. Please wait a few minutes." },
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
  if (!sale.deleted_at) {
    return NextResponse.json(
      { error: "This sale is not in the Trash." },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  // Restore sale first (enforces idx_sales_one_active_per_vehicle if vehicle was resold)
  const { data: restoredSale, error: restoreSaleErr } = await owner.supabase
    .from("sales")
    .update({
      deleted_at: null,
      deleted_by: null,
      delete_reason: null,
    })
    .eq("id", sale.id)
    .select("*")
    .single();

  if (restoreSaleErr || !restoredSale) {
    return NextResponse.json(
      {
        error:
          restoreSaleErr?.message?.includes("idx_sales_one_active_per_vehicle")
            ? "Cannot restore: another active sale already exists for this vehicle."
            : "Failed to restore sale.",
      },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  // Restore all payments belonging to this sale that were trashed with it
  const { data: restoredPayments } = await owner.supabase
    .from("payments")
    .update({
      deleted_at: null,
      deleted_by: null,
      delete_reason: null,
    })
    .eq("sale_id", sale.id)
    .not("deleted_at", "is", null)
    .select("id");

  if (sale.status === "active" || sale.status === "completed") {
    await owner.supabase
      .from("vehicles")
      .update({
        sale_status: "sold",
        is_available: false,
      })
      .eq("id", sale.vehicle_id);
  }

  const affectedCount = 1 + (restoredPayments?.length || 0);

  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: sale.id,
      payment_id: null,
      action: "sale_restored",
      reason: "Restored from Trash",
      records_affected: affectedCount,
      metadata: {
        vehicle_title: sale.vehicle_title,
        payments_restored: restoredPayments?.length || 0,
      },
      status_before: "deleted",
      status_after: sale.status,
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  const { data: allPayments } = await owner.supabase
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
        ...restoredSale,
        payments: allPayments || [],
      },
      audit_log: auditLog || null,
    },
    { headers: NO_STORE_HEADERS }
  );
}
