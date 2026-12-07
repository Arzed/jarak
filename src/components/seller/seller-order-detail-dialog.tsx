"use client";

import { MapPinIcon } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import type { SellerOrderRecord } from "@/lib/orders/queries";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

export function SellerOrderDetailDialog({
  order,
  onOpenChange,
}: {
  order: SellerOrderRecord | null;
  onOpenChange: (open: boolean) => void;
}) {
  if (!order) {
    return <Dialog open={false} onOpenChange={onOpenChange} />;
  }

  return (
    <Dialog open={Boolean(order)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pesanan {order.orderCode}</DialogTitle>
          <DialogDescription>
            {order.storeName} · {order.buildingName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1 text-sm">
          <div className="flex flex-col gap-1.5 rounded-lg border p-3">
            <span className="font-medium text-foreground">
              Pembeli: {order.buyerName}
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <MapPinIcon className="size-4 shrink-0 text-primary" />
              <span>Titik Antar: {order.deliveryPoint}</span>
            </span>
            {order.notes && (
              <span className="text-muted-foreground">
                Catatan Pesanan: {order.notes}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-medium text-foreground">
              Rincian Menu Dipesan
            </span>
            {order.lines.map((line) => (
              <div
                key={line.id}
                className="flex flex-col gap-0.5 rounded-lg border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">
                    {line.productNameSnapshot} × {line.quantity}
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatRupiah(line.lineSubtotal)}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  Harga satuan: {formatRupiah(line.unitPriceSnapshot)}
                </span>
                {line.notes && (
                  <span className="text-xs text-muted-foreground">
                    Catatan: {line.notes}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/40 p-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">
                {formatRupiah(order.subtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ongkir</span>
              <span className="tabular-nums">
                {order.deliveryFee === 0
                  ? "Gratis"
                  : formatRupiah(order.deliveryFee)}
              </span>
            </div>
            <Separator className="my-1" />
            <div className="flex justify-between font-heading text-base font-bold text-foreground">
              <span>Total</span>
              <span className="tabular-nums">{formatRupiah(order.total)}</span>
            </div>
          </div>
        </div>

        <DialogFooter className="justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
