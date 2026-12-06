"use client";

import { ORDER_STATUS_LABELS } from "@/lib/orders/constants";
import type { SellerOrderRecord } from "@/lib/orders/queries";
import { Badge } from "@/components/ui/badge";

export function SellerOrderBadges({ order }: { order: SellerOrderRecord }) {
  const isCancelled = order.status === "CANCELLED";

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Badge variant={isCancelled ? "destructive" : "secondary"}>
        {ORDER_STATUS_LABELS[order.status]}
      </Badge>
    </div>
  );
}
