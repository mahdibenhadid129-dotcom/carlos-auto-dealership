import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getVerifiedOwner } from "@/lib/auth";
import {
  calculateSaleSchedule,
  createSaleSchema,
  getTodayIsoDate,
  toCents,
} from "@/lib/finance";
import { sanitizeText } from "@/lib/validation";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export async function GET() {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { data: sales, error: salesError } = await owner.supabase
    .from("sales")
    .select("*")
    .order("created_at", { ascending: false });

  if (salesError) {
    return NextResponse.json(
      {
        error:
          salesError.code === "42P01"
            ? "Finance tables are not created yet. Run supabase-finance.sql in your Supabase SQL Editor."
            : "Failed to load sales records.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  const saleIds = (sales || []).map((s) => s.id as string);
  let paymentsBySale = new Map<string, unknown[]>();

  if (saleIds.length > 0) {
    const { data: payments, error: paymentsError } = await owner.supabase
      .from("payments")
      .select("*")
      .in("sale_id", saleIds)
      .order("sequence", { ascending: true });

    if (paymentsError) {
      return NextResponse.json(
        { error: "Failed to load payment schedules." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    paymentsBySale = new Map();
    for (const p of payments || []) {
      const sid = p.sale_id as string;
      const list = paymentsBySale.get(sid) || [];
      list.push(p);
      paymentsBySale.set(sid, list);
    }
  }

  const enriched = (sales || []).map((s) => ({
    ...s,
    payments: paymentsBySale.get(s.id as string) || [],
  }));

  return NextResponse.json({ sales: enriched }, { headers: NO_STORE_HEADERS });
}

export async function POST(request: Request) {
  const owner = await getVerifiedOwner();
  if (!owner) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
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

  const parsed = createSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid sale details." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const input = parsed.data;
  const cleanCustomerName = sanitizeText(input.customer_name, 120);
  const cleanCustomerPhone = sanitizeText(input.customer_phone, 30);
  const cleanNotes = sanitizeText(input.notes || "", 2000);

  if (cleanCustomerName.length < 2 || cleanCustomerPhone.length < 7) {
    return NextResponse.json(
      { error: "Please enter a valid customer name and phone number." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // Recompute deterministic schedule strictly on the server
  const calc = calculateSaleSchedule({
    basePrice: input.base_price,
    costPrice: input.cost_price,
    interestAmount: input.interest_amount,
    interestMode: input.interest_mode,
    downPayment: input.down_payment,
    installmentsCount: input.installments_count,
    firstDueDate: input.first_due_date,
    downPaymentDate: getTodayIsoDate(),
    customInstallmentAmount: input.installment_amount,
  });

  // Server invariant guard: schedule totals must equal contract total & total interest exactly
  const sumAmountCents = calc.schedule.reduce(
    (acc, row) => acc + toCents(row.amount),
    0
  );
  const sumInterestCents = calc.schedule.reduce(
    (acc, row) => acc + toCents(row.interest_portion),
    0
  );

  if (
    sumAmountCents !== toCents(calc.contract_price) ||
    sumInterestCents !== toCents(calc.interest_amount)
  ) {
    return NextResponse.json(
      {
        error:
          "Schedule amounts could not balance to the contract total. Check the down payment and installment values.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // Atomic database creation under owner's RLS session
  const { data: saleId, error: rpcError } = await owner.supabase.rpc(
    "create_sale_with_schedule",
    {
      p_vehicle_id: input.vehicle_id,
      p_customer_name: cleanCustomerName,
      p_customer_phone: cleanCustomerPhone,
      p_cost_price: input.cost_price,
      p_contract_price: calc.contract_price,
      p_interest_amount: calc.interest_amount,
      p_interest_margin_percent: calc.interest_margin_percent,
      p_markup_percent: calc.markup_percent,
      p_interest_mode: input.interest_mode,
      p_down_payment: calc.down_payment,
      p_installments_count: calc.installments_count,
      p_installment_amount: calc.installment_amount,
      p_first_due_date: input.first_due_date,
      p_notes: cleanNotes,
      p_payments: calc.schedule,
    }
  );

  if (rpcError || !saleId) {
    const rawMsg = rpcError?.message || "";
    const status =
      rawMsg.includes("already marked as sold") ||
      rawMsg.includes("duplicate key")
        ? 409
        : rawMsg.includes("not found")
          ? 404
          : 500;

    return NextResponse.json(
      {
        error:
          rawMsg.includes("create_sale_with_schedule")
            ? "Finance database function not found. Run supabase-finance.sql in your Supabase SQL Editor first."
            : rawMsg || "Failed to record vehicle sale.",
      },
      { status, headers: NO_STORE_HEADERS }
    );
  }

  const [{ data: sale }, { data: payments }] = await Promise.all([
    owner.supabase.from("sales").select("*").eq("id", saleId).single(),
    owner.supabase
      .from("payments")
      .select("*")
      .eq("sale_id", saleId)
      .order("sequence", { ascending: true }),
  ]);

  revalidatePath("/");
  revalidatePath("/carlos-manage-8x42kp");
  revalidatePath("/carlos-manage-8x42kp/finance");

  return NextResponse.json(
    {
      sale: sale ? { ...sale, payments: payments || [] } : null,
    },
    { status: 201, headers: NO_STORE_HEADERS }
  );
}
