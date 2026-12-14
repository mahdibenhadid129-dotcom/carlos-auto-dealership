import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export async function POST(request: Request) {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const limit = checkRateLimit(
    "finance-reset",
    `${owner.user.id}:${getClientIp(request)}`,
    10,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many restore requests. Please wait a few minutes." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  // 1. Restore all trashed sales
  const { data: restoredSales, error: saleErr } = await owner.supabase
    .from("sales")
    .update({
      deleted_at: null,
      deleted_by: null,
      delete_reason: null,
    })
    .not("deleted_at", "is", null)
    .select("id, vehicle_id, status");

  if (saleErr) {
    return NextResponse.json(
      {
        error:
          saleErr.message?.includes("idx_sales_one_active_per_vehicle")
            ? "Could not restore all sales because one of the vehicles already has another active sale. Restore individual sales instead."
            : "Failed to restore trashed sales.",
      },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  // 2. Restore all trashed payments
  const { data: restoredPayments, error: payErr } = await owner.supabase
    .from("payments")
    .update({
      deleted_at: null,
      deleted_by: null,
      delete_reason: null,
    })
    .not("deleted_at", "is", null)
    .select("id");

  if (payErr) {
    return NextResponse.json(
      { error: "Failed to restore trashed payments." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // Re-sync vehicle sale_status for restored active/completed sales
  const soldVehicleIds = Array.from(
    new Set(
      (restoredSales || [])
        .filter((s) => s.status === "active" || s.status === "completed")
        .map((s) => s.vehicle_id as string)
    )
  );
  if (soldVehicleIds.length > 0) {
    await owner.supabase
      .from("vehicles")
      .update({ sale_status: "sold", is_available: false })
      .in("id", soldVehicleIds);
  }

  const salesCount = restoredSales?.length || 0;
  const paymentsCount = restoredPayments?.length || 0;

  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: null,
      payment_id: null,
      action: "finance_restored_all",
      reason: "Restored all trashed finance records",
      records_affected: salesCount + paymentsCount,
      metadata: {
        sales_restored: salesCount,
        payments_restored: paymentsCount,
      },
      status_before: "deleted",
      status_after: "active",
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  revalidatePath("/");
  revalidatePath("/carlos-manage-8x42kp");
  revalidatePath("/carlos-manage-8x42kp/finance");

  return NextResponse.json(
    {
      ok: true,
      sales_restored: salesCount,
      payments_restored: paymentsCount,
      audit_log: auditLog || null,
    },
    { headers: NO_STORE_HEADERS }
  );
}
