import type { OrderStatus, PaymentStatus } from "@/db/schema";

export const SELLER_ALLOWED_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PENDING: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["DELIVERING", "CANCELLED"],
  DELIVERING: ["READY", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export interface SellerOrderTransitionState {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  isSelfDelivered: boolean;
  courierId: string | null;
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
      setSelfDelivered: boolean;
      clearDeliveryAssignment: boolean;
    }
  | { ok: false; error: string } {
  const nextStatus = patch.status ?? current.status;
  const nextPaymentStatus = patch.paymentStatus ?? current.paymentStatus;
  let setSelfDelivered = false;
  let clearDeliveryAssignment = false;

  if (patch.status !== undefined && patch.status !== current.status) {
    const allowed = SELLER_ALLOWED_TRANSITIONS[current.status];
    if (!allowed.includes(patch.status)) {
      return {
        ok: false,
        error: `Transisi status Order dari ${current.status} ke ${patch.status} tidak diizinkan`,
      };
    }

    if (current.status === "READY" && patch.status === "DELIVERING") {
      if (current.courierId !== null) {
        return {
          ok: false,
          error: "Order sudah diambil oleh Courier",
        };
      }
      setSelfDelivered = true;
    }

    if (current.status === "DELIVERING" && patch.status === "READY") {
      clearDeliveryAssignment = true;
    }

    if (
      current.status === "DELIVERING" &&
      patch.status === "COMPLETED" &&
      !current.isSelfDelivered
    ) {
      return {
        ok: false,
        error:
          "Order yang sedang diantar Courier harus diselesaikan oleh Courier",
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
    setSelfDelivered,
    clearDeliveryAssignment,
  };
}
