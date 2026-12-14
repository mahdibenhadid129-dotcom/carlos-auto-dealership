"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Ban, Check, Loader2, X } from "lucide-react";
import {
  computePaidSnapshot,
  formatUsd,
  getTodayIsoDate,
  toCents,
} from "@/lib/finance";
import type { Payment, SaleWithPayments } from "@/types/finance";

export interface PaymentActionModalState {
  mode: "mark_paid" | "undo" | "void";
  payment: Payment;
  sale: SaleWithPayments;
}

interface PaymentSwitchButtonProps {
  payment: Payment;
  sale: SaleWithPayments;
  busy?: boolean;
  onOpenModal: (state: PaymentActionModalState) => void;
}

/**
 * Always-available ON/OFF toggle switch for every payment row (down payment & installments).
 * OFF (grey) = not paid. ON (emerald green) = paid (shows paid date underneath).
 */
export function PaymentSwitchButton({
  payment,
  sale,
  busy = false,
  onOpenModal,
}: PaymentSwitchButtonProps) {
  const isPaid = payment.status === "paid";
  const isVoid = payment.status === "void";
  const isDisabled = busy || isVoid || sale.status === "repossessed";

  if (isVoid) {
    return (
      <div className="flex flex-col items-end gap-0.5">
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <Ban className="h-3 w-3" />
          Void
        </span>
        {payment.void_reason && (
          <span
            title={payment.void_reason}
            className="max-w-[130px] truncate text-[10px] text-slate-500"
          >
            {payment.void_reason}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        role="switch"
        aria-checked={isPaid}
        aria-label={
          isPaid
            ? `Payment #${payment.sequence} paid — click to switch OFF`
            : `Payment #${payment.sequence} unpaid — click to switch ON`
        }
        disabled={isDisabled}
        onClick={() =>
          onOpenModal({
            mode: isPaid ? "undo" : "mark_paid",
            payment,
            sale,
          })
        }
        className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 p-0.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-[#0B1322] disabled:cursor-not-allowed disabled:opacity-50 ${
          isPaid
            ? "border-emerald-400/70 bg-emerald-500 shadow-[0_0_16px_rgba(16,185,129,0.45)]"
            : "border-slate-600 bg-slate-700/90 hover:border-slate-500"
        }`}
      >
        <span
          className={`flex h-6 w-6 transform items-center justify-center rounded-full bg-white shadow transition-transform duration-200 ${
            isPaid ? "translate-x-6" : "translate-x-0"
          }`}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-700" />
          ) : isPaid ? (
            <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-slate-400" />
          )}
        </span>
      </button>

      {isPaid && payment.paid_at ? (
        <span className="mt-1 text-[10.5px] font-semibold text-emerald-300">
          Paid {payment.paid_at}
        </span>
      ) : (
        <span className="mt-1 text-[10px] font-medium text-slate-400">
          {isPaid ? "ON" : "OFF"}
        </span>
      )}
    </div>
  );
}

interface PaymentActionPopoverModalProps {
  modalState: PaymentActionModalState | null;
  onClose: () => void;
  onConfirmMarkPaid: (
    payment: Payment,
    sale: SaleWithPayments,
    amountReceived: number,
    paidAt: string
  ) => Promise<void>;
  onConfirmUndo: (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => Promise<void>;
  onConfirmVoid: (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => Promise<void>;
}

/**
 * Compact confirm popover dialog for Toggle ON (Mark Paid), Toggle OFF (Undo with reason),
 * and Void (with required reason).
 */
export function PaymentActionPopoverModal({
  modalState,
  onClose,
  onConfirmMarkPaid,
  onConfirmUndo,
  onConfirmVoid,
}: PaymentActionPopoverModalProps) {
  const [amountReceived, setAmountReceived] = useState("");
  const [paidAt, setPaidAt] = useState(getTodayIsoDate());
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!modalState) return;
    setAmountReceived(String(Number(modalState.payment.amount).toFixed(2)));
    setPaidAt(getTodayIsoDate());
    setReason("");
    setError(null);
    setSubmitting(false);
  }, [modalState]);

  const previewSnapshot = useMemo(() => {
    if (!modalState || modalState.mode !== "mark_paid") return null;
    const amt = Number(amountReceived);
    if (!Number.isFinite(amt) || amt < 0) {
      return { interest_portion: 0, principal_portion: 0 };
    }
    if (toCents(amt) === toCents(Number(modalState.payment.amount))) {
      return {
        interest_portion: Number(
          modalState.payment.original_interest_portion ??
            modalState.payment.interest_portion
        ),
        principal_portion: Number(
          modalState.payment.original_principal_portion ??
            modalState.payment.principal_portion
        ),
      };
    }
    return computePaidSnapshot(
      amt,
      Number(modalState.sale.interest_margin_percent)
    );
  }, [modalState, amountReceived]);

  if (!modalState) return null;

  const { mode, payment, sale } = modalState;
  const label =
    payment.type === "down"
      ? "Down Payment (#0)"
      : `Installment #${payment.sequence} of ${sale.installments_count}`;

  const isEarlyPayment =
    mode === "mark_paid" && payment.due_date > getTodayIsoDate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "mark_paid") {
      const num = Number(amountReceived);
      if (!Number.isFinite(num) || num < 0) {
        setError("Enter a valid non-negative amount received.");
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAt)) {
        setError("Enter a valid paid date.");
        return;
      }
      setSubmitting(true);
      try {
        await onConfirmMarkPaid(payment, sale, num, paidAt);
        onClose();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to mark payment paid."
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (reason.trim().length < 3) {
      setError("Please enter a reason (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "undo") {
        await onConfirmUndo(payment, sale, reason.trim());
      } else {
        await onConfirmVoid(payment, sale, reason.trim());
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0F182B] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-400">
              {sale.vehicle_title} · {sale.customer_name}
            </p>
            <h3 className="mt-0.5 text-base font-black text-white">
              {mode === "mark_paid"
                ? `Confirm Payment — ${label}`
                : mode === "undo"
                  ? `Switch OFF (Undo) — ${label}`
                  : `Void Payment — ${label}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="rounded-lg border border-slate-700 bg-[#142038] p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === "mark_paid" ? (
            <>
              {isEarlyPayment && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    Early payment: scheduled due date is{" "}
                    <strong>{payment.due_date}</strong>. Realized interest will
                    be counted in the paid date&apos;s month.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Amount Received ($) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2.5 text-sm font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Paid Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {previewSnapshot && (
                <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase text-emerald-300">
                      Interest Snapshot ({Number(sale.interest_margin_percent)}%)
                    </p>
                    <p className="mt-0.5 text-base font-black text-emerald-300">
                      {formatUsd(previewSnapshot.interest_portion)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase text-slate-300">
                      Principal Snapshot
                    </p>
                    <p className="mt-0.5 text-base font-black text-white">
                      {formatUsd(previewSnapshot.principal_portion)}
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  {mode === "undo"
                    ? `Switching OFF reverts ${formatUsd(Number(payment.amount_received ?? payment.amount))} (and ${formatUsd(Number(payment.interest_portion))} realized interest) back to unpaid pending status and logs this change in the audit trail.`
                    : `Voiding permanently excludes this ${formatUsd(Number(payment.amount))} payment from totals without deleting history.`}
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Required Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={
                    mode === "undo"
                      ? "e.g. Marked on wrong car, check bounced, customer requested reschedule..."
                      : "e.g. Waived final installment, replaced by renegotiated plan..."
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#09111E] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </>
          )}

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
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-[#121D32] px-4 py-2 text-xs font-bold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white transition disabled:opacity-60 ${
                mode === "mark_paid"
                  ? "bg-emerald-600 hover:bg-emerald-500"
                  : mode === "undo"
                    ? "bg-amber-600 hover:bg-amber-500"
                    : "bg-red-600 hover:bg-red-500"
              }`}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {mode === "mark_paid"
                  ? "Confirm Paid"
                  : mode === "undo"
                    ? "Confirm Undo (Switch OFF)"
                    : "Confirm Void"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
