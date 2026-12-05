import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { orders } from "@/db/schema";
import { executeCourierOrderTransition } from "@/lib/orders/courier-actions";
import { courierCompleteOrderSchema } from "@/lib/validators/couriers";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let markPaid = false;
  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid" },
        { status: 400 },
      );
    }
    const parsed = courierCompleteOrderSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid" },
        { status: 400 },
      );
    }
    markPaid = parsed.data.markPaid;
  }

  const { id } = await context.params;
  return executeCourierOrderTransition(request, id, {
    buildWhere: (storeId, orderId, courierUserId) =>
      and(
        eq(orders.id, orderId),
        eq(orders.storeId, storeId),
        eq(orders.status, "DELIVERING"),
        eq(orders.courierId, courierUserId),
      )!,
    buildSet: () => ({
      status: "COMPLETED",
      ...(markPaid ? { paymentStatus: "PAID" as const } : {}),
    }),
    conflictMessage:
      "Order tidak sedang berada dalam pengantaran Anda atau sudah selesai",
  });
}
