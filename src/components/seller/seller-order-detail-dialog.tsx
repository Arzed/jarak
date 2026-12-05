"use client";

import Link from "next/link";
import {
  ExternalLinkIcon,
  MapPinIcon,
  MessageCircleIcon,
} from "lucide-react";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { formatRupiah } from "@/lib/format";
import type { SellerOrderRecord } from "@/lib/orders/queries";
import {
  SellerOrderBadges,
  SellerOrderNextActionButton,
} from "@/components/seller/seller-order-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

export function SellerOrderDetailDialog({
  order,
  busy,
  onOpenChange,
  onUpdateStatus,
  onTogglePayment,
  onRequestCancel,
}: {
  order: SellerOrderRecord | null;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onTogglePayment: (orderId: string, nextPaymentStatus: PaymentStatus) => void;
  onRequestCancel: (order: SellerOrderRecord) => void;
}) {
  if (!order) {
    return <Dialog open={false} onOpenChange={onOpenChange} />;
  }

  const isCancelled = order.status === "CANCELLED";
  const isCompleted = order.status === "COMPLETED";

  return (
    <Dialog open={Boolean(order)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DialogTitle>Order {order.orderCode}</DialogTitle>
            <SellerOrderBadges order={order} />
          </div>
          <DialogDescription>
            {order.storeName} · {order.buildingName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1 text-sm">
          <div className="flex flex-col gap-1.5 rounded-lg border p-3">
            <span className="font-medium text-foreground">
              Buyer: {order.buyerName} ({order.buyerWhatsapp})
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <MapPinIcon className="size-4 shrink-0 text-primary" />
              <span>Delivery Point: {order.deliveryPoint}</span>
            </span>
            {order.notes && (
              <span className="text-muted-foreground">
                Catatan Order: {order.notes}
              </span>
            )}
            {order.courierName && (
              <span className="text-muted-foreground">
                Courier: {order.courierName}
              </span>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild variant="outline" size="sm">
                <a
                  href={order.buyerWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircleIcon data-icon="inline-start" />
                  <span>WhatsApp Buyer</span>
                </a>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link
                  href={`/track/${encodeURIComponent(order.trackingToken)}`}
                  target="_blank"
                >
                  <ExternalLinkIcon data-icon="inline-start" />
                  <span>Lihat Tracking Buyer</span>
                </Link>
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-medium text-foreground">
              Rincian Snapshot Product
            </span>
            {order.lines.map((line) => (
              <div
                key={line.id}
                className="flex flex-col gap-0.5 rounded-lg border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">
                    {line.productNameSnapshot}
                    {line.variantNameSnapshot
                      ? ` (${line.variantNameSnapshot})`
                      : ""}{" "}
                    × {line.quantity}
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
              <span className="text-muted-foreground">Delivery Fee</span>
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

          <Field orientation="horizontal">
            <FieldLabel htmlFor="detail-payment-switch" className="flex-1">
              Tandai Pembayaran Paid
            </FieldLabel>
            <Switch
              id="detail-payment-switch"
              checked={order.paymentStatus === "PAID"}
              disabled={busy || isCancelled}
              onCheckedChange={(checked) =>
                onTogglePayment(order.id, checked ? "PAID" : "UNPAID")
              }
            />
          </Field>
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {!isCancelled && !isCompleted && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={() => onRequestCancel(order)}
              >
                Batalkan Order
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <SellerOrderNextActionButton
              order={order}
              busy={busy}
              onAdvance={onUpdateStatus}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Tutup
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
