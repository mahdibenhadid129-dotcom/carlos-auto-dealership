"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  Phone,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  PaymentSwitchButton,
  type PaymentActionModalState,
} from "@/components/admin/PaymentSwitchControl";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  buildCustomerCallHref,
  formatUsd,
  getTodayIsoDate,
} from "@/lib/finance";
import {
  buildCsvContent,
  buildForecastSeries,
  computeMonthlyInterestReport,
  getRowHighlightClass,
  triggerCsvDownload,
} from "@/lib/finance-analytics";
import { buildWhatsAppUrl } from "@/lib/validation";
import type { SaleWithPayments } from "@/types/finance";

interface MonthlyInterestTabProps {
  sales: SaleWithPayments[];
  busyPaymentIds: Set<string>;
  onOpenPaymentModal: (state: PaymentActionModalState) => void;
}

export function MonthlyInterestTab({
  sales,
  busyPaymentIds,
  onOpenPaymentModal,
}: MonthlyInterestTabProps) {
  const todayIso = getTodayIsoDate();
  const report = useMemo(
    () => computeMonthlyInterestReport(sales, todayIso),
    [sales, todayIso]
  );

  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(
    report.thisMonth.monthKey
  );
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [forecastHorizon, setForecastHorizon] = useState<12 | 24>(12);

  const visibleRows = useMemo(() => {
    if (yearFilter === "all") return report.rows;
    return report.rows.filter((r) => r.year === yearFilter);
  }, [report.rows, yearFilter]);

  const forecastData = useMemo(
    () => buildForecastSeries(report, forecastHorizon, yearFilter, todayIso),
    [report, forecastHorizon, yearFilter, todayIso]
  );

  const selectedMonthRow = useMemo(
    () => report.rows.find((r) => r.monthKey === selectedMonthKey) || null,
    [report.rows, selectedMonthKey]
  );

  const handleExportCsv = () => {
    const headers = [
      "Month",
      "Payments Due",
      "Total Amount Due (USD)",
      "Total Interest Due (USD)",
      "Principal Due (USD)",
      "Amount Collected (USD)",
      "Interest Realized (USD)",
      "Interest Pending (USD)",
      "Overdue Interest (USD)",
      "Progress (%)",
    ];
    const csvRows = visibleRows.map((r) => [
      r.monthLabel,
      r.paymentsDueCount,
      r.totalAmountDue.toFixed(2),
      r.totalInterestDue.toFixed(2),
      r.principalDue.toFixed(2),
      r.amountCollected.toFixed(2),
      r.interestRealized.toFixed(2),
      r.interestPending.toFixed(2),
      r.overdueInterest.toFixed(2),
      `${r.progressPercent}%`,
    ]);
    csvRows.push([
      "TOTALS",
      report.totals.paymentsDueCount,
      report.totals.totalAmountDue.toFixed(2),
      report.totals.totalInterestDue.toFixed(2),
      report.totals.principalDue.toFixed(2),
      report.totals.amountCollected.toFixed(2),
      report.totals.interestRealized.toFixed(2),
      report.totals.interestPending.toFixed(2),
      report.totals.overdueInterest.toFixed(2),
      `${report.totals.progressPercent}%`,
    ]);

    triggerCsvDownload(
      `carlos-monthly-interest-${yearFilter}.csv`,
      buildCsvContent(headers, csvRows)
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards: This Month & Next Month */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { title: "This Month", row: report.thisMonth, badge: "CURRENT" },
          { title: "Next Month", row: report.nextMonth, badge: "UPCOMING" },
        ].map(({ title, row, badge }) => (
          <div
            key={title}
            className="rounded-2xl border border-blue-500/35 bg-[#111B2E] p-5 shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-400">
                  {title} · {row.monthLabel}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {row.paymentsDueCount} payment
                  {row.paymentsDueCount === 1 ? "" : "s"} due across all cars
                </p>
              </div>
              <span className="rounded-full bg-blue-500/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-blue-300">
                {badge}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-2.5">
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Due Total
                </p>
                <p className="mt-0.5 text-sm font-black text-white">
                  {formatUsd(row.totalAmountDue)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-emerald-300">
                  Interest Realized
                </p>
                <p className="mt-0.5 text-sm font-black text-emerald-300">
                  {formatUsd(row.interestRealized)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-2.5">
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Interest Pending
                </p>
                <p className="mt-0.5 text-sm font-black text-blue-300">
                  {formatUsd(row.interestPending)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-2.5">
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Overdue Int.
                </p>
                <p
                  className={`mt-0.5 text-sm font-black ${
                    row.overdueInterest > 0 ? "text-red-400" : "text-slate-300"
                  }`}
                >
                  {formatUsd(row.overdueInterest)}
                </p>
              </div>
            </div>

            <div className="mt-3">
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>Collected: {formatUsd(row.amountCollected)}</span>
                <span className="font-bold text-blue-300">
                  {row.progressPercent}%
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${row.progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Forecast Chart (Recharts) + Year Filter + CSV Export */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-white sm:text-base">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <span>Monthly Interest Forecast (All Vehicles)</span>
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Stacked interest by month (Realized in paid month / Pending / Overdue), including down payments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#0A1220] px-3 py-1.5 text-xs font-bold text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Years</option>
              {report.availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            {yearFilter === "all" && (
              <div className="inline-flex rounded-lg border border-slate-700 bg-[#0A1220] p-0.5">
                {([12, 24] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setForecastHorizon(m)}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                      forecastHorizon === m
                        ? "bg-blue-600 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {m}M
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/15 px-3 py-1.5 text-xs font-bold text-blue-300 transition hover:bg-blue-600 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={forecastData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
              />
              <YAxis
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(v) => `$${v}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#09111E",
                  borderColor: "#334155",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
                formatter={(val, name) => [formatUsd(Number(val)), String(name)]}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar
                dataKey="realized"
                name="Realized Interest"
                stackId="interest"
                fill="#10B981"
              />
              <Bar
                dataKey="pending"
                name="Pending Interest"
                stackId="interest"
                fill="#2563EB"
              />
              <Bar
                dataKey="overdue"
                name="Overdue Interest"
                stackId="interest"
                fill="#EF4444"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* All-Cars Monthly Table (Desktop scrollable + Mobile cards) */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-white sm:text-base">
              <Calendar className="h-4 w-4 text-blue-400" />
              <span>Monthly Interest Breakdown (Earliest Sale to Final Payment)</span>
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Click any month row to inspect &amp; toggle every payment due or paid in that month.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            {visibleRows.length} month{visibleRows.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10.5px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Month</th>
                <th className="py-2.5 pr-3 text-right"># Due</th>
                <th className="py-2.5 pr-3 text-right">Amount Due</th>
                <th className="py-2.5 pr-3 text-right">Interest Due</th>
                <th className="py-2.5 pr-3 text-right">Principal Due</th>
                <th className="py-2.5 pr-3 text-right">Collected</th>
                <th className="py-2.5 pr-3 text-right">Realized Int.</th>
                <th className="py-2.5 pr-3 text-right">Pending Int.</th>
                <th className="py-2.5 pr-3 text-right">Overdue Int.</th>
                <th className="py-2.5 text-right">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {visibleRows.map((row) => {
                const isSelected = selectedMonthKey === row.monthKey;
                return (
                  <tr
                    key={row.monthKey}
                    onClick={() =>
                      setSelectedMonthKey(isSelected ? null : row.monthKey)
                    }
                    className={`cursor-pointer transition ${
                      row.isCurrentMonth
                        ? "bg-blue-600/15 hover:bg-blue-600/20"
                        : isSelected
                          ? "bg-slate-800/70"
                          : "hover:bg-slate-800/35"
                    }`}
                  >
                    <td className="py-3 pr-3 font-bold text-white">
                      <span className="inline-flex items-center gap-1.5">
                        {isSelected ? (
                          <ChevronUp className="h-3.5 w-3.5 text-blue-400" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                        )}
                        <span>{row.monthLabel}</span>
                        {row.isCurrentMonth && (
                          <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                            Now
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-right text-slate-200">
                      {row.paymentsDueCount}
                    </td>
                    <td className="py-3 pr-3 text-right font-semibold text-white">
                      {formatUsd(row.totalAmountDue)}
                    </td>
                    <td className="py-3 pr-3 text-right font-semibold text-blue-300">
                      {formatUsd(row.totalInterestDue)}
                    </td>
                    <td className="py-3 pr-3 text-right text-slate-300">
                      {formatUsd(row.principalDue)}
                    </td>
                    <td className="py-3 pr-3 text-right font-bold text-white">
                      {formatUsd(row.amountCollected)}
                    </td>
                    <td className="py-3 pr-3 text-right font-extrabold text-emerald-400">
                      {formatUsd(row.interestRealized)}
                    </td>
                    <td className="py-3 pr-3 text-right text-sky-300">
                      {formatUsd(row.interestPending)}
                    </td>
                    <td
                      className={`py-3 pr-3 text-right font-bold ${
                        row.overdueInterest > 0
                          ? "text-red-400"
                          : "text-slate-500"
                      }`}
                    >
                      {formatUsd(row.overdueInterest)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="ml-auto flex w-24 items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${row.progressPercent}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-[10.5px] font-bold text-slate-300">
                          {row.progressPercent}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-700 bg-[#0A1220] font-extrabold text-white">
                <td className="py-3 pl-2 pr-3">ALL MONTHS TOTAL</td>
                <td className="py-3 pr-3 text-right">
                  {report.totals.paymentsDueCount}
                </td>
                <td className="py-3 pr-3 text-right">
                  {formatUsd(report.totals.totalAmountDue)}
                </td>
                <td className="py-3 pr-3 text-right text-blue-300">
                  {formatUsd(report.totals.totalInterestDue)}
                </td>
                <td className="py-3 pr-3 text-right">
                  {formatUsd(report.totals.principalDue)}
                </td>
                <td className="py-3 pr-3 text-right">
                  {formatUsd(report.totals.amountCollected)}
                </td>
                <td className="py-3 pr-3 text-right text-emerald-400">
                  {formatUsd(report.totals.interestRealized)}
                </td>
                <td className="py-3 pr-3 text-right text-sky-300">
                  {formatUsd(report.totals.interestPending)}
                </td>
                <td className="py-3 pr-3 text-right text-red-400">
                  {formatUsd(report.totals.overdueInterest)}
                </td>
                <td className="py-3 pr-2 text-right">
                  {report.totals.progressPercent}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Mobile Month Cards (Zero horizontal overflow) */}
        <div className="mt-4 space-y-2.5 lg:hidden">
          {visibleRows.map((row) => {
            const isSelected = selectedMonthKey === row.monthKey;
            return (
              <button
                key={row.monthKey}
                type="button"
                onClick={() =>
                  setSelectedMonthKey(isSelected ? null : row.monthKey)
                }
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  row.isCurrentMonth
                    ? "border-blue-500/60 bg-blue-600/15"
                    : isSelected
                      ? "border-blue-400/50 bg-[#152238]"
                      : "border-slate-800 bg-[#0A1220]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-white">
                    {row.monthLabel}{" "}
                    {row.isCurrentMonth && (
                      <span className="ml-1 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] uppercase text-white">
                        Current
                      </span>
                    )}
                  </span>
                  <span className="text-xs font-bold text-slate-300">
                    {row.paymentsDueCount} due · {row.progressPercent}%
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-400">Amount Due: </span>
                    <strong className="text-white">
                      {formatUsd(row.totalAmountDue)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Collected: </span>
                    <strong className="text-white">
                      {formatUsd(row.amountCollected)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Realized Int: </span>
                    <strong className="text-emerald-400">
                      {formatUsd(row.interestRealized)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Pending / Overdue: </span>
                    <strong className="text-blue-300">
                      {formatUsd(row.interestPending)}
                    </strong>
                    {row.overdueInterest > 0 && (
                      <span className="text-red-400">
                        {" "}
                        / {formatUsd(row.overdueInterest)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Month Drill-Down Panel */}
      {selectedMonthRow && (
        <div className="rounded-2xl border border-blue-500/40 bg-[#0D1628] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-400">
                Month Drill-Down
              </p>
              <h3 className="mt-0.5 text-base font-black text-white">
                {selectedMonthRow.monthLabel} — {selectedMonthRow.drilldownItems.length}{" "}
                Payment{selectedMonthRow.drilldownItems.length === 1 ? "" : "s"}
              </h3>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="text-slate-300">
                Due: <strong className="text-white">{formatUsd(selectedMonthRow.totalAmountDue)}</strong>
              </span>
              <span className="text-emerald-300">
                Realized Int.:{" "}
                <strong>{formatUsd(selectedMonthRow.interestRealized)}</strong>
              </span>
            </div>
          </div>

          {selectedMonthRow.drilldownItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No payments scheduled or paid in {selectedMonthRow.monthLabel}.
            </p>
          ) : (
            <>
              {/* Desktop Horizontally Scrollable Table with Sticky Switch Column */}
              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="w-full min-w-[880px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10.5px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3">Car</th>
                      <th className="py-2.5 pr-3">Customer &amp; Phone</th>
                      <th className="py-2.5 pr-3">Installment</th>
                      <th className="py-2.5 pr-3">Due / Paid</th>
                      <th className="py-2.5 pr-3 text-right">Amount</th>
                      <th className="py-2.5 pr-3 text-right">Interest</th>
                      <th className="py-2.5 pr-3">Follow Up</th>
                      <th className="sticky right-0 z-10 bg-[#0D1628] py-2.5 pl-3 text-right shadow-[-8px_0_12px_rgba(9,17,30,0.75)]">
                        Paid Switch
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/75">
                    {selectedMonthRow.drilldownItems.map((item) => {
                      const { payment, sale, rowState, installmentLabel } = item;
                      return (
                        <tr
                          key={`${selectedMonthRow.monthKey}-${payment.id}-${item.matchType}`}
                          className={getRowHighlightClass(rowState)}
                        >
                          <td className="py-3 pr-3 font-bold text-white">
                            {sale.vehicle_title}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-slate-100">
                              {sale.customer_name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {sale.customer_phone}
                            </p>
                          </td>
                          <td className="py-3 pr-3 font-semibold text-slate-200">
                            {installmentLabel}
                          </td>
                          <td className="py-3 pr-3 text-slate-300">
                            <p>Due: {payment.due_date}</p>
                            {item.matchType === "paid_other_month" && (
                              <p className="text-[10px] font-semibold text-emerald-300">
                                Paid in {selectedMonthRow.monthLabel} (sched.{" "}
                                {item.scheduledMonthKey})
                              </p>
                            )}
                            {payment.status === "paid" &&
                              item.paidMonthKey &&
                              item.paidMonthKey !== item.scheduledMonthKey &&
                              item.matchType !== "paid_other_month" && (
                                <p className="text-[10px] text-blue-300">
                                  Realized in {item.paidMonthKey}
                                </p>
                              )}
                          </td>
                          <td className="py-3 pr-3 text-right font-bold text-white">
                            {formatUsd(
                              Number(
                                payment.status === "paid" &&
                                  payment.amount_received !== null
                                  ? payment.amount_received
                                  : payment.amount
                              )
                            )}
                          </td>
                          <td className="py-3 pr-3 text-right font-bold text-emerald-400">
                            {formatUsd(Number(payment.interest_portion))}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-1.5">
                              <a
                                href={buildCustomerCallHref(sale.customer_phone)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-600/20 px-2 py-1 text-[11px] font-bold text-blue-200 hover:bg-blue-600 hover:text-white"
                              >
                                <Phone className="h-3 w-3" />
                                <span>Call</span>
                              </a>
                              <a
                                href={buildWhatsAppUrl(
                                  sale.customer_phone,
                                  undefined,
                                  `Hi ${sale.customer_name}, checking in from Carlos Auto Dealership regarding your ${installmentLabel} payment (${formatUsd(Number(payment.amount))}) for the ${sale.vehicle_title}.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#059669]"
                              >
                                <WhatsAppIcon className="h-3 w-3" />
                                <span>WA</span>
                              </a>
                            </div>
                          </td>
                          <td className="sticky right-0 z-10 bg-[#0D1628]/95 py-3 pl-3 text-right shadow-[-8px_0_12px_rgba(9,17,30,0.75)]">
                            <PaymentSwitchButton
                              payment={payment}
                              sale={sale}
                              busy={busyPaymentIds.has(payment.id)}
                              onOpenModal={onOpenPaymentModal}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Drill-Down Cards (Switch Top-Right) */}
              <div className="mt-4 space-y-3 md:hidden">
                {selectedMonthRow.drilldownItems.map((item) => {
                  const { payment, sale, rowState, installmentLabel } = item;
                  return (
                    <div
                      key={`${selectedMonthRow.monthKey}-${payment.id}-${item.matchType}`}
                      className={`rounded-xl border p-3.5 ${getRowHighlightClass(rowState)}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">
                            {sale.vehicle_title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-300">
                            {sale.customer_name} · {installmentLabel}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {sale.customer_phone} · Due {payment.due_date}
                          </p>
                        </div>
                        <PaymentSwitchButton
                          payment={payment}
                          sale={sale}
                          busy={busyPaymentIds.has(payment.id)}
                          onOpenModal={onOpenPaymentModal}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-xs">
                        <div>
                          <span className="text-slate-400">Amt: </span>
                          <strong className="text-white">
                            {formatUsd(
                              Number(
                                payment.status === "paid" &&
                                  payment.amount_received !== null
                                  ? payment.amount_received
                                  : payment.amount
                              )
                            )}
                          </strong>
                          <span className="mx-1.5 text-slate-600">|</span>
                          <span className="text-slate-400">Int: </span>
                          <strong className="text-emerald-400">
                            {formatUsd(Number(payment.interest_portion))}
                          </strong>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={buildCustomerCallHref(sale.customer_phone)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-600/20 px-2.5 py-1.5 text-[11px] font-bold text-blue-200"
                          >
                            <Phone className="h-3 w-3" />
                            <span>Call</span>
                          </a>
                          <a
                            href={buildWhatsAppUrl(
                              sale.customer_phone,
                              undefined,
                              `Hi ${sale.customer_name}, checking in from Carlos Auto Dealership regarding your ${installmentLabel} payment (${formatUsd(Number(payment.amount))}) for the ${sale.vehicle_title}.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-[11px] font-bold text-white"
                          >
                            <WhatsAppIcon className="h-3 w-3" />
                            <span>WA</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
