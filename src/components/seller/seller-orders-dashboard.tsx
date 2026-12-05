"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  ClipboardListIcon,
  EyeIcon,
  MapPinIcon,
  MessageCircleIcon,
  RefreshCwIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { formatRupiah } from "@/lib/format";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/orders/constants";
import type { SellerOrderRecord } from "@/lib/orders/queries";
import {
  SellerOrderBadges,
  SellerOrderNextActionButton,
} from "@/components/seller/seller-order-actions";
import { SellerOrderDetailDialog } from "@/components/seller/seller-order-detail-dialog";
import { OrderListSkeleton } from "@/components/skeletons/page-skeletons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type FilterValue = "ALL" | OrderStatus;

const STATUS_FILTER_OPTIONS: Array<{ value: FilterValue; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "PENDING", label: ORDER_STATUS_LABELS.PENDING },
  { value: "PREPARING", label: ORDER_STATUS_LABELS.PREPARING },
  { value: "READY", label: ORDER_STATUS_LABELS.READY },
  { value: "DELIVERING", label: ORDER_STATUS_LABELS.DELIVERING },
  { value: "COMPLETED", label: ORDER_STATUS_LABELS.COMPLETED },
  { value: "CANCELLED", label: ORDER_STATUS_LABELS.CANCELLED },
];

