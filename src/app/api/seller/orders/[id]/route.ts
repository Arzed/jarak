import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { orders } from "@/db/schema";
import { requireSellerStore } from "@/lib/auth/guards";
import { parseJsonBody, parseUuidParam } from "@/lib/http";
import { getSellerStoreOrderById } from "@/lib/orders/queries";
import { validateSellerOrderUpdate } from "@/lib/orders/state-machine";
import { sellerUpdateOrderSchema } from "@/lib/validators/orders";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Order tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const order = await getSellerStoreOrderById(
    auth.db,
    auth.store.id,
    parsedId.id,
  );
  if (!order) {
    return NextResponse.json(
      { error: "Order tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json({ order });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID Order tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const body = await parseJsonBody(
    request,
    sellerUpdateOrderSchema,
    "Permintaan pembaruan Order tidak valid",
  );
  if (!body.ok) return body.response;

  const [current] = await auth.db
    .select({
      id: orders.id,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      isSelfDelivered: orders.isSelfDelivered,
      courierId: orders.courierId,
    })
    .from(orders)
    .where(and(eq(orders.id, parsedId.id), eq(orders.storeId, auth.store.id)))
    .limit(1);

  if (!current) {
    return NextResponse.json(
      { error: "Order tidak ditemukan" },
      { status: 404 },
    );
  }

  const validation = validateSellerOrderUpdate(current, body.data);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 409 });
  }

  const updateFields: Partial<typeof orders.$inferInsert> = {
    status: validation.nextStatus,
    paymentStatus: validation.nextPaymentStatus,
    updatedAt: new Date(),
  };
  if (validation.setSelfDelivered) {
    updateFields.isSelfDelivered = true;
  }
  if (validation.clearDeliveryAssignment) {
    updateFields.courierId = null;
    updateFields.isSelfDelivered = false;
  }

  const whereConditions = [
    eq(orders.id, current.id),
    eq(orders.storeId, auth.store.id),
    eq(orders.status, current.status),
    eq(orders.paymentStatus, current.paymentStatus),
  ];
  if (validation.setSelfDelivered) {
    whereConditions.push(isNull(orders.courierId));
  }
  if (validation.clearDeliveryAssignment) {
    if (current.courierId !== null) {
      whereConditions.push(eq(orders.courierId, current.courierId));
    } else {
      whereConditions.push(
        isNull(orders.courierId),
        eq(orders.isSelfDelivered, current.isSelfDelivered),
      );
    }
  }

  const [updated] = await auth.db
    .update(orders)
    .set(updateFields)
    .where(and(...whereConditions))
    .returning({ id: orders.id });

  if (!updated) {
    return NextResponse.json(
      { error: "Status Order sudah berubah, silakan muat ulang daftar Order" },
      { status: 409 },
    );
  }

  const refreshed = await getSellerStoreOrderById(
    auth.db,
    auth.store.id,
    updated.id,
  );
  return NextResponse.json({ order: refreshed });
}
