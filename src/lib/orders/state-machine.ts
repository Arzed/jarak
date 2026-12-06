import type { OrderStatus } from "@/db/schema";

export const SELLER_ALLOWED_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PENDING: ["CANCELLED"],
  CANCELLED: [],
};

export interface SellerOrderTransitionState {
  status: OrderStatus;
}

export interface SellerOrderUpdatePatch {
  status: OrderStatus;
}

export function validateSellerOrderUpdate(
  current: SellerOrderTransitionState,
  patch: SellerOrderUpdatePatch,
): { ok: true; nextStatus: OrderStatus } | { ok: false; error: string } {
  if (patch.status !== current.status) {
    const allowed = SELLER_ALLOWED_TRANSITIONS[current.status];
    if (!allowed.includes(patch.status)) {
      return {
        ok: false,
        error: `Transisi status pesanan dari ${current.status} ke ${patch.status} tidak diizinkan`,
      };
    }
  }

  return {
    ok: true,
    nextStatus: patch.status,
  };
}
