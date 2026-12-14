import {
  addMonthsIso,
  getTodayIsoDate,
  roundMoney,
  toCents,
  fromCents,
} from "@/lib/finance";
import type { Payment, SaleWithPayments } from "@/types/finance";

export type DateRangePreset =
  | "all_time"
  | "this_month"
  | "last_month"
  | "this_year"
  | "custom";

export interface DateRangeFilter {
  preset: DateRangePreset;
  startDate?: string;
  endDate?: string;
}

export type DerivedPaymentRowState =
  | "paid"
  | "void"
  | "overdue"
  | "due_soon"
  | "upcoming";

export interface EnrichedPaymentItem {
  payment: Payment;
  sale: SaleWithPayments;
  rowState: DerivedPaymentRowState;
  daysUntilDue: number;
  installmentLabel: string; // e.g., "Down" or "3 of 24"
  scheduledMonthKey: string;
  paidMonthKey: string | null;
}

export interface SaleSummaryMetrics {
  costPrice: number | null;
  contractPrice: number;
  totalInterest: number;
  marginPercent: number;
  markupPercent: number | null;
  collected: number;
  realizedInterest: number;
  remainingBalance: number;
  remainingInterest: number;
  overdueAmount: number;
  overdueCount: number;
  paidCount: number;
  activePaymentsCount: number;
}

export interface MonthlyInterestRow {
  monthKey: string; // YYYY-MM
  monthLabel: string; // Dec 2026
  year: string;
  isCurrentMonth: boolean;
  paymentsDueCount: number;
  totalAmountDue: number;
  totalInterestDue: number;
  principalDue: number;
  amountCollected: number;
  interestRealized: number;
  interestPending: number;
  overdueInterest: number;
  progressPercent: number;
  drilldownItems: Array<
    EnrichedPaymentItem & {
      matchType: "due_and_paid" | "due_only" | "paid_other_month";
    }
  >;
}

export interface MonthlyInterestReport {
  rows: MonthlyInterestRow[];
  thisMonth: MonthlyInterestRow;
  nextMonth: MonthlyInterestRow;
  totals: {
    paymentsDueCount: number;
    totalAmountDue: number;
    totalInterestDue: number;
    principalDue: number;
    amountCollected: number;
    interestRealized: number;
    interestPending: number;
    overdueInterest: number;
    progressPercent: number;
  };
  availableYears: string[];
}

