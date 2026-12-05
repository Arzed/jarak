"use client";

import { CheckCircle2Icon, TruckIcon, Undo2Icon } from "lucide-react";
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
      {order.isSelfDelivered && (
        <Badge variant="outline">Diantar Sendiri</Badge>
      )}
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
        onClick={() => onAdvance(order.id, "PREPARING")}
      >
        Terima & Siapkan
      </Button>
    );
  }

  if (order.status === "PREPARING") {
    return (
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => onAdvance(order.id, "READY")}
      >
        Tandai Siap Diantar
      </Button>
    );
  }

  if (order.status === "READY" && order.courierId === null) {
    return (
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => onAdvance(order.id, "DELIVERING")}
      >
        <TruckIcon data-icon="inline-start" />
        <span>Antar Sendiri</span>
      </Button>
    );
  }

  if (order.status === "DELIVERING" && order.isSelfDelivered) {
    return (
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => onAdvance(order.id, "COMPLETED")}
      >
        <CheckCircle2Icon data-icon="inline-start" />
        <span>Selesaikan Antar</span>
      </Button>
    );
  }

  if (order.status === "DELIVERING" && order.courierId !== null) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => onAdvance(order.id, "READY")}
      >
        <Undo2Icon data-icon="inline-start" />
        <span>Lepas Courier</span>
      </Button>
    );
  }

  return null;
}
