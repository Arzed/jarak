import { NextResponse } from "next/server";
import { requireSellerStore } from "@/lib/auth/guards";
import { parseUuidParam } from "@/lib/http";
import { getSellerStoreOrderById } from "@/lib/orders/queries";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireSellerStore(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = parseUuidParam(rawId, "ID pesanan tidak valid");
  if (!parsedId.ok) return parsedId.response;

  const order = await getSellerStoreOrderById(
    auth.db,
    auth.store.id,
    parsedId.id,
  );
  if (!order) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json({ order });
}
