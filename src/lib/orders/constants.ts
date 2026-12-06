import type { OrderStatus, PaymentStatus } from "@/db/schema";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Menunggu",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PAID: "Paid",
};

export const ORDER_STATUS_STEPS: readonly OrderStatus[] = [
  "PENDING",
  "COMPLETED",
];

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = ["PENDING"];
