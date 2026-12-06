"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  ClipboardListIcon,
  EyeIcon,
  MapPinIcon,
  RefreshCwIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { OrderStatus } from "@/db/schema";
import { formatRupiah } from "@/lib/format";
import { ORDER_STATUS_LABELS } from "@/lib/orders/constants";
import type { SellerOrderRecord } from "@/lib/orders/queries";
import { SellerOrderBadges } from "@/components/seller/seller-order-actions";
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
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type FilterValue = "ALL" | OrderStatus;

const STATUS_FILTER_OPTIONS: Array<{ value: FilterValue; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "PENDING", label: ORDER_STATUS_LABELS.PENDING },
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
    payload: { status: OrderStatus },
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
        toast.error(data.error ?? "Gagal memperbarui pesanan");
        return false;
      }

      toast.success(successMessage);
      await fetchOrders(statusFilter);
      return true;
    } catch {
      toast.error("Terjadi gangguan jaringan saat memperbarui pesanan");
      return false;
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleConfirmCancel(event: React.MouseEvent) {
    event.preventDefault();
    if (!cancelTarget) return;
    const ok = await patchOrder(
      cancelTarget.id,
      { status: "CANCELLED" },
      `Pesanan ${cancelTarget.orderCode} dibatalkan`,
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
            Dasbor Pesanan
          </h1>
          <p className="text-sm text-muted-foreground">
            Pantau pesanan masuk untuk {storeName} dan batalkan pesanan fiktif
            bila perlu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline">{totalCount} Total Pesanan</Badge>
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
                ? "Warung Berstatus Nonaktif"
                : "Gedung Nonaktif"}
            </AlertTitle>
            <AlertDescription>
              Pesanan baru dari pembeli sementara dihentikan oleh moderasi platform,
              namun Anda tetap dapat memantau atau membatalkan pesanan yang sudah
              masuk.
            </AlertDescription>
        </Alert>
      )}

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-label="Saring status pesanan"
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
                ? "Belum Ada Pesanan Masuk"
                : `Tidak Ada Pesanan ${ORDER_STATUS_LABELS[statusFilter]}`}
            </EmptyTitle>
            <EmptyDescription>
              Daftar pesanan akan diperbarui otomatis setiap 5 detik saat pembeli
              membuat pesanan baru.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {orders.map((order) => {
            const busy = busyOrderId === order.id;
            const isCancelled = order.status === "CANCELLED";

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
                        {line.productNameSnapshot} × {line.quantity}
                      </Badge>
                    ))}
                  </div>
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
                    {!isCancelled && (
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
              Batalkan Pesanan {cancelTarget?.orderCode}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Pesanan yang dibatalkan tidak dapat dilanjutkan kembali. Gunakan ini
              jika pembeli membatalkan melalui WhatsApp atau terjadi pesanan fiktif.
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
              {busyOrderId ? "Membatalkan..." : "Batalkan Pesanan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
