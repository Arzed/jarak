import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  buildings,
  orderItems,
  orders,
  stores,
  users,
  type OrderStatus,
  type PaymentStatus,
} from "@/db/schema";
import {
  buildBuyerWhatsAppContactUrl,
  buildOrderTrackingUrl,
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
} from "@/lib/orders/whatsapp";

export interface OrderLineRecord {
  id: string;
  productId: string | null;
  variantId: string | null;
  productNameSnapshot: string;
  variantNameSnapshot: string | null;
  unitPriceSnapshot: number;
  quantity: number;
  lineSubtotal: number;
  notes: string | null;
}

export type PublicTrackedOrderLine = OrderLineRecord;

export interface PublicTrackedOrder {
  id: string;
  orderCode: string;
  trackingToken: string;
  buildingName: string;
  buildingSlug: string;
  storeId: string;
  storeName: string;
  buyerName: string;
  deliveryPoint: string;
  notes: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  isSelfDelivered: boolean;
  createdAt: string;
  updatedAt: string;
  lines: OrderLineRecord[];
}

export interface SellerOrderRecord {
  id: string;
  orderCode: string;
  trackingToken: string;
  buildingName: string;
  buildingIsActive: boolean;
  storeName: string;
  storeIsActive: boolean;
  buyerName: string;
  buyerWhatsapp: string;
  buyerWhatsappUrl: string;
  deliveryPoint: string;
  notes: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  isSelfDelivered: boolean;
  courierId: string | null;
  courierName: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  lines: OrderLineRecord[];
}

