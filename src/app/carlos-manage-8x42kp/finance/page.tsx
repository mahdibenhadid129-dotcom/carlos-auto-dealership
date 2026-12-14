import type { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";
import { FinanceWorkspace } from "@/components/admin/finance/FinanceWorkspace";
import { getVerifiedOwner } from "@/lib/auth";
import type {
  Payment,
  PaymentAuditLog,
  Sale,
  SaleWithPayments,
} from "@/types/finance";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sales & Profit",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default async function PrivateFinancePage() {
  const owner = await getVerifiedOwner();
  if (!owner) {
    redirect("/carlos-manage-8x42kp");
  }

  const { data: salesRows, error: salesError } = await owner.supabase
    .from("sales")
    .select("*")
    .order("created_at", { ascending: false });

  if (salesError) {
    return (
      <FinanceWorkspace
        ownerEmail={owner.user.email || "Owner"}
        initialSales={[]}
        initialAuditLogs={[]}
        schemaMissing={salesError.code === "42P01"}
        updateSqlMissing={false}
      />
    );
  }

  const sales = (salesRows || []) as Sale[];
  const saleIds = sales.map((s) => s.id);
  const paymentsBySale = new Map<string, Payment[]>();

  if (saleIds.length > 0) {
    const { data: paymentRows } = await owner.supabase
      .from("payments")
      .select("*")
      .in("sale_id", saleIds)
      .order("sequence", { ascending: true });

    for (const p of (paymentRows || []) as Payment[]) {
      const list = paymentsBySale.get(p.sale_id) || [];
      list.push(p);
      paymentsBySale.set(p.sale_id, list);
    }
  }

  const { data: auditRows, error: auditErr } = await owner.supabase
    .from("payment_audit_logs")
    .select("*")
    .order("performed_at", { ascending: false })
    .limit(500);

  const salesWithPayments: SaleWithPayments[] = sales.map((sale) => ({
    ...sale,
    payments: paymentsBySale.get(sale.id) || [],
  }));

  return (
    <FinanceWorkspace
      ownerEmail={owner.user.email || "Owner"}
      initialSales={salesWithPayments}
      initialAuditLogs={
        !auditErr && Array.isArray(auditRows)
          ? (auditRows as PaymentAuditLog[])
          : []
      }
      schemaMissing={false}
      updateSqlMissing={Boolean(auditErr && auditErr.code === "42P01")}
    />
  );
}