export interface DashboardAnalytics {
  kpis: {
    totalSalesValue: number;
    cashCollected: number;
    realizedInterest: number;
    expectedRemainingInterest: number;
    outstandingBalance: number;
    overdueAmount: number;
    overdueCount: number;
    carsSold: number;
    activePlans: number;
  };
  monthlyChart: Array<{
    monthKey: string;
    monthLabel: string;
    realizedInterest: number;
    collected: number;
    expected: number;
  }>;
  interestByVehicle: Array<{
    vehicleTitle: string;
    realized: number;
    remaining: number;
  }>;
  upcomingAndOverdue: EnrichedPaymentItem[];
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86400000);
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, 1));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function enumerateMonthKeys(startKey: string, endKey: string): string[] {
  const [sy, sm] = startKey.split("-").map(Number);
  const [ey, em] = endKey.split("-").map(Number);
  const startIdx = sy * 12 + (sm - 1);
  const endIdx = ey * 12 + (em - 1);
  const result: string[] = [];
  for (let idx = startIdx; idx <= endIdx; idx++) {
    const y = Math.floor(idx / 12);
    const m = (idx % 12) + 1;
    result.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return result;
}

export function getPaymentRowState(
  payment: Payment,
  todayIso = getTodayIsoDate()
): { state: DerivedPaymentRowState; daysUntilDue: number } {
  const daysUntilDue = daysBetweenIso(todayIso, payment.due_date);
  if (payment.status === "paid") {
    return { state: "paid", daysUntilDue };
  }
  if (payment.status === "void") {
    return { state: "void", daysUntilDue };
  }
  if (daysUntilDue < 0) {
    return { state: "overdue", daysUntilDue };
  }
  if (daysUntilDue <= 7) {
    return { state: "due_soon", daysUntilDue };
  }
  return { state: "upcoming", daysUntilDue };
}

export function formatInstallmentLabel(
  payment: Payment,
  installmentsCount: number
): string {
  if (payment.type === "down") return "Down";
  return `${payment.sequence} of ${installmentsCount}`;
}

export function isPaymentExcludedUnpaidRepo(
  payment: Payment,
  sale: SaleWithPayments
): boolean {
  if (sale.deleted_at || payment.deleted_at) return true;
  if (payment.status === "void") return true;
  if (sale.status === "repossessed" && payment.status !== "paid") return true;
  return false;
}

export function computeSaleSummary(
  sale: SaleWithPayments,
  todayIso = getTodayIsoDate()
): SaleSummaryMetrics {
  let collectedCents = 0;
  let realizedInterestCents = 0;
  let remainingBalanceCents = 0;
  let remainingInterestCents = 0;
  let overdueAmountCents = 0;
  let overdueCount = 0;
  let paidCount = 0;
  let activePaymentsCount = 0;

  for (const p of sale.payments) {
    if (isPaymentExcludedUnpaidRepo(p, sale)) continue;
    activePaymentsCount++;

    if (p.status === "paid") {
      paidCount++;
      const received =
        p.amount_received !== null && p.amount_received !== undefined
          ? Number(p.amount_received)
          : Number(p.amount);
      collectedCents += toCents(received);
      realizedInterestCents += toCents(Number(p.interest_portion));
    } else if (p.status === "pending") {
      const amtCents = toCents(Number(p.amount));
      const intCents = toCents(Number(p.interest_portion));
      remainingBalanceCents += amtCents;
      remainingInterestCents += intCents;
      if (p.due_date < todayIso) {
        overdueAmountCents += amtCents;
        overdueCount++;
      }
    }
  }

  return {
    costPrice: sale.cost_price !== null ? Number(sale.cost_price) : null,
    contractPrice: Number(sale.contract_price),
    totalInterest: Number(sale.interest_amount),
    marginPercent: Number(sale.interest_margin_percent),
    markupPercent:
      sale.markup_percent !== null ? Number(sale.markup_percent) : null,
    collected: fromCents(collectedCents),
    realizedInterest: fromCents(realizedInterestCents),
    remainingBalance: fromCents(remainingBalanceCents),
    remainingInterest: fromCents(remainingInterestCents),
    overdueAmount: fromCents(overdueAmountCents),
    overdueCount,
    paidCount,
    activePaymentsCount,
  };
}

export function resolveDateRangeBounds(
  filter: DateRangeFilter,
  todayIso = getTodayIsoDate()
): { start: string | null; end: string | null } {
  const [y, m] = todayIso.split("-").map(Number);

  if (filter.preset === "this_month") {
    const start = `${y}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const end = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return { start, end };
  }

  if (filter.preset === "last_month") {
    const prevDate = new Date(Date.UTC(y, m - 2, 1));
    const py = prevDate.getUTCFullYear();
    const pm = prevDate.getUTCMonth() + 1;
    const lastDay = new Date(Date.UTC(py, pm, 0)).getUTCDate();
    return {
      start: `${py}-${String(pm).padStart(2, "0")}-01`,
      end: `${py}-${String(pm).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
    };
  }

  if (filter.preset === "this_year") {
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }

  if (filter.preset === "custom") {
    return {
      start: filter.startDate || null,
      end: filter.endDate || null,
    };
  }

  return { start: null, end: null };
}

function isDateWithin(
  isoDate: string,
  bounds: { start: string | null; end: string | null }
): boolean {
  if (bounds.start && isoDate < bounds.start) return false;
  if (bounds.end && isoDate > bounds.end) return false;
  return true;
}

export function flattenAllPayments(
  sales: SaleWithPayments[],
  todayIso = getTodayIsoDate()
): EnrichedPaymentItem[] {
  const items: EnrichedPaymentItem[] = [];
  for (const sale of sales) {
    if (sale.deleted_at) continue;
    for (const payment of sale.payments) {
      if (payment.deleted_at) continue;
      const { state, daysUntilDue } = getPaymentRowState(payment, todayIso);
      items.push({
        payment,
        sale,
        rowState: state,
        daysUntilDue,
        installmentLabel: formatInstallmentLabel(
          payment,
          sale.installments_count
        ),
        scheduledMonthKey: getMonthKey(payment.due_date),
        paidMonthKey: payment.paid_at ? getMonthKey(payment.paid_at) : null,
      });
    }
  }
  return items;
}

export function computeDashboardAnalytics(
  sales: SaleWithPayments[],
  rangeFilter: DateRangeFilter,
  todayIso = getTodayIsoDate()
): DashboardAnalytics {
  const bounds = resolveDateRangeBounds(rangeFilter, todayIso);

  let totalSalesValueCents = 0;
  let cashCollectedCents = 0;
  let realizedInterestCents = 0;
  let expectedRemainingInterestCents = 0;
  let outstandingBalanceCents = 0;
  let overdueAmountCents = 0;
  let overdueCount = 0;
  let carsSold = 0;
  let activePlans = 0;

  const monthlyMap = new Map<
    string,
    { realizedCents: number; collectedCents: number; expectedCents: number }
  >();
  const vehicleMap = new Map<
    string,
    { realizedCents: number; remainingCents: number }
  >();
  const upcomingAndOverdue: EnrichedPaymentItem[] = [];

  for (const sale of sales) {
    if (sale.deleted_at) continue;
    const saleDateIso = (sale.created_at || todayIso).slice(0, 10);
    if (isDateWithin(saleDateIso, bounds)) {
      carsSold++;
      totalSalesValueCents += toCents(Number(sale.contract_price));
    }
    if (sale.status === "active") {
      activePlans++;
    }

    const vKey = sale.vehicle_title || "Vehicle";
    const vEntry = vehicleMap.get(vKey) || {
      realizedCents: 0,
      remainingCents: 0,
    };

    for (const p of sale.payments) {
      if (isPaymentExcludedUnpaidRepo(p, sale)) continue;

      const { state, daysUntilDue } = getPaymentRowState(p, todayIso);

      // Expected scheduled amount in due month
      if (isDateWithin(p.due_date, bounds)) {
        const dueM = getMonthKey(p.due_date);
        const mEntry = monthlyMap.get(dueM) || {
          realizedCents: 0,
          collectedCents: 0,
          expectedCents: 0,
        };
        mEntry.expectedCents += toCents(Number(p.amount));
        monthlyMap.set(dueM, mEntry);
      }

      if (p.status === "paid") {
        const paidDate = p.paid_at || p.due_date;
        if (isDateWithin(paidDate, bounds)) {
          const receivedCents = toCents(
            Number(p.amount_received ?? p.amount)
          );
          const intCents = toCents(Number(p.interest_portion));
          cashCollectedCents += receivedCents;
          realizedInterestCents += intCents;
          vEntry.realizedCents += intCents;

          const paidM = getMonthKey(paidDate);
          const mEntry = monthlyMap.get(paidM) || {
            realizedCents: 0,
            collectedCents: 0,
            expectedCents: 0,
          };
          mEntry.collectedCents += receivedCents;
          mEntry.realizedCents += intCents;
          monthlyMap.set(paidM, mEntry);
        }
      } else if (p.status === "pending") {
        const amtCents = toCents(Number(p.amount));
        const intCents = toCents(Number(p.interest_portion));

        if (isDateWithin(p.due_date, bounds)) {
          outstandingBalanceCents += amtCents;
          expectedRemainingInterestCents += intCents;
          vEntry.remainingCents += intCents;

          if (p.due_date < todayIso) {
            overdueAmountCents += amtCents;
            overdueCount++;
          }
        }

        // Upcoming (next 14 days) & overdue list is always actionable regardless of historical filter
        if (daysUntilDue <= 14) {
          upcomingAndOverdue.push({
            payment: p,
            sale,
            rowState: state,
            daysUntilDue,
            installmentLabel: formatInstallmentLabel(
              p,
              sale.installments_count
            ),
            scheduledMonthKey: getMonthKey(p.due_date),
            paidMonthKey: null,
          });
        }
      }
    }

    if (vEntry.realizedCents > 0 || vEntry.remainingCents > 0) {
      vehicleMap.set(vKey, vEntry);
    }
  }

  upcomingAndOverdue.sort((a, b) =>
    a.payment.due_date.localeCompare(b.payment.due_date)
  );

  const monthlyChart = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, val]) => ({
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      realizedInterest: fromCents(val.realizedCents),
      collected: fromCents(val.collectedCents),
      expected: fromCents(val.expectedCents),
    }));

  const interestByVehicle = Array.from(vehicleMap.entries())
    .map(([vehicleTitle, val]) => ({
      vehicleTitle,
      realized: fromCents(val.realizedCents),
      remaining: fromCents(val.remainingCents),
    }))
    .sort((a, b) => b.realized + b.remaining - (a.realized + a.remaining))
    .slice(0, 10);

  return {
    kpis: {
      totalSalesValue: fromCents(totalSalesValueCents),
      cashCollected: fromCents(cashCollectedCents),
      realizedInterest: fromCents(realizedInterestCents),
      expectedRemainingInterest: fromCents(expectedRemainingInterestCents),
      outstandingBalance: fromCents(outstandingBalanceCents),
      overdueAmount: fromCents(overdueAmountCents),
      overdueCount,
      carsSold,
      activePlans,
    },
    monthlyChart,
    interestByVehicle,
    upcomingAndOverdue,
  };
}