export function SellerOrdersDashboard({
  storeName,
  storeIsActive,
  buildingIsActive,
  initialOrders,
  initialCounts,
}: {
  storeName: string;
  storeIsActive: boolean;
  buildingIsActive: boolean;
  initialOrders: SellerOrderRecord[];
  initialCounts: Record<OrderStatus, number>;
}) {
  const [orders, setOrders] = useState<SellerOrderRecord[]>(initialOrders);
  const [counts, setCounts] = useState<Record<OrderStatus, number>>(initialCounts);
  const [liveStoreIsActive, setLiveStoreIsActive] = useState(storeIsActive);
  const [liveBuildingIsActive, setLiveBuildingIsActive] =
    useState(buildingIsActive);
  const [statusFilter, setStatusFilter] = useState<FilterValue>("ALL");
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<SellerOrderRecord | null>(
    null,
  );
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = useCallback(
    async (filter: FilterValue, isCancelled?: () => boolean) => {
      const params = new URLSearchParams();
      if (filter !== "ALL") {
        params.set("status", filter);
      }
      const query = params.toString();
      const response = await fetch(
        query ? `/api/seller/orders?${query}` : "/api/seller/orders",
        { cache: "no-store" },
      );
      if (!response.ok || isCancelled?.()) return;
      const data = (await response.json()) as {
        orders?: SellerOrderRecord[];
        counts?: Record<OrderStatus, number>;
        storeIsActive?: boolean;
        buildingIsActive?: boolean;
      };
      if (isCancelled?.()) return;
      if (data.orders) setOrders(data.orders);
      if (data.counts) setCounts(data.counts);
      if (typeof data.storeIsActive === "boolean") {
        setLiveStoreIsActive(data.storeIsActive);
      }
      if (typeof data.buildingIsActive === "boolean") {
        setLiveBuildingIsActive(data.buildingIsActive);
      }
    },
    [],
  );

  async function runFetchWithSpinner(filter: FilterValue) {
    setRefreshing(true);
    try {
      await fetchOrders(filter);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSelectFilter(nextFilter: string) {
    if (!nextFilter) return;
    const typed = nextFilter as FilterValue;
    setStatusFilter(typed);
    await runFetchWithSpinner(typed);
  }

  useEffect(() => {
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        await fetchOrders(statusFilter, () => cancelled);
      } catch {
        // Ignore transient polling failures
      }
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [fetchOrders, statusFilter]);

  async function patchOrder(
    orderId: string,
    payload: { status?: OrderStatus; paymentStatus?: PaymentStatus },
    successMessage: string,
  ): Promise<boolean> {
    setBusyOrderId(orderId);
    try {
      const response = await fetch(`/api/seller/orders/${orderId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        order?: SellerOrderRecord;
        error?: string;
      };
      if (!response.ok || !data.order) {
        toast.error(data.error ?? "Gagal memperbarui Order");
        return false;
      }

      toast.success(successMessage);
      await fetchOrders(statusFilter);
      return true;
    } catch {
      toast.error("Terjadi gangguan jaringan saat memperbarui Order");
      return false;
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleUpdateStatus(orderId: string, nextStatus: OrderStatus) {
    await patchOrder(
      orderId,
      { status: nextStatus },
      `Status Order diperbarui menjadi ${ORDER_STATUS_LABELS[nextStatus]}`,
    );
  }

  async function handleTogglePayment(
    orderId: string,
    nextPaymentStatus: PaymentStatus,
  ) {
    await patchOrder(
      orderId,
      { paymentStatus: nextPaymentStatus },
      `Status pembayaran diubah menjadi ${PAYMENT_STATUS_LABELS[nextPaymentStatus]}`,
    );
  }

  async function handleConfirmCancel(event: React.MouseEvent) {
    event.preventDefault();
    if (!cancelTarget) return;
    const ok = await patchOrder(
      cancelTarget.id,
      { status: "CANCELLED" },
      `Order ${cancelTarget.orderCode} dibatalkan`,
    );
    if (ok) {
      setCancelTarget(null);
    }
  }

  const totalCount = useMemo(
    () => Object.values(counts).reduce((sum, count) => sum + count, 0),
    [counts],
  );

  const detailOrder = useMemo(
    () => orders.find((o) => o.id === detailOrderId) ?? null,
    [orders, detailOrderId],
  );

  const deactivationPaused = !liveStoreIsActive || !liveBuildingIsActive;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Dashboard Order
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola antrean Order masuk, pengantaran mandiri, dan status bayar
            untuk {storeName}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline">{totalCount} Total Order</Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void runFetchWithSpinner(statusFilter)}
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

      {deactivationPaused && (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>
            {!liveStoreIsActive
              ? "Store Berstatus Inactive"
              : "Building Nonaktif"}
          </AlertTitle>
          <AlertDescription>
            Order baru dari Buyer sementara dihentikan oleh moderasi platform,
            namun Anda tetap dapat memproses dan menyelesaikan Order yang sedang
            berjalan hingga Selesai atau Dibatalkan.
          </AlertDescription>
        </Alert>
      )}

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-label="Filter status Order"
        value={statusFilter}
        onValueChange={(value) => void handleSelectFilter(value)}
        className="flex-wrap"
      >
        {STATUS_FILTER_OPTIONS.map((option) => {
          const count =
            option.value === "ALL" ? totalCount : counts[option.value];
          return (
            <ToggleGroupItem key={option.value} value={option.value}>
              <span>{option.label}</span>
              <Badge variant="outline">{count}</Badge>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>

      {refreshing ? (
        <OrderListSkeleton count={3} />
      ) : orders.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ClipboardListIcon />
            </EmptyMedia>
            <EmptyTitle>
              {statusFilter === "ALL"
                ? "Belum Ada Order Masuk"
                : `Tidak Ada Order ${ORDER_STATUS_LABELS[statusFilter]}`}
            </EmptyTitle>
            <EmptyDescription>
              Daftar Order akan diperbarui otomatis setiap 5 detik saat Buyer
              membuat Order baru.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {orders.map((order) => {
            const busy = busyOrderId === order.id;
            const isCancelled = order.status === "CANCELLED";
            const isCompleted = order.status === "COMPLETED";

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
                    <SellerOrderBadges order={order} />
                  </CardAction>
                </CardHeader>

                <CardContent className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <MapPinIcon className="size-3.5 text-primary" />
                      <span>{order.buildingName}</span>
                    </span>
                    {order.courierName && (
                      <>
                        <span>·</span>
                        <span>Courier: {order.courierName}</span>
                      </>
                    )}
                    <span>·</span>
                    <span>
                      Total{" "}
                      <strong className="text-foreground tabular-nums">
                        {formatRupiah(order.total)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {order.lines.map((line) => (
                      <Badge key={line.id} variant="outline">
                        {line.productNameSnapshot}
                        {line.variantNameSnapshot
                          ? ` (${line.variantNameSnapshot})`
                          : ""}{" "}
                        × {line.quantity}
                      </Badge>
                    ))}
                  </div>

                  <Field orientation="horizontal">
                    <FieldLabel
                      htmlFor={`payment-switch-${order.id}`}
                      className="flex-1"
                    >
                      Status Pembayaran:{" "}
                      {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                    </FieldLabel>
                    <Switch
                      id={`payment-switch-${order.id}`}
                      aria-label={`Status pembayaran ${order.orderCode}`}
                      checked={order.paymentStatus === "PAID"}
                      disabled={busy || isCancelled}
                      onCheckedChange={(checked) =>
                        void handleTogglePayment(
                          order.id,
                          checked ? "PAID" : "UNPAID",
                        )
                      }
                    />
                  </Field>
                </CardContent>

                <CardFooter className="flex-wrap justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDetailOrderId(order.id)}
                    >
                      <EyeIcon data-icon="inline-start" />
                      <span>Detail</span>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <a
                        href={order.buyerWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircleIcon data-icon="inline-start" />
                        <span>WhatsApp Buyer</span>
                      </a>
                    </Button>
                    {!isCancelled && !isCompleted && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => setCancelTarget(order)}
                      >
                        Batalkan
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <SellerOrderNextActionButton
                      order={order}
                      busy={busy}
                      onAdvance={(id, nextStatus) =>
                        void handleUpdateStatus(id, nextStatus)
                      }
                    />
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <SellerOrderDetailDialog
        order={detailOrder}
        busy={detailOrder ? busyOrderId === detailOrder.id : false}
        onOpenChange={(open) => {
          if (!open) setDetailOrderId(null);
        }}
        onUpdateStatus={(orderId, nextStatus) =>
          void handleUpdateStatus(orderId, nextStatus)
        }
        onTogglePayment={(orderId, nextPay) =>
          void handleTogglePayment(orderId, nextPay)
        }
        onRequestCancel={(order) => setCancelTarget(order)}
      />

      <AlertDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open && !busyOrderId) setCancelTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Batalkan Order {cancelTarget?.orderCode}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Order yang dibatalkan tidak dapat dilanjutkan kembali. Gunakan ini
              jika Buyer membatalkan melalui WhatsApp atau terjadi ghost order.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(busyOrderId)}>
              Kembali
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={Boolean(busyOrderId)}
              onClick={handleConfirmCancel}
            >
              {busyOrderId ? "Membatalkan..." : "Batalkan Order"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
