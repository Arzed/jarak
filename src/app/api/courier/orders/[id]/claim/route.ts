import { and, eq, isNull } from "drizzle-orm";
import { orders } from "@/db/schema";
import { executeCourierOrderTransition } from "@/lib/orders/courier-actions";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return executeCourierOrderTransition(request, id, {
    buildWhere: (storeId, orderId) =>
      and(
        eq(orders.id, orderId),
        eq(orders.storeId, storeId),
        eq(orders.status, "READY"),
        isNull(orders.courierId),
      )!,
    buildSet: (courierUserId) => ({
      status: "DELIVERING",
      courierId: courierUserId,
      isSelfDelivered: false,
    }),
    conflictMessage:
      "Order sudah diambil oleh Courier lain atau statusnya tidak lagi Siap Diantar",
  });
}
