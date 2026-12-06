import type { OrderStatus } from "@/db/schema";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Tercatat",
  CANCELLED: "Dibatalkan",
};

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = ["PENDING"];
