"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import { getTodayIsoDate } from "@/lib/finance";
import type { PaymentAuditLog, SaleWithPayments } from "@/types/finance";

interface DangerZoneSectionProps {
  sales: SaleWithPayments[];
  auditLogs: PaymentAuditLog[];
  onResetFinance: (payload: {
    password: string;
    confirm_phrase: string;
    reason: string;
    backup_confirmed: true;
    return_vehicles_to_available: boolean;
  }) => Promise<void>;
  onOpenTrash: () => void;
}

export function DangerZoneSection({
  sales,
  auditLogs,
  onResetFinance,
  onOpenTrash,
}: DangerZoneSectionProps) {
  const [open, setOpen] = useState(false);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [password, setPassword] = useState("");
  const [phrase, setPhrase] = useState("");
  const [reason, setReason] = useState("");
  const [returnVehicles, setReturnVehicles] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSales = sales.filter((s) => !s.deleted_at);
  const activePaymentsCount = activeSales.reduce(
    (acc, s) => acc + s.payments.filter((p) => !p.deleted_at).length,
    0
  );

  const handleDownloadBackup = () => {
    const backupObject = {
      exported_at: new Date().toISOString(),
      source: "Carlos Auto Dealership — Finance Backup",
      active_sales_count: activeSales.length,
      active_payments_count: activePaymentsCount,
      sales,
      audit_logs: auditLogs,
    };

    const json = JSON.stringify(backupObject, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `carlos-finance-backup-${getTodayIsoDate()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setBackupDownloaded(true);
    setError(null);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!backupDownloaded) {
      setError("You must generate and download the full finance backup first.");
      return;
    }
    if (phrase.trim() !== "RESET FINANCE") {
      setError('Type "RESET FINANCE" exactly to confirm.');
      return;
    }
    if (password.length < 8) {
      setError("Enter your owner password to re-authenticate.");
      return;
    }
    if (reason.trim().length < 3) {
      setError("Please provide a reason (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      await onResetFinance({
        password,
        confirm_phrase: "RESET FINANCE",
        reason: reason.trim(),
        backup_confirmed: true,
        return_vehicles_to_available: returnVehicles,
      });
      setOpen(false);
      setPassword("");
      setPhrase("");
      setReason("");
      setBackupDownloaded(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reset finance data."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-10 rounded-2xl border border-red-500/40 bg-[#1A0D14]/80 p-5 print:hidden sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-red-400">
            <ShieldAlert className="h-4 w-4" />
            <span>Danger Zone</span>
          </p>
          <h3 className="text-base font-extrabold text-white">
            Reset Finance Dashboard to Zero
          </h3>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-300">
            Moves all active sales ({activeSales.length}) and scheduled payments
            ({activePaymentsCount}) into the Trash so all dashboard KPIs, charts,
            and Monthly Interest figures reset to $0.00. You can undo anytime
            via <strong>Restore all</strong> in Trash. Never deletes vehicles,
            leads, site settings, or photos.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenTrash}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-blue-500 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Open Trash</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setBackupDownloaded(false);
              setPassword("");
              setPhrase("");
              setReason("");
              setReturnVehicles(false);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/60 bg-red-600/20 px-4 py-2.5 text-xs font-extrabold text-red-200 transition hover:bg-red-600 hover:text-white"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Reset Finance Data</span>
          </button>
        </div>
      </div>

      {/* Reset Finance Guided Modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-finance-title"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-red-500/50 bg-[#0F182B] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3.5">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-red-400">
                  Danger Zone · Soft Reset
                </p>
                <h3
                  id="reset-finance-title"
                  className="mt-0.5 text-lg font-black text-white"
                >
                  Reset Finance Data to Zero
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close reset dialog"
                className="rounded-lg border border-slate-700 p-1 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleResetSubmit} className="mt-4 space-y-4">
              {/* Step 1: Mandatory Full Backup */}
              <div className="rounded-xl border border-blue-500/35 bg-blue-500/10 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-blue-300">
                  Step 1 — Mandatory Full Backup
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Download a complete JSON backup of all sales, payments, and
                  audit logs before resetting. Reset stays locked until the
                  backup file is generated.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-500"
                >
                  {backupDownloaded ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                      <span>Backup Downloaded — Download Again</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      <span>Download Full Finance Backup (JSON)</span>
                    </>
                  )}
                </button>
              </div>

              {/* Step 2: Re-Auth + Exact Phrase + Reason */}
              <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0A1220] p-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-red-300">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Step 2 — Owner Verification</span>
                </p>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Re-enter Owner Password *
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Type <code className="text-red-300">RESET FINANCE</code>{" "}
                    exactly *
                  </label>
                  <input
                    type="text"
                    required
                    value={phrase}
                    onChange={(e) => setPhrase(e.target.value)}
                    placeholder="RESET FINANCE"
                    className="w-full rounded-xl border border-red-500/40 bg-[#09111E] px-3.5 py-2 text-sm font-bold text-white focus:border-red-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Reason for Reset *
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={3}
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Clearing sample test sales before launching live accounting"
                    className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-2 pt-1 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={returnVehicles}
                    onChange={(e) => setReturnVehicles(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-[#09111E]"
                  />
                  <span>
                    Also return vehicles from reset sales back to{" "}
                    <strong>Available</strong> on inventory (vehicles are never
                    deleted).
                  </span>
                </label>
              </div>

              <p className="text-[11px] text-slate-400">
                All sales and payments will move to the <strong>Trash</strong>{" "}
                (soft delete) and can be restored with one click using{" "}
                <strong>Restore all</strong>. Vehicles, leads, site settings,
                and photos are never touched.
              </p>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300"
                >
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-700 bg-[#121D32] px-4 py-2 text-xs font-bold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !backupDownloaded ||
                    phrase.trim() !== "RESET FINANCE"
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Move All to Trash (Reset to Zero)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
