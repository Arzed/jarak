import type { OrderStatus, PaymentStatus } from "@/db/schema";

export const SELLER_ALLOWED_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PENDING: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export interface SellerOrderTransitionState {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
}

export interface SellerOrderUpdatePatch {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
}

export function validateSellerOrderUpdate(
  current: SellerOrderTransitionState,
  patch: SellerOrderUpdatePatch,
):
  | {
      ok: true;
      nextStatus: OrderStatus;
      nextPaymentStatus: PaymentStatus;
    }
  | { ok: false; error: string } {
  const nextStatus = patch.status ?? current.status;
  const nextPaymentStatus = patch.paymentStatus ?? current.paymentStatus;

  if (patch.status !== undefined && patch.status !== current.status) {
    const allowed = SELLER_ALLOWED_TRANSITIONS[current.status];
    if (!allowed.includes(patch.status)) {
      return {
        ok: false,
        error: `Transisi status Order dari ${current.status} ke ${patch.status} tidak diizinkan`,
      };
    }
  }

  if (
    patch.paymentStatus === "PAID" &&
    (current.status === "CANCELLED" || nextStatus === "CANCELLED")
  ) {
    return {
      ok: false,
      error: "Order yang dibatalkan tidak dapat ditandai Paid",
    };
  }

  return {
    ok: true,
    nextStatus,
    nextPaymentStatus,
  };
}
