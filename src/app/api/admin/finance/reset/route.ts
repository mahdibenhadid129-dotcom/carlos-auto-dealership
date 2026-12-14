import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { resetFinanceSchema } from "@/lib/finance";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/validation";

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

  // Strict rate limit for full finance reset
  const limit = checkRateLimit(
    "finance-reset",
    `${owner.user.id}:${getClientIp(request)}`,
    5,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many reset attempts. Please wait ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      }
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

  const parsed = resetFinanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reset confirmation." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const ownerEmail = owner.user.email;
  if (!ownerEmail) {
    return NextResponse.json(
      { error: "Owner email not found on session." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // Re-authenticate owner password with Supabase Auth before proceeding
  const { data: reauthData, error: reauthError } =
    await owner.supabase.auth.signInWithPassword({
      email: ownerEmail,
      password: parsed.data.password,
    });

  if (reauthError || !reauthData.user || reauthData.user.id !== owner.user.id) {
    return NextResponse.json(
      { error: "Incorrect owner password. Reset aborted." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const cleanReason = sanitizeText(parsed.data.reason, 500);
  if (cleanReason.length < 3) {
    return NextResponse.json(
      { error: "Please enter a valid reason for resetting finance data." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const actor = ownerEmail;
  const nowIso = new Date().toISOString();

  // Fetch non-deleted sales first so we know vehicle_ids & counts
  const { data: activeSales, error: salesFetchErr } = await owner.supabase
    .from("sales")
    .select("id, vehicle_id, status")
    .is("deleted_at", null);

  if (salesFetchErr) {
    return NextResponse.json(
      {
        error:
          salesFetchErr.message?.includes("deleted_at")
            ? "Run supabase-finance-update.sql in Supabase SQL Editor first to enable soft-delete reset."
            : "Failed to read finance records.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  const salesList = activeSales || [];

  // 1. Soft-delete all non-deleted payments (moves to Trash)
  const { data: trashedPayments, error: payErr } = await owner.supabase
    .from("payments")
    .update({
      deleted_at: nowIso,
      deleted_by: actor,
      delete_reason: `[RESET] ${cleanReason}`,
    })
    .is("deleted_at", null)
    .select("id");

  if (payErr) {
    return NextResponse.json(
      { error: "Failed to move payments to Trash." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // 2. Soft-delete all non-deleted sales (moves to Trash)
  const { data: trashedSales, error: saleErr } = await owner.supabase
    .from("sales")
    .update({
      deleted_at: nowIso,
      deleted_by: actor,
      delete_reason: `[RESET] ${cleanReason}`,
    })
    .is("deleted_at", null)
    .select("id");

  if (saleErr) {
    return NextResponse.json(
      { error: "Failed to move sales to Trash." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // Optional: return vehicles from reset sales to Available (NEVER deletes any vehicle!)
  if (parsed.data.return_vehicles_to_available && salesList.length > 0) {
    const vehicleIds = Array.from(
      new Set(
        salesList
          .filter((s) => s.status !== "repossessed")
          .map((s) => s.vehicle_id as string)
      )
    );
    if (vehicleIds.length > 0) {
      await owner.supabase
        .from("vehicles")
        .update({ sale_status: "available", is_available: true })
        .in("id", vehicleIds);
    }
  }

  const salesCount = trashedSales?.length || 0;
  const paymentsCount = trashedPayments?.length || 0;
  const totalAffected = salesCount + paymentsCount;

  // 3. Immutable audit trail entry
  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: null,
      payment_id: null,
      action: "finance_reset",
      reason: cleanReason,
      records_affected: totalAffected,
      metadata: {
        sales_moved_to_trash: salesCount,
        payments_moved_to_trash: paymentsCount,
        return_vehicles_to_available: parsed.data.return_vehicles_to_available,
      },
      status_before: "active",
      status_after: "deleted",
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
      sales_trashed: salesCount,
      payments_trashed: paymentsCount,
      deleted_at: nowIso,
      deleted_by: actor,
      delete_reason: `[RESET] ${cleanReason}`,
      audit_log: auditLog || null,
    },
    { headers: NO_STORE_HEADERS }
  );
}
