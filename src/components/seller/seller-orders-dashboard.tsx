"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  ClipboardListIcon,
  EyeIcon,
  MapPinIcon,
  RefreshCwIcon,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";
import type { SellerOrderRecord } from "@/lib/orders/queries";
import { SellerOrderDetailDialog } from "@/components/seller/seller-order-detail-dialog";
import { OrderListSkeleton } from "@/components/skeletons/page-skeletons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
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

export interface SellerOrderBuildingStatus {
  id: string;
  name: string;
  isActive: boolean;
}

export function SellerOrdersDashboard({
  storeName,
  storeIsActive,
  storeBuildings,
  initialOrders,
}: {
  storeName: string;
  storeIsActive: boolean;
  storeBuildings: SellerOrderBuildingStatus[];
  initialOrders: SellerOrderRecord[];
}) {
  const [orders, setOrders] = useState<SellerOrderRecord[]>(initialOrders);
  const [liveStoreIsActive, setLiveStoreIsActive] = useState(storeIsActive);
  const [liveBuildings, setLiveBuildings] =
    useState<SellerOrderBuildingStatus[]>(storeBuildings);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = useCallback(async (isCancelled?: () => boolean) => {
    const response = await fetch("/api/seller/orders", { cache: "no-store" });
    if (!response.ok || isCancelled?.()) return;
    const data = (await response.json()) as {
      orders?: SellerOrderRecord[];
      storeIsActive?: boolean;
      buildings?: SellerOrderBuildingStatus[];
    };
    if (isCancelled?.()) return;
    if (data.orders) setOrders(data.orders);
    if (typeof data.storeIsActive === "boolean") {
      setLiveStoreIsActive(data.storeIsActive);
    }
    if (data.buildings) {
      setLiveBuildings(data.buildings);
    }
  }, []);

  async function runFetchWithSpinner() {
    setRefreshing(true);
    try {
      await fetchOrders();
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        await fetchOrders(() => cancelled);
      } catch {
        // Ignore transient polling failures
      }
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [fetchOrders]);

  const detailOrder = useMemo(
    () => orders.find((o) => o.id === detailOrderId) ?? null,
    [orders, detailOrderId],
  );

  const activeBuildings = liveBuildings.filter((b) => b.isActive);
  const inactiveBuildings = liveBuildings.filter((b) => !b.isActive);
  const allBuildingsInactive =
    liveBuildings.length > 0 && activeBuildings.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Dasbor Pesanan
          </h1>
          <p className="text-sm text-muted-foreground">
            Riwayat pesanan masuk untuk {storeName}. Koordinasi pengantaran
            berlangsung langsung melalui WhatsApp.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline">{orders.length} Total Pesanan</Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void runFetchWithSpinner()}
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

      {!liveStoreIsActive ? (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Warung Berstatus Nonaktif</AlertTitle>
          <AlertDescription>
            Pesanan baru dari pembeli sementara dihentikan oleh moderasi
            platform. Daftar di bawah tetap menampilkan riwayat pesanan yang
            telah masuk.
          </AlertDescription>
        </Alert>
      ) : allBuildingsInactive ? (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Semua Gedung Nonaktif</AlertTitle>
          <AlertDescription>
            Seluruh gedung layanan warung Anda sedang nonaktif sehingga pembeli
            belum dapat membuat pesanan baru.
          </AlertDescription>
        </Alert>
      ) : inactiveBuildings.length > 0 ? (
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>Sebagian Gedung Nonaktif</AlertTitle>
          <AlertDescription>
            Gedung {inactiveBuildings.map((b) => b.name).join(", ")} sedang
            nonaktif sementara. Pesanan dari gedung aktif lainnya tetap
            diterima.
          </AlertDescription>
        </Alert>
      ) : null}

      {refreshing ? (
        <OrderListSkeleton count={3} />
      ) : orders.length === 0 ? (
        <Empty className="border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ClipboardListIcon />
            </EmptyMedia>
            <EmptyTitle>Belum Ada Pesanan Masuk</EmptyTitle>
            <EmptyDescription>
              Daftar pesanan akan diperbarui otomatis setiap 5 detik saat
              pembeli membuat pesanan baru.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardHeader>
                <div className="flex flex-col gap-1">
                  <CardTitle>{order.orderCode}</CardTitle>
                  <CardDescription>
                    {order.buyerName} · {order.deliveryPoint}
                  </CardDescription>
                </div>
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
                      {formatCurrency(order.total)}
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

              <CardFooter className="justify-start">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDetailOrderId(order.id)}
                >
                  <EyeIcon data-icon="inline-start" />
                  <span>Detail</span>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <SellerOrderDetailDialog
        order={detailOrder}
        onOpenChange={(open) => {
          if (!open) setDetailOrderId(null);
        }}
      />
    </div>
  );
}