function makeEmptyMonthRow(
  monthKey: string,
  currentMonthKey: string
): MonthlyInterestRow {
  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    year: monthKey.slice(0, 4),
    isCurrentMonth: monthKey === currentMonthKey,
    paymentsDueCount: 0,
    totalAmountDue: 0,
    totalInterestDue: 0,
    principalDue: 0,
    amountCollected: 0,
    interestRealized: 0,
    interestPending: 0,
    overdueInterest: 0,
    progressPercent: 0,
    drilldownItems: [],
  };
}

/**
 * Generates the Monthly Interest Report across ALL cars from the earliest sale
 * through the last scheduled payment (future months included).
 * - Scheduled columns group by due_date month.
 * - Realized interest & amount collected count in the month of paid_at.
 */
export function computeMonthlyInterestReport(
  sales: SaleWithPayments[],
  todayIso = getTodayIsoDate()
): MonthlyInterestReport {
  const currentMonthKey = getMonthKey(todayIso);
  const nextMonthKey = getMonthKey(addMonthsIso(`${currentMonthKey}-01`, 1));

  let minKey = currentMonthKey;
  let maxKey = nextMonthKey;

  const activeItems: EnrichedPaymentItem[] = [];

  for (const sale of sales) {
    if (sale.deleted_at) continue;
    if (sale.created_at) {
      const saleM = getMonthKey(sale.created_at.slice(0, 10));
      if (saleM < minKey) minKey = saleM;
    }

    for (const p of sale.payments) {
      if (isPaymentExcludedUnpaidRepo(p, sale)) continue;
      const dueM = getMonthKey(p.due_date);
      if (dueM < minKey) minKey = dueM;
      if (dueM > maxKey) maxKey = dueM;

      const paidM = p.status === "paid" && p.paid_at ? getMonthKey(p.paid_at) : null;
      if (paidM) {
        if (paidM < minKey) minKey = paidM;
        if (paidM > maxKey) maxKey = paidM;
      }

      const { state, daysUntilDue } = getPaymentRowState(p, todayIso);
      activeItems.push({
        payment: p,
        sale,
        rowState: state,
        daysUntilDue,
        installmentLabel: formatInstallmentLabel(p, sale.installments_count),
        scheduledMonthKey: dueM,
        paidMonthKey: paidM,
      });
    }
  }

  const allMonthKeys = enumerateMonthKeys(minKey, maxKey);
  const bucketMap = new Map<
    string,
    {
      paymentsDueCount: number;
      totalAmountDueCents: number;
      totalInterestDueCents: number;
      principalDueCents: number;
      amountCollectedCents: number;
      interestRealizedCents: number;
      interestPendingCents: number;
      overdueInterestCents: number;
      drilldownItems: MonthlyInterestRow["drilldownItems"];
    }
  >();

  for (const key of allMonthKeys) {
    bucketMap.set(key, {
      paymentsDueCount: 0,
      totalAmountDueCents: 0,
      totalInterestDueCents: 0,
      principalDueCents: 0,
      amountCollectedCents: 0,
      interestRealizedCents: 0,
      interestPendingCents: 0,
      overdueInterestCents: 0,
      drilldownItems: [],
    });
  }

  for (const item of activeItems) {
    const p = item.payment;
    const dueBucket = bucketMap.get(item.scheduledMonthKey);

    // Scheduled metrics stay anchored to the due_date month
    if (dueBucket) {
      const schedAmountCents = toCents(Number(p.amount));
      const schedInterestCents = toCents(
        Number(
          p.status === "paid" &&
            p.original_interest_portion !== null &&
            p.original_interest_portion !== undefined
            ? p.original_interest_portion
            : p.interest_portion
        )
      );
      const schedPrincipalCents = Math.max(
        0,
        schedAmountCents - schedInterestCents
      );

      dueBucket.paymentsDueCount += 1;
      dueBucket.totalAmountDueCents += schedAmountCents;
      dueBucket.totalInterestDueCents += schedInterestCents;
      dueBucket.principalDueCents += schedPrincipalCents;

      if (p.status === "pending") {
        if (p.due_date < todayIso) {
          dueBucket.overdueInterestCents += toCents(Number(p.interest_portion));
        } else {
          dueBucket.interestPendingCents += toCents(Number(p.interest_portion));
        }
      }

      const isPaidSameMonth =
        p.status === "paid" && item.paidMonthKey === item.scheduledMonthKey;
      dueBucket.drilldownItems.push({
        ...item,
        matchType: isPaidSameMonth ? "due_and_paid" : "due_only",
      });
    }

    // Realized cash & realized interest count in the month of paid_at
    if (p.status === "paid") {
      const realizedKey = item.paidMonthKey || item.scheduledMonthKey;
      const paidBucket = bucketMap.get(realizedKey);
      if (paidBucket) {
        paidBucket.amountCollectedCents += toCents(
          Number(p.amount_received ?? p.amount)
        );
        paidBucket.interestRealizedCents += toCents(Number(p.interest_portion));

        if (realizedKey !== item.scheduledMonthKey) {
          paidBucket.drilldownItems.push({
            ...item,
            matchType: "paid_other_month",
          });
        }
      }
    }
  }

  const rows: MonthlyInterestRow[] = allMonthKeys.map((monthKey) => {
    const b = bucketMap.get(monthKey)!;
    b.drilldownItems.sort((a, c) =>
      a.payment.due_date.localeCompare(c.payment.due_date)
    );
    const progressPercent =
      b.totalAmountDueCents > 0
        ? Math.min(
            100,
            Math.round((b.amountCollectedCents / b.totalAmountDueCents) * 100)
          )
        : b.amountCollectedCents > 0
          ? 100
          : 0;

    return {
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      year: monthKey.slice(0, 4),
      isCurrentMonth: monthKey === currentMonthKey,
      paymentsDueCount: b.paymentsDueCount,
      totalAmountDue: fromCents(b.totalAmountDueCents),
      totalInterestDue: fromCents(b.totalInterestDueCents),
      principalDue: fromCents(b.principalDueCents),
      amountCollected: fromCents(b.amountCollectedCents),
      interestRealized: fromCents(b.interestRealizedCents),
      interestPending: fromCents(b.interestPendingCents),
      overdueInterest: fromCents(b.overdueInterestCents),
      progressPercent,
      drilldownItems: b.drilldownItems,
    };
  });

  const totalsCents = rows.reduce(
    (acc, r) => ({
      paymentsDueCount: acc.paymentsDueCount + r.paymentsDueCount,
      totalAmountDue: acc.totalAmountDue + toCents(r.totalAmountDue),
      totalInterestDue: acc.totalInterestDue + toCents(r.totalInterestDue),
      principalDue: acc.principalDue + toCents(r.principalDue),
      amountCollected: acc.amountCollected + toCents(r.amountCollected),
      interestRealized: acc.interestRealized + toCents(r.interestRealized),
      interestPending: acc.interestPending + toCents(r.interestPending),
      overdueInterest: acc.overdueInterest + toCents(r.overdueInterest),
    }),
    {
      paymentsDueCount: 0,
      totalAmountDue: 0,
      totalInterestDue: 0,
      principalDue: 0,
      amountCollected: 0,
      interestRealized: 0,
      interestPending: 0,
      overdueInterest: 0,
    }
  );

  const thisMonth =
    rows.find((r) => r.monthKey === currentMonthKey) ||
    makeEmptyMonthRow(currentMonthKey, currentMonthKey);
  const nextMonth =
    rows.find((r) => r.monthKey === nextMonthKey) ||
    makeEmptyMonthRow(nextMonthKey, currentMonthKey);

  const availableYears = Array.from(new Set(rows.map((r) => r.year))).sort();

  return {
    rows,
    thisMonth,
    nextMonth,
    totals: {
      paymentsDueCount: totalsCents.paymentsDueCount,
      totalAmountDue: fromCents(totalsCents.totalAmountDue),
      totalInterestDue: fromCents(totalsCents.totalInterestDue),
      principalDue: fromCents(totalsCents.principalDue),
      amountCollected: fromCents(totalsCents.amountCollected),
      interestRealized: fromCents(totalsCents.interestRealized),
      interestPending: fromCents(totalsCents.interestPending),
      overdueInterest: fromCents(totalsCents.overdueInterest),
      progressPercent:
        totalsCents.totalAmountDue > 0
          ? Math.min(
              100,
              Math.round(
                (totalsCents.amountCollected / totalsCents.totalAmountDue) * 100
              )
            )
          : 0,
    },
    availableYears,
  };
}