async function queryOrderLinesByOrderIds(
  db: AppDb,
  orderIds: string[],
): Promise<Map<string, OrderLineRecord[]>> {
  const linesByOrderId = new Map<string, OrderLineRecord[]>();
  if (orderIds.length === 0) return linesByOrderId;

  const rows = await db
    .select({
      orderId: orderItems.orderId,
      id: orderItems.id,
      productId: orderItems.productId,
      variantId: orderItems.variantId,
      productNameSnapshot: orderItems.productNameSnapshot,
      variantNameSnapshot: orderItems.variantNameSnapshot,
      unitPriceSnapshot: orderItems.unitPriceSnapshot,
      quantity: orderItems.quantity,
      lineSubtotal: orderItems.lineSubtotal,
      notes: orderItems.notes,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(
      asc(orderItems.createdAt),
      asc(orderItems.productNameSnapshot),
      asc(orderItems.variantNameSnapshot),
      asc(orderItems.id),
    );

  for (const row of rows) {
    const line: OrderLineRecord = {
      id: row.id,
      productId: row.productId,
      variantId: row.variantId,
      productNameSnapshot: row.productNameSnapshot,
      variantNameSnapshot: row.variantNameSnapshot,
      unitPriceSnapshot: row.unitPriceSnapshot,
      quantity: row.quantity,
      lineSubtotal: row.lineSubtotal,
      notes: row.notes,
    };
    const existing = linesByOrderId.get(row.orderId);
    if (existing) {
      existing.push(line);
    } else {
      linesByOrderId.set(row.orderId, [line]);
    }
  }

  return linesByOrderId;
}

export async function getPublicOrderByTrackingToken(
  db: AppDb,
  trackingToken: string,
  origin?: string,
): Promise<{
  order: PublicTrackedOrder;
  trackingUrl: string;
  whatsappUrl: string;
} | null> {
  const token = trackingToken.trim();
  if (!token) return null;

  const [row] = await db
    .select({
      order: orders,
      buildingName: buildings.name,
      buildingSlug: buildings.slug,
      storeName: stores.name,
      sellerWhatsapp: stores.whatsappNumber,
    })
    .from(orders)
    .innerJoin(buildings, eq(orders.buildingId, buildings.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .where(eq(orders.trackingToken, token))
    .limit(1);

  if (!row) return null;

  const linesMap = await queryOrderLinesByOrderIds(db, [row.order.id]);
  const lines = linesMap.get(row.order.id) ?? [];

  const trackingUrl = buildOrderTrackingUrl(row.order.trackingToken, origin);
  const message = buildWhatsAppOrderMessage({
    orderCode: row.order.orderCode,
    storeName: row.storeName,
    buildingName: row.buildingName,
    buyerName: row.order.buyerName,
    buyerWhatsapp: row.order.buyerWhatsapp,
    deliveryPoint: row.order.deliveryPoint,
    notes: row.order.notes,
    subtotal: row.order.subtotal,
    deliveryFee: row.order.deliveryFee,
    total: row.order.total,
    trackingUrl,
    lines: lines.map((line) => ({
      productName: line.productNameSnapshot,
      variantName: line.variantNameSnapshot,
      quantity: line.quantity,
      lineSubtotal: line.lineSubtotal,
      notes: line.notes,
    })),
  });

  const whatsappUrl = buildWhatsAppOrderUrl(row.sellerWhatsapp, message);

  return {
    order: {
      id: row.order.id,
      orderCode: row.order.orderCode,
      trackingToken: row.order.trackingToken,
      buildingName: row.buildingName,
      buildingSlug: row.buildingSlug,
      storeId: row.order.storeId,
      storeName: row.storeName,
      buyerName: row.order.buyerName,
      deliveryPoint: row.order.deliveryPoint,
      notes: row.order.notes,
      status: row.order.status,
      paymentStatus: row.order.paymentStatus,
      subtotal: row.order.subtotal,
      deliveryFee: row.order.deliveryFee,
      total: row.order.total,
      isSelfDelivered: row.order.isSelfDelivered,
      createdAt: row.order.createdAt.toISOString(),
      updatedAt: row.order.updatedAt.toISOString(),
      lines,
    },
    trackingUrl,
    whatsappUrl,
  };
}

async function querySellerOrders(
  db: AppDb,
  whereClause: ReturnType<typeof and> | ReturnType<typeof eq>,
): Promise<SellerOrderRecord[]> {
  const rows = await db
    .select({
      order: orders,
      buildingName: buildings.name,
      buildingIsActive: buildings.isActive,
      storeName: stores.name,
      storeIsActive: stores.isActive,
      courierName: users.name,
    })
    .from(orders)
    .innerJoin(buildings, eq(orders.buildingId, buildings.id))
    .innerJoin(stores, eq(orders.storeId, stores.id))
    .leftJoin(users, eq(orders.courierId, users.id))
    .where(whereClause)
    .orderBy(desc(orders.createdAt), desc(orders.id));

  if (rows.length === 0) return [];

  const linesMap = await queryOrderLinesByOrderIds(
    db,
    rows.map((r) => r.order.id),
  );

  return rows.map((row) => ({
    id: row.order.id,
    orderCode: row.order.orderCode,
    trackingToken: row.order.trackingToken,
    buildingName: row.buildingName,
    buildingIsActive: row.buildingIsActive,
    storeName: row.storeName,
    storeIsActive: row.storeIsActive,
    buyerName: row.order.buyerName,
    buyerWhatsapp: row.order.buyerWhatsapp,
    buyerWhatsappUrl: buildBuyerWhatsAppContactUrl(
      row.order.buyerWhatsapp,
      row.order.orderCode,
      row.storeName,
    ),
    deliveryPoint: row.order.deliveryPoint,
    notes: row.order.notes,
    status: row.order.status,
    paymentStatus: row.order.paymentStatus,
    isSelfDelivered: row.order.isSelfDelivered,
    courierId: row.order.courierId,
    courierName: row.courierName ?? null,
    subtotal: row.order.subtotal,
    deliveryFee: row.order.deliveryFee,
    total: row.order.total,
    createdAt: row.order.createdAt.toISOString(),
    updatedAt: row.order.updatedAt.toISOString(),
    lines: linesMap.get(row.order.id) ?? [],
  }));
}

export async function listSellerStoreOrders(
  db: AppDb,
  storeId: string,
  options: { status?: OrderStatus } = {},
): Promise<SellerOrderRecord[]> {
  const condition = options.status
    ? and(eq(orders.storeId, storeId), eq(orders.status, options.status))
    : eq(orders.storeId, storeId);

  return querySellerOrders(db, condition);
}

export async function getSellerStoreOrderById(
  db: AppDb,
  storeId: string,
  orderId: string,
): Promise<SellerOrderRecord | null> {
  const [order] = await querySellerOrders(
    db,
    and(eq(orders.id, orderId), eq(orders.storeId, storeId)),
  );
  return order ?? null;
}

export async function countSellerStoreOrdersByStatus(
  db: AppDb,
  storeId: string,
): Promise<Record<OrderStatus, number>> {
  const counts: Record<OrderStatus, number> = {
    PENDING: 0,
    PREPARING: 0,
    READY: 0,
    DELIVERING: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };

  const rows = await db
    .select({
      status: orders.status,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(eq(orders.storeId, storeId))
    .groupBy(orders.status);

  for (const row of rows) {
    counts[row.status] = Number(row.count);
  }

  return counts;
}

export async function listCourierQueueOrders(
  db: AppDb,
  storeId: string,
  courierUserId: string,
): Promise<SellerOrderRecord[]> {
  const condition = and(
    eq(orders.storeId, storeId),
    or(
      and(eq(orders.status, "READY"), isNull(orders.courierId)),
      and(
        eq(orders.status, "DELIVERING"),
        eq(orders.courierId, courierUserId),
      ),
    ),
  );

  const matched = await querySellerOrders(db, condition);
  // Active delivering tasks first, then READY tasks oldest-first (FIFO)
  return matched.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === "DELIVERING" ? -1 : 1;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}
