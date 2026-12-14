import { z } from "zod";
import type {
  InterestMode,
  SaleCalculationResult,
  ScheduledPaymentDraft,
} from "@/types/finance";

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatPercent(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Adds whole months to a YYYY-MM-DD date, clamping day-of-month cleanly
 * (e.g., 2026-01-31 + 1 month -> 2026-02-28).
 */
export function addMonthsIso(isoDate: string, monthsToAdd: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12;
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);

  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, "0")}-${String(
    clampedDay
  ).padStart(2, "0")}`;
}

/**
 * Computes interest & principal snapshot for an actual received payment amount,
 * using the sale's locked interest margin percent.
 */
export function computePaidSnapshot(
  amountReceived: number,
  interestMarginPercent: number
): { interest_portion: number; principal_portion: number } {
  const receivedCents = Math.max(0, toCents(amountReceived));
  const rawInterestCents = Math.round(
    (receivedCents * interestMarginPercent) / 100
  );
  const clampedInterestCents = Math.min(receivedCents, Math.max(0, rawInterestCents));
  const principalCents = receivedCents - clampedInterestCents;
  return {
    interest_portion: fromCents(clampedInterestCents),
    principal_portion: fromCents(principalCents),
  };
}

export interface CalculateSaleScheduleParams {
  basePrice: number;
  costPrice: number | null;
  interestAmount: number;
  interestMode: InterestMode;
  downPayment: number;
  installmentsCount: number;
  firstDueDate: string;
  downPaymentDate?: string;
  customInstallmentAmount?: number | null;
}

/**
 * Core deterministic cent-exact finance engine.
 * - Included mode: contract_price = basePrice; margin = interest / basePrice * 100
 * - On-top mode: contract_price = basePrice + interest; margin = interest / (basePrice + interest) * 100
 * - Every payment carries the same margin %, with any rounding remainder placed
 *   in the LAST payment so sum(amount) === contract_price and sum(interest_portion) === interest_amount.
 */
export function calculateSaleSchedule(
  params: CalculateSaleScheduleParams
): SaleCalculationResult {
  const basePriceCents = Math.max(0, toCents(params.basePrice));
  const interestCents = Math.max(0, toCents(params.interestAmount));
  const contractCents =
    params.interestMode === "on_top"
      ? basePriceCents + interestCents
      : basePriceCents;

  const downCents = Math.max(0, toCents(params.downPayment));
  const count = Math.max(1, Math.min(120, Math.floor(params.installmentsCount)));

  const remainingCents = Math.max(0, contractCents - downCents);
  const autoInstallmentCents = Math.round(remainingCents / count);

  const chosenInstallmentCents =
    params.customInstallmentAmount !== undefined &&
    params.customInstallmentAmount !== null &&
    Number.isFinite(params.customInstallmentAmount) &&
    params.customInstallmentAmount >= 0
      ? toCents(params.customInstallmentAmount)
      : autoInstallmentCents;

  const scheduledBeforeAdjustCents = downCents + chosenInstallmentCents * count;
  const mismatchCents = scheduledBeforeAdjustCents - contractCents;
  // Normal integer-cent division rounding is at most floor(count / 2) cents;
  // warn whenever the owner's edited installment differs from auto rounding.
  const isCustomOverride =
    params.customInstallmentAmount !== undefined &&
    params.customInstallmentAmount !== null &&
    Math.abs(chosenInstallmentCents - autoInstallmentCents) > 0;
  const hasMismatchWarning =
    isCustomOverride && Math.abs(mismatchCents) > 0;

  const interestMarginPercent =
    contractCents > 0
      ? Number(((interestCents / contractCents) * 100).toFixed(4))
      : 0;

  const costCents =
    params.costPrice !== null &&
    params.costPrice !== undefined &&
    Number.isFinite(params.costPrice) &&
    params.costPrice > 0
      ? toCents(params.costPrice)
      : null;

  const markupPercent =
    costCents !== null && costCents > 0
      ? Number(((interestCents / costCents) * 100).toFixed(4))
      : null;

  const scheduleCents: Array<{
    type: "down" | "installment";
    sequence: number;
    due_date: string;
    amountCents: number;
  }> = [];

  const downDate =
    params.downPaymentDate && isValidIsoDate(params.downPaymentDate)
      ? params.downPaymentDate
      : getTodayIsoDate();

  const firstDue = isValidIsoDate(params.firstDueDate)
    ? params.firstDueDate
    : getTodayIsoDate();

  if (downCents > 0) {
    scheduleCents.push({
      type: "down",
      sequence: 0,
      due_date: downDate,
      amountCents: downCents,
    });
  }

  // First N-1 installments use chosenInstallmentCents; LAST installment absorbs remainder
  let allocatedInstallmentCents = 0;
  for (let i = 1; i <= count; i++) {
    const isLast = i === count;
    const installmentAmtCents = isLast
      ? remainingCents - allocatedInstallmentCents
      : chosenInstallmentCents;
    allocatedInstallmentCents += installmentAmtCents;

    scheduleCents.push({
      type: "installment",
      sequence: i,
      due_date: addMonthsIso(firstDue, i - 1),
      amountCents: Math.max(0, installmentAmtCents),
    });
  }

  // Allocate exact interest_portion across schedule, placing rounding remainder in LAST payment
  let allocatedInterestCents = 0;
  const schedule: ScheduledPaymentDraft[] = scheduleCents.map((row, idx) => {
    const isLast = idx === scheduleCents.length - 1;
    let rowInterestCents: number;
    if (isLast) {
      rowInterestCents = interestCents - allocatedInterestCents;
    } else if (contractCents > 0) {
      rowInterestCents = Math.round(
        (row.amountCents * interestCents) / contractCents
      );
    } else {
      rowInterestCents = 0;
    }

    // Clamp safely within [0, row.amountCents]
    rowInterestCents = Math.max(0, Math.min(row.amountCents, rowInterestCents));
    allocatedInterestCents += rowInterestCents;
    const rowPrincipalCents = row.amountCents - rowInterestCents;

    return {
      type: row.type,
      sequence: row.sequence,
      due_date: row.due_date,
      amount: fromCents(row.amountCents),
      interest_portion: fromCents(rowInterestCents),
      principal_portion: fromCents(rowPrincipalCents),
    };
  });

  const downRow = schedule.find((r) => r.type === "down");
  const firstInstallmentRow = schedule.find((r) => r.type === "installment");

  return {
    base_price: fromCents(basePriceCents),
    contract_price: fromCents(contractCents),
    interest_amount: fromCents(interestCents),
    interest_margin_percent: interestMarginPercent,
    markup_percent: markupPercent,
    down_payment: fromCents(downCents),
    installments_count: count,
    auto_installment_amount: fromCents(autoInstallmentCents),
    installment_amount: fromCents(chosenInstallmentCents),
    scheduled_total_before_adjust: fromCents(scheduledBeforeAdjustCents),
    total_mismatch: fromCents(mismatchCents),
    has_mismatch_warning: hasMismatchWarning,
    interest_per_down_payment: downRow ? downRow.interest_portion : 0,
    interest_per_installment: firstInstallmentRow
      ? firstInstallmentRow.interest_portion
      : 0,
    schedule,
  };
}

export const createSaleSchema = z
  .object({
    vehicle_id: z.string().uuid("Invalid vehicle ID."),
    customer_name: z
      .string()
      .trim()
      .min(2, "Customer name must be at least 2 characters.")
      .max(120, "Customer name is too long."),
    customer_phone: z
      .string()
      .trim()
      .min(7, "Enter a valid customer phone number.")
      .max(30, "Phone number is too long.")
      .regex(/^[+\d()\s.-]+$/, "Enter a valid customer phone number."),
    cost_price: z
      .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().min(0).max(1000000)])
      .transform((v) => (v === "" || v === undefined ? null : v)),
    base_price: z.coerce
      .number()
      .positive("Contract price must be greater than $0.")
      .max(1000000, "Price is too large."),
    interest_amount: z.coerce
      .number()
      .min(0, "Interest cannot be negative.")
      .max(1000000, "Interest is too large."),
    interest_mode: z.enum(["included", "on_top"]).default("included"),
    down_payment: z.coerce
      .number()
      .min(0, "Down payment cannot be negative.")
      .max(1000000),
    installments_count: z.coerce
      .number()
      .int("Installments must be a whole number.")
      .min(1, "Installments must be between 1 and 120.")
      .max(120, "Installments must be between 1 and 120."),
    installment_amount: z
      .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().min(0).max(1000000)])
      .transform((v) => (v === "" || v === undefined ? null : v)),
    first_due_date: z
      .string()
      .trim()
      .refine(isValidIsoDate, "Enter a valid first due date (YYYY-MM-DD)."),
    notes: z.string().trim().max(2000).optional().default(""),
  })
  .superRefine((data, ctx) => {
    const contractTotal =
      data.interest_mode === "on_top"
        ? roundMoney(data.base_price + data.interest_amount)
        : roundMoney(data.base_price);

    if (data.interest_amount > contractTotal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["interest_amount"],
        message: "Interest amount cannot exceed the contract total.",
      });
    }

    if (data.down_payment > contractTotal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["down_payment"],
        message: "Down payment cannot exceed the contract total.",
      });
    }

    if (data.installment_amount !== null) {
      const remainingCents = toCents(contractTotal) - toCents(data.down_payment);
      const precedingCents =
        toCents(data.installment_amount) * (data.installments_count - 1);
      if (precedingCents > remainingCents) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["installment_amount"],
          message:
            "Edited installment amount causes payments to exceed the contract total before the final installment.",
        });
      }
    }
  });

export const paymentMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("mark_paid"),
    amount_received: z.coerce
      .number()
      .min(0, "Amount received cannot be negative.")
      .max(1000000, "Amount received is too large."),
    paid_at: z
      .string()
      .trim()
      .refine(isValidIsoDate, "Enter a valid paid date (YYYY-MM-DD)."),
  }),
  z.object({
    action: z.literal("undo"),
    reason: z
      .string()
      .trim()
      .min(3, "Please enter a reason (at least 3 characters) to undo this payment.")
      .max(500, "Reason is too long."),
  }),
  z.object({
    action: z.literal("void"),
    reason: z
      .string()
      .trim()
      .min(3, "Please enter a reason (at least 3 characters) to void this payment.")
      .max(500, "Reason is too long."),
  }),
]);

export const repossessSaleSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a reason (at least 3 characters) for repossession.")
    .max(500, "Reason is too long."),
});

export const softDeleteSaleSchema = z.object({
  confirm_text: z.string().trim().min(1, "Confirmation text is required.").max(120),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a reason (at least 3 characters).")
    .max(500, "Reason is too long."),
  return_vehicle_to_available: z.boolean().default(true),
});

export const softDeletePaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a reason (at least 3 characters) to delete this payment.")
    .max(500, "Reason is too long."),
});

export const permanentPurgeSchema = z.object({
  confirm_phrase: z
    .string()
    .trim()
    .refine(
      (val) => val === "DELETE PERMANENTLY",
      'Type "DELETE PERMANENTLY" exactly to confirm.'
    ),
  reason: z.string().trim().max(500).optional().default(""),
});

export const resetFinanceSchema = z.object({
  password: z.string().min(8, "Enter your owner password to confirm.").max(128),
  confirm_phrase: z
    .string()
    .trim()
    .refine(
      (val) => val === "RESET FINANCE",
      'Type "RESET FINANCE" exactly to confirm.'
    ),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a reason (at least 3 characters) for resetting finance data.")
    .max(500, "Reason is too long."),
  backup_confirmed: z.literal(true, {
    message: "You must download a full finance backup before resetting.",
  }),
  return_vehicles_to_available: z.boolean().default(false),
});

export function buildCustomerCallHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "#";
}