export function buildForecastSeries(
  report: MonthlyInterestReport,
  horizonMonths: 12 | 24,
  yearFilter: string,
  todayIso = getTodayIsoDate()
): Array<{
  monthKey: string;
  monthLabel: string;
  realized: number;
  pending: number;
  overdue: number;
}> {
  if (yearFilter !== "all") {
    return report.rows
      .filter((r) => r.year === yearFilter)
      .map((r) => ({
        monthKey: r.monthKey,
        monthLabel: r.monthLabel,
        realized: r.interestRealized,
        pending: r.interestPending,
        overdue: r.overdueInterest,
      }));
  }

  const startKey = getMonthKey(todayIso);
  const endKey = getMonthKey(
    addMonthsIso(`${startKey}-01`, horizonMonths - 1)
  );
  const keys = enumerateMonthKeys(startKey, endKey);
  const rowMap = new Map(report.rows.map((r) => [r.monthKey, r]));

  return keys.map((key) => {
    const r = rowMap.get(key);
    return {
      monthKey: key,
      monthLabel: formatMonthLabel(key),
      realized: r ? r.interestRealized : 0,
      pending: r ? r.interestPending : 0,
      overdue: r ? r.overdueInterest : 0,
    };
  });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  // Neutralize CSV formula injection if opened in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getRowHighlightClass(state: DerivedPaymentRowState): string {
  switch (state) {
    case "paid":
      return "bg-emerald-500/[0.08] border-emerald-500/25";
    case "overdue":
      return "bg-red-500/[0.11] border-red-500/35";
    case "due_soon":
      return "bg-amber-500/[0.10] border-amber-500/35";
    case "void":
      return "bg-slate-900/60 border-slate-800/80 opacity-65";
    default:
      return "bg-[#0F172A]/40 border-slate-800/80";
  }
}

export function round2(n: number): number {
  return roundMoney(n);
}
