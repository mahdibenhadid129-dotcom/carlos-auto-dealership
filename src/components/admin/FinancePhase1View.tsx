"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronUp,
  LogOut,
  TrendingUp,
} from "lucide-react";
import { formatPercent, formatUsd, roundMoney } from "@/lib/finance";
import type { SaleWithPayments } from "@/types/finance";

interface FinancePhase1ViewProps {
  ownerEmail: string;
  sales: SaleWithPayments[];
  schemaMissing: boolean;
}

export function FinancePhase1View({
  ownerEmail,
  sales,
  schemaMissing,
}: FinancePhase1ViewProps) {
  const router = useRouter();
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(
    sales[0]?.id || null
  );

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/carlos-manage-8x42kp");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#09111E] pb-16 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B1424]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="flex items-center gap-2 text-base font-black uppercase tracking-wider text-white sm:text-lg">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              <span>Sales &amp; Profit</span>
            </h1>
            <p className="text-[11px] text-slate-400">
              Owner Finance Module · Signed in as {ownerEmail}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/carlos-manage-8x42kp"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121D32] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-blue-500 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Console</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6">
        {schemaMissing && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 sm:text-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-bold text-amber-100">
                Finance tables are not set up yet
              </p>
              <p className="mt-1 text-amber-200/90">
                Run <code>supabase-finance.sql</code> in your Supabase SQL Editor,
                then refresh this page to start recording sales and payment
                schedules.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-500/30 bg-[#111B2E] p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-blue-400">
              Phase 1 · Recorded Sales &amp; Generated Schedules
            </p>
            <h2 className="mt-1 text-lg font-black text-white">
              {sales.length} Recorded Sale{sales.length === 1 ? "" : "s"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Use &ldquo;Mark as Sold&rdquo; on any vehicle in the Vehicles console to
              create a sale and auto-generate its exact payment schedule.
            </p>
          </div>
          <Link
            href="/carlos-manage-8x42kp"
            className="glow-btn-blue inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold text-white"
          >
            Go to Vehicles to Mark as Sold
          </Link>
        </div>

        {sales.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-10 text-center">
            <Calendar className="mx-auto h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm font-bold text-slate-200">
              No sales recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Open the Vehicles tab in your Owner Console and click{" "}
              <span className="font-semibold text-emerald-400">Mark as Sold</span>{" "}
              on any car to create your first sale and schedule.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {sales.map((sale) => {
              const isExpanded = expandedSaleId === sale.id;
              const totalScheduled = roundMoney(
                sale.payments.reduce((sum, p) => sum + Number(p.amount), 0)
              );
              const totalInterest = roundMoney(
                sale.payments.reduce(
                  (sum, p) => sum + Number(p.interest_portion),
                  0
                )
              );
              const totalPrincipal = roundMoney(
                sale.payments.reduce(
                  (sum, p) => sum + Number(p.principal_portion),
                  0
                )
              );

              return (
                <section
                  key={sale.id}
                  className="overflow-hidden rounded-2xl border border-slate-700/75 bg-[#111B2E]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSaleId(isExpanded ? null : sale.id)
                    }
                    className="flex w-full flex-col justify-between gap-4 p-5 text-left transition hover:bg-[#152238]/60 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-white">
                          {sale.vehicle_title || "Vehicle Sale"}
                        </h3>
                        <span className="rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-300">
                          {sale.status}
                        </span>
                        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                          {sale.interest_mode === "on_top"
                            ? "Interest on top"
                            : "Interest included"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">
                        Customer: <strong className="text-white">{sale.customer_name}</strong> ·{" "}
                        {sale.customer_phone}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {sale.payments.length} scheduled payments · First due{" "}
                        {sale.first_due_date}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-lg border border-slate-700/70 bg-[#0A1220] px-2.5 py-1.5">
                          <p className="text-[10px] text-slate-400">Contract</p>
                          <p className="text-xs font-extrabold text-white">
                            {formatUsd(Number(sale.contract_price))}
                          </p>
                        </div>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5">
                          <p className="text-[10px] text-emerald-300">Interest</p>
                          <p className="text-xs font-extrabold text-emerald-300">
                            {formatUsd(Number(sale.interest_amount))}
                          </p>
                        </div>
                        <div className="rounded-lg border border-slate-700/70 bg-[#0A1220] px-2.5 py-1.5">
                          <p className="text-[10px] text-slate-400">Margin</p>
                          <p className="text-xs font-extrabold text-blue-400">
                            {formatPercent(Number(sale.interest_margin_percent))}
                          </p>
                        </div>
                        <div className="rounded-lg border border-slate-700/70 bg-[#0A1220] px-2.5 py-1.5">
                          <p className="text-[10px] text-slate-400">Markup</p>
                          <p className="text-xs font-extrabold text-white">
                            {sale.markup_percent !== null
                              ? formatPercent(Number(sale.markup_percent))
                              : "—"}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0A1220] text-slate-300">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-800 bg-[#0B1322] p-4 sm:p-5">
                      {/* Desktop Table */}
                      <div className="hidden md:block">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                              <th className="py-2 pr-3">#</th>
                              <th className="py-2 pr-3">Type</th>
                              <th className="py-2 pr-3">Due Date</th>
                              <th className="py-2 pr-3 text-right">Amount</th>
                              <th className="py-2 pr-3 text-right">Interest</th>
                              <th className="py-2 pr-3 text-right">Principal</th>
                              <th className="py-2 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {sale.payments.map((p) => (
                              <tr key={p.id} className="hover:bg-slate-800/30">
                                <td className="py-2.5 pr-3 font-semibold text-slate-300">
                                  {p.sequence}
                                </td>
                                <td className="py-2.5 pr-3 capitalize text-white">
                                  {p.type === "down"
                                    ? "Down Payment"
                                    : "Installment"}
                                </td>
                                <td className="py-2.5 pr-3 text-slate-300">
                                  {p.due_date}
                                </td>
                                <td className="py-2.5 pr-3 text-right font-bold text-white">
                                  {formatUsd(Number(p.amount))}
                                </td>
                                <td className="py-2.5 pr-3 text-right font-semibold text-emerald-400">
                                  {formatUsd(Number(p.interest_portion))}
                                </td>
                                <td className="py-2.5 pr-3 text-right text-slate-300">
                                  {formatUsd(Number(p.principal_portion))}
                                </td>
                                <td className="py-2.5 text-right">
                                  <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                                    {p.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-slate-700 font-extrabold text-white">
                              <td colSpan={3} className="pt-3">
                                Schedule Totals
                              </td>
                              <td className="pt-3 pr-3 text-right">
                                {formatUsd(totalScheduled)}
                              </td>
                              <td className="pt-3 pr-3 text-right text-emerald-400">
                                {formatUsd(totalInterest)}
                              </td>
                              <td className="pt-3 pr-3 text-right">
                                {formatUsd(totalPrincipal)}
                              </td>
                              <td />
                            </tr>
                          </tfoot>
                        </table>
                      </div>

                      {/* Mobile Cards (Zero Horizontal Scrolling) */}
                      <div className="space-y-2.5 md:hidden">
                        {sale.payments.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl border border-slate-800 bg-[#111B2E] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">
                                #{p.sequence} ·{" "}
                                {p.type === "down"
                                  ? "Down Payment"
                                  : "Installment"}
                              </span>
                              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                                {p.status}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">
                              Due: {p.due_date}
                            </p>
                            <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-800 pt-2 text-center text-[11px]">
                              <div>
                                <p className="text-slate-400">Amount</p>
                                <p className="font-bold text-white">
                                  {formatUsd(Number(p.amount))}
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-400">Interest</p>
                                <p className="font-bold text-emerald-400">
                                  {formatUsd(Number(p.interest_portion))}
                                </p>
                              </div>
                              <div>
                                <p className="text-slate-400">Principal</p>
                                <p className="font-semibold text-slate-200">
                                  {formatUsd(Number(p.principal_portion))}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}

                        <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs">
                          <div className="flex justify-between font-bold text-white">
                            <span>Total Scheduled</span>
                            <span>{formatUsd(totalScheduled)}</span>
                          </div>
                          <div className="mt-1 flex justify-between text-emerald-300">
                            <span>Total Interest</span>
                            <span>{formatUsd(totalInterest)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
