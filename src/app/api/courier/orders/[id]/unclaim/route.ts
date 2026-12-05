import { and, eq } from "drizzle-orm";
import { orders } from "@/db/schema";
import { executeCourierOrderTransition } from "@/lib/orders/courier-actions";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return executeCourierOrderTransition(request, id, {
    buildWhere: (storeId, orderId, courierUserId) =>
      and(
        eq(orders.id, orderId),
        eq(orders.storeId, storeId),
        eq(orders.status, "DELIVERING"),
        eq(orders.courierId, courierUserId),
      )!,
    buildSet: () => ({
      status: "READY",
      courierId: null,
      isSelfDelivered: false,
    }),
    conflictMessage:
      "Order tidak sedang berada dalam pengantaran Anda atau sudah berubah status",
  });
}
