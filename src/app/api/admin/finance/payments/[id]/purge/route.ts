import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { permanentPurgeSchema } from "@/lib/finance";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/validation";
import type { Payment } from "@/types/finance";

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
    15,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many permanent delete requests. Please wait a few minutes." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "Invalid payment ID." },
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

  const { data: paymentRow, error: pErr } = await owner.supabase
    .from("payments")
    .select("*")
    .eq("id", id)
    .single();

  if (pErr || !paymentRow) {
    return NextResponse.json(
      { error: "Payment not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const payment = paymentRow as Payment;
  if (!payment.deleted_at) {
    return NextResponse.json(
      { error: "Only payments in the Trash can be permanently deleted." },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: payment.sale_id,
      payment_id: payment.id,
      action: "payment_purged",
      reason:
        sanitizeText(parsed.data.reason || "", 500) ||
        payment.delete_reason ||
        "Permanently deleted from Trash",
      records_affected: 1,
      status_before: "deleted",
      status_after: "purged",
      amount_before: Number(payment.amount_received ?? payment.amount),
      amount_after: 0,
      interest_before: Number(payment.interest_portion),
      interest_after: 0,
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  const { error: delErr } = await owner.supabase
    .from("payments")
    .delete()
    .eq("id", payment.id)
    .not("deleted_at", "is", null);

  if (delErr) {
    return NextResponse.json(
      { error: "Failed to permanently delete payment." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  revalidatePath("/carlos-manage-8x42kp/finance");
  return NextResponse.json(
    { ok: true, purged_payment_id: payment.id, audit_log: auditLog || null },
    { headers: NO_STORE_HEADERS }
  );
}
