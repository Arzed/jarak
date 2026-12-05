import { NextResponse } from "next/server";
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
      { error: "Filter status Order tidak valid" },
      { status: 400 },
    );
  }

  const statusFilter =
    parsedStatus.data === "ALL" ? undefined : parsedStatus.data;

  const [storeOrders, counts] = await Promise.all([
    listSellerStoreOrders(auth.db, auth.store.id, { status: statusFilter }),
    countSellerStoreOrdersByStatus(auth.db, auth.store.id),
  ]);

  return NextResponse.json({
    orders: storeOrders,
    counts,
  });
}
