"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Ban,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  Phone,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  PaymentSwitchButton,
  type PaymentActionModalState,
} from "@/components/admin/PaymentSwitchControl";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  buildCustomerCallHref,
  formatPercent,
  formatUsd,
  getTodayIsoDate,
} from "@/lib/finance";
import {
  computeSaleSummary,
  formatInstallmentLabel,
  getPaymentRowState,
  getRowHighlightClass,
} from "@/lib/finance-analytics";
import { buildWhatsAppUrl } from "@/lib/validation";
import type {
  Payment,
  PaymentAuditLog,
  SaleWithPayments,
} from "@/types/finance";

interface SalesScheduleTabProps {
  sales: SaleWithPayments[];
  auditLogs: PaymentAuditLog[];
  busyPaymentIds: Set<string>;
  onOpenPaymentModal: (state: PaymentActionModalState) => void;
  onRepossessSale: (sale: SaleWithPayments, reason: string) => Promise<void>;
  onSoftDeleteSale: (
    sale: SaleWithPayments,
    confirmText: string,
    reason: string,
    returnVehicleToAvailable: boolean
  ) => Promise<void>;
  onSoftDeletePayment: (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => Promise<void>;
}

export function SalesScheduleTab({
  sales,
  auditLogs,
  busyPaymentIds,
  onOpenPaymentModal,
  onRepossessSale,
  onSoftDeleteSale,
  onSoftDeletePayment,
}: SalesScheduleTabProps) {
  const todayIso = getTodayIsoDate();
  const activeSales = sales.filter((s) => !s.deleted_at);

  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(
    activeSales[0]?.id || null
  );
  const [auditOpenSaleId, setAuditOpenSaleId] = useState<string | null>(null);

  // Repossess modal state
  const [repoTarget, setRepoTarget] = useState<SaleWithPayments | null>(null);
  const [repoReason, setRepoReason] = useState("");
  const [repoSubmitting, setRepoSubmitting] = useState(false);
  const [repoError, setRepoError] = useState<string | null>(null);

  // Delete sale modal state
  const [deleteSaleTarget, setDeleteSaleTarget] =
    useState<SaleWithPayments | null>(null);
  const [deleteSaleConfirmText, setDeleteSaleConfirmText] = useState("");
  const [deleteSaleReason, setDeleteSaleReason] = useState("");
  const [deleteSaleReturnVehicle, setDeleteSaleReturnVehicle] = useState(true);
  const [deleteSaleSubmitting, setDeleteSaleSubmitting] = useState(false);
  const [deleteSaleError, setDeleteSaleError] = useState<string | null>(null);

  // Delete single payment modal state
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<{
    payment: Payment;
    sale: SaleWithPayments;
  } | null>(null);
  const [deletePaymentReason, setDeletePaymentReason] = useState("");
  const [deletePaymentSubmitting, setDeletePaymentSubmitting] = useState(false);
  const [deletePaymentError, setDeletePaymentError] = useState<string | null>(
    null
  );

  const handleConfirmRepossess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoTarget) return;
    if (repoReason.trim().length < 3) {
      setRepoError("Enter a repossession reason (at least 3 characters).");
      return;
    }
    setRepoSubmitting(true);
    setRepoError(null);
    try {
      await onRepossessSale(repoTarget, repoReason.trim());
      setRepoTarget(null);
      setRepoReason("");
    } catch (err) {
      setRepoError(
        err instanceof Error ? err.message : "Failed to repossess vehicle."
      );
    } finally {
      setRepoSubmitting(false);
    }
  };

  const handleConfirmDeleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteSaleTarget) return;
    const typed = deleteSaleConfirmText.trim();
    const matchesDelete = typed === "DELETE";
    const matchesCustomer =
      typed.toLowerCase() ===
      deleteSaleTarget.customer_name.trim().toLowerCase();

    if (!matchesDelete && !matchesCustomer) {
      setDeleteSaleError(
        `Type "${deleteSaleTarget.customer_name}" or "DELETE" to confirm.`
      );
      return;
    }
    if (deleteSaleReason.trim().length < 3) {
      setDeleteSaleError("Please provide a deletion reason (at least 3 characters).");
      return;
    }

    setDeleteSaleSubmitting(true);
    setDeleteSaleError(null);
    try {
      await onSoftDeleteSale(
        deleteSaleTarget,
        typed,
        deleteSaleReason.trim(),
        deleteSaleReturnVehicle
      );
      setDeleteSaleTarget(null);
      setDeleteSaleConfirmText("");
      setDeleteSaleReason("");
    } catch (err) {
      setDeleteSaleError(
        err instanceof Error ? err.message : "Failed to delete sale."
      );
    } finally {
      setDeleteSaleSubmitting(false);
    }
  };

  const handleConfirmDeletePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePaymentTarget) return;
    if (deletePaymentReason.trim().length < 3) {
      setDeletePaymentError("Please enter a reason (at least 3 characters).");
      return;
    }

    setDeletePaymentSubmitting(true);
    setDeletePaymentError(null);
    try {
      await onSoftDeletePayment(
        deletePaymentTarget.payment,
        deletePaymentTarget.sale,
        deletePaymentReason.trim()
      );
      setDeletePaymentTarget(null);
      setDeletePaymentReason("");
    } catch (err) {
      setDeletePaymentError(
        err instanceof Error ? err.message : "Failed to delete payment."
      );
    } finally {
      setDeletePaymentSubmitting(false);
    }
  };

  if (activeSales.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-10 text-center">
        <p className="text-sm font-bold text-slate-200">No active sales recorded</p>
        <p className="mt-1 text-xs text-slate-400">
          Mark a vehicle as sold in the Vehicles console to generate its payment
          schedule, or restore deleted sales from the Trash tab.
        </p>
      </div>
    );
  }

  const deleteSaleSummary = deleteSaleTarget
    ? computeSaleSummary(deleteSaleTarget, todayIso)
    : null;

  return (
    <div className="space-y-4">
      {activeSales.map((sale) => {
        const isExpanded = expandedSaleId === sale.id;
        const visiblePayments = sale.payments.filter((p) => !p.deleted_at);
        const summary = computeSaleSummary(sale, todayIso);
        const saleAudits = auditLogs.filter((a) => a.sale_id === sale.id);
        const showAudits = auditOpenSaleId === sale.id;

        const statusBadgeClass =
          sale.status === "completed"
            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
            : sale.status === "repossessed"
              ? "bg-red-500/20 text-red-300 border-red-500/35"
              : "bg-blue-500/20 text-blue-300 border-blue-500/35";

        return (
          <section
            key={sale.id}
            className="overflow-hidden rounded-2xl border border-slate-700/75 bg-[#111B2E]"
          >
            {/* Sale Summary Header */}
            <div className="p-4 sm:p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <button
                  type="button"
                  onClick={() => setExpandedSaleId(isExpanded ? null : sale.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-black text-white">
                      {sale.vehicle_title || "Vehicle Sale"}
                    </h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${statusBadgeClass}`}
                    >
                      {sale.status}
                    </span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      {summary.paidCount}/{summary.activePaymentsCount} paid
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    <strong className="text-white">{sale.customer_name}</strong>{" "}
                    · {sale.customer_phone} · First due {sale.first_due_date}
                  </p>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildCustomerCallHref(sale.customer_phone)}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-600/15 px-2.5 py-1.5 text-xs font-bold text-blue-200 hover:bg-blue-600 hover:text-white"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call</span>
                  </a>
                  <a
                    href={buildWhatsAppUrl(
                      sale.customer_phone,
                      undefined,
                      `Hi ${sale.customer_name}, this is Carlos Auto Dealership regarding your ${sale.vehicle_title}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#059669]"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                  {sale.status === "active" && (
                    <button
                      type="button"
                      onClick={() => {
                        setRepoTarget(sale);
                        setRepoReason("");
                        setRepoError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-600 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Repossessed</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSaleId(isExpanded ? null : sale.id)
                    }
                    aria-label={isExpanded ? "Collapse schedule" : "Expand schedule"}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0A1220] text-slate-300 hover:text-white"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* 6-Metric Sale Summary Strip */}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-slate-800 bg-[#0A1220] p-2.5">
                  <p className="text-[10px] uppercase text-slate-400">Cost</p>
                  <p className="mt-0.5 text-xs font-extrabold text-slate-200">
                    {summary.costPrice !== null
                      ? formatUsd(summary.costPrice)
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0A1220] p-2.5">
                  <p className="text-[10px] uppercase text-slate-400">
                    Contract Price
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-white">
                    {formatUsd(summary.contractPrice)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0A1220] p-2.5">
                  <p className="text-[10px] uppercase text-slate-400">
                    Total Interest ({formatPercent(summary.marginPercent)})
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-blue-300">
                    {formatUsd(summary.totalInterest)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                  <p className="text-[10px] uppercase text-emerald-300">
                    Collected
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-white">
                    {formatUsd(summary.collected)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                  <p className="text-[10px] uppercase text-emerald-300">
                    Realized Profit
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-emerald-300">
                    {formatUsd(summary.realizedInterest)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0A1220] p-2.5">
                  <p className="text-[10px] uppercase text-slate-400">
                    Remaining
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-white">
                    {formatUsd(summary.remainingBalance)}
                  </p>
                </div>
              </div>
            </div>

            {isExpanded && (
              <div className="border-t border-slate-800 bg-[#0B1322] p-4 sm:p-5">
                {/* Desktop Horizontally Scrollable Table with Sticky Switch Column */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[840px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10.5px] uppercase tracking-wider text-slate-400">
                        <th className="py-2.5 pr-3">#</th>
                        <th className="py-2.5 pr-3">Type</th>
                        <th className="py-2.5 pr-3">Due Date</th>
                        <th className="py-2.5 pr-3 text-right">Amount</th>
                        <th className="py-2.5 pr-3 text-right">Interest</th>
                        <th className="py-2.5 pr-3 text-right">Principal</th>
                        <th className="py-2.5 pr-3">Actions</th>
                        <th className="sticky right-0 z-10 bg-[#0B1322] py-2.5 pl-3 text-right shadow-[-8px_0_12px_rgba(9,17,30,0.75)]">
                          Paid Switch
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/75">
                      {visiblePayments.map((p) => {
                        const { state, daysUntilDue } = getPaymentRowState(
                          p,
                          todayIso
                        );
                        return (
                          <tr
                            key={p.id}
                            className={getRowHighlightClass(state)}
                          >
                            <td className="py-3 pr-3 font-bold text-slate-300">
                              {p.sequence}
                            </td>
                            <td className="py-3 pr-3 font-semibold text-white">
                              {formatInstallmentLabel(
                                p,
                                sale.installments_count
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <span className="text-slate-200">
                                {p.due_date}
                              </span>
                              {state === "overdue" && (
                                <span className="ml-2 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                                  Overdue {Math.abs(daysUntilDue)}d
                                </span>
                              )}
                              {state === "due_soon" && (
                                <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                  Due in {daysUntilDue}d
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3 text-right font-bold text-white">
                              {formatUsd(
                                Number(
                                  p.status === "paid" &&
                                    p.amount_received !== null
                                    ? p.amount_received
                                    : p.amount
                                )
                              )}
                              {p.status === "paid" &&
                                p.amount_received !== null &&
                                Number(p.amount_received) !==
                                  Number(p.amount) && (
                                  <p className="text-[10px] font-normal text-slate-400">
                                    Sched: {formatUsd(Number(p.amount))}
                                  </p>
                                )}
                            </td>
                            <td className="py-3 pr-3 text-right font-bold text-emerald-400">
                              {formatUsd(Number(p.interest_portion))}
                            </td>
                            <td className="py-3 pr-3 text-right text-slate-300">
                              {formatUsd(Number(p.principal_portion))}
                            </td>
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-1.5">
                                {p.status === "pending" &&
                                  sale.status !== "repossessed" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenPaymentModal({
                                          mode: "void",
                                          payment: p,
                                          sale,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111B2E] px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-amber-500/60 hover:text-amber-300"
                                    >
                                      <Ban className="h-3 w-3" />
                                      <span>Void</span>
                                    </button>
                                  )}
                                <button
                                  type="button"
                                  title="Delete payment (move to Trash)"
                                  onClick={() => {
                                    setDeletePaymentTarget({ payment: p, sale });
                                    setDeletePaymentReason("");
                                    setDeletePaymentError(null);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111B2E] px-2 py-1 text-[11px] font-semibold text-slate-400 transition hover:border-red-500/60 hover:text-red-300"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </td>
                            <td className="sticky right-0 z-10 bg-[#0B1322]/95 py-3 pl-3 text-right shadow-[-8px_0_12px_rgba(9,17,30,0.75)]">
                              <PaymentSwitchButton
                                payment={p}
                                sale={sale}
                                busy={busyPaymentIds.has(p.id)}
                                onOpenModal={onOpenPaymentModal}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Payment Cards (Switch Top-Right, Large Tap Target) */}
                <div className="space-y-3 md:hidden">
                  {visiblePayments.map((p) => {
                    const { state, daysUntilDue } = getPaymentRowState(
                      p,
                      todayIso
                    );
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-3.5 ${getRowHighlightClass(state)}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-white">
                              #{p.sequence} ·{" "}
                              {formatInstallmentLabel(
                                p,
                                sale.installments_count
                              )}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-300">
                              Due: {p.due_date}
                            </p>
                            {state === "overdue" && (
                              <span className="mt-1 inline-block rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                                Overdue by {Math.abs(daysUntilDue)} day(s)
                              </span>
                            )}
                            {state === "due_soon" && (
                              <span className="mt-1 inline-block rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                Due in {daysUntilDue} day(s)
                              </span>
                            )}
                          </div>

                          <PaymentSwitchButton
                            payment={p}
                            sale={sale}
                            busy={busyPaymentIds.has(p.id)}
                            onOpenModal={onOpenPaymentModal}
                          />
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2.5 text-center text-[11px]">
                          <div>
                            <p className="text-slate-400">Amount</p>
                            <p className="font-bold text-white">
                              {formatUsd(
                                Number(
                                  p.status === "paid" &&
                                    p.amount_received !== null
                                    ? p.amount_received
                                    : p.amount
                                )
                              )}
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

                        <div className="mt-2.5 flex justify-end gap-2 border-t border-slate-800/70 pt-2">
                          {p.status === "pending" &&
                            sale.status !== "repossessed" && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenPaymentModal({
                                    mode: "void",
                                    payment: p,
                                    sale,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111B2E] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-amber-500/60 hover:text-amber-300"
                              >
                                <Ban className="h-3 w-3" />
                                <span>Void</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => {
                              setDeletePaymentTarget({ payment: p, sale });
                              setDeletePaymentReason("");
                              setDeletePaymentError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111B2E] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-red-500/60 hover:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete Payment</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Footer Strip: Audit Trail + Visually Separated Delete Sale Action */}
                <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() =>
                      setAuditOpenSaleId(showAudits ? null : sale.id)
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-blue-400"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>
                      Audit Trail ({saleAudits.length} event
                      {saleAudits.length === 1 ? "" : "s"})
                    </span>
                  </button>

                  {/* Visually Separated Destructive Action */}
                  <div className="border-t border-red-500/20 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteSaleTarget(sale);
                        setDeleteSaleConfirmText("");
                        setDeleteSaleReason("");
                        setDeleteSaleReturnVehicle(sale.status !== "repossessed");
                        setDeleteSaleError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/45 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-300 transition hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Sale</span>
                    </button>
                  </div>
                </div>

                {showAudits && (
                  <div className="mt-3 space-y-2">
                    {saleAudits.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No audit events recorded yet for this sale.
                      </p>
                    ) : (
                      saleAudits.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-lg border border-slate-800 bg-[#111B2E] px-3 py-2 text-[11px] text-slate-300"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-bold uppercase text-blue-300">
                              {log.action.replace(/_/g, " ")}
                            </span>
                            <span className="text-slate-500">
                              {new Date(log.performed_at).toLocaleString()} ·{" "}
                              {log.performed_by}
                            </span>
                          </div>
                          {log.reason && (
                            <p className="mt-0.5 text-amber-200">
                              Reason: {log.reason}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}

      {/* Delete Sale Confirmation Modal (Soft Delete to Trash) */}
      {deleteSaleTarget && deleteSaleSummary && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteSaleTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-red-500/45 bg-[#0F182B] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase text-red-400">
                  Soft Delete Sale → Move to Trash
                </p>
                <h3 className="text-base font-black text-white">
                  Delete Sale Record
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteSaleTarget(null)}
                className="rounded-lg border border-slate-700 p-1 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDeleteSale} className="mt-4 space-y-4">
              {/* Required Sale Summary Context */}
              <div className="space-y-1.5 rounded-xl border border-slate-700/80 bg-[#0A1220] p-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Customer:</span>
                  <strong className="text-white">
                    {deleteSaleTarget.customer_name}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Vehicle:</span>
                  <strong className="text-white">
                    {deleteSaleTarget.vehicle_title}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Contract Total:</span>
                  <strong className="text-white">
                    {formatUsd(deleteSaleSummary.contractPrice)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Already Collected:</span>
                  <strong className="text-emerald-400">
                    {formatUsd(deleteSaleSummary.collected)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Paid Payments:</span>
                  <strong className="text-blue-300">
                    {deleteSaleSummary.paidCount} of{" "}
                    {deleteSaleSummary.activePaymentsCount}
                  </strong>
                </div>
              </div>

              {deleteSaleTarget.status !== "repossessed" && (
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={deleteSaleReturnVehicle}
                    onChange={(e) =>
                      setDeleteSaleReturnVehicle(e.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-[#09111E]"
                  />
                  <span>
                    Return <strong>{deleteSaleTarget.vehicle_title}</strong> back
                    to <strong>Available</strong> on inventory?
                  </span>
                </label>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Type{" "}
                  <code className="text-red-300">
                    {deleteSaleTarget.customer_name}
                  </code>{" "}
                  or <code className="text-red-300">DELETE</code> to confirm *
                </label>
                <input
                  type="text"
                  required
                  value={deleteSaleConfirmText}
                  onChange={(e) => setDeleteSaleConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full rounded-xl border border-red-500/40 bg-[#09111E] px-3.5 py-2 text-sm font-bold text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Required Reason *
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={3}
                  maxLength={500}
                  value={deleteSaleReason}
                  onChange={(e) => setDeleteSaleReason(e.target.value)}
                  placeholder="e.g. Duplicate entry, buyer canceled before pickup..."
                  className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              <p className="text-[11px] text-slate-400">
                This sale and its payments will be moved to <strong>Trash</strong>{" "}
                (soft delete) and hidden from all totals. You can restore it
                anytime from the Trash tab.
              </p>

              {deleteSaleError && (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {deleteSaleError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteSaleTarget(null)}
                  className="rounded-xl border border-slate-700 bg-[#121D32] px-4 py-2 text-xs font-bold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleteSaleSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-red-500 disabled:opacity-60"
                >
                  {deleteSaleSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Move Sale to Trash</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Single Payment Confirmation Modal */}
      {deletePaymentTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setDeletePaymentTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-red-500/45 bg-[#0F182B] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase text-red-400">
                  Soft Delete Payment → Move to Trash
                </p>
                <h3 className="text-base font-black text-white">
                  {deletePaymentTarget.sale.vehicle_title} —{" "}
                  {formatInstallmentLabel(
                    deletePaymentTarget.payment,
                    deletePaymentTarget.sale.installments_count
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeletePaymentTarget(null)}
                className="rounded-lg border border-slate-700 p-1 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmDeletePayment}
              className="mt-4 space-y-4"
            >
              <p className="text-xs text-slate-300">
                Moving this{" "}
                <strong className="text-white">
                  {formatUsd(
                    Number(
                      deletePaymentTarget.payment.amount_received ??
                        deletePaymentTarget.payment.amount
                    )
                  )}
                </strong>{" "}
                payment (Interest:{" "}
                <strong className="text-emerald-400">
                  {formatUsd(Number(deletePaymentTarget.payment.interest_portion))}
                </strong>
                ) to Trash recalculates all totals immediately. You can restore
                it anytime from Trash.
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Required Reason *
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={3}
                  maxLength={500}
                  value={deletePaymentReason}
                  onChange={(e) => setDeletePaymentReason(e.target.value)}
                  placeholder="e.g. Removed duplicate installment row"
                  className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              {deletePaymentError && (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {deletePaymentError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletePaymentTarget(null)}
                  className="rounded-xl border border-slate-700 bg-[#121D32] px-4 py-2 text-xs font-bold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletePaymentSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-red-500 disabled:opacity-60"
                >
                  {deletePaymentSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Move Payment to Trash</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Repossess Confirmation Modal */}
      {repoTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setRepoTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#0F182B] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase text-amber-400">
                  Repossess Vehicle
                </p>
                <h3 className="text-base font-black text-white">
                  {repoTarget.vehicle_title} ({repoTarget.customer_name})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRepoTarget(null)}
                className="rounded-lg border border-slate-700 p-1 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRepossess} className="mt-4 space-y-4">
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  This stops all remaining unpaid installments (voids them),
                  preserves all payments already received and their realized
                  profit, marks this sale <strong>Repossessed</strong>, and
                  returns the vehicle to <strong>Available</strong> on the
                  website.
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Required Repossession Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  maxLength={500}
                  value={repoReason}
                  onChange={(e) => setRepoReason(e.target.value)}
                  placeholder="e.g. Missed 3 consecutive payments; vehicle recovered."
                  className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {repoError && (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {repoError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRepoTarget(null)}
                  className="rounded-xl border border-slate-700 bg-[#121D32] px-4 py-2 text-xs font-bold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={repoSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-500 disabled:opacity-60"
                >
                  {repoSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Confirm Repossession</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
