"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2Icon,
  MapPinIcon,
  MessageCircleIcon,
  PackageCheckIcon,
  RefreshCwIcon,
  TruckIcon,
  Undo2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { formatRupiah } from "@/lib/format";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/orders/constants";
import type { OrderLineRecord, SellerOrderRecord } from "@/lib/orders/queries";
import { OrderListSkeleton } from "@/components/skeletons/page-skeletons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

function formatOrderLineLabel(line: OrderLineRecord): string {
  return line.variantNameSnapshot
    ? `${line.productNameSnapshot} (${line.variantNameSnapshot}) × ${line.quantity}`
    : `${line.productNameSnapshot} × ${line.quantity}`;
}

export function CourierQueueDashboard({
  courierName,
  storeName,
  buildingName,
  initialOrders,
}: {
  courierName: string;
  storeName: string;
  buildingName: string;
  initialOrders: SellerOrderRecord[];
}) {
  const [orders, setOrders] = useState<SellerOrderRecord[]>(initialOrders);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [completeTarget, setCompleteTarget] =
    useState<SellerOrderRecord | null>(null);
  const [markPaidOnComplete, setMarkPaidOnComplete] = useState(false);

  const fetchQueue = useCallback(async (isCancelled?: () => boolean) => {
    const response = await fetch("/api/courier/orders", { cache: "no-store" });
    if (!response.ok || isCancelled?.()) return;
    const data = (await response.json()) as { orders?: SellerOrderRecord[] };
    if (!isCancelled?.() && data.orders) {
      setOrders(data.orders);
    }
  }, []);

  async function handleManualRefresh() {
    setRefreshing(true);
    try {
      await fetchQueue();
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        await fetchQueue(() => cancelled);
      } catch {
        // Ignore transient polling failures
      }
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [fetchQueue]);

  async function postQueueAction(
    orderId: string,
    action: "claim" | "unclaim" | "complete",
    payload?: { markPaid?: boolean },
  ): Promise<boolean> {
    setBusyOrderId(orderId);
    try {
      const response = await fetch(`/api/courier/orders/${orderId}/${action}`, {
        method: "POST",
        ...(payload
          ? {
              headers: { "content-type": "application/json" },
              body: JSON.stringify(payload),
            }
          : {}),
      });
      const data = (await response.json()) as {
        order?: SellerOrderRecord;
        error?: string;
      };
      if (!response.ok) {
        toast.error(data.error ?? "Gagal memproses Order");
        await fetchQueue();
        return false;
      }

      if (action === "claim") {
        toast.success(
          `Order ${data.order?.orderCode ?? ""} berhasil diambil untuk pengantaran`,
        );
      } else if (action === "unclaim") {
        toast.success("Order dikembalikan ke antrean Siap Diantar");
      } else {
        toast.success(
          `Pengantaran Order ${data.order?.orderCode ?? ""} selesai`,
        );
      }

      await fetchQueue();
      return true;
    } catch {
      toast.error("Terjadi gangguan jaringan saat memproses antrean");
      return false;
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleConfirmComplete(event: React.MouseEvent) {
    event.preventDefault();
    if (!completeTarget) return;
    const shouldMarkPaid =
      completeTarget.paymentStatus === "UNPAID" && markPaidOnComplete;
    const ok = await postQueueAction(completeTarget.id, "complete", {
      markPaid: shouldMarkPaid,
    });
    if (ok) {
      setCompleteTarget(null);
      setMarkPaidOnComplete(false);
    }
  }

  const activeDeliveries = useMemo(
    () => orders.filter((o) => o.status === "DELIVERING"),
    [orders],
  );
  const readyQueue = useMemo(
    () => orders.filter((o) => o.status === "READY"),
    [orders],
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Antrean Courier
          </h1>
          <p className="text-sm text-muted-foreground">
            {courierName} · {storeName} ({buildingName})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">{activeDeliveries.length} Tugas Aktif</Badge>
          <Badge variant="outline">{readyQueue.length} Siap Diantar</Badge>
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
            <span>Perbarui</span>
          </Button>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Tugas Aktif Anda ({activeDeliveries.length})
        </h2>

        {refreshing ? (
          <OrderListSkeleton count={2} />
        ) : activeDeliveries.length === 0 ? (
          <Empty className="border bg-card py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <TruckIcon />
              </EmptyMedia>
              <EmptyTitle>Belum Ada Pengantaran Aktif</EmptyTitle>
              <EmptyDescription>
                Ambil salah satu Order dari daftar Siap Diantar di bawah untuk
                mulai mengantar.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            {activeDeliveries.map((order) => {
              const busy = busyOrderId === order.id;
              return (
                <Card key={order.id}>
                  <CardHeader>
                    <div className="flex flex-col gap-1">
                      <CardTitle>{order.orderCode}</CardTitle>
                      <CardDescription>
                        Buyer: {order.buyerName} ({order.buyerWhatsapp})
                      </CardDescription>
                    </div>
                    <CardAction>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Badge variant="secondary">
                          {ORDER_STATUS_LABELS[order.status]}
                        </Badge>
                        <Badge
                          variant={
                            order.paymentStatus === "PAID"
                              ? "default"
                              : "outline"
                          }
                        >
                          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                        </Badge>
                      </div>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3 text-sm">
                    <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3">
                      <MapPinIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">
                          Delivery Point: {order.deliveryPoint}
                        </span>
                        {order.notes && (
                          <span className="text-xs text-muted-foreground">
                            Catatan Order: {order.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {order.lines.map((line) => (
                        <div
                          key={line.id}
                          className="flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">
                              {formatOrderLineLabel(line)}
                            </span>
                            {line.notes && (
                              <span className="text-muted-foreground">
                                Catatan: {line.notes}
                              </span>
                            )}
                          </div>
                          <span className="tabular-nums text-foreground">
                            {formatRupiah(line.lineSubtotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <Separator />
                    <div className="flex items-center justify-between font-medium text-foreground">
                      <span>
                        Total Tagihan (
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]})
                      </span>
                      <span className="tabular-nums">
                        {formatRupiah(order.total)}
                      </span>
                    </div>
                  </CardContent>

                  <CardFooter className="flex-wrap justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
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
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void postQueueAction(order.id, "unclaim")}
                      >
                        <Undo2Icon data-icon="inline-start" />
                        <span>Lepas Order</span>
                      </Button>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        setMarkPaidOnComplete(false);
                        setCompleteTarget(order);
                      }}
                    >
                      <CheckCircle2Icon data-icon="inline-start" />
                      <span>Selesaikan Antar</span>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Siap Diantar ({readyQueue.length})
        </h2>

        {refreshing ? (
          <OrderListSkeleton count={2} />
        ) : readyQueue.length === 0 ? (
          <Empty className="border bg-card py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PackageCheckIcon />
              </EmptyMedia>
              <EmptyTitle>Antrean Siap Diantar Kosong</EmptyTitle>
              <EmptyDescription>
                Order yang sudah disiapkan Seller akan muncul di sini setiap 5
                detik secara otomatis.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {readyQueue.map((order) => {
              const busy = busyOrderId === order.id;
              return (
                <Card key={order.id}>
                  <CardHeader>
                    <div className="flex flex-col gap-1">
                      <CardTitle>{order.orderCode}</CardTitle>
                      <CardDescription>
                        {order.buyerName} · {order.deliveryPoint}
                      </CardDescription>
                    </div>
                    <CardAction>
                      <Badge
                        variant={
                          order.paymentStatus === "PAID" ? "default" : "outline"
                        }
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </Badge>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {order.lines.map((line) => (
                        <Badge key={line.id} variant="outline">
                          {formatOrderLineLabel(line)}
                        </Badge>
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      Total{" "}
                      <strong className="text-foreground tabular-nums">
                        {formatRupiah(order.total)}
                      </strong>
                    </span>
                  </CardContent>

                  <CardFooter className="justify-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => void postQueueAction(order.id, "claim")}
                    >
                      <TruckIcon data-icon="inline-start" />
                      <span>Ambil Order</span>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <AlertDialog
        open={Boolean(completeTarget)}
        onOpenChange={(open) => {
          if (!open && !busyOrderId) {
            setCompleteTarget(null);
            setMarkPaidOnComplete(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Selesaikan Pengantaran {completeTarget?.orderCode}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Pastikan Order telah diterima oleh {completeTarget?.buyerName} di{" "}
              {completeTarget?.deliveryPoint}.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {completeTarget?.paymentStatus === "UNPAID" && (
            <Field orientation="horizontal" className="py-2">
              <FieldLabel htmlFor="complete-mark-paid" className="flex-1">
                Tandai Paid (pembayaran COD telah diterima)
              </FieldLabel>
              <Switch
                id="complete-mark-paid"
                checked={markPaidOnComplete}
                disabled={Boolean(busyOrderId)}
                onCheckedChange={setMarkPaidOnComplete}
              />
            </Field>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(busyOrderId)}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(busyOrderId)}
              onClick={handleConfirmComplete}
            >
              {busyOrderId && <Spinner data-icon="inline-start" />}
              <span>
                {busyOrderId ? "Menyelesaikan..." : "Konfirmasi Selesai"}
              </span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
