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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

export interface AdminBuildingOption {
  id: string;
  name: string;
  isActive: boolean;
}

export interface AdminStoreItem {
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

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminStoreModerationFormValues>({
    resolver: zodResolver(adminStoreModerationFormSchema),
    defaultValues: {
      buildingId: store.buildingId,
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
        setServerError(data.error ?? "Gagal memperbarui moderasi Store");
        return;
      }
      toast.success(`Store ${data.store.name} berhasil diperbarui`);
      onSaved(data.store);
      onOpenChange(false);
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Kelola Store</DialogTitle>
        <DialogDescription>
          Atur status aktivasi atau pindahkan Building operasional milik{" "}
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
            <Field data-invalid={Boolean(errors.buildingId) || undefined}>
              <FieldLabel htmlFor="mod-building">Building</FieldLabel>
              <Controller
                name="buildingId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="mod-building"
                      className="min-h-10 w-full"
                      aria-invalid={Boolean(errors.buildingId)}
                    >
                      <SelectValue placeholder="Pilih Building" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectGroup>
                        {buildings
                          .filter(
                            (building) =>
                              building.isActive ||
                              building.id === store.buildingId,
                          )
                          .map((building) => (
                            <SelectItem key={building.id} value={building.id}>
                              {building.name}
                              {building.isActive ? "" : " (Nonaktif)"}
                            </SelectItem>
                          ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.buildingId]} />
            </Field>

            <Field orientation="horizontal">
              <FieldLabel htmlFor="mod-active" className="flex-1">
                Status Store Aktif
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
