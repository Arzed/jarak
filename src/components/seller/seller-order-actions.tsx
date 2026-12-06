"use client";

import { CheckCircle2Icon } from "lucide-react";
import type { OrderStatus } from "@/db/schema";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/orders/constants";
import type { SellerOrderRecord } from "@/lib/orders/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function SellerOrderBadges({ order }: { order: SellerOrderRecord }) {
  const isCancelled = order.status === "CANCELLED";

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Badge variant={isCancelled ? "destructive" : "secondary"}>
        {ORDER_STATUS_LABELS[order.status]}
      </Badge>
      <Badge variant={order.paymentStatus === "PAID" ? "default" : "outline"}>
        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
      </Badge>
    </div>
  );
}

export function SellerOrderNextActionButton({
  order,
  busy,
  onAdvance,
}: {
  order: SellerOrderRecord;
  busy: boolean;
  onAdvance: (orderId: string, nextStatus: OrderStatus) => void;
}) {
  if (order.status === "PENDING") {
    return (
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => onAdvance(order.id, "COMPLETED")}
      >
        <CheckCircle2Icon data-icon="inline-start" />
        <span>Selesaikan Order</span>
      </Button>
    );
  }

  return null;
}
