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
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrencyInput, parseCurrencyInput } from "@/lib/format";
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

export interface SellerStoreBuildingItem {
  id: string;
  name: string;
  slug: string;
  address: string;
  isActive: boolean;
}

export interface SellerStoreItem {
  id: string;
  sellerId: string;
  name: string;
  description: string | null;
  whatsappNumber: string;
  logoUrl: string | null;
  deliveryFee: number;
  isActive: boolean;
  isOpen: boolean;
  createdAt: string;
  updatedAt: string;
  buildings: SellerStoreBuildingItem[];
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
        toast.success("Warung Anda telah diaktifkan oleh Admin Platform");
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
          toast.info("Warung masih menunggu aktivasi Admin Platform");
        } else {
          toast.success("Status warung diperbarui");
        }
      }
    } catch {
      toast.error("Gagal memeriksa status warung");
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
      deliveryFee: formatCurrencyInput(store.deliveryFee),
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
        toast.error(data.error ?? "Gagal mengubah status operasional warung");
        return;
      }
      setStore(data.store);
      toast.success(
        nextOpen
          ? "Warung dibuka untuk menerima pesanan"
          : "Warung ditutup sementara",
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status warung");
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
          deliveryFee: parseCurrencyInput(values.deliveryFee),
        }),
      });
      const data = (await response.json()) as {
        store?: SellerStoreItem;
        error?: string;
      };
      if (!response.ok || !data.store) {
        setServerError(data.error ?? "Gagal memperbarui profil warung");
        return;
      }
      setStore(data.store);
      toast.success("Profil warung berhasil diperbarui");
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  const activeBuildings = store.buildings.filter((b) => b.isActive);
  const inactiveBuildings = store.buildings.filter((b) => !b.isActive);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            {store.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola profil warung, ongkir, dan status buka-tutup harian.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {checkingStatus ? (
            <Skeleton className="h-5 w-16 rounded-full" />
          ) : (
            <Badge variant={store.isActive ? "default" : "destructive"}>
              {store.isActive ? "Aktif" : "Nonaktif"}
            </Badge>
          )}
          <Badge variant={store.isOpen ? "secondary" : "outline"}>
            {store.isOpen ? "Buka" : "Tutup"}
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
              <span>Kelola Pesanan</span>
            </Link>
          </Button>
        </div>
      </div>

      {checkingStatus ? (
        <Skeleton className="h-20 w-full rounded-xl" />
      ) : !store.isActive ? (
        <Alert variant="destructive">
          <ClockIcon />
          <AlertTitle>Menunggu Aktivasi Admin Platform</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            <span>
              Warung masih berstatus Nonaktif sehingga belum muncul di halaman
              pembeli. Anda tetap dapat melengkapi profil warung sambil menunggu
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
      ) : activeBuildings.length === 0 ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Semua Gedung Nonaktif</AlertTitle>
          <AlertDescription>
            Seluruh gedung tempat warung Anda terdaftar sedang nonaktif oleh
            Admin Platform sehingga warung belum dapat menerima pesanan baru.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col gap-3">
          <Alert>
            <CheckCircle2Icon />
            <AlertTitle>Warung Aktif</AlertTitle>
            <AlertDescription>
              Warung Anda sudah disetujui Admin Platform dan tampil bagi pembeli
              di {activeBuildings.map((b) => b.name).join(", ")}.
            </AlertDescription>
          </Alert>
          {inactiveBuildings.length > 0 && (
            <Alert>
              <AlertCircleIcon />
              <AlertTitle>Sebagian Gedung Nonaktif</AlertTitle>
              <AlertDescription>
                Gedung {inactiveBuildings.map((b) => b.name).join(", ")} sedang
                nonaktif sementara. Pembeli di gedung aktif lainnya tetap dapat
                memesan.
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Status Operasional Harian</CardTitle>
            <CardDescription>
              Atur kapan warung menerima pesanan tanpa memengaruhi moderasi admin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Field orientation="horizontal">
              <FieldLabel htmlFor="seller-open-switch" className="flex-1">
                {store.isOpen
                  ? "Warung sedang Buka (menerima pesanan)"
                  : "Warung sedang Tutup (tidak menerima pesanan)"}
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
              <CardTitle>Gedung Operasional</CardTitle>
            </div>
            <CardDescription>
              Daftar gedung terdekat tempat warung Anda tampil untuk pembeli.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1.5">
              {store.buildings.map((building) => (
                <Badge
                  key={building.id}
                  variant={building.isActive ? "secondary" : "destructive"}
                >
                  {building.name}
                  {building.isActive ? "" : " (Nonaktif)"}
                </Badge>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              Hubungi Admin Platform jika warung perlu menambah atau mengubah
              gedung layanan.
            </span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profil Warung</CardTitle>
          <CardDescription>
            Perbarui nama, deskripsi, nomor WhatsApp pemesanan, ongkir,
            atau foto warung Anda.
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
                whatsappDescription="Nomor tujuan pesan pesanan dari pembeli (format 62...)."
                deliveryFeeDescription="Biaya pengantaran tetap per pesanan."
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
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan Warung"}
              </span>
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
