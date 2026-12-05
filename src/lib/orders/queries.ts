import { asc, eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  buildings,
  orderItems,
  orders,
  stores,
  type OrderStatus,
  type PaymentStatus,
} from "@/db/schema";
import {
  buildOrderTrackingUrl,
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
} from "@/lib/orders/whatsapp";

export interface PublicTrackedOrderLine {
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
  lines: PublicTrackedOrderLine[];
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

  const itemRows = await db
    .select({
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
    .where(eq(orderItems.orderId, row.order.id))
    .orderBy(
      asc(orderItems.createdAt),
      asc(orderItems.productNameSnapshot),
      asc(orderItems.variantNameSnapshot),
      asc(orderItems.id),
    );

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
    lines: itemRows.map((line) => ({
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
      lines: itemRows,
    },
    trackingUrl,
    whatsappUrl,
  };
}
