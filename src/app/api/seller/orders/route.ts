import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings, storeBuildings } from "@/db/schema";
import { requireSellerStore } from "@/lib/auth/guards";
import { listSellerStoreOrders } from "@/lib/orders/queries";

export async function GET(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const [storeOrders, buildingRows] = await Promise.all([
    listSellerStoreOrders(auth.db, auth.store.id),
    auth.db
      .select({
        id: buildings.id,
        name: buildings.name,
        isActive: buildings.isActive,
      })
      .from(storeBuildings)
      .innerJoin(buildings, eq(storeBuildings.buildingId, buildings.id))
      .where(eq(storeBuildings.storeId, auth.store.id))
      .orderBy(asc(buildings.name)),
  ]);

  return NextResponse.json({
    orders: storeOrders,
    storeIsActive: auth.store.isActive,
    buildings: buildingRows,
  });
}
