"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  Building2Icon,
  CheckCircle2Icon,
  ClipboardListIcon,
  ClockIcon,
  PackageIcon,
  RefreshCwIcon,
  SaveIcon,
  TruckIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  storeEditFormSchema,
  type StoreEditFormValues,
} from "@/lib/validators/stores";
import { StoreProfileFields } from "@/components/seller/store-profile-fields";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

export interface SellerStoreItem {
  id: string;
  sellerId: string;
  buildingId: string;
  name: string;
  description: string | null;
  whatsappNumber: string;
  logoUrl: string | null;
  deliveryFee: number;
  isActive: boolean;
  isOpen: boolean;
  createdAt: string;
  updatedAt: string;
  building: {
    id: string;
    name: string;
    slug: string;
    address: string;
    isActive: boolean;
  };
}

export function SellerStoreDashboard({
  initialStore,
}: {
  initialStore: SellerStoreItem;
}) {
  const [store, setStore] = useState<SellerStoreItem>(initialStore);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const storeRef = useRef(store);

  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  const fetchLatestStore = useCallback(
    async (isCancelled?: () => boolean): Promise<SellerStoreItem | null> => {
      const response = await fetch("/api/seller/store", { cache: "no-store" });
      if (!response.ok || isCancelled?.()) return null;
      const data = (await response.json()) as {
        store?: SellerStoreItem | null;
      };
      if (isCancelled?.() || !data.store) return null;
      const wasActive = storeRef.current.isActive;
      setStore(data.store);
      if (!wasActive && data.store.isActive) {
        toast.success("Store Anda telah diaktifkan oleh Platform Admin");
      }
      return data.store;
    },
    [],
  );

  async function handleCheckStatus() {
    setCheckingStatus(true);
    const wasActive = store.isActive;
    try {
      const latest = await fetchLatestStore();
      if (!latest) return;
      if (wasActive || !latest.isActive) {
        if (!latest.isActive) {
          toast.info("Store masih menunggu aktivasi Platform Admin");
        } else {
          toast.success("Status Store diperbarui");
        }
      }
    } catch {
      toast.error("Gagal memeriksa status Store");
    } finally {
      setCheckingStatus(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    const syncNow = () => {
      void fetchLatestStore(() => cancelled).catch(() => {
        // Ignore transient background refresh failures
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncNow();
      }
    };

    window.addEventListener("focus", syncNow);
    document.addEventListener("visibilitychange", handleVisibility);

    const intervalId = !store.isActive
      ? window.setInterval(syncNow, 5000)
      : null;

    return () => {
      cancelled = true;
      window.removeEventListener("focus", syncNow);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [fetchLatestStore, store.isActive]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StoreEditFormValues>({
    resolver: zodResolver(storeEditFormSchema),
    defaultValues: {
      name: store.name,
      description: store.description ?? "",
      whatsappNumber: store.whatsappNumber,
      logoUrl: store.logoUrl ?? "",
      deliveryFee: String(store.deliveryFee),
    },
  });

  async function handleToggleOpen(nextOpen: boolean) {
    setTogglingOpen(true);
    try {
      const response = await fetch("/api/seller/store", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isOpen: nextOpen }),
      });
      const data = (await response.json()) as {
        store?: SellerStoreItem;
        error?: string;
      };
      if (!response.ok || !data.store) {
        toast.error(data.error ?? "Gagal mengubah status operasional Store");
        return;
      }
      setStore(data.store);
      toast.success(
        nextOpen
          ? "Store dibuka untuk menerima Order"
          : "Store ditutup sementara",
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status Store");
    } finally {
      setTogglingOpen(false);
    }
  }

  async function onSubmit(values: StoreEditFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/seller/store", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          description: values.description || null,
          whatsappNumber: values.whatsappNumber,
          logoUrl: values.logoUrl || null,
          deliveryFee: Number(values.deliveryFee),
        }),
      });
      const data = (await response.json()) as {
        store?: SellerStoreItem;
        error?: string;
      };
      if (!response.ok || !data.store) {
        setServerError(data.error ?? "Gagal memperbarui profil Store");
        return;
      }
      setStore(data.store);
      toast.success("Profil Store berhasil diperbarui");
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            {store.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola profil Store, Delivery Fee, dan status buka-tutup harian.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {checkingStatus ? (
            <Skeleton className="h-5 w-16 rounded-full" />
          ) : (
            <Badge variant={store.isActive ? "default" : "destructive"}>
              {store.isActive ? "Active" : "Inactive"}
            </Badge>
          )}
          <Badge variant={store.isOpen ? "secondary" : "outline"}>
            {store.isOpen ? "Open" : "Closed"}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={checkingStatus}
            onClick={() => void handleCheckStatus()}
          >
            {checkingStatus ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <RefreshCwIcon data-icon="inline-start" />
            )}
            <span>Perbarui</span>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/seller/catalog">
              <PackageIcon data-icon="inline-start" />
              <span>Kelola Katalog</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/seller/orders">
              <ClipboardListIcon data-icon="inline-start" />
              <span>Kelola Order</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/seller/couriers">
              <TruckIcon data-icon="inline-start" />
              <span>Kelola Courier</span>
            </Link>
          </Button>
        </div>
      </div>

      {checkingStatus ? (
        <Skeleton className="h-20 w-full rounded-xl" />
      ) : store.isActive ? (
        <Alert>
          <CheckCircle2Icon />
          <AlertTitle>Store Aktif</AlertTitle>
          <AlertDescription>
            Store Anda sudah disetujui Platform Admin dan tampil bagi Buyer di{" "}
            {store.building.name}.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="destructive">
          <ClockIcon />
          <AlertTitle>Menunggu Aktivasi Platform Admin</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            <span>
              Store masih berstatus Inactive sehingga belum muncul di halaman
              Buyer. Anda tetap dapat melengkapi profil Store sambil menunggu
              persetujuan.
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={checkingStatus}
              onClick={() => void handleCheckStatus()}
            >
              <RefreshCwIcon data-icon="inline-start" />
              <span>Cek Status</span>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Status Operasional Harian</CardTitle>
            <CardDescription>
              Atur kapan Store menerima Order tanpa memengaruhi moderasi admin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Field orientation="horizontal">
              <FieldLabel htmlFor="seller-open-switch" className="flex-1">
                {store.isOpen
                  ? "Store sedang Open (menerima Order)"
                  : "Store sedang Closed (tidak menerima Order)"}
              </FieldLabel>
              <Switch
                id="seller-open-switch"
                checked={store.isOpen}
                disabled={togglingOpen}
                onCheckedChange={handleToggleOpen}
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2Icon className="size-4 text-primary" />
              <CardTitle>Building Operasional</CardTitle>
            </div>
            <CardDescription>
              Setiap Store beroperasi eksklusif di satu Building.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            <span className="font-medium text-foreground">
              {store.building.name}
            </span>
            <span className="text-xs text-muted-foreground">
              {store.building.address}
            </span>
            <span className="text-xs text-muted-foreground">
              Hubungi Platform Admin jika Store perlu dipindahkan ke Building
              lain.
            </span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profil Store</CardTitle>
          <CardDescription>
            Perbarui nama, deskripsi, nomor WhatsApp checkout, Delivery Fee,
            atau foto Store Anda.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <CardContent className="flex flex-col gap-4">
            {serverError && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Gagal Memperbarui</AlertTitle>
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup>
              <StoreProfileFields
                register={register}
                control={control}
                errors={errors}
                idPrefix="edit"
                whatsappDescription="Nomor tujuan pesan Order dari Buyer (format 62...)."
                deliveryFeeDescription="Biaya pengantaran tetap per Order."
              />
            </FieldGroup>
          </CardContent>

          <CardFooter className="mt-4 justify-end">
            <Button
              type="submit"
              className="min-h-11 w-full sm:w-auto"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              <span>
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan Store"}
              </span>
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
