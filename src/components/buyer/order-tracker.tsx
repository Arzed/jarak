"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2Icon,
  ClockIcon,
  CopyIcon,
  MapPinIcon,
  MessageCircleIcon,
  RefreshCwIcon,
  XCircleIcon,
} from "lucide-react";
import { toast } from "sonner";
import { formatRupiah } from "@/lib/format";
import {
  ACTIVE_ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STEPS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/orders/constants";
import type { PublicTrackedOrder } from "@/lib/orders/queries";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

export function OrderTracker({
  initialOrder,
  trackingUrl,
  whatsappUrl,
  justCreated,
}: {
  initialOrder: PublicTrackedOrder;
  trackingUrl: string;
  whatsappUrl: string;
  justCreated: boolean;
}) {
  const [order, setOrder] = useState<PublicTrackedOrder>(initialOrder);
  const [currentTrackingUrl, setCurrentTrackingUrl] = useState(trackingUrl);
  const [currentWhatsAppUrl, setCurrentWhatsAppUrl] = useState(whatsappUrl);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLatestOrder = useCallback(
    async (isCancelled?: () => boolean) => {
      const response = await fetch(
        `/api/public/orders/${encodeURIComponent(order.trackingToken)}`,
        { cache: "no-store" },
      );
      if (!response.ok || isCancelled?.()) return;
      const data = (await response.json()) as {
        order?: PublicTrackedOrder;
        trackingUrl?: string;
        whatsappUrl?: string;
      };
      if (isCancelled?.()) return;
      if (data.order) setOrder(data.order);
      if (data.trackingUrl) setCurrentTrackingUrl(data.trackingUrl);
      if (data.whatsappUrl) setCurrentWhatsAppUrl(data.whatsappUrl);
    },
    [order.trackingToken],
  );

  async function handleManualRefresh() {
    setRefreshing(true);
    try {
      await fetchLatestOrder();
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!ACTIVE_ORDER_STATUSES.includes(order.status)) {
      return;
    }

    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        await fetchLatestOrder(() => cancelled);
      } catch {
        // Ignore transient polling errors
      }
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [fetchLatestOrder, order.status]);

  async function handleCopyTracking() {
    try {
      await navigator.clipboard.writeText(currentTrackingUrl);
      toast.success("Tautan tracking disalin");
    } catch {
      toast.error("Gagal menyalin tautan tracking");
    }
  }

  const isCancelled = order.status === "CANCELLED";
  const currentStepIndex = ORDER_STATUS_STEPS.indexOf(order.status);

  return (
    <div className="flex flex-col gap-6">
      {justCreated && (
        <Alert>
          <CheckCircle2Icon />
          <AlertTitle>Order Berhasil Dicatat ({order.orderCode})</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span>
              Kirim rincian Order ke WhatsApp {order.storeName} agar Seller
              segera memprosesnya. Simpan tautan tracking berikut untuk memantau
              status pengantaran:
            </span>
            <code className="rounded-md border bg-muted px-2.5 py-1.5 text-xs break-all text-foreground">
              {currentTrackingUrl}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" className="min-h-10">
                <a
                  href={currentWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircleIcon data-icon="inline-start" />
                  <span>Kirim Order via WhatsApp</span>
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10"
                onClick={handleCopyTracking}
              >
                <CopyIcon data-icon="inline-start" />
                <span>Salin Tautan Tracking</span>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-1">
            <CardTitle>Order {order.orderCode}</CardTitle>
            <CardDescription>
              {order.storeName} · {order.buildingName}
            </CardDescription>
          </div>
          <CardAction>
            {refreshing ? (
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isCancelled ? "destructive" : "secondary"}>
                  {ORDER_STATUS_LABELS[order.status]}
                </Badge>
                <Badge
                  variant={
                    order.paymentStatus === "PAID" ? "default" : "outline"
                  }
                >
                  {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                </Badge>
              </div>
            )}
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {refreshing && !isCancelled ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {ORDER_STATUS_STEPS.map((step) => (
                <Skeleton key={step} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : isCancelled ? (
            <Alert variant="destructive">
              <XCircleIcon />
              <AlertTitle>Order Dibatalkan</AlertTitle>
              <AlertDescription>
                Order ini berstatus dibatalkan dan tidak dilanjutkan ke
                pengantaran.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {ORDER_STATUS_STEPS.map((step, index) => {
                const completedOrCurrent = index <= currentStepIndex;
                const isCurrent = index === currentStepIndex;
                return (
                  <div
                    key={step}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border p-2.5 text-xs",
                      completedOrCurrent
                        ? "border-primary bg-primary/5 font-medium text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {completedOrCurrent ? (
                      <CheckCircle2Icon
                        className={cn(
                          "size-4 shrink-0 text-primary",
                          isCurrent && "animate-pulse",
                        )}
                      />
                    ) : (
                      <ClockIcon className="size-4 shrink-0" />
                    )}
                    <span>{ORDER_STATUS_LABELS[step]}</span>
                  </div>
                );
              })}
            </div>
          )}

          <Separator />

          <div className="flex flex-col gap-1 text-sm">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <MapPinIcon className="size-4 text-primary" />
              <span>Delivery Point: {order.deliveryPoint}</span>
            </span>
            <span className="text-muted-foreground">
              Atas nama: {order.buyerName}
            </span>
            {order.notes && (
              <span className="text-muted-foreground">
                Catatan Order: {order.notes}
              </span>
            )}
          </div>

          <Separator />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-foreground">
              Rincian Product
            </span>
            {order.lines.map((line) => (
              <div
                key={line.id}
                className="flex flex-col gap-0.5 rounded-lg border p-3 text-sm"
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

          <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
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
        </CardContent>

        <CardFooter className="flex flex-wrap justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void handleManualRefresh()}
            >
              {refreshing ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <RefreshCwIcon data-icon="inline-start" />
              )}
              <span>Perbarui Status</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyTracking}
            >
              <CopyIcon data-icon="inline-start" />
              <span>Salin Tautan</span>
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/b/${order.buildingSlug}`}>Lihat Store Lain</Link>
            </Button>
            <Button asChild size="sm">
              <a
                href={currentWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircleIcon data-icon="inline-start" />
                <span>Hubungi Seller di WhatsApp</span>
              </a>
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
