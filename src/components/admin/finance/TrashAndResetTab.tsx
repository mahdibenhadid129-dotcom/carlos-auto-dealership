"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  History,
  Loader2,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { formatUsd } from "@/lib/finance";
import { formatInstallmentLabel } from "@/lib/finance-analytics";
import type {
  Payment,
  PaymentAuditLog,
  SaleWithPayments,
} from "@/types/finance";

interface TrashTabProps {
  allSales: SaleWithPayments[];
  auditLogs: PaymentAuditLog[];
  onRestoreSale: (sale: SaleWithPayments) => Promise<void>;
  onPurgeSale: (sale: SaleWithPayments, reason: string) => Promise<void>;
  onRestorePayment: (
    payment: Payment,
    sale: SaleWithPayments
  ) => Promise<void>;
  onPurgePayment: (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => Promise<void>;
  onRestoreAll: () => Promise<void>;
  onPurgeAll: (reason: string) => Promise<void>;
}

type PurgeTarget =
  | { kind: "sale"; sale: SaleWithPayments }
  | { kind: "payment"; payment: Payment; sale: SaleWithPayments }
  | { kind: "all" };

export function TrashTab({
  allSales,
  auditLogs,
  onRestoreSale,
  onPurgeSale,
  onRestorePayment,
  onPurgePayment,
  onRestoreAll,
  onPurgeAll,
}: TrashTabProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<PurgeTarget | null>(null);
  const [purgePhrase, setPurgePhrase] = useState("");
  const [purgeReason, setPurgeReason] = useState("");
  const [purgeError, setPurgeError] = useState<string | null>(null);
  const [purgeSubmitting, setPurgeSubmitting] = useState(false);

  const trashedSales = allSales.filter((s) => Boolean(s.deleted_at));
  const trashedStandalonePayments: Array<{
    payment: Payment;
    sale: SaleWithPayments;
  }> = [];

  for (const sale of allSales) {
    if (sale.deleted_at) continue;
    for (const p of sale.payments) {
      if (p.deleted_at) {
        trashedStandalonePayments.push({ payment: p, sale });
      }
    }
  }

  const totalTrashedCount =
    trashedSales.length + trashedStandalonePayments.length;

  const handleRestoreAllClick = async () => {
    setBusyKey("restore-all");
    try {
      await onRestoreAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmPurge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purgeTarget) return;
    if (purgePhrase.trim() !== "DELETE PERMANENTLY") {
      setPurgeError('Please type "DELETE PERMANENTLY" exactly to confirm.');
      return;
    }

    setPurgeSubmitting(true);
    setPurgeError(null);
    try {
      if (purgeTarget.kind === "sale") {
        await onPurgeSale(purgeTarget.sale, purgeReason.trim());
      } else if (purgeTarget.kind === "payment") {
        await onPurgePayment(
          purgeTarget.payment,
          purgeTarget.sale,
          purgeReason.trim()
        );
      } else {
        await onPurgeAll(purgeReason.trim());
      }
      setPurgeTarget(null);
      setPurgePhrase("");
      setPurgeReason("");
    } catch (err) {
      setPurgeError(
        err instanceof Error ? err.message : "Permanent delete failed."
      );
    } finally {
      setPurgeSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Trash Header & Bulk Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-700/75 bg-[#111B2E] p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-black text-white sm:text-lg">
            <Trash2 className="h-5 w-5 text-amber-400" />
            <span>Finance Trash ({totalTrashedCount})</span>
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Soft-deleted sales and payments are hidden from all KPIs, Monthly
            Interest, and Ledger totals. Restore anytime, or permanently delete
            with a second confirmation.
          </p>
        </div>

        {totalTrashedCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyKey === "restore-all"}
              onClick={handleRestoreAllClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-60"
            >
              {busyKey === "restore-all" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              <span>Restore All</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPurgeTarget({ kind: "all" });
                setPurgePhrase("");
                setPurgeReason("");
                setPurgeError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/45 bg-red-500/15 px-4 py-2 text-xs font-extrabold text-red-300 transition hover:bg-red-600 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Permanently (All)</span>
            </button>
          </div>
        )}
      </div>

      {/* Trashed Sales */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5">
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200">
          Deleted Sales ({trashedSales.length})
        </h3>

        {trashedSales.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No deleted sales in Trash.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {trashedSales.map((sale) => {
              const paidCount = sale.payments.filter(
                (p) => p.status === "paid"
              ).length;
              const isBusy = busyKey === `sale-${sale.id}`;
              return (
                <div
                  key={sale.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-[#0A1220] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-white">
                        {sale.vehicle_title}
                      </span>
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                        In Trash
                      </span>
                      <span className="text-xs text-slate-400">
                        Contract: {formatUsd(Number(sale.contract_price))} ·{" "}
                        {paidCount} paid
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Customer: <strong>{sale.customer_name}</strong> ·{" "}
                      {sale.customer_phone}
                    </p>
                    <p className="text-[11px] text-amber-200">
                      Reason: {sale.delete_reason || "No reason recorded"}
                    </p>
                    <p className="text-[10.5px] text-slate-500">
                      Deleted{" "}
                      {sale.deleted_at
                        ? new Date(sale.deleted_at).toLocaleString()
                        : ""}{" "}
                      by {sale.deleted_by || "Owner"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyKey(`sale-${sale.id}`);
                        try {
                          await onRestoreSale(sale);
                        } finally {
                          setBusyKey(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      <span>Restore</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPurgeTarget({ kind: "sale", sale });
                        setPurgePhrase("");
                        setPurgeReason("");
                        setPurgeError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/45 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Permanently</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Individually Deleted Payments */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5">
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200">
          Deleted Individual Payments ({trashedStandalonePayments.length})
        </h3>

        {trashedStandalonePayments.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No individually deleted payments in Trash.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {trashedStandalonePayments.map(({ payment, sale }) => {
              const isBusy = busyKey === `pay-${payment.id}`;
              return (
                <div
                  key={payment.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-[#0A1220] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-bold text-white">
                      {sale.vehicle_title} —{" "}
                      {formatInstallmentLabel(payment, sale.installments_count)}
                    </p>
                    <p className="text-xs text-slate-300">
                      Customer: {sale.customer_name} · Due {payment.due_date} ·
                      Amount{" "}
                      <strong>
                        {formatUsd(
                          Number(payment.amount_received ?? payment.amount)
                        )}
                      </strong>{" "}
                      (Interest {formatUsd(Number(payment.interest_portion))})
                    </p>
                    <p className="text-[11px] text-amber-200">
                      Reason: {payment.delete_reason || "No reason recorded"}
                    </p>
                    <p className="text-[10.5px] text-slate-500">
                      Deleted{" "}
                      {payment.deleted_at
                        ? new Date(payment.deleted_at).toLocaleString()
                        : ""}{" "}
                      by {payment.deleted_by || "Owner"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyKey(`pay-${payment.id}`);
                        try {
                          await onRestorePayment(payment, sale);
                        } finally {
                          setBusyKey(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      <span>Restore</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPurgeTarget({ kind: "payment", payment, sale });
                        setPurgePhrase("");
                        setPurgeReason("");
                        setPurgeError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/45 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Permanently</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Finance Audit Trail */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5">
        <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-200">
          <History className="h-4 w-4 text-blue-400" />
          <span>Finance Audit Trail ({auditLogs.length})</span>
        </h3>

        {auditLogs.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No audit events recorded yet.
          </p>
        ) : (
          <div className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
            {auditLogs.slice(0, 100).map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-800 bg-[#0A1220] px-3.5 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-blue-300">
                      {log.action.replace(/_/g, " ")}
                    </span>
                    {log.records_affected !== null &&
                      log.records_affected !== undefined && (
                        <span className="text-[11px] text-slate-400">
                          {log.records_affected} record
                          {log.records_affected === 1 ? "" : "s"}
                        </span>
                      )}
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {new Date(log.performed_at).toLocaleString()} ·{" "}
                    {log.performed_by}
                  </span>
                </div>
                {log.reason && (
                  <p className="mt-1 text-[11.5px] text-amber-200">
                    Reason: {log.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Second Confirmation Modal for Permanent Delete (Trash Only) */}
      {purgeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPurgeTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-red-500/50 bg-[#0F182B] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase text-red-400">
                  Irreversible Action · Second Confirmation
                </p>
                <h3 className="text-base font-black text-white">
                  {purgeTarget.kind === "all"
                    ? "Permanently Empty Finance Trash"
                    : purgeTarget.kind === "sale"
                      ? `Permanently Delete ${purgeTarget.sale.vehicle_title}`
                      : "Permanently Delete Payment"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPurgeTarget(null)}
                className="rounded-lg border border-slate-700 p-1 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPurge} className="mt-4 space-y-4">
              <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>
                  This permanently erases the trashed finance record(s) and{" "}
                  <strong>cannot be undone</strong>. Vehicles, leads, site
                  settings, and audit logs are never deleted.
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Type <code className="text-red-300">DELETE PERMANENTLY</code>{" "}
                  to confirm *
                </label>
                <input
                  type="text"
                  required
                  value={purgePhrase}
                  onChange={(e) => setPurgePhrase(e.target.value)}
                  placeholder="DELETE PERMANENTLY"
                  className="w-full rounded-xl border border-red-500/40 bg-[#09111E] px-3.5 py-2.5 text-sm font-bold text-white focus:border-red-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Note / Reason (Optional)
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={purgeReason}
                  onChange={(e) => setPurgeReason(e.target.value)}
                  placeholder="Cleanup of test/trashed records"
                  className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              {purgeError && (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {purgeError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPurgeTarget(null)}
                  className="rounded-xl border border-slate-700 bg-[#121D32] px-4 py-2 text-xs font-bold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    purgeSubmitting ||
                    purgePhrase.trim() !== "DELETE PERMANENTLY"
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {purgeSubmitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Delete Permanently</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
