"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  Building2Icon,
  StoreIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  storeSetupFormSchema,
  type StoreSetupFormValues,
} from "@/lib/validators/stores";
import { StoreProfileFields } from "@/components/seller/store-profile-fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

export interface ActiveBuildingOption {
  id: string;
  name: string;
  slug: string;
  address: string;
}

export function StoreSetupForm({
  buildings,
}: {
  buildings: ActiveBuildingOption[];
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StoreSetupFormValues>({
    resolver: zodResolver(storeSetupFormSchema),
    defaultValues: {
      buildingId: "",
      name: "",
      description: "",
      whatsappNumber: "",
      logoUrl: "",
      deliveryFee: "0",
    },
  });

  if (buildings.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Setup Store</CardTitle>
          <CardDescription>
            Anda memerlukan minimal satu Building aktif sebelum mendaftarkan
            Store.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Building2Icon />
              </EmptyMedia>
              <EmptyTitle>Belum ada Building aktif</EmptyTitle>
              <EmptyDescription>
                Hubungi Platform Admin untuk mengaktifkan Building tempat Store
                Anda beroperasi.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  async function onSubmit(values: StoreSetupFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/seller/store", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          buildingId: values.buildingId,
          name: values.name,
          description: values.description || undefined,
          whatsappNumber: values.whatsappNumber,
          logoUrl: values.logoUrl || undefined,
          deliveryFee: Number(values.deliveryFee),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setServerError(data.error ?? "Gagal membuat Store");
        return;
      }
      toast.success("Store berhasil dibuat dan menunggu aktivasi Platform Admin");
      router.refresh();
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-center gap-2">
          <StoreIcon className="size-5 text-primary" />
          <CardTitle>Lengkapi Profil Store Anda</CardTitle>
        </div>
        <CardDescription>
          Setiap Seller memiliki satu Store di satu Building. Store baru mulai
          dalam status Inactive sampai diaktifkan oleh Platform Admin.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {serverError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Gagal Menyimpan Store</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field data-invalid={Boolean(errors.buildingId) || undefined}>
              <FieldLabel htmlFor="setup-building">
                Building Tempat Beroperasi
              </FieldLabel>
              <Controller
                name="buildingId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="setup-building"
                      className="min-h-10 w-full"
                      aria-invalid={Boolean(errors.buildingId)}
                    >
                      <SelectValue placeholder="Pilih satu Building" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        {buildings.map((building) => (
                          <SelectItem key={building.id} value={building.id}>
                            {building.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldDescription>
                Setelah dibuat, perpindahan Building hanya dapat dilakukan oleh
                Platform Admin.
              </FieldDescription>
              <FieldError errors={[errors.buildingId]} />
            </Field>

            <StoreProfileFields
              register={register}
              control={control}
              errors={errors}
              idPrefix="setup"
              whatsappDescription="Otomatis diformat ke 62... untuk tautan checkout Buyer."
              deliveryFeeDescription="Biaya antar flat per Order (default Rp0)."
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
              <StoreIcon data-icon="inline-start" />
            )}
            <span>{isSubmitting ? "Menyimpan..." : "Buat Store"}</span>
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
