export type InterestMode = "included" | "on_top";
export type SaleStatus = "active" | "completed" | "repossessed";
export type PaymentType = "down" | "installment";
export type PaymentStatus = "pending" | "paid" | "void";

export interface Sale {
  id: string;
  vehicle_id: string;
  vehicle_title: string;
  customer_name: string;
  customer_phone: string;
  cost_price: number | null;
  contract_price: number;
  interest_amount: number;
  interest_margin_percent: number;
  markup_percent: number | null;
  interest_mode: InterestMode;
  down_payment: number;
  installments_count: number;
  installment_amount: number;
  first_due_date: string; // YYYY-MM-DD
  status: SaleStatus;
  notes: string;
  deleted_at?: string | null;
  deleted_by?: string | null;
  delete_reason?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Payment {
  id: string;
  sale_id: string;
  type: PaymentType;
  sequence: number; // 0 = down payment, 1..N = installments
  due_date: string; // YYYY-MM-DD
  amount: number;
  interest_portion: number;
  principal_portion: number;
  original_interest_portion?: number | null;
  original_principal_portion?: number | null;
  status: PaymentStatus;
  paid_at: string | null;
  amount_received: number | null;
  void_reason: string | null;
  marked_by: string | null;
  marked_at: string | null;
  deleted_at?: string | null;
  deleted_by?: string | null;
  delete_reason?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type AuditAction =
  | "marked_paid"
  | "undone"
  | "voided"
  | "repossessed"
  | "sale_deleted"
  | "sale_restored"
  | "sale_purged"
  | "payment_deleted"
  | "payment_restored"
  | "payment_purged"
  | "finance_reset"
  | "finance_restored_all"
  | "finance_purged_all";

export interface PaymentAuditLog {
  id: string;
  sale_id: string | null;
  payment_id: string | null;
  action: AuditAction;
  reason: string | null;
  records_affected?: number | null;
  metadata?: Record<string, unknown> | null;
  status_before: string | null;
  status_after: string | null;
  amount_before: number | null;
  amount_after: number | null;
  interest_before: number | null;
  interest_after: number | null;
  performed_by: string;
  performed_at: string;
}

export interface ScheduledPaymentDraft {
  type: PaymentType;
  sequence: number;
  due_date: string;
  amount: number;
  interest_portion: number;
  principal_portion: number;
}

export interface SaleWithPayments extends Sale {
  payments: Payment[];
}

export interface SaleCalculationResult {
  base_price: number;
  contract_price: number;
  interest_amount: number;
  interest_margin_percent: number;
  markup_percent: number | null;
  down_payment: number;
  installments_count: number;
  auto_installment_amount: number;
  installment_amount: number;
  scheduled_total_before_adjust: number;
  total_mismatch: number;
  has_mismatch_warning: boolean;
  interest_per_down_payment: number;
  interest_per_installment: number;
  schedule: ScheduledPaymentDraft[];
}
