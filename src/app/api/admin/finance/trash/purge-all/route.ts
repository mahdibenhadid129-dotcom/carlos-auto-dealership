import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { permanentPurgeSchema } from "@/lib/finance";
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

  const limit = checkRateLimit(
    "finance-purge",
    `${owner.user.id}:${getClientIp(request)}`,
    5,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many permanent delete requests. Please wait a few minutes." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Confirmation payload is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = permanentPurgeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid confirmation." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  const [{ data: trashedSales }, { data: trashedPayments }] = await Promise.all([
    owner.supabase.from("sales").select("id").not("deleted_at", "is", null),
    owner.supabase.from("payments").select("id").not("deleted_at", "is", null),
  ]);

  const salesCount = trashedSales?.length || 0;
  const paymentsCount = trashedPayments?.length || 0;

  if (salesCount === 0 && paymentsCount === 0) {
    return NextResponse.json(
      { error: "Trash is already empty." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // Record audit log BEFORE permanent delete (ONLY finance records; NEVER touches vehicles/leads/settings)
  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: null,
      payment_id: null,
      action: "finance_purged_all",
      reason:
        sanitizeText(parsed.data.reason || "", 500) ||
        "Emptied finance Trash permanently",
      records_affected: salesCount + paymentsCount,
      metadata: {
        sales_purged: salesCount,
        payments_purged: paymentsCount,
      },
      status_before: "deleted",
      status_after: "purged",
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  // Delete trashed payments first (FK), then trashed sales (RLS enforces deleted_at IS NOT NULL)
  const { error: delPayErr } = await owner.supabase
    .from("payments")
    .delete()
    .not("deleted_at", "is", null);

  if (delPayErr) {
    return NextResponse.json(
      {
        error:
          "Failed to empty trashed payments. Ensure supabase-finance-update.sql has been run.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  const { error: delSaleErr } = await owner.supabase
    .from("sales")
    .delete()
    .not("deleted_at", "is", null);

  if (delSaleErr) {
    return NextResponse.json(
      { error: "Failed to empty trashed sales." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  revalidatePath("/carlos-manage-8x42kp/finance");
  return NextResponse.json(
    {
      ok: true,
      sales_purged: salesCount,
      payments_purged: paymentsCount,
      audit_log: auditLog || null,
    },
    { headers: NO_STORE_HEADERS }
  );
}
