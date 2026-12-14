"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  DollarSign,
  Phone,
  TrendingUp,
  Wallet,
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
  computeDashboardAnalytics,
  getRowHighlightClass,
  type DateRangeFilter,
  type DateRangePreset,
} from "@/lib/finance-analytics";
import { buildWhatsAppUrl } from "@/lib/validation";
import type { SaleWithPayments } from "@/types/finance";

interface DashboardTabProps {
  sales: SaleWithPayments[];
  busyPaymentIds: Set<string>;
  onOpenPaymentModal: (state: PaymentActionModalState) => void;
}

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: "all_time", label: "All Time" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "this_year", label: "This Year" },
  { id: "custom", label: "Custom" },
];

export function DashboardTab({
  sales,
  busyPaymentIds,
  onOpenPaymentModal,
}: DashboardTabProps) {
  const [range, setRange] = useState<DateRangeFilter>({
    preset: "all_time",
    startDate: "",
    endDate: "",
  });

  const todayIso = getTodayIsoDate();
  const analytics = useMemo(
    () => computeDashboardAnalytics(sales, range, todayIso),
    [sales, range, todayIso]
  );

  const { kpis } = analytics;

  const kpiCards = [
    {
      label: "Total Sales Value",
      value: formatUsd(kpis.totalSalesValue),
      icon: DollarSign,
      accent: "text-white",
      border: "border-slate-700/75",
    },
    {
      label: "Cash Collected",
      value: formatUsd(kpis.cashCollected),
      icon: Wallet,
      accent: "text-blue-300",
      border: "border-blue-500/35",
    },
    {
      label: "Realized Interest (Profit)",
      value: formatUsd(kpis.realizedInterest),
      icon: TrendingUp,
      accent: "text-emerald-400",
      border: "border-emerald-500/40",
    },
    {
      label: "Expected Remaining Interest",
      value: formatUsd(kpis.expectedRemainingInterest),
      icon: Clock,
      accent: "text-sky-300",
      border: "border-slate-700/75",
    },
    {
      label: "Outstanding Balance",
      value: formatUsd(kpis.outstandingBalance),
      icon: CalendarClock,
      accent: "text-white",
      border: "border-slate-700/75",
    },
    {
      label: `Overdue (${kpis.overdueCount})`,
      value: formatUsd(kpis.overdueAmount),
      icon: AlertCircle,
      accent: kpis.overdueCount > 0 ? "text-red-400" : "text-slate-300",
      border:
        kpis.overdueCount > 0 ? "border-red-500/45" : "border-slate-700/75",
    },
    {
      label: "Cars Sold",
      value: String(kpis.carsSold),
      icon: Car,
      accent: "text-white",
      border: "border-slate-700/75",
    },
    {
      label: "Active Plans",
      value: String(kpis.activePlans),
      icon: CheckCircle2,
      accent: "text-blue-400",
      border: "border-slate-700/75",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Date Range Filter Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-blue-400">
            Performance Overview
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Real-time figures updated instantly as you toggle payments ON or OFF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setRange((prev) => ({ ...prev, preset: p.id }))}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                range.preset === p.id
                  ? "bg-blue-600 text-white shadow"
                  : "border border-slate-700 bg-[#0A1220] text-slate-300 hover:text-white"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {range.preset === "custom" && (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-blue-500/30 bg-[#111B2E] p-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-300">
              Start Date
            </label>
            <input
              type="date"
              value={range.startDate || ""}
              onChange={(e) =>
                setRange((prev) => ({ ...prev, startDate: e.target.value }))
              }
              className="rounded-lg border border-slate-700 bg-[#0A1220] px-3 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-300">
              End Date
            </label>
            <input
              type="date"
              value={range.endDate || ""}
              onChange={(e) =>
                setRange((prev) => ({ ...prev, endDate: e.target.value }))
              }
              className="rounded-lg border border-slate-700 bg-[#0A1220] px-3 py-1.5 text-xs text-white"
            />
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map(({ label, value, icon: Icon, accent, border }) => (
          <div
            key={label}
            className={`rounded-2xl border ${border} bg-[#111B2E] p-4 shadow-md`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {label}
              </p>
              <Icon className="h-4 w-4 shrink-0 text-slate-500" />
            </div>
            <p className={`mt-2 truncate text-lg font-black sm:text-2xl ${accent}`}>
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts Grid (Recharts) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Monthly Realized Interest */}
        <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5">
          <h3 className="text-sm font-extrabold text-white">
            Monthly Realized Interest (Profit)
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Counted in the month of each payment&apos;s paid date.
          </p>
          <div className="mt-4 h-64 w-full">
            {analytics.monthlyChart.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No payment data in selected range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.monthlyChart}>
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
                    formatter={(val) => [formatUsd(Number(val)), "Realized Interest"]}
                  />
                  <Bar
                    dataKey="realizedInterest"
                    name="Realized Interest"
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Collected vs Expected by Month */}
        <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5">
          <h3 className="text-sm font-extrabold text-white">
            Collected vs Expected by Month
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Total cash received compared to scheduled amounts due.
          </p>
          <div className="mt-4 h-64 w-full">
            {analytics.monthlyChart.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No payment data in selected range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.monthlyChart}>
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
                    dataKey="expected"
                    name="Expected Due"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="collected"
                    name="Cash Collected"
                    fill="#10B981"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Interest by Vehicle Chart */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5">
        <h3 className="text-sm font-extrabold text-white">
          Interest by Vehicle (Realized vs Remaining)
        </h3>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Profit already realized (switches ON) vs expected remaining interest per car.
        </p>
        <div className="mt-4 h-64 w-full">
          {analytics.interestByVehicle.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              Record a sale to view interest breakdown by vehicle.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.interestByVehicle}
                layout="vertical"
                margin={{ left: 10, right: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  type="number"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickFormatter={(v) => `$${v}`}
                />
                <YAxis
                  type="category"
                  dataKey="vehicleTitle"
                  width={130}
                  tick={{ fill: "#e2e8f0", fontSize: 11 }}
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
                  stackId="a"
                  fill="#10B981"
                />
                <Bar
                  dataKey="remaining"
                  name="Remaining Interest"
                  stackId="a"
                  fill="#3B82F6"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Upcoming & Overdue Payments (Next 14 Days) */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
          <div>
            <h3 className="text-sm font-extrabold text-white sm:text-base">
              Upcoming &amp; Overdue Payments (Next 14 Days)
            </h3>
            <p className="text-[11px] text-slate-400">
              Follow up via Call or WhatsApp, or toggle ON immediately when paid.
            </p>
          </div>
          <span className="rounded-full bg-blue-500/15 px-3 py-1 text-xs font-bold text-blue-300">
            {analytics.upcomingAndOverdue.length} due / overdue
          </span>
        </div>

        {analytics.upcomingAndOverdue.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            All caught up! No overdue or upcoming payments due in the next 14 days.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {analytics.upcomingAndOverdue.map((item) => {
              const { payment, sale, rowState, installmentLabel } = item;
              return (
                <div
                  key={payment.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${getRowHighlightClass(rowState)}`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {sale.vehicle_title}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10.5px] font-bold text-slate-200">
                        {installmentLabel}
                      </span>
                      {rowState === "overdue" ? (
                        <span className="rounded bg-red-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-red-300">
                          Overdue ({Math.abs(item.daysUntilDue)}d)
                        </span>
                      ) : rowState === "due_soon" ? (
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-300">
                          Due in {item.daysUntilDue}d
                        </span>
                      ) : (
                        <span className="rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-300">
                          Due {payment.due_date}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300">
                      {sale.customer_name} · {sale.customer_phone} · Due{" "}
                      <strong>{payment.due_date}</strong>
                    </p>
                    <p className="text-xs text-slate-200">
                      Amount: <strong>{formatUsd(Number(payment.amount))}</strong>{" "}
                      <span className="text-slate-500">|</span> Interest:{" "}
                      <span className="font-semibold text-emerald-400">
                        {formatUsd(Number(payment.interest_portion))}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <div className="flex items-center gap-2">
                      <a
                        href={buildCustomerCallHref(sale.customer_phone)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-600/20 px-2.5 py-1.5 text-xs font-bold text-blue-200 transition hover:bg-blue-600 hover:text-white"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>Call</span>
                      </a>
                      <a
                        href={buildWhatsAppUrl(
                          sale.customer_phone,
                          undefined,
                          `Hi ${sale.customer_name}, friendly reminder from Carlos Auto Dealership regarding your ${installmentLabel} payment of ${formatUsd(Number(payment.amount))} for the ${sale.vehicle_title} due on ${payment.due_date}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#059669]"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </div>

                    <PaymentSwitchButton
                      payment={payment}
                      sale={sale}
                      busy={busyPaymentIds.has(payment.id)}
                      onOpenModal={onOpenPaymentModal}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
