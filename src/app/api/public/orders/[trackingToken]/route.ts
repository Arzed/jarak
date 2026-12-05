import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { getPublicOrderByTrackingToken } from "@/lib/orders/queries";

export async function GET(
  request: Request,
  context: { params: Promise<{ trackingToken: string }> },
) {
  const { trackingToken } = await context.params;
  const db = await getDb();
  const origin = new URL(request.url).origin;
  const tracked = await getPublicOrderByTrackingToken(
    db,
    trackingToken,
    origin,
  );

  if (!tracked) {
    return NextResponse.json(
      { error: "Order tidak ditemukan" },
      { status: 404 },
    );
  }

  return NextResponse.json(tracked);
}
