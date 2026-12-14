import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { Payment, Sale, SaleStatus } from "@/types/finance";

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
      { error: "Payment is not in the Trash." },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const { data: saleRow } = await owner.supabase
    .from("sales")
    .select("*")
    .eq("id", payment.sale_id)
    .single();
  const sale = saleRow as Sale | null;

  if (sale?.deleted_at) {
    return NextResponse.json(
      { error: "Restore the parent sale first before restoring this payment." },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();

  const { data: restoredPayment, error: restoreErr } = await owner.supabase
    .from("payments")
    .update({
      deleted_at: null,
      deleted_by: null,
      delete_reason: null,
    })
    .eq("id", payment.id)
    .select("*")
    .single();

  if (restoreErr || !restoredPayment) {
    return NextResponse.json(
      { error: "Failed to restore payment." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  let nextSaleStatus: SaleStatus = sale?.status || "active";
  if (sale && sale.status !== "repossessed") {
    const { data: remainingRows } = await owner.supabase
      .from("payments")
      .select("status")
      .eq("sale_id", sale.id)
      .is("deleted_at", null);

    const nonVoid = (remainingRows || []).filter((r) => r.status !== "void");
    const allPaid =
      nonVoid.length > 0 && nonVoid.every((r) => r.status === "paid");
    nextSaleStatus = allPaid ? "completed" : "active";
    if (nextSaleStatus !== sale.status) {
      await owner.supabase
        .from("sales")
        .update({ status: nextSaleStatus })
        .eq("id", sale.id);
    }
  }

  const { data: auditLog } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: payment.sale_id,
      payment_id: payment.id,
      action: "payment_restored",
      reason: "Restored from Trash",
      records_affected: 1,
      status_before: "deleted",
      status_after: payment.status,
      amount_before: 0,
      amount_after: Number(payment.amount_received ?? payment.amount),
      interest_before: 0,
      interest_after: Number(payment.interest_portion),
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  revalidatePath("/carlos-manage-8x42kp/finance");
  return NextResponse.json(
    {
      payment: restoredPayment,
      sale_status: nextSaleStatus,
      audit_log: auditLog || null,
    },
    { headers: NO_STORE_HEADERS }
  );
}
