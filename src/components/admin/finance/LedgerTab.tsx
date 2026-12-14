"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Search,
} from "lucide-react";
import {
  PaymentSwitchButton,
  type PaymentActionModalState,
} from "@/components/admin/PaymentSwitchControl";
import {
  formatUsd,
  fromCents,
  getTodayIsoDate,
  toCents,
} from "@/lib/finance";
import {
  buildCsvContent,
  flattenAllPayments,
  getRowHighlightClass,
  triggerCsvDownload,
} from "@/lib/finance-analytics";
import type { SaleWithPayments } from "@/types/finance";

interface LedgerTabProps {
  sales: SaleWithPayments[];
  busyPaymentIds: Set<string>;
  onOpenPaymentModal: (state: PaymentActionModalState) => void;
}

type SortField = "due_date" | "amount" | "interest" | "status" | "sequence";
const PAGE_SIZE = 25;

export function LedgerTab({
  sales,
  busyPaymentIds,
  onOpenPaymentModal,
}: LedgerTabProps) {
  const todayIso = getTodayIsoDate();
  const allItems = useMemo(
    () => flattenAllPayments(sales, todayIso),
    [sales, todayIso]
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [customerFilter, setCustomerFilter] = useState<string>("all");
  const [vehicleFilter, setVehicleFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [sortField, setSortField] = useState<SortField>("due_date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const uniqueCustomers = useMemo(
    () => Array.from(new Set(sales.map((s) => s.customer_name))).sort(),
    [sales]
  );
  const uniqueVehicles = useMemo(
    () => Array.from(new Set(sales.map((s) => s.vehicle_title))).sort(),
    [sales]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allItems.filter((item) => {
      const { payment, sale, rowState } = item;

      if (q) {
        const hay = `${sale.vehicle_title} ${sale.customer_name} ${sale.customer_phone} ${payment.due_date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (statusFilter === "paid" && payment.status !== "paid") return false;
      if (statusFilter === "pending" && payment.status !== "pending") return false;
      if (statusFilter === "overdue" && rowState !== "overdue") return false;
      if (statusFilter === "due_soon" && rowState !== "due_soon") return false;
      if (statusFilter === "void" && payment.status !== "void") return false;

      if (customerFilter !== "all" && sale.customer_name !== customerFilter) {
        return false;
      }
      if (vehicleFilter !== "all" && sale.vehicle_title !== vehicleFilter) {
        return false;
      }
      if (dateFrom && payment.due_date < dateFrom) return false;
      if (dateTo && payment.due_date > dateTo) return false;

      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === "due_date") {
        cmp = a.payment.due_date.localeCompare(b.payment.due_date);
      } else if (sortField === "amount") {
        cmp = Number(a.payment.amount) - Number(b.payment.amount);
      } else if (sortField === "interest") {
        cmp =
          Number(a.payment.interest_portion) -
          Number(b.payment.interest_portion);
      } else if (sortField === "status") {
        cmp = a.rowState.localeCompare(b.rowState);
      } else if (sortField === "sequence") {
        cmp = a.payment.sequence - b.payment.sequence;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return list;
  }, [
    allItems,
    search,
    statusFilter,
    customerFilter,
    vehicleFilter,
    dateFrom,
    dateTo,
    sortField,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  // Totals exclude voided rows & unpaid installments of repossessed sales
  const totals = useMemo(() => {
    let amountCents = 0;
    let collectedCents = 0;
    let interestCents = 0;
    let realizedInterestCents = 0;
    let principalCents = 0;

    for (const item of filtered) {
      const { payment, sale } = item;
      if (payment.status === "void") continue;
      if (sale.status === "repossessed" && payment.status !== "paid") continue;

      const amt =
        payment.status === "paid" && payment.amount_received !== null
          ? Number(payment.amount_received)
          : Number(payment.amount);
      amountCents += toCents(amt);
      interestCents += toCents(Number(payment.interest_portion));
      principalCents += toCents(Number(payment.principal_portion));

      if (payment.status === "paid") {
        collectedCents += toCents(amt);
        realizedInterestCents += toCents(Number(payment.interest_portion));
      }
    }

    return {
      amount: fromCents(amountCents),
      collected: fromCents(collectedCents),
      interest: fromCents(interestCents),
      realizedInterest: fromCents(realizedInterestCents),
      principal: fromCents(principalCents),
    };
  }, [filtered]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Due Date",
      "Paid Date",
      "Vehicle",
      "Customer",
      "Phone",
      "Installment",
      "Scheduled Amount (USD)",
      "Amount Received (USD)",
      "Interest Portion (USD)",
      "Principal Portion (USD)",
      "Status",
      "Marked By",
      "Void Reason",
    ];
    const rows = filtered.map(({ payment, sale, installmentLabel, rowState }) => [
      payment.due_date,
      payment.paid_at || "",
      sale.vehicle_title,
      sale.customer_name,
      sale.customer_phone,
      installmentLabel,
      Number(payment.amount).toFixed(2),
      payment.amount_received !== null
        ? Number(payment.amount_received).toFixed(2)
        : "",
      Number(payment.interest_portion).toFixed(2),
      Number(payment.principal_portion).toFixed(2),
      rowState,
      payment.marked_by || "",
      payment.void_reason || "",
    ]);

    triggerCsvDownload(
      `carlos-payments-ledger-${todayIso}.csv`,
      buildCsvContent(headers, rows)
    );
  };

  return (
    <div className="space-y-4">
      {/* Filters & Export Bar */}
      <div className="print:hidden space-y-3 rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-extrabold text-white sm:text-base">
              Payments Ledger ({filtered.length} rows)
            </h3>
            <p className="text-[11px] text-slate-400">
              Search, filter, sort, toggle payment switches, export CSV, or print.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/15 px-3 py-1.5 text-xs font-bold text-blue-300 transition hover:bg-blue-600 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0A1220] px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-blue-500 hover:text-white"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print View</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search car, customer, phone..."
              className="w-full rounded-xl border border-slate-700 bg-[#0A1220] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid (ON)</option>
            <option value="pending">Pending (OFF)</option>
            <option value="overdue">Overdue</option>
            <option value="due_soon">Due Within 7d</option>
            <option value="void">Voided</option>
          </select>

          <select
            aria-label="Filter by customer"
            value={customerFilter}
            onChange={(e) => {
              setCustomerFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Customers</option>
            {uniqueCustomers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by vehicle"
            value={vehicleFilter}
            onChange={(e) => {
              setVehicleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Vehicles</option>
            {uniqueVehicles.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="date"
              aria-label="Due date from"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-2 py-2 text-[11px] text-white"
            />
            <input
              type="date"
              aria-label="Due date to"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-2 py-2 text-[11px] text-white"
            />
          </div>
        </div>
      </div>

      {/* Ledger Table & Mobile Cards */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5 print:border-slate-300 print:bg-white print:text-black">
        <div className="mb-3 hidden print:block">
          <h2 className="text-lg font-bold">
            Carlos Auto Dealership — Finance Payments Ledger ({todayIso})
          </h2>
          <p className="text-xs">
            Filtered Rows: {filtered.length} | Collected:{" "}
            {formatUsd(totals.collected)} | Realized Interest:{" "}
            {formatUsd(totals.realizedInterest)}
          </p>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block print:block">
          <table className="w-full min-w-[900px] text-left text-xs print:min-w-0">
            <thead>
              <tr className="border-b border-slate-800 text-[10.5px] uppercase tracking-wider text-slate-400 print:border-slate-300 print:text-slate-700">
                <th className="py-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("due_date")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Due Date</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3">Vehicle</th>
                <th className="py-2.5 pr-3">Customer</th>
                <th className="py-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("sequence")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>#</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("amount")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Amount</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("interest")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Interest</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3 text-right">Principal</th>
                <th className="sticky right-0 z-10 bg-[#111B2E] py-2.5 pl-3 text-right shadow-[-8px_0_12px_rgba(9,17,30,0.75)] print:static print:bg-transparent print:shadow-none">
                  Paid Switch
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/75 print:divide-slate-200">
              {pageItems.map(({ payment, sale, rowState, installmentLabel }) => (
                <tr key={payment.id} className={getRowHighlightClass(rowState)}>
                  <td className="py-3 pr-3 font-medium text-slate-200 print:text-black">
                    {payment.due_date}
                  </td>
                  <td className="py-3 pr-3 font-bold text-white print:text-black">
                    {sale.vehicle_title}
                  </td>
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-slate-200 print:text-black">
                      {sale.customer_name}
                    </p>
                    <p className="text-[10.5px] text-slate-400 print:text-slate-600">
                      {sale.customer_phone}
                    </p>
                  </td>
                  <td className="py-3 pr-3 text-slate-300 print:text-black">
                    {installmentLabel}
                  </td>
                  <td className="py-3 pr-3 text-right font-bold text-white print:text-black">
                    {formatUsd(
                      Number(
                        payment.status === "paid" &&
                          payment.amount_received !== null
                          ? payment.amount_received
                          : payment.amount
                      )
                    )}
                  </td>
                  <td className="py-3 pr-3 text-right font-bold text-emerald-400 print:text-black">
                    {formatUsd(Number(payment.interest_portion))}
                  </td>
                  <td className="py-3 pr-3 text-right text-slate-300 print:text-black">
                    {formatUsd(Number(payment.principal_portion))}
                  </td>
                  <td className="sticky right-0 z-10 bg-[#111B2E]/95 py-3 pl-3 text-right shadow-[-8px_0_12px_rgba(9,17,30,0.75)] print:static print:bg-transparent print:shadow-none">
                    <div className="print:hidden">
                      <PaymentSwitchButton
                        payment={payment}
                        sale={sale}
                        busy={busyPaymentIds.has(payment.id)}
                        onOpenModal={onOpenPaymentModal}
                      />
                    </div>
                    <span className="hidden text-xs font-bold uppercase print:inline">
                      {payment.status === "paid"
                        ? `PAID (${payment.paid_at || ""})`
                        : rowState}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-700 bg-[#0A1220] font-extrabold text-white print:bg-slate-100 print:text-black">
                <td colSpan={4} className="py-3 pl-2 pr-3">
                  FILTERED TOTALS (excl. void &amp; unpaid repo)
                </td>
                <td className="py-3 pr-3 text-right">
                  {formatUsd(totals.amount)}
                </td>
                <td className="py-3 pr-3 text-right text-emerald-400 print:text-black">
                  {formatUsd(totals.interest)}
                </td>
                <td className="py-3 pr-3 text-right">
                  {formatUsd(totals.principal)}
                </td>
                <td className="py-3 pr-2 text-right text-[11px] text-emerald-300 print:text-black">
                  Realized: {formatUsd(totals.realizedInterest)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 md:hidden print:hidden">
          {pageItems.map(({ payment, sale, rowState, installmentLabel }) => (
            <div
              key={payment.id}
              className={`rounded-xl border p-3.5 ${getRowHighlightClass(rowState)}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">
                    {sale.vehicle_title}
                  </p>
                  <p className="text-xs text-slate-300">
                    {sale.customer_name} · {installmentLabel}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Due {payment.due_date}
                  </p>
                </div>
                <PaymentSwitchButton
                  payment={payment}
                  sale={sale}
                  busy={busyPaymentIds.has(payment.id)}
                  onOpenModal={onOpenPaymentModal}
                />
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2 text-center text-[11px]">
                <div>
                  <p className="text-slate-400">Amount</p>
                  <p className="font-bold text-white">
                    {formatUsd(
                      Number(
                        payment.status === "paid" &&
                          payment.amount_received !== null
                          ? payment.amount_received
                          : payment.amount
                      )
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Interest</p>
                  <p className="font-bold text-emerald-400">
                    {formatUsd(Number(payment.interest_portion))}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Principal</p>
                  <p className="font-semibold text-slate-200">
                    {formatUsd(Number(payment.principal_portion))}
                  </p>
                </div>
              </div>
            </div>
          ))}

          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs">
            <div className="flex justify-between font-bold text-white">
              <span>Filtered Total</span>
              <span>{formatUsd(totals.amount)}</span>
            </div>
            <div className="mt-1 flex justify-between text-emerald-300">
              <span>Realized Interest</span>
              <span>{formatUsd(totals.realizedInterest)}</span>
            </div>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-300 print:hidden">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0A1220] px-2.5 py-1.5 font-bold disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0A1220] px-2.5 py-1.5 font-bold disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
