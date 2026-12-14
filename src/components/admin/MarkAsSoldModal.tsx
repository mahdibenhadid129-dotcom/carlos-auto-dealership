"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeDollarSign,
  Calendar,
  CheckCircle2,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";
import {
  addMonthsIso,
  calculateSaleSchedule,
  formatPercent,
  formatUsd,
  getTodayIsoDate,
  roundMoney,
} from "@/lib/finance";
import type { Vehicle } from "@/types/dealership";
import type { InterestMode, SaleWithPayments } from "@/types/finance";

interface MarkAsSoldModalProps {
  vehicle: Vehicle | null;
  onClose: () => void;
  onSaleCreated: (sale: SaleWithPayments, vehicleId: string) => void;
  onUnauthorized: () => void;
}

export function MarkAsSoldModal({
  vehicle,
  onClose,
  onSaleCreated,
  onUnauthorized,
}: MarkAsSoldModalProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [interestAmount, setInterestAmount] = useState("0");
  const [interestManuallyEdited, setInterestManuallyEdited] = useState(false);
  const [interestMode, setInterestMode] = useState<InterestMode>("included");
  const [downPayment, setDownPayment] = useState("0");
  const [installmentsCount, setInstallmentsCount] = useState("24");
  const [installmentAmountOverride, setInstallmentAmountOverride] =
    useState("");
  const [installmentManuallyEdited, setInstallmentManuallyEdited] =
    useState(false);
  const [firstDueDate, setFirstDueDate] = useState(() =>
    addMonthsIso(getTodayIsoDate(), 1)
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicle) return;
    setCustomerName("");
    setCustomerPhone("");
    setCostPrice("");
    setBasePrice(String(vehicle.price));
    setInterestAmount("0");
    setInterestManuallyEdited(false);
    setInterestMode("included");
    setDownPayment(String(vehicle.down_payment ?? 0));
    setInstallmentsCount(String(vehicle.loan_term_months || 24));
    setInstallmentAmountOverride("");
    setInstallmentManuallyEdited(false);
    setFirstDueDate(addMonthsIso(getTodayIsoDate(), 1));
    setNotes("");
    setError(null);
  }, [vehicle]);

  useEffect(() => {
    if (!vehicle) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [vehicle, onClose]);

  const numericBasePrice = Number(basePrice);
  const numericCostPrice = costPrice.trim() === "" ? null : Number(costPrice);
  const numericInterest = Number(interestAmount);
  const numericDownPayment = Number(downPayment);
  const numericInstallments = Number(installmentsCount);
  const numericCustomInstallment =
    installmentManuallyEdited && installmentAmountOverride.trim() !== ""
      ? Number(installmentAmountOverride)
      : null;

  // Auto-sync interest from cost price unless manually overridden
  const handleCostChange = (nextCost: string) => {
    setCostPrice(nextCost);
    if (!interestManuallyEdited) {
      const c = Number(nextCost);
      const p = Number(basePrice);
      if (nextCost.trim() !== "" && Number.isFinite(c) && Number.isFinite(p)) {
        const autoInt = Math.max(0, roundMoney(p - c));
        setInterestAmount(String(autoInt));
      }
    }
  };

  const handleBasePriceChange = (nextPrice: string) => {
    setBasePrice(nextPrice);
    if (!interestManuallyEdited && costPrice.trim() !== "") {
      const c = Number(costPrice);
      const p = Number(nextPrice);
      if (Number.isFinite(c) && Number.isFinite(p)) {
        const autoInt = Math.max(0, roundMoney(p - c));
        setInterestAmount(String(autoInt));
      }
    }
  };

  const calculation = useMemo(() => {
    const safeBase = Number.isFinite(numericBasePrice) && numericBasePrice > 0 ? numericBasePrice : 0;
    const safeCost =
      numericCostPrice !== null && Number.isFinite(numericCostPrice) && numericCostPrice >= 0
        ? numericCostPrice
        : null;
    const safeInterest =
      Number.isFinite(numericInterest) && numericInterest >= 0 ? numericInterest : 0;
    const safeDown =
      Number.isFinite(numericDownPayment) && numericDownPayment >= 0
        ? numericDownPayment
        : 0;
    const safeCount =
      Number.isFinite(numericInstallments) && numericInstallments >= 1
        ? Math.min(120, Math.floor(numericInstallments))
        : 1;

    return calculateSaleSchedule({
      basePrice: safeBase,
      costPrice: safeCost,
      interestAmount: safeInterest,
      interestMode,
      downPayment: safeDown,
      installmentsCount: safeCount,
      firstDueDate,
      downPaymentDate: getTodayIsoDate(),
      customInstallmentAmount: numericCustomInstallment,
    });
  }, [
    numericBasePrice,
    numericCostPrice,
    numericInterest,
    interestMode,
    numericDownPayment,
    numericInstallments,
    firstDueDate,
    numericCustomInstallment,
  ]);

  if (!vehicle) return null;

  const displayedInstallmentValue = installmentManuallyEdited
    ? installmentAmountOverride
    : String(calculation.auto_installment_amount.toFixed(2));

  const lastPaymentRow = calculation.schedule[calculation.schedule.length - 1];
  const firstInstallmentRow = calculation.schedule.find(
    (r) => r.type === "installment"
  );
  const downRow = calculation.schedule.find((r) => r.type === "down");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isFinite(numericBasePrice) || numericBasePrice <= 0) {
      setError("Contract price must be greater than $0.");
      return;
    }
    if (!Number.isFinite(numericInterest) || numericInterest < 0) {
      setError("Interest amount cannot be negative.");
      return;
    }
    if (numericInterest > calculation.contract_price) {
      setError("Interest amount cannot exceed the contract total.");
      return;
    }
    if (!Number.isFinite(numericDownPayment) || numericDownPayment < 0) {
      setError("Down payment cannot be negative.");
      return;
    }
    if (numericDownPayment > calculation.contract_price) {
      setError("Down payment cannot exceed the contract total.");
      return;
    }
    if (
      !Number.isInteger(numericInstallments) ||
      numericInstallments < 1 ||
      numericInstallments > 120
    ) {
      setError("Number of installments must be between 1 and 120.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/finance/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_id: vehicle.id,
          customer_name: customerName,
          customer_phone: customerPhone,
          cost_price: costPrice.trim() === "" ? null : Number(costPrice),
          base_price: numericBasePrice,
          interest_amount: numericInterest,
          interest_mode: interestMode,
          down_payment: numericDownPayment,
          installments_count: numericInstallments,
          installment_amount: numericCustomInstallment,
          first_due_date: firstDueDate,
          notes,
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.sale) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Could not save the sale. Please review your numbers."
        );
        return;
      }

      onSaleCreated(data.sale as SaleWithPayments, vehicle.id);
    } catch {
      setError("Network error while saving sale. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mark-as-sold-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#040812]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-slate-700/80 bg-[#0E1729] shadow-[0_28px_80px_rgba(0,0,0,0.88)] sm:rounded-3xl"
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0E1729]/95 px-5 py-4 backdrop-blur-md sm:px-6">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
              <BadgeDollarSign className="h-3.5 w-3.5" />
              <span>Record Vehicle Sale &amp; Payment Schedule</span>
            </p>
            <h2
              id="mark-as-sold-title"
              className="mt-0.5 truncate text-base font-black text-white sm:text-xl"
            >
              Mark as Sold — {vehicle.year} {vehicle.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mark as Sold modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#142038] text-slate-300 transition hover:border-blue-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          {/* Customer Details */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Customer Full Name *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Marcus Davis"
                className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Customer Phone *
              </label>
              <input
                type="tel"
                required
                maxLength={30}
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+1 (555) 234-5678"
                className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Interest Mode Toggle */}
          <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-3.5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold text-white">Interest Mode</p>
                <p className="text-[11px] text-slate-400">
                  {interestMode === "included"
                    ? "Interest/profit is already included inside the contract price."
                    : "Interest is added on top of the vehicle price to form the contract total."}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-700 bg-[#111B2E] p-1">
                <button
                  type="button"
                  onClick={() => setInterestMode("included")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    interestMode === "included"
                      ? "bg-blue-600 text-white shadow"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Included in Price
                </button>
                <button
                  type="button"
                  onClick={() => setInterestMode("on_top")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    interestMode === "on_top"
                      ? "bg-blue-600 text-white shadow"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Added on Top
                </button>
              </div>
            </div>
          </div>

          {/* Financial Numbers */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Dealer Cost Price ($) <span className="text-slate-500">(Optional)</span>
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={costPrice}
                onChange={(e) => handleCostChange(e.target.value)}
                placeholder="e.g. 500"
                className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                {interestMode === "on_top" ? "Base Vehicle Price ($) *" : "Contract Price ($) *"}
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={basePrice}
                onChange={(e) => handleBasePriceChange(e.target.value)}
                className="w-full rounded-xl border border-blue-500/40 bg-[#0A1220] px-3.5 py-2.5 text-sm font-semibold text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-emerald-300">
                  Interest / Profit ($) *
                </label>
                {interestManuallyEdited && costPrice.trim() !== "" && (
                  <button
                    type="button"
                    onClick={() => {
                      setInterestManuallyEdited(false);
                      const autoInt = Math.max(
                        0,
                        roundMoney(Number(basePrice) - Number(costPrice))
                      );
                      setInterestAmount(String(autoInt));
                    }}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-blue-400 hover:text-blue-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Auto
                  </button>
                )}
              </div>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={interestAmount}
                onChange={(e) => {
                  setInterestManuallyEdited(true);
                  setInterestAmount(e.target.value);
                }}
                className="w-full rounded-xl border border-emerald-500/40 bg-[#0A1220] px-3.5 py-2.5 text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Payment Plan Parameters */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Down Payment ($) *
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={downPayment}
                onChange={(e) => setDownPayment(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Installments (1–120) *
              </label>
              <input
                type="number"
                min={1}
                max={120}
                step={1}
                required
                value={installmentsCount}
                onChange={(e) => setInstallmentsCount(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="text-xs font-semibold text-slate-300">
                  Installment Amt ($)
                </label>
                {installmentManuallyEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setInstallmentManuallyEdited(false);
                      setInstallmentAmountOverride("");
                    }}
                    className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-blue-400 hover:text-blue-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Auto
                  </button>
                )}
              </div>
              <input
                type="number"
                min={0}
                step="0.01"
                value={displayedInstallmentValue}
                onChange={(e) => {
                  setInstallmentManuallyEdited(true);
                  setInstallmentAmountOverride(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-300">
                <Calendar className="h-3.5 w-3.5 text-blue-400" />
                <span>First Due Date *</span>
              </label>
              <input
                type="date"
                required
                value={firstDueDate}
                onChange={(e) => setFirstDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Mismatch Warning when installment amount is manually edited */}
          {calculation.has_mismatch_warning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="space-y-0.5">
                <p className="font-bold text-amber-100">
                  Scheduled payments do not evenly add up to the Contract Total
                </p>
                <p>
                  Down ({formatUsd(calculation.down_payment)}) +{" "}
                  {calculation.installments_count} ×{" "}
                  {formatUsd(calculation.installment_amount)} ={" "}
                  {formatUsd(calculation.scheduled_total_before_adjust)} (off by{" "}
                  {calculation.total_mismatch >= 0 ? "+" : ""}
                  {formatUsd(calculation.total_mismatch)} vs{" "}
                  {formatUsd(calculation.contract_price)}). To preserve exact
                  totals, the final installment will automatically adjust to{" "}
                  <span className="font-bold text-white">
                    {lastPaymentRow ? formatUsd(lastPaymentRow.amount) : "$0.00"}
                  </span>
                  .
                </p>
              </div>
            </div>
          )}

          {/* Live Financial Summary */}
          <div className="rounded-2xl border border-blue-500/35 bg-[#121D32] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-400">
                Live Contract &amp; Profit Summary
              </h3>
              <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-200">
                {calculation.schedule.length} scheduled payment
                {calculation.schedule.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Contract Total
                </p>
                <p className="mt-1 text-base font-black text-white">
                  {formatUsd(calculation.contract_price)}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-emerald-300">
                  Total Interest
                </p>
                <p className="mt-1 text-base font-black text-emerald-300">
                  {formatUsd(calculation.interest_amount)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Interest Margin
                </p>
                <p className="mt-1 text-base font-black text-blue-400">
                  {formatPercent(calculation.interest_margin_percent)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Markup on Cost
                </p>
                <p className="mt-1 text-base font-black text-white">
                  {calculation.markup_percent !== null
                    ? formatPercent(calculation.markup_percent)
                    : "—"}
                </p>
              </div>

              <div className="col-span-2 rounded-xl border border-slate-700/70 bg-[#0A1220] p-3 sm:col-span-1">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Interest / Payment
                </p>
                <p className="mt-1 text-base font-black text-emerald-300">
                  {firstInstallmentRow
                    ? formatUsd(firstInstallmentRow.interest_portion)
                    : "$0.00"}
                </p>
              </div>
            </div>

            {/* Rounding & Down Payment Breakdown Note */}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-slate-800 pt-3 text-xs text-slate-300">
              {downRow && (
                <span>
                  <strong className="text-white">Down (#0):</strong>{" "}
                  {formatUsd(downRow.amount)} (Interest:{" "}
                  <span className="text-emerald-400">
                    {formatUsd(downRow.interest_portion)}
                  </span>
                  )
                </span>
              )}
              {firstInstallmentRow && (
                <span>
                  <strong className="text-white">Installment #1:</strong>{" "}
                  {formatUsd(firstInstallmentRow.amount)} (Interest:{" "}
                  <span className="text-emerald-400">
                    {formatUsd(firstInstallmentRow.interest_portion)}
                  </span>
                  )
                </span>
              )}
              {lastPaymentRow &&
                firstInstallmentRow &&
                lastPaymentRow.sequence !== firstInstallmentRow.sequence && (
                  <span>
                    <strong className="text-white">
                      Final (#{lastPaymentRow.sequence}):
                    </strong>{" "}
                    {formatUsd(lastPaymentRow.amount)} (Interest:{" "}
                    <span className="text-emerald-400">
                      {formatUsd(lastPaymentRow.interest_portion)}
                    </span>
                    )
                  </span>
                )}
            </div>
          </div>

          {/* Optional Notes */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Deal Notes (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery notes, trade-in details, ID verified, etc."
              className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300"
            >
              {error}
            </p>
          )}

          {/* Footer Actions */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-800 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-[#121D32] px-5 py-2.5 text-xs font-bold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-extrabold text-white shadow-[0_0_20px_rgba(16,185,129,0.35)] transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Recording Sale...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Confirm Sale &amp; Generate Schedule</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
