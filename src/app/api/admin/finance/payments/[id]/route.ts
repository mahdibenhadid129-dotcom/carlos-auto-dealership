import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import {
  computePaidSnapshot,
  paymentMutationSchema,
  roundMoney,
  toCents,
} from "@/lib/finance";
import { sanitizeText } from "@/lib/validation";
import type { Payment, Sale, SaleStatus } from "@/types/finance";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export async function PATCH(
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
      { error: "Invalid payment ID." },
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

  const parsed = paymentMutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment action." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // Load existing payment and parent sale under owner RLS
  const { data: paymentRow, error: paymentErr } = await owner.supabase
    .from("payments")
    .select("*")
    .eq("id", id)
    .single();

  if (paymentErr || !paymentRow) {
    return NextResponse.json(
      { error: "Payment record not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const payment = paymentRow as Payment;

  const { data: saleRow, error: saleErr } = await owner.supabase
    .from("sales")
    .select("*")
    .eq("id", payment.sale_id)
    .single();

  if (saleErr || !saleRow) {
    return NextResponse.json(
      { error: "Parent sale record not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const sale = saleRow as Sale;
  const actor = owner.user.email || owner.user.id;
  const nowIso = new Date().toISOString();
  const payload = parsed.data;

  let updateFields: Record<string, unknown> = {};
  let auditAction: "marked_paid" | "undone" | "voided" = "marked_paid";
  let auditReason: string | null = null;
  let newInterest = Number(payment.interest_portion);
  let newAmount = Number(payment.amount_received ?? payment.amount);

  if (payload.action === "mark_paid") {
    if (payment.status === "void") {
      return NextResponse.json(
        { error: "Voided payments cannot be marked paid." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    if (sale.status === "repossessed") {
      return NextResponse.json(
        { error: "Cannot mark payments on a repossessed sale." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const amountReceived = roundMoney(payload.amount_received);
    const scheduledAmount = Number(payment.amount);
    const baseScheduledInterest =
      payment.original_interest_portion !== null &&
      payment.original_interest_portion !== undefined
        ? Number(payment.original_interest_portion)
        : Number(payment.interest_portion);
    const baseScheduledPrincipal =
      payment.original_principal_portion !== null &&
      payment.original_principal_portion !== undefined
        ? Number(payment.original_principal_portion)
        : Number(payment.principal_portion);

    const snapshot =
      toCents(amountReceived) === toCents(scheduledAmount)
        ? {
            interest_portion: baseScheduledInterest,
            principal_portion: baseScheduledPrincipal,
          }
        : computePaidSnapshot(
            amountReceived,
            Number(sale.interest_margin_percent)
          );

    newInterest = snapshot.interest_portion;
    newAmount = amountReceived;
    auditAction = "marked_paid";

    updateFields = {
      status: "paid",
      paid_at: payload.paid_at,
      amount_received: amountReceived,
      interest_portion: snapshot.interest_portion,
      principal_portion: snapshot.principal_portion,
      marked_by: actor,
      marked_at: nowIso,
    };
  } else if (payload.action === "undo") {
    if (payment.status !== "paid") {
      return NextResponse.json(
        { error: "Only paid payments can be switched OFF (undone)." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    if (sale.status === "repossessed") {
      return NextResponse.json(
        { error: "Cannot undo payments on a repossessed sale." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const cleanReason = sanitizeText(payload.reason, 500);
    if (cleanReason.length < 3) {
      return NextResponse.json(
        { error: "A valid reason is required to undo a payment." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const restored =
      payment.original_interest_portion !== null &&
      payment.original_interest_portion !== undefined &&
      payment.original_principal_portion !== null &&
      payment.original_principal_portion !== undefined
        ? {
            interest_portion: Number(payment.original_interest_portion),
            principal_portion: Number(payment.original_principal_portion),
          }
        : computePaidSnapshot(
            Number(payment.amount),
            Number(sale.interest_margin_percent)
          );

    newInterest = restored.interest_portion;
    newAmount = Number(payment.amount);
    auditAction = "undone";
    auditReason = cleanReason;

    updateFields = {
      status: "pending",
      paid_at: null,
      amount_received: null,
      interest_portion: restored.interest_portion,
      principal_portion: restored.principal_portion,
      marked_by: actor,
      marked_at: nowIso,
    };
  } else if (payload.action === "void") {
    if (payment.status === "void") {
      return NextResponse.json(
        { error: "Payment is already voided." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    if (payment.status === "paid") {
      return NextResponse.json(
        {
          error:
            "Switch this payment OFF (undo) first before voiding it so realized profit history remains audited.",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const cleanReason = sanitizeText(payload.reason, 500);
    if (cleanReason.length < 3) {
      return NextResponse.json(
        { error: "A valid reason is required to void a payment." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    auditAction = "voided";
    auditReason = cleanReason;

    updateFields = {
      status: "void",
      void_reason: cleanReason,
      marked_by: actor,
      marked_at: nowIso,
    };
  }

  const { data: updatedPayment, error: updateErr } = await owner.supabase
    .from("payments")
    .update(updateFields)
    .eq("id", id)
    .select("*")
    .single();

  if (updateErr || !updatedPayment) {
    return NextResponse.json(
      {
        error:
          updateErr?.message?.includes("payments_interest_portion_check")
            ? "Run supabase-finance-update.sql in Supabase SQL Editor to allow overpayments where amount received exceeds the scheduled amount."
            : updateErr?.message || "Failed to update payment.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // Record immutable audit trail (gracefully tolerates pre-migration DB)
  let auditLog: unknown = null;
  const { data: insertedAudit } = await owner.supabase
    .from("payment_audit_logs")
    .insert({
      sale_id: sale.id,
      payment_id: payment.id,
      action: auditAction,
      reason: auditReason,
      status_before: payment.status,
      status_after: (updatedPayment as Payment).status,
      amount_before:
        payment.amount_received !== null
          ? Number(payment.amount_received)
          : Number(payment.amount),
      amount_after: newAmount,
      interest_before: Number(payment.interest_portion),
      interest_after: newInterest,
      performed_by: actor,
      performed_at: nowIso,
    })
    .select("*")
    .maybeSingle();

  if (insertedAudit) {
    auditLog = insertedAudit;
  }

  // Re-evaluate sale completion status (only if not repossessed)
  let nextSaleStatus: SaleStatus = sale.status;
  if (sale.status !== "repossessed") {
    const { data: allSalePayments } = await owner.supabase
      .from("payments")
      .select("*")
      .eq("sale_id", sale.id);

    const rows = (allSalePayments || []) as Array<{
      status: string;
      deleted_at?: string | null;
    }>;
    const nonVoid = rows.filter((r) => !r.deleted_at && r.status !== "void");
    const allNonVoidPaid =
      nonVoid.length > 0 && nonVoid.every((r) => r.status === "paid");

    nextSaleStatus = allNonVoidPaid ? "completed" : "active";
    if (nextSaleStatus !== sale.status) {
      await owner.supabase
        .from("sales")
        .update({ status: nextSaleStatus })
        .eq("id", sale.id);
    }
  }

  revalidatePath("/carlos-manage-8x42kp/finance");
  revalidatePath("/carlos-manage-8x42kp");

  return NextResponse.json(
    {
      payment: updatedPayment,
      sale_status: nextSaleStatus,
      audit_log: auditLog,
    },
    { headers: NO_STORE_HEADERS }
  );
}
