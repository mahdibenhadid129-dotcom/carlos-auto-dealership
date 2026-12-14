"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarRange,
  Car,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Settings,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { DangerZoneSection } from "@/components/admin/finance/DangerZoneSection";
import { DashboardTab } from "@/components/admin/finance/DashboardTab";
import { LedgerTab } from "@/components/admin/finance/LedgerTab";
import { MonthlyInterestTab } from "@/components/admin/finance/MonthlyInterestTab";
import { SalesScheduleTab } from "@/components/admin/finance/SalesScheduleTab";
import { TrashTab } from "@/components/admin/finance/TrashAndResetTab";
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

type FinanceTab = "dashboard" | "monthly" | "schedules" | "ledger" | "trash";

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
    }, 6000);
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

  const activeSalesCount = useMemo(
    () => sales.filter((s) => !s.deleted_at).length,
    [sales]
  );

  const trashedItemsCount = useMemo(() => {
    let count = 0;
    for (const s of sales) {
      if (s.deleted_at) {
        count++;
      } else {
        count += s.payments.filter((p) => Boolean(p.deleted_at)).length;
      }
    }
    return count;
  }, [sales]);

  const computeOptimisticSaleStatus = (
    sale: SaleWithPayments,
    nextPayments: Payment[]
  ): SaleStatus => {
    if (sale.status === "repossessed") return "repossessed";
    const nonVoid = nextPayments.filter(
      (p) => !p.deleted_at && p.status !== "void"
    );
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
    const restored =
      payment.original_interest_portion !== null &&
      payment.original_interest_portion !== undefined &&
      payment.original_principal_portion !== null &&
      payment.original_principal_portion !== undefined
        ? {
            interest_portion: Number(payment.original_interest_portion),
            principal_portion: Number(payment.original_principal_portion),
          }
        : computePaidSnapshot(
            Number(payment.amount),
            Number(sale.interest_margin_percent)
          );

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
                interest_portion: restored.interest_portion,
                principal_portion: restored.principal_portion,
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
        body: JSON.stringify({ action: "undo", reason }),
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
        "Payment switched OFF (reverted to pending) and logged to audit trail."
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
        body: JSON.stringify({ action: "void", reason }),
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
      `${updatedSale.vehicle_title} marked Repossessed and returned to Available inventory.`
    );
  };

  // --- Soft Delete, Restore, Purge & Reset Handlers ---

  const handleSoftDeleteSale = async (
    sale: SaleWithPayments,
    confirmText: string,
    reason: string,
    returnVehicleToAvailable: boolean
  ) => {
    const res = await fetch(`/api/admin/finance/sales/${sale.id}/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        confirm_text: confirmText,
        reason,
        return_vehicle_to_available: returnVehicleToAvailable,
      }),
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.sale) {
      throw new Error(
        typeof data.error === "string" ? data.error : "Failed to delete sale."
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
      `Moved "${updatedSale.vehicle_title}" sale to Trash. All figures recalculated.`
    );
  };

  const handleRestoreSale = async (sale: SaleWithPayments) => {
    const res = await fetch(`/api/admin/finance/sales/${sale.id}/restore`, {
      method: "POST",
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.sale) {
      showToast(
        "error",
        typeof data.error === "string" ? data.error : "Failed to restore sale."
      );
      return;
    }

    const restoredSale = data.sale as SaleWithPayments;
    setSales((prev) =>
      prev.map((s) => (s.id === restoredSale.id ? restoredSale : s))
    );
    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }
    showToast(
      "success",
      `Restored "${restoredSale.vehicle_title}" sale from Trash. All totals updated.`
    );
  };

  const handlePurgeSale = async (sale: SaleWithPayments, reason: string) => {
    const res = await fetch(`/api/admin/finance/sales/${sale.id}/purge`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        confirm_phrase: "DELETE PERMANENTLY",
        reason,
      }),
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Failed to permanently delete sale."
      );
    }

    setSales((prev) => prev.filter((s) => s.id !== sale.id));
    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }
    showToast("success", `Permanently deleted "${sale.vehicle_title}" sale.`);
  };

  const handleSoftDeletePayment = async (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => {
    const res = await fetch(`/api/admin/finance/payments/${payment.id}/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.payment) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Failed to delete payment."
      );
    }

    const updatedPayment = data.payment as Payment;
    const nextStatus = (data.sale_status || sale.status) as SaleStatus;

    setSales((prev) =>
      prev.map((s) => {
        if (s.id !== sale.id) return s;
        return {
          ...s,
          status: nextStatus,
          payments: s.payments.map((p) =>
            p.id === updatedPayment.id ? updatedPayment : p
          ),
        };
      })
    );
    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }
    showToast(
      "success",
      "Payment moved to Trash. Totals and interest recalculated."
    );
  };

  const handleRestorePayment = async (
    payment: Payment,
    sale: SaleWithPayments
  ) => {
    const res = await fetch(
      `/api/admin/finance/payments/${payment.id}/restore`,
      { method: "POST" }
    );

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.payment) {
      showToast(
        "error",
        typeof data.error === "string"
          ? data.error
          : "Failed to restore payment."
      );
      return;
    }

    const restoredPayment = data.payment as Payment;
    const nextStatus = (data.sale_status || sale.status) as SaleStatus;

    setSales((prev) =>
      prev.map((s) => {
        if (s.id !== sale.id) return s;
        return {
          ...s,
          status: nextStatus,
          payments: s.payments.map((p) =>
            p.id === restoredPayment.id ? restoredPayment : p
          ),
        };
      })
    );
    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }
    showToast("success", "Payment restored from Trash.");
  };

  const handlePurgePayment = async (
    payment: Payment,
    sale: SaleWithPayments,
    reason: string
  ) => {
    const res = await fetch(`/api/admin/finance/payments/${payment.id}/purge`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        confirm_phrase: "DELETE PERMANENTLY",
        reason,
      }),
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Failed to permanently delete payment."
      );
    }

    setSales((prev) =>
      prev.map((s) => {
        if (s.id !== sale.id) return s;
        return {
          ...s,
          payments: s.payments.filter((p) => p.id !== payment.id),
        };
      })
    );
    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }
    showToast("success", "Payment permanently deleted from Trash.");
  };

  const handleResetFinance = async (payload: {
    password: string;
    confirm_phrase: string;
    reason: string;
    backup_confirmed: true;
    return_vehicles_to_available: boolean;
  }) => {
    const res = await fetch("/api/admin/finance/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.status === 401) {
      const errData = await res.json().catch(() => ({}));
      if (
        typeof errData.error === "string" &&
        errData.error.toLowerCase().includes("password")
      ) {
        throw new Error(errData.error);
      }
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Failed to reset finance data."
      );
    }

    const deletedAt = (data.deleted_at as string) || new Date().toISOString();
    const deletedBy = (data.deleted_by as string) || ownerEmail;
    const deleteReason =
      (data.delete_reason as string) || `[RESET] ${payload.reason}`;

    setSales((prev) =>
      prev.map((s) => ({
        ...s,
        deleted_at: s.deleted_at || deletedAt,
        deleted_by: s.deleted_by || deletedBy,
        delete_reason: s.delete_reason || deleteReason,
        payments: s.payments.map((p) => ({
          ...p,
          deleted_at: p.deleted_at || deletedAt,
          deleted_by: p.deleted_by || deletedBy,
          delete_reason: p.delete_reason || deleteReason,
        })),
      }))
    );

    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }

    showToast(
      "success",
      `Finance data reset to $0.00 (${data.sales_trashed || 0} sales moved to Trash). Use Trash → Restore All to undo anytime.`
    );
  };

  const handleRestoreAll = async () => {
    const res = await fetch("/api/admin/finance/trash/restore-all", {
      method: "POST",
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(
        "error",
        typeof data.error === "string"
          ? data.error
          : "Could not restore all items."
      );
      return;
    }

    setSales((prev) =>
      prev.map((s) => ({
        ...s,
        deleted_at: null,
        deleted_by: null,
        delete_reason: null,
        payments: s.payments.map((p) => ({
          ...p,
          deleted_at: null,
          deleted_by: null,
          delete_reason: null,
        })),
      }))
    );

    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }

    showToast(
      "success",
      `Restored all finance records (${data.sales_restored || 0} sales, ${data.payments_restored || 0} payments).`
    );
  };

  const handlePurgeAll = async (reason: string) => {
    const res = await fetch("/api/admin/finance/trash/purge-all", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        confirm_phrase: "DELETE PERMANENTLY",
        reason,
      }),
    });

    if (res.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Failed to empty Trash."
      );
    }

    setSales((prev) =>
      prev
        .filter((s) => !s.deleted_at)
        .map((s) => ({
          ...s,
          payments: s.payments.filter((p) => !p.deleted_at),
        }))
    );

    if (data.audit_log) {
      setAuditLogs((prev) => [data.audit_log as PaymentAuditLog, ...prev]);
    }

    showToast("success", "Finance Trash permanently emptied.");
  };

  const financeSubTabs: Array<{
    id: FinanceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "monthly", label: "Monthly Interest", icon: CalendarRange },
    {
      id: "schedules",
      label: `Sales & Schedules (${activeSalesCount})`,
      icon: ClipboardList,
    },
    { id: "ledger", label: "Ledger & Export", icon: ScrollText },
    {
      id: "trash",
      label: "Trash",
      icon: Trash2,
      badge: trashedItemsCount,
    },
  ];

  return (
    <div className="min-h-screen bg-[#09111E] pb-16 text-slate-100 print:bg-white print:pb-0 print:text-black">
      {/* Unified Owner Console Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B1424]/95 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="flex items-center gap-2 text-base font-black uppercase tracking-wider text-white sm:text-lg">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              <span>Carlos Auto · Sales &amp; Profit</span>
            </h1>
            <p className="text-[11px] text-slate-400">
              Signed in as {ownerEmail}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121D32] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-blue-500 hover:text-white"
            >
              <span>View Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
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

        {/* Top-Level Admin Sections: Vehicles / Leads / Finance / Settings */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto border-b border-slate-800/80 px-4 pb-2.5 sm:px-6">
          <Link
            href="/carlos-manage-8x42kp?tab=inventory"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-[#111B2E] px-3.5 py-1.5 text-xs font-bold text-slate-300 transition hover:border-blue-500/50 hover:text-white"
          >
            <Car className="h-3.5 w-3.5" />
            <span>Vehicles</span>
          </Link>
          <Link
            href="/carlos-manage-8x42kp?tab=leads"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-[#111B2E] px-3.5 py-1.5 text-xs font-bold text-slate-300 transition hover:border-blue-500/50 hover:text-white"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Leads</span>
          </Link>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-500/20 px-3.5 py-1.5 text-xs font-extrabold text-emerald-200">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Finance</span>
          </span>
          <Link
            href="/carlos-manage-8x42kp?tab=site"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-800 bg-[#111B2E] px-3.5 py-1.5 text-xs font-bold text-slate-300 transition hover:border-blue-500/50 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Settings</span>
          </Link>
        </div>

        {/* Finance Sub-Tabs */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2.5 sm:px-6">
          {financeSubTabs.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === id
                  ? "glow-btn-blue text-white"
                  : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              {badge !== undefined && badge > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                  {badge}
                </span>
              )}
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
                The <code>sales</code> and <code>payments</code> tables are not
                created yet. Run <code>supabase-finance.sql</code> followed by{" "}
                <code>supabase-finance-update.sql</code> in your Supabase SQL
                Editor, then refresh.
              </p>
            </div>
          </div>
        )}

        {!schemaMissing && updateSqlMissing && (
          <div className="flex items-start gap-3 rounded-2xl border border-blue-500/40 bg-blue-500/10 p-4 text-xs text-blue-200 print:hidden">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
            <div>
              <p className="font-bold text-blue-100">
                Database Update Needed for Audit Trail, Trash &amp; Reset
              </p>
              <p className="mt-0.5">
                Run <code>supabase-finance-update.sql</code> in your Supabase SQL
                Editor to add soft-delete columns, Trash permanent delete
                policies, and <code>payment_audit_logs</code>.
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
            onSoftDeleteSale={handleSoftDeleteSale}
            onSoftDeletePayment={handleSoftDeletePayment}
          />
        )}

        {activeTab === "ledger" && (
          <LedgerTab
            sales={sales}
            busyPaymentIds={busyPaymentIds}
            onOpenPaymentModal={setModalState}
          />
        )}

        {activeTab === "trash" && (
          <TrashTab
            allSales={sales}
            auditLogs={auditLogs}
            onRestoreSale={handleRestoreSale}
            onPurgeSale={handlePurgeSale}
            onRestorePayment={handleRestorePayment}
            onPurgePayment={handlePurgePayment}
            onRestoreAll={handleRestoreAll}
            onPurgeAll={handlePurgeAll}
          />
        )}

        {/* Clearly Separated Danger Zone at the Bottom of the Finance Area */}
        <DangerZoneSection
          sales={sales}
          auditLogs={auditLogs}
          onResetFinance={handleResetFinance}
          onOpenTrash={() => setActiveTab("trash")}
        />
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
