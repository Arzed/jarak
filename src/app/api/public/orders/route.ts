import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  buildings,
  orderItems,
  orders,
  products,
  storeBuildings,
  stores,
} from "@/db/schema";
import { isUniqueViolation } from "@/lib/auth/guards";
import { invalidateBestsellerPublicCache } from "@/lib/cache/public-cache";
import { evaluateBuildingGeofence } from "@/lib/geo/haversine";
import { parseJsonBody } from "@/lib/http";
import { getPublicCreatedOrderById } from "@/lib/orders/queries";
import { generateOrderCode } from "@/lib/orders/whatsapp";
import { createOrderSchema } from "@/lib/validators/orders";

export async function POST(request: Request) {
  const body = await parseJsonBody(
    request,
    createOrderSchema,
    "Data pemesanan tidak valid",
  );
  if (!body.ok) return body.response;

  const db = await getDb();
  const input = body.data;

  const [building] = await db
    .select()
    .from(buildings)
    .where(
      and(eq(buildings.slug, input.buildingSlug), eq(buildings.isActive, true)),
    )
    .limit(1);

  if (!building) {
    return NextResponse.json(
      { error: "Gedung tidak ditemukan atau sedang nonaktif" },
      { status: 404 },
    );
  }

  const geofence = evaluateBuildingGeofence(
    { latitude: input.latitude, longitude: input.longitude },
    building,
  );
  if (!geofence.withinRadius) {
    return NextResponse.json(
      {
        error: `Lokasi Anda (${geofence.distanceMeters} m) berada di luar radius pengantaran ${building.name} (${building.radiusMeters} m)`,
        geofence,
      },
      { status: 403 },
    );
  }

  const [store] = await db
    .select({
      id: stores.id,
      name: stores.name,
      deliveryFee: stores.deliveryFee,
      isOpen: stores.isOpen,
    })
    .from(stores)
    .innerJoin(storeBuildings, eq(storeBuildings.storeId, stores.id))
    .where(
      and(
        eq(stores.id, input.storeId),
        eq(storeBuildings.buildingId, building.id),
        eq(stores.isActive, true),
      ),
    )
    .limit(1);

  if (!store) {
    return NextResponse.json(
      { error: "Warung tidak ditemukan atau sedang nonaktif" },
      { status: 404 },
    );
  }

  if (!store.isOpen) {
    return NextResponse.json(
      { error: `${store.name} sedang Tutup dan tidak menerima pesanan` },
      { status: 409 },
    );
  }

  const productIds = Array.from(new Set(input.lines.map((l) => l.productId)));
  const productRows = await db
    .select()
    .from(products)
    .where(and(eq(products.storeId, store.id), inArray(products.id, productIds)));

  const productById = new Map(productRows.map((p) => [p.id, p]));

  const preparedLines: Array<{
    productId: string;
    productNameSnapshot: string;
    unitPriceSnapshot: number;
    quantity: number;
    lineSubtotal: number;
    notes: string | null;
  }> = [];

  for (const line of input.lines) {
    const product = productById.get(line.productId);
    if (!product) {
      return NextResponse.json(
        { error: "Salah satu menu tidak ditemukan di warung ini" },
        { status: 400 },
      );
    }
    if (!product.isAvailable) {
      return NextResponse.json(
        { error: `${product.name} sedang habis` },
        { status: 409 },
      );
    }

    const lineSubtotal = product.basePrice * line.quantity;
    preparedLines.push({
      productId: product.id,
      productNameSnapshot: product.name,
      unitPriceSnapshot: product.basePrice,
      quantity: line.quantity,
      lineSubtotal,
      notes: line.notes ?? null,
    });
  }

  const subtotal = preparedLines.reduce(
    (sum, line) => sum + line.lineSubtotal,
    0,
  );
  const deliveryFee = store.deliveryFee;
  const total = subtotal + deliveryFee;

  let createdOrderId = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const orderCode =
      attempt === 0 && input.orderCode ? input.orderCode : generateOrderCode();
    try {
      const insertedId = await db.transaction(async (tx) => {
        const [insertedOrder] = await tx
          .insert(orders)
          .values({
            orderCode,
            buildingId: building.id,
            storeId: store.id,
            buyerName: input.buyerName,
            deliveryPoint: input.deliveryPoint,
            notes: input.notes ?? null,
            buyerLatitude: input.latitude,
            buyerLongitude: input.longitude,
            distanceMeters: geofence.distanceMeters,
            subtotal,
            deliveryFee,
            total,
          })
          .returning({ id: orders.id });

        await tx.insert(orderItems).values(
          preparedLines.map((line) => ({
            orderId: insertedOrder.id,
            ...line,
          })),
        );

        return insertedOrder.id;
      });
      createdOrderId = insertedId;
      break;
    } catch (err) {
      if (isUniqueViolation(err) && attempt < 2) {
        continue;
      }
      throw err;
    }
  }

  const storeBuildingRows = await db
    .select({ buildingId: storeBuildings.buildingId })
    .from(storeBuildings)
    .where(eq(storeBuildings.storeId, store.id));
  const affectedBuildingIds = storeBuildingRows.map((row) => row.buildingId);
  invalidateBestsellerPublicCache({
    buildingIds:
      affectedBuildingIds.length > 0 ? affectedBuildingIds : [building.id],
  });

  const origin = new URL(request.url).origin;
  const created = await getPublicCreatedOrderById(db, createdOrderId, origin);
  if (!created) {
    return NextResponse.json(
      { error: "Gagal memuat pesanan yang baru dibuat" },
      { status: 500 },
    );
  }

  return NextResponse.json(created, { status: 201 });
}
