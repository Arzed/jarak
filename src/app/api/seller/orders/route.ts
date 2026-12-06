import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { buildings } from "@/db/schema";
import { requireSellerStore } from "@/lib/auth/guards";
import {
  countSellerStoreOrdersByStatus,
  listSellerStoreOrders,
} from "@/lib/orders/queries";
import { sellerOrderStatusFilterSchema } from "@/lib/validators/orders";

export async function GET(request: Request) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const rawStatus = url.searchParams.get("status") ?? "ALL";
  const parsedStatus = sellerOrderStatusFilterSchema.safeParse(rawStatus);
  if (!parsedStatus.success) {
    return NextResponse.json(
      { error: "Saring status pesanan tidak valid" },
      { status: 400 },
    );
  }

  const statusFilter =
    parsedStatus.data === "ALL" ? undefined : parsedStatus.data;

  const [storeOrders, counts, buildingRows] = await Promise.all([
    listSellerStoreOrders(auth.db, auth.store.id, { status: statusFilter }),
    countSellerStoreOrdersByStatus(auth.db, auth.store.id),
    auth.db
      .select({ isActive: buildings.isActive })
      .from(buildings)
      .where(eq(buildings.id, auth.store.buildingId))
      .limit(1),
  ]);

  return NextResponse.json({
    orders: storeOrders,
    counts,
    storeIsActive: auth.store.isActive,
    buildingIsActive: buildingRows[0]?.isActive ?? false,
  });
}
