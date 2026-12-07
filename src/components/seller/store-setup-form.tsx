"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  Building2Icon,
  MapPinIcon,
  RefreshCwIcon,
  StoreIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatCurrencyInput,
  formatDistanceMeters,
  parseCurrencyInput,
} from "@/lib/format";
import { sortBuildingsByDistance, type Coordinates } from "@/lib/geo/haversine";
import {
  storeSetupFormSchema,
  type StoreSetupFormValues,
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
import { Checkbox } from "@/components/ui/checkbox";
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
import { Spinner } from "@/components/ui/spinner";

export interface ActiveBuildingOption {
  id: string;
  name: string;
  slug: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

type GpsState =
  | { status: "checking" }
  | { status: "ready"; coords: Coordinates }
  | { status: "denied" | "unavailable"; message: string };

export function StoreSetupForm({
  buildings,
}: {
  buildings: ActiveBuildingOption[];
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [gpsState, setGpsState] = useState<GpsState>({ status: "checking" });
  const requestIdRef = useRef(0);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<StoreSetupFormValues>({
    resolver: zodResolver(storeSetupFormSchema),
    defaultValues: {
      buildingIds: [],
      name: "",
      description: "",
      whatsappNumber: "",
      logoUrl: "",
      deliveryFee: formatCurrencyInput(0),
    },
  });

  const applyGpsResult = useCallback(
    (requestId: number, result: GpsState) => {
      if (requestId !== requestIdRef.current) return;
      setGpsState(result);

      if (result.status === "ready") {
        const nearbyIds = new Set(
          sortBuildingsByDistance(buildings, result.coords)
            .filter((b) => b.withinRadius)
            .map((b) => b.id),
        );
        const currentSelected = getValues("buildingIds");
        const pruned = currentSelected.filter((id) => nearbyIds.has(id));
        if (pruned.length !== currentSelected.length) {
          setValue("buildingIds", pruned, { shouldValidate: true });
        }
      }
    },
    [buildings, getValues, setValue],
  );

  const readBrowserGps = useCallback((): Promise<GpsState> => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      return Promise.resolve({
        status: "unavailable",
        message: "Browser tidak mendukung akses lokasi GPS.",
      });
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            status: "ready",
            coords: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            },
          });
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) {
            resolve({
              status: "denied",
              message:
                "Izin lokasi GPS ditolak. Aktifkan izin lokasi browser lalu tekan Periksa Ulang Lokasi untuk melihat gedung terdekat.",
            });
            return;
          }
          resolve({
            status: "unavailable",
            message:
              "Lokasi GPS belum tersedia. Pastikan GPS perangkat aktif lalu periksa ulang lokasi.",
          });
        },
        {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 15000,
        },
      );
    });
  }, []);

  const requestSellerGps = useCallback(() => {
    const requestId = ++requestIdRef.current;
    setGpsState({ status: "checking" });
    void readBrowserGps().then((result) => applyGpsResult(requestId, result));
  }, [applyGpsResult, readBrowserGps]);

  useEffect(() => {
    if (buildings.length === 0) return;
    const requestId = ++requestIdRef.current;
    void readBrowserGps().then((result) => applyGpsResult(requestId, result));
    return () => {
      requestIdRef.current += 1;
    };
  }, [applyGpsResult, buildings.length, readBrowserGps]);

  const nearbyBuildings = useMemo(() => {
    if (gpsState.status !== "ready") return [];
    return sortBuildingsByDistance(buildings, gpsState.coords).filter(
      (b) => b.withinRadius,
    );
  }, [buildings, gpsState]);

  if (buildings.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Pengaturan Warung</CardTitle>
          <CardDescription>
            Anda memerlukan minimal satu gedung aktif sebelum mendaftarkan
            warung.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Building2Icon />
              </EmptyMedia>
              <EmptyTitle>Belum ada gedung aktif</EmptyTitle>
              <EmptyDescription>
                Hubungi Admin Platform untuk mengaktifkan gedung tempat warung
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
    if (gpsState.status !== "ready") {
      setServerError(
        "Lokasi GPS harus aktif terlebih dahulu untuk menentukan gedung terdekat.",
      );
      return;
    }

    try {
      const response = await fetch("/api/seller/store", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          buildingIds: values.buildingIds,
          latitude: gpsState.coords.latitude,
          longitude: gpsState.coords.longitude,
          name: values.name,
          description: values.description || undefined,
          whatsappNumber: values.whatsappNumber,
          logoUrl: values.logoUrl || undefined,
          deliveryFee: parseCurrencyInput(values.deliveryFee),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setServerError(data.error ?? "Gagal membuat warung");
        return;
      }
      toast.success(
        "Warung berhasil dibuat dan menunggu aktivasi Admin Platform",
      );
      router.refresh();
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  const canSubmit =
    !isSubmitting && gpsState.status === "ready" && nearbyBuildings.length > 0;

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-center gap-2">
          <StoreIcon className="size-5 text-primary" />
          <CardTitle>Lengkapi Profil Warung Anda</CardTitle>
        </div>
        <CardDescription>
          Pilih satu atau lebih gedung terdekat berdasarkan lokasi GPS Anda.
          Warung baru mulai dalam status Nonaktif sampai diaktifkan oleh Admin
          Platform.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {serverError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Gagal Menyimpan Warung</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field data-invalid={Boolean(errors.buildingIds) || undefined}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel>Gedung Terdekat Tempat Beroperasi</FieldLabel>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={gpsState.status === "checking"}
                  onClick={requestSellerGps}
                >
                  {gpsState.status === "checking" ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <RefreshCwIcon data-icon="inline-start" />
                  )}
                  <span>Periksa Ulang Lokasi</span>
                </Button>
              </div>

              {gpsState.status === "checking" ? (
                <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                  <Spinner className="size-4 text-primary" />
                  <span>Memeriksa lokasi GPS untuk mencari gedung terdekat...</span>
                </div>
              ) : gpsState.status !== "ready" ? (
                <Alert variant="destructive">
                  <MapPinIcon />
                  <AlertTitle>Lokasi GPS Diperlukan</AlertTitle>
                  <AlertDescription>{gpsState.message}</AlertDescription>
                </Alert>
              ) : nearbyBuildings.length === 0 ? (
                <Alert variant="destructive">
                  <MapPinIcon />
                  <AlertTitle>Tidak Ada Gedung Terdekat</AlertTitle>
                  <AlertDescription>
                    Tidak ada gedung aktif yang mencakup lokasi GPS Anda saat ini.
                    Pastikan Anda berada di area gedung terdaftar lalu tekan
                    Periksa Ulang Lokasi.
                  </AlertDescription>
                </Alert>
              ) : (
                <Controller
                  name="buildingIds"
                  control={control}
                  render={({ field }) => (
                    <div
                      role="group"
                      aria-label="Gedung Terdekat Tempat Beroperasi"
                      className="flex flex-col gap-2"
                    >
                      {nearbyBuildings.map((building) => {
                        const checked = field.value.includes(building.id);
                        const checkboxId = `setup-building-${building.id}`;
                        return (
                          <label
                            key={building.id}
                            htmlFor={checkboxId}
                            className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/40"
                          >
                            <Checkbox
                              id={checkboxId}
                              checked={checked}
                              onCheckedChange={(nextChecked) => {
                                if (nextChecked === true) {
                                  field.onChange(
                                    Array.from(
                                      new Set([...field.value, building.id]),
                                    ),
                                  );
                                } else {
                                  field.onChange(
                                    field.value.filter(
                                      (id) => id !== building.id,
                                    ),
                                  );
                                }
                              }}
                              className="mt-0.5"
                            />
                            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-foreground">
                                  {building.name}
                                </span>
                                <Badge variant="secondary">
                                  {formatDistanceMeters(building.distanceMeters)}
                                </Badge>
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {building.address}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                />
              )}

              <FieldDescription>
                Menampilkan gedung aktif di dalam radius lokasi Anda. Setelah
                dibuat, perubahan atau penambahan gedung hanya dapat dilakukan
                oleh Admin Platform.
              </FieldDescription>
              <FieldError errors={[errors.buildingIds]} />
            </Field>

            <StoreProfileFields
              register={register}
              control={control}
              errors={errors}
              idPrefix="setup"
              whatsappDescription="Otomatis diformat ke 62... untuk tautan pemesanan pembeli."
              deliveryFeeDescription="Biaya antar tetap per pesanan (bawaan Rp0)."
            />
          </FieldGroup>
        </CardContent>

        <CardFooter className="mt-4 justify-end">
          <Button
            type="submit"
            className="min-h-11 w-full sm:w-auto"
            disabled={!canSubmit}
          >
            {isSubmitting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <StoreIcon data-icon="inline-start" />
            )}
            <span>{isSubmitting ? "Menyimpan..." : "Buat Warung"}</span>
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
