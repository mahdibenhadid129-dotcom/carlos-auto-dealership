import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { permanentPurgeSchema } from "@/lib/finance";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/validation";
import type { Sale } from "@/types/finance";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export async function DELETE(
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
    "finance-purge",
    `${owner.user.id}:${getClientIp(request)}`,
    10,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many permanent delete requests. Please wait a few minutes." },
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
      {
        error:
          "Only sales already in the Trash can be permanently deleted.",
      },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  // Ensure child payments are marked trashed before hard delete (required by RLS)
  await owner.supabase
    .from("payments")
    .update({
      deleted_at: sale.deleted_at,
      deleted_by: sale.deleted_by || actor,
      delete_reason: sale.delete_reason || "Sale purged",
    })
    .eq("sale_id", sale.id)
    .is("deleted_at", null);

  const { data: childPayments } = await owner.supabase
    .from("payments")
    .select("id")
    .eq("sale_id", sale.id);

  const affectedCount = 1 + (childPayments?.length || 0);

  // Write immutable audit record BEFORE purging (FK becomes NULL on delete, preserving history)
  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: sale.id,
      payment_id: null,
      action: "sale_purged",
      reason:
        sanitizeText(parsed.data.reason || "", 500) ||
        sale.delete_reason ||
        "Permanently deleted from Trash",
      records_affected: affectedCount,
      metadata: {
        vehicle_title: sale.vehicle_title,
        contract_price: Number(sale.contract_price),
        payments_purged: childPayments?.length || 0,
      },
      status_before: "deleted",
      status_after: "purged",
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  const { error: delPayErr } = await owner.supabase
    .from("payments")
    .delete()
    .eq("sale_id", sale.id)
    .not("deleted_at", "is", null);

  if (delPayErr) {
    return NextResponse.json(
      {
        error:
          "Failed to permanently delete sale payments. Ensure supabase-finance-update.sql has been run.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  const { error: delSaleErr } = await owner.supabase
    .from("sales")
    .delete()
    .eq("id", sale.id)
    .not("deleted_at", "is", null);

  if (delSaleErr) {
    return NextResponse.json(
      { error: "Failed to permanently delete sale." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  revalidatePath("/carlos-manage-8x42kp/finance");
  return NextResponse.json(
    { ok: true, purged_sale_id: sale.id, audit_log: auditLog || null },
    { headers: NO_STORE_HEADERS }
  );
}
