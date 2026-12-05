"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  Building2Icon,
  CheckCircle2Icon,
  ClockIcon,
  SaveIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  storeEditFormSchema,
  type StoreEditFormValues,
} from "@/lib/validators/stores";
import { StoreLogoField } from "@/components/seller/store-logo-field";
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
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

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
  const [serverError, setServerError] = useState<string | null>(null);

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
        <div className="flex items-center gap-2">
          <Badge variant={store.isActive ? "default" : "destructive"}>
            {store.isActive ? "Active" : "Inactive"}
          </Badge>
          <Badge variant={store.isOpen ? "secondary" : "outline"}>
            {store.isOpen ? "Open" : "Closed"}
          </Badge>
        </div>
      </div>

      {store.isActive ? (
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
          <AlertDescription>
            Store masih berstatus Inactive sehingga belum muncul di halaman
            Buyer. Anda tetap dapat melengkapi profil Store sambil menunggu
            persetujuan.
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
              <Field data-invalid={Boolean(errors.name) || undefined}>
                <FieldLabel htmlFor="edit-store-name">Nama Store</FieldLabel>
                <Input
                  id="edit-store-name"
                  className="min-h-10"
                  aria-invalid={Boolean(errors.name)}
                  {...register("name")}
                />
                <FieldError errors={[errors.name]} />
              </Field>

              <Field data-invalid={Boolean(errors.description) || undefined}>
                <FieldLabel htmlFor="edit-store-desc">Deskripsi</FieldLabel>
                <Textarea
                  id="edit-store-desc"
                  aria-invalid={Boolean(errors.description)}
                  {...register("description")}
                />
                <FieldError errors={[errors.description]} />
              </Field>

              <FieldGroup className="grid grid-cols-1 sm:grid-cols-2">
                <Field
                  data-invalid={Boolean(errors.whatsappNumber) || undefined}
                >
                  <FieldLabel htmlFor="edit-store-wa">
                    Nomor WhatsApp
                  </FieldLabel>
                  <Input
                    id="edit-store-wa"
                    type="tel"
                    className="min-h-10"
                    aria-invalid={Boolean(errors.whatsappNumber)}
                    {...register("whatsappNumber")}
                  />
                  <FieldDescription>
                    Nomor tujuan pesan Order dari Buyer (format 62...).
                  </FieldDescription>
                  <FieldError errors={[errors.whatsappNumber]} />
                </Field>

                <Field data-invalid={Boolean(errors.deliveryFee) || undefined}>
                  <FieldLabel htmlFor="edit-store-fee">
                    Delivery Fee (Rp)
                  </FieldLabel>
                  <Input
                    id="edit-store-fee"
                    type="number"
                    min="0"
                    step="1"
                    className="min-h-10"
                    aria-invalid={Boolean(errors.deliveryFee)}
                    {...register("deliveryFee")}
                  />
                  <FieldDescription>
                    Biaya pengantaran tetap per Order.
                  </FieldDescription>
                  <FieldError errors={[errors.deliveryFee]} />
                </Field>
              </FieldGroup>

              <Controller
                name="logoUrl"
                control={control}
                render={({ field }) => (
                  <StoreLogoField
                    value={field.value}
                    onChange={field.onChange}
                    error={errors.logoUrl}
                  />
                )}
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
