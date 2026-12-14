"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  ScrollText,
  TrendingUp,
  X,
} from "lucide-react";
import { DashboardTab } from "@/components/admin/finance/DashboardTab";
import { LedgerTab } from "@/components/admin/finance/LedgerTab";
import { MonthlyInterestTab } from "@/components/admin/finance/MonthlyInterestTab";
import { SalesScheduleTab } from "@/components/admin/finance/SalesScheduleTab";
import {
  PaymentActionPopoverModal,
  type PaymentActionModalState,
} from "@/components/admin/PaymentSwitchControl";
import {
  computePaidSnapshot,
  formatUsd,
  toCents,
} from "@/lib/finance";
import type {
  Payment,
  PaymentAuditLog,
  SaleStatus,
  SaleWithPayments,
} from "@/types/finance";

interface FinanceWorkspaceProps {
  ownerEmail: string;
  initialSales: SaleWithPayments[];
  initialAuditLogs: PaymentAuditLog[];
  schemaMissing: boolean;
  updateSqlMissing: boolean;
}

type FinanceTab = "dashboard" | "monthly" | "schedules" | "ledger";

export function FinanceWorkspace({
  ownerEmail,
  initialSales,
  initialAuditLogs,
  schemaMissing,
  updateSqlMissing,
}: FinanceWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FinanceTab>("dashboard");
  const [sales, setSales] = useState<SaleWithPayments[]>(initialSales);
  const [auditLogs, setAuditLogs] =
    useState<PaymentAuditLog[]>(initialAuditLogs);
  const [busyPaymentIds, setBusyPaymentIds] = useState<Set<string>>(new Set());
  const [modalState, setModalState] =
    useState<PaymentActionModalState | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 5500);
  };

  const setPaymentBusy = (paymentId: string, isBusy: boolean) => {
    setBusyPaymentIds((prev) => {
      const next = new Set(prev);
      if (isBusy) next.add(paymentId);
      else next.delete(paymentId);
      return next;
    });
  };

  const handleUnauthorized = () => {
    router.push("/carlos-manage-8x42kp");
    router.refresh();
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    handleUnauthorized();
  };

  const computeOptimisticSaleStatus = (
    sale: SaleWithPayments,
    nextPayments: Payment[]
  ): SaleStatus => {
    if (sale.status === "repossessed") return "repossessed";
    const nonVoid = nextPayments.filter((p) => p.status !== "void");
    const allPaid =
      nonVoid.length > 0 && nonVoid.every((p) => p.status === "paid");
    return allPaid ? "completed" : "active";
  };

  const handleConfirmMarkPaid = async (
    payment: Payment,
    sale: SaleWithPayments,
    amountReceived: number,
    paidAt: string
  ) => {
    const previousSales = sales;
    const isExactScheduled =
      toCents(amountReceived) === toCents(Number(payment.amount));
    const snapshot = isExactScheduled
      ? {
          interest_portion: Number(
            payment.original_interest_portion ?? payment.interest_portion
          ),
          principal_portion: Number(
            payment.original_principal_portion ?? payment.principal_portion
          ),
        }
      : computePaidSnapshot(
          amountReceived,
          Number(sale.interest_margin_percent)
        );

    // Optimistic state update
    setPaymentBusy(payment.id, true);
    setSales((prev) =>
      prev.map((s) => {
        if (s.id !== sale.id) return s;
        const nextPayments = s.payments.map((p) =>
          p.id === payment.id
            ? {
                ...p,
                status: "paid" as const,
                paid_at: paidAt,
                amount_received: amountReceived,
                interest_portion: snapshot.interest_portion,
                principal_portion: snapshot.principal_portion,
                marked_by: ownerEmail,
                marked_at: new Date().toISOString(),
              }
            : p
        );
        return {
          ...s,
          status: computeOptimisticSaleStatus(s, nextPayments),
          payments: nextPayments,
        };
      })
    );

    try {
      const res = await fetch(`/api/admin/finance/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_paid",
          amount_received: amountReceived,
          paid_at: paidAt,
        }),
      });

      if (res.status === 401) {
        setSales(previousSales);
        handleUnauthorized();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.payment) {
        setSales(previousSales);
        const msg =
          typeof data.error === "string"
            ? data.error
            : "Could not mark payment paid.";
        showToast("error", msg);
        throw new Error(msg);
      }

      const confirmedPayment = data.payment as Payment;
      const confirmedSaleStatus = (data.sale_status || sale.status) as SaleStatus;

      setSales((prev) =>
        prev.map((s) => {
          if (s.id !== sale.id) return s;
          return {
            ...s,
            status: confirmedSaleStatus,
            payments: s.payments.map((p) =>
              p.id === confirmedPayment.id ? confirmedPayment : p
            ),
          };
        })
      );

      if (data.audit_log) {
        setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
      }

      showToast(
        "success",
        `Payment marked PAID (${formatUsd(Number(confirmedPayment.amount_received ?? confirmedPayment.amount))}) · +${formatUsd(Number(confirmedPayment.interest_portion))} realized interest.`
      );
    } catch (err) {
      setSales(previousSales);
      throw err;
    } finally {
      setPaymentBusy(payment.id, false);
    }
  };

  const handleConfirmUndo = async (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => {
    const previousSales = sales;
    const restoredInterest =
      payment.original_interest_portion !== null &&
      payment.original_interest_portion !== undefined
        ? Number(payment.original_interest_portion)
        : computePaidSnapshot(
            Number(payment.amount),
            Number(sale.interest_margin_percent)
          ).interest_portion;
    const restoredPrincipal =
      payment.original_principal_portion !== null &&
      payment.original_principal_portion !== undefined
        ? Number(payment.original_principal_portion)
        : computePaidSnapshot(
            Number(payment.amount),
            Number(sale.interest_margin_percent)
          ).principal_portion;

    // Optimistic rollback to pending
    setPaymentBusy(payment.id, true);
    setSales((prev) =>
      prev.map((s) => {
        if (s.id !== sale.id) return s;
        const nextPayments = s.payments.map((p) =>
          p.id === payment.id
            ? {
                ...p,
                status: "pending" as const,
                paid_at: null,
                amount_received: null,
                interest_portion: restoredInterest,
                principal_portion: restoredPrincipal,
                marked_by: ownerEmail,
                marked_at: new Date().toISOString(),
              }
            : p
        );
        return {
          ...s,
          status: computeOptimisticSaleStatus(s, nextPayments),
          payments: nextPayments,
        };
      })
    );

    try {
      const res = await fetch(`/api/admin/finance/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "undo",
          reason,
        }),
      });

      if (res.status === 401) {
        setSales(previousSales);
        handleUnauthorized();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.payment) {
        setSales(previousSales);
        const msg =
          typeof data.error === "string"
            ? data.error
            : "Could not undo payment.";
        showToast("error", msg);
        throw new Error(msg);
      }

      const confirmedPayment = data.payment as Payment;
      const confirmedSaleStatus = (data.sale_status || "active") as SaleStatus;

      setSales((prev) =>
        prev.map((s) => {
          if (s.id !== sale.id) return s;
          return {
            ...s,
            status: confirmedSaleStatus,
            payments: s.payments.map((p) =>
              p.id === confirmedPayment.id ? confirmedPayment : p
            ),
          };
        })
      );

      if (data.audit_log) {
        setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
      }

      showToast(
        "success",
        "Payment switched OFF (reverted to pending) and recorded in the audit trail."
      );
    } catch (err) {
      setSales(previousSales);
      throw err;
    } finally {
      setPaymentBusy(payment.id, false);
    }
  };

  const handleConfirmVoid = async (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => {
    const previousSales = sales;
    setPaymentBusy(payment.id, true);

    setSales((prev) =>
      prev.map((s) => {
        if (s.id !== sale.id) return s;
        const nextPayments = s.payments.map((p) =>
          p.id === payment.id
            ? {
                ...p,
                status: "void" as const,
                void_reason: reason,
                marked_by: ownerEmail,
                marked_at: new Date().toISOString(),
              }
            : p
        );
        return {
          ...s,
          status: computeOptimisticSaleStatus(s, nextPayments),
          payments: nextPayments,
        };
      })
    );

    try {
      const res = await fetch(`/api/admin/finance/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "void",
          reason,
        }),
      });

      if (res.status === 401) {
        setSales(previousSales);
        handleUnauthorized();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.payment) {
        setSales(previousSales);
        const msg =
          typeof data.error === "string"
            ? data.error
            : "Could not void payment.";
        showToast("error", msg);
        throw new Error(msg);
      }

      const confirmedPayment = data.payment as Payment;
      const confirmedSaleStatus = (data.sale_status || sale.status) as SaleStatus;

      setSales((prev) =>
        prev.map((s) => {
          if (s.id !== sale.id) return s;
          return {
            ...s,
            status: confirmedSaleStatus,
            payments: s.payments.map((p) =>
              p.id === confirmedPayment.id ? confirmedPayment : p
            ),
          };
        })
      );

      if (data.audit_log) {
        setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
      }

      showToast("success", "Payment voided and logged in the audit trail.");
    } catch (err) {
      setSales(previousSales);
      throw err;
    } finally {
      setPaymentBusy(payment.id, false);
    }
  };

  const handleRepossessSale = async (
    sale: SaleWithPayments,
    reason: string
  ) => {
    const res = await fetch(`/api/admin/finance/sales/${sale.id}/repossess`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.sale) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Could not complete repossession."
      );
    }

    const updatedSale = data.sale as SaleWithPayments;
    setSales((prev) =>
      prev.map((s) => (s.id === updatedSale.id ? updatedSale : s))
    );
    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }
    showToast(
      "success",
      `${updatedSale.vehicle_title} marked Repossessed and returned to Available inventory. Paid history preserved.`
    );
  };

  const tabs: Array<{
    id: FinanceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "monthly", label: "Monthly Interest", icon: CalendarRange },
    {
      id: "schedules",
      label: `Sales & Schedules (${sales.length})`,
      icon: ClipboardList,
    },
    { id: "ledger", label: "Ledger & Export", icon: ScrollText },
  ];

  return (
    <div className="min-h-screen bg-[#09111E] pb-16 text-slate-100 print:bg-white print:pb-0 print:text-black">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B1424]/95 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="flex items-center gap-2 text-base font-black uppercase tracking-wider text-white sm:text-lg">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              <span>Sales &amp; Profit</span>
            </h1>
            <p className="text-[11px] text-slate-400">
              Private Finance Console · Signed in as {ownerEmail}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/carlos-manage-8x42kp"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121D32] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-blue-500 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Vehicles &amp; Console</span>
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

        {/* Finance Tabs */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === id
                  ? "glow-btn-blue text-white"
                  : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-6 sm:px-6">
        {schemaMissing && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/45 bg-amber-500/10 p-4 text-xs text-amber-200 print:hidden">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-bold text-amber-100">
                Run supabase-finance.sql and supabase-finance-update.sql in Supabase
              </p>
              <p className="mt-1">
                The <code>sales</code> and <code>payments</code> tables are not created yet. Run{" "}
                <code>supabase-finance.sql</code> followed by{" "}
                <code>supabase-finance-update.sql</code> in your Supabase SQL Editor, then refresh.
              </p>
            </div>
          </div>
        )}

        {!schemaMissing && updateSqlMissing && (
          <div className="flex items-start gap-3 rounded-2xl border border-blue-500/40 bg-blue-500/10 p-4 text-xs text-blue-200 print:hidden">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
            <div>
              <p className="font-bold text-blue-100">
                Optional Database Upgrade Needed for Audit Trail
              </p>
              <p className="mt-0.5">
                Run <code>supabase-finance-update.sql</code> in your Supabase SQL Editor to enable{" "}
                <code>payment_audit_logs</code> and exact rounding-remainder restoration on Undo.
              </p>
            </div>
          </div>
        )}

        {toast && (
          <div
            role="status"
            className={`fixed bottom-4 right-4 z-50 flex max-w-md items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl print:hidden sm:text-sm ${
              toast.type === "success"
                ? "border-emerald-500/50 bg-[#0C2621] text-emerald-100"
                : "border-red-500/50 bg-[#2A1016] text-red-100"
            }`}
          >
            <span className="flex items-center gap-2">
              {toast.type === "success" && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{toast.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss toast"
              className="text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeTab === "dashboard" && (
          <DashboardTab
            sales={sales}
            busyPaymentIds={busyPaymentIds}
            onOpenPaymentModal={setModalState}
          />
        )}

        {activeTab === "monthly" && (
          <MonthlyInterestTab
            sales={sales}
            busyPaymentIds={busyPaymentIds}
            onOpenPaymentModal={setModalState}
          />
        )}

        {activeTab === "schedules" && (
          <SalesScheduleTab
            sales={sales}
            auditLogs={auditLogs}
            busyPaymentIds={busyPaymentIds}
            onOpenPaymentModal={setModalState}
            onRepossessSale={handleRepossessSale}
          />
        )}

        {activeTab === "ledger" && (
          <LedgerTab
            sales={sales}
            busyPaymentIds={busyPaymentIds}
            onOpenPaymentModal={setModalState}
          />
        )}
      </main>

      <PaymentActionPopoverModal
        modalState={modalState}
        onClose={() => setModalState(null)}
        onConfirmMarkPaid={handleConfirmMarkPaid}
        onConfirmUndo={handleConfirmUndo}
        onConfirmVoid={handleConfirmVoid}
      />
    </div>
  );
}
