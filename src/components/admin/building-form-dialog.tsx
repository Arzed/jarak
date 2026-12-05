"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { toast } from "sonner";
import {
  buildingFormSchema,
  DEFAULT_BUILDING_RADIUS_METERS,
  normalizeSlug,
  type BuildingFormValues,
} from "@/lib/validators/buildings";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

export interface BuildingItem {
  id: string;
  name: string;
  slug: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function BuildingFormDialog({
  open,
  onOpenChange,
  editingBuilding,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingBuilding: BuildingItem | null;
  onSaved: (building: BuildingItem, mode: "create" | "edit") => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <BuildingFormDialogBody
          key={editingBuilding?.id ?? "create"}
          editingBuilding={editingBuilding}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function BuildingFormDialogBody({
  onOpenChange,
  editingBuilding,
  onSaved,
}: {
  onOpenChange: (open: boolean) => void;
  editingBuilding: BuildingItem | null;
  onSaved: (building: BuildingItem, mode: "create" | "edit") => void;
}) {
  const mode: "create" | "edit" = editingBuilding ? "edit" : "create";
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BuildingFormValues>({
    resolver: zodResolver(buildingFormSchema),
    defaultValues: editingBuilding
      ? {
          name: editingBuilding.name,
          slug: editingBuilding.slug,
          address: editingBuilding.address,
          latitude: String(editingBuilding.latitude),
          longitude: String(editingBuilding.longitude),
          radiusMeters: String(editingBuilding.radiusMeters),
          isActive: editingBuilding.isActive,
        }
      : {
          name: "",
          slug: "",
          address: "",
          latitude: "",
          longitude: "",
          radiusMeters: String(DEFAULT_BUILDING_RADIUS_METERS),
          isActive: true,
        },
  });

  const nameField = register("name");
  const slugField = register("slug");
  const slugValue = useWatch({ control, name: "slug" });
  const slugPreview = normalizeSlug(slugValue || "") || "slug-building";

  async function onSubmit(values: BuildingFormValues) {
    setServerError(null);
    try {
      const endpoint =
        mode === "create"
          ? "/api/admin/buildings"
          : `/api/admin/buildings/${editingBuilding!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const response = await fetch(endpoint, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          slug: values.slug,
          address: values.address,
          latitude: Number(values.latitude),
          longitude: Number(values.longitude),
          radiusMeters: Number(values.radiusMeters),
          isActive: values.isActive,
        }),
      });

      const data = (await response.json()) as {
        building?: BuildingItem;
        error?: string;
      };

      if (!response.ok || !data.building) {
        setServerError(data.error ?? "Gagal menyimpan data Building");
        return;
      }

      toast.success(
        mode === "create"
          ? "Building berhasil dibuat"
          : "Data Building berhasil diperbarui",
      );
      onSaved(data.building, mode);
      onOpenChange(false);
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>
          {mode === "create" ? "Tambah Building" : "Edit Building"}
        </DialogTitle>
        <DialogDescription>
          {mode === "create"
            ? "Daftarkan Building baru beserta koordinat GPS dan radius pengantaran."
            : "Perbarui detail lokasi, radius geofence, atau status keaktifan Building."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex flex-col gap-4 py-2">
          {serverError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Gagal Menyimpan</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <FieldGroup>
            <Field data-invalid={Boolean(errors.name) || undefined}>
              <FieldLabel htmlFor="building-name">Nama Building</FieldLabel>
              <Input
                id="building-name"
                placeholder="Menara Sudirman"
                className="min-h-10"
                aria-invalid={Boolean(errors.name)}
                {...nameField}
                onChange={(event) => {
                  nameField.onChange(event);
                  if (mode === "create" && !slugTouched) {
                    setValue("slug", normalizeSlug(event.target.value), {
                      shouldValidate: false,
                    });
                  }
                }}
              />
              <FieldError errors={[errors.name]} />
            </Field>

            <Field data-invalid={Boolean(errors.slug) || undefined}>
              <FieldLabel htmlFor="building-slug">Slug URL</FieldLabel>
              <Input
                id="building-slug"
                placeholder="menara-sudirman"
                className="min-h-10"
                aria-invalid={Boolean(errors.slug)}
                {...slugField}
                onChange={(event) => {
                  slugField.onChange(event);
                  setSlugTouched(true);
                }}
              />
              <FieldDescription>
                Tautan QR Code: <span className="font-mono">/b/{slugPreview}</span>
              </FieldDescription>
              <FieldError errors={[errors.slug]} />
            </Field>

            <Field data-invalid={Boolean(errors.address) || undefined}>
              <FieldLabel htmlFor="building-address">Alamat Lengkap</FieldLabel>
              <Textarea
                id="building-address"
                placeholder="Jl. Jend. Sudirman Kav. 52, Jakarta Selatan"
                aria-invalid={Boolean(errors.address)}
                {...register("address")}
              />
              <FieldError errors={[errors.address]} />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(errors.latitude) || undefined}>
                <FieldLabel htmlFor="building-latitude">Latitude</FieldLabel>
                <Input
                  id="building-latitude"
                  type="number"
                  step="any"
                  placeholder="-6.2245"
                  className="min-h-10"
                  aria-invalid={Boolean(errors.latitude)}
                  {...register("latitude")}
                />
                <FieldError errors={[errors.latitude]} />
              </Field>

              <Field data-invalid={Boolean(errors.longitude) || undefined}>
                <FieldLabel htmlFor="building-longitude">Longitude</FieldLabel>
                <Input
                  id="building-longitude"
                  type="number"
                  step="any"
                  placeholder="106.8098"
                  className="min-h-10"
                  aria-invalid={Boolean(errors.longitude)}
                  {...register("longitude")}
                />
                <FieldError errors={[errors.longitude]} />
              </Field>
            </div>

            <Field data-invalid={Boolean(errors.radiusMeters) || undefined}>
              <FieldLabel htmlFor="building-radius">
                Radius GPS (meter)
              </FieldLabel>
              <Input
                id="building-radius"
                type="number"
                step="1"
                min="10"
                max="10000"
                placeholder="200"
                className="min-h-10"
                aria-invalid={Boolean(errors.radiusMeters)}
                {...register("radiusMeters")}
              />
              <FieldDescription>
                Batas jarak maksimal Buyer untuk memesan (default 200 m).
              </FieldDescription>
              <FieldError errors={[errors.radiusMeters]} />
            </Field>

            <Field orientation="horizontal">
              <FieldLabel htmlFor="building-active" className="flex-1">
                Status Building Aktif
              </FieldLabel>
              <Controller
                name="isActive"
                control={control}
                render={({ field }) => (
                  <Switch
                    id="building-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </Field>
          </FieldGroup>
        </div>

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Spinner data-icon="inline-start" />}
            <span>
              {mode === "create" ? "Simpan Building" : "Simpan Perubahan"}
            </span>
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
