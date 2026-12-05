"use client";

import { ShoppingBagIcon } from "lucide-react";
import type { BuyerCart } from "@/lib/buyer/cart";
import { formatRupiah } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
      className="sticky bottom-4 z-20 mx-auto w-full max-w-4xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-lg ring-1 ring-foreground/10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShoppingBagIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-heading text-sm font-semibold text-foreground">
                {cart.storeName}
              </span>
              <Badge variant="secondary">{totalQuantity} Product</Badge>
            </div>
            <span className="text-xs text-muted-foreground">
              Subtotal{" "}
              <strong className="text-foreground tabular-nums">
                {formatRupiah(subtotal)}
              </strong>{" "}
              (belum termasuk Delivery Fee)
            </span>
          </div>
        </div>

        <Button
          type="button"
          className="min-h-10 w-full sm:w-auto"
          onClick={onOpenCart}
        >
          <ShoppingBagIcon data-icon="inline-start" />
          <span>Lihat Keranjang</span>
        </Button>
      </div>
    </div>
  );
}
