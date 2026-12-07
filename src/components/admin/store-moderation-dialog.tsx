"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { toast } from "sonner";
import {
  adminStoreModerationFormSchema,
  type AdminStoreModerationFormValues,
} from "@/lib/validators/stores";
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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

export interface AdminBuildingOption {
  id: string;
  name: string;
  isActive: boolean;
}

export interface AdminStoreBuildingSummary {
  id: string;
  name: string;
  slug: string;
  address: string;
  isActive: boolean;
}

export interface AdminStoreItem {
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
  buildings: AdminStoreBuildingSummary[];
  seller: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    isActive: boolean;
  };
}

export function StoreModerationDialog({
  store,
  buildings,
  onOpenChange,
  onSaved,
}: {
  store: AdminStoreItem | null;
  buildings: AdminBuildingOption[];
  onOpenChange: (open: boolean) => void;
  onSaved: (store: AdminStoreItem) => void;
}) {
  return (
    <Dialog open={Boolean(store)} onOpenChange={onOpenChange}>
      {store && (
        <StoreModerationDialogBody
          key={store.id}
          store={store}
          buildings={buildings}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function StoreModerationDialogBody({
  store,
  buildings,
  onOpenChange,
  onSaved,
}: {
  store: AdminStoreItem;
  buildings: AdminBuildingOption[];
  onOpenChange: (open: boolean) => void;
  onSaved: (store: AdminStoreItem) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);

  const assignedIds = new Set(store.buildings.map((b) => b.id));
  const selectableBuildings = buildings.filter(
    (building) => building.isActive || assignedIds.has(building.id),
  );

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminStoreModerationFormValues>({
    resolver: zodResolver(adminStoreModerationFormSchema),
    defaultValues: {
      buildingIds: store.buildings.map((b) => b.id),
      isActive: store.isActive,
    },
  });

  async function onSubmit(values: AdminStoreModerationFormValues) {
    setServerError(null);
    try {
      const response = await fetch(`/api/admin/stores/${store.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await response.json()) as {
        store?: AdminStoreItem;
        error?: string;
      };
      if (!response.ok || !data.store) {
        setServerError(data.error ?? "Gagal memperbarui moderasi warung");
        return;
      }
      toast.success(`Warung ${data.store.name} berhasil diperbarui`);
      onSaved(data.store);
      onOpenChange(false);
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Kelola Warung</DialogTitle>
        <DialogDescription>
          Atur status aktivasi atau pindahkan gedung operasional milik{" "}
          {store.name}.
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
            <Field data-invalid={Boolean(errors.buildingIds) || undefined}>
              <FieldLabel>Gedung Layanan</FieldLabel>
              <Controller
                name="buildingIds"
                control={control}
                render={({ field }) => (
                  <div
                    role="group"
                    aria-label="Gedung Layanan"
                    className="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-lg border p-2"
                  >
                    {selectableBuildings.map((building) => {
                      const checked = field.value.includes(building.id);
                      const checkboxId = `mod-building-${building.id}`;
                      return (
                        <label
                          key={building.id}
                          htmlFor={checkboxId}
                          className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted/50"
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
                          />
                          <span className="text-foreground">
                            {building.name}
                            {building.isActive ? "" : " (Nonaktif)"}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              />
              <FieldError errors={[errors.buildingIds]} />
            </Field>

            <Field orientation="horizontal">
              <FieldLabel htmlFor="mod-active" className="flex-1">
                Status Warung Aktif
              </FieldLabel>
              <Controller
                name="isActive"
                control={control}
                render={({ field }) => (
                  <Switch
                    id="mod-active"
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
            <span>Simpan Perubahan</span>
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
