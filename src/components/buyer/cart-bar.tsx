"use client";

import { ChevronRightIcon, ShoppingBagIcon } from "lucide-react";
import type { BuyerCart } from "@/lib/buyer/cart";
import { formatCurrency } from "@/lib/format";

export function CartBar({
  cart,
  onOpenCart,
}: {
  cart: BuyerCart;
  onOpenCart: () => void;
}) {
  if (cart.lines.length === 0 || !cart.storeName) {
    return null;
  }

  const totalQuantity = cart.lines.reduce(
    (sum, line) => sum + line.quantity,
    0,
  );
  const subtotal = cart.lines.reduce(
    (sum, line) => sum + line.unitPrice * line.quantity,
    0,
  );

  return (
    <div
      data-testid="cart-bar"
      className="pointer-events-none fixed inset-x-0 bottom-3 z-30 px-4"
    >
      <button
        type="button"
        onClick={onOpenCart}
        aria-label={`Buka keranjang ${cart.storeName}, ${totalQuantity} menu, ${formatCurrency(subtotal)}`}
        className="pointer-events-auto mx-auto flex min-h-14 w-full max-w-4xl cursor-pointer items-center justify-between gap-3 rounded-xl bg-primary px-4 py-3 text-left text-primary-foreground shadow-lg ring-1 ring-black/10 transition hover:bg-primary/95 active:scale-[0.99]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
            <ShoppingBagIcon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold text-secondary">
              {totalQuantity} Menu
            </span>
            <span className="truncate text-sm font-bold text-primary-foreground">
              {cart.storeName}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex flex-col items-end">
            <span className="text-sm font-bold tabular-nums text-primary-foreground">
              {formatCurrency(subtotal)}
            </span>
            <span className="text-[11px] font-medium text-primary-foreground/85">
              Keranjang
            </span>
          </div>
          <ChevronRightIcon className="size-5 shrink-0 text-secondary" />
        </div>
      </button>
    </div>
  );
}
