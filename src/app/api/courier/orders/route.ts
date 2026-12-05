import { NextResponse } from "next/server";
import { requireCourierStore } from "@/lib/auth/guards";
import { listCourierQueueOrders } from "@/lib/orders/queries";

export async function GET(request: Request) {
  const auth = await requireCourierStore(request);
  if (!auth.ok) return auth.response;

  const queueOrders = await listCourierQueueOrders(
    auth.db,
    auth.store.id,
    auth.user.id,
  );

  return NextResponse.json({
    orders: queueOrders,
    storeName: auth.store.name,
  });
}
