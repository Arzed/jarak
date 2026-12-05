import { and, eq, type SQL } from "drizzle-orm";
import { NextResponse } from "next/server";
import { orders } from "@/db/schema";
import { requireCourierStore } from "@/lib/auth/guards";
import { parseUuidParam } from "@/lib/http";
import { getSellerStoreOrderById } from "@/lib/orders/queries";

export async function executeCourierOrderTransition(
  request: Request,
  rawOrderId: string,
  options: {
    buildWhere: (storeId: string, orderId: string, courierUserId: string) => SQL;
    buildSet: (courierUserId: string) => Partial<typeof orders.$inferInsert>;
    conflictMessage: string;
  },
): Promise<NextResponse> {
  const auth = await requireCourierStore(request);
  if (!auth.ok) return auth.response;

  const parsedOrderId = parseUuidParam(rawOrderId, "ID Order tidak valid");
  if (!parsedOrderId.ok) return parsedOrderId.response;

  const [updated] = await auth.db
    .update(orders)
    .set({
      ...options.buildSet(auth.user.id),
      updatedAt: new Date(),
    })
    .where(options.buildWhere(auth.store.id, parsedOrderId.id, auth.user.id))
    .returning({ id: orders.id });

  if (!updated) {
    const [existsInStore] = await auth.db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(eq(orders.id, parsedOrderId.id), eq(orders.storeId, auth.store.id)),
      )
      .limit(1);

    if (!existsInStore) {
      return NextResponse.json(
        { error: "Order tidak ditemukan di Store ini" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { error: options.conflictMessage },
      { status: 409 },
    );
  }

  const order = await getSellerStoreOrderById(
    auth.db,
    auth.store.id,
    updated.id,
  );
  return NextResponse.json({ order });
}
