"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { toast } from "sonner";
import {
  courierCreateFormSchema,
  courierEditFormSchema,
  type CourierCreateFormValues,
  type CourierEditFormValues,
} from "@/lib/validators/couriers";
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

export interface SellerCourierItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: "COURIER";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function CourierFormBody({
  courier,
  onOpenChange,
  onSaved,
}: {
  courier: SellerCourierItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: SellerCourierItem, mode: "create" | "edit") => void;
}) {
  const isEditing = Boolean(courier);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CourierCreateFormValues | CourierEditFormValues>({
    resolver: zodResolver(
      isEditing ? courierEditFormSchema : courierCreateFormSchema,
    ),
    defaultValues: {
      name: courier?.name ?? "",
      email: courier?.email ?? "",
      phone: courier?.phone ?? "",
      password: "",
    },
  });

  async function onSubmit(
    values: CourierCreateFormValues | CourierEditFormValues,
  ) {
    setServerError(null);
    try {
      const response = await fetch(
        courier ? `/api/seller/couriers/${courier.id}` : "/api/seller/couriers",
        {
          method: courier ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            courier
              ? {
                  name: values.name,
                  email: values.email || null,
                  phone: values.phone || null,
                  ...(values.password ? { password: values.password } : {}),
                }
              : {
                  name: values.name,
                  email: values.email || undefined,
                  phone: values.phone || undefined,
                  password: values.password,
                },
          ),
        },
      );

      const data = (await response.json()) as {
        courier?: SellerCourierItem;
        error?: string;
      };
      if (!response.ok || !data.courier) {
        setServerError(data.error ?? "Gagal menyimpan data Courier");
        return;
      }

      toast.success(
        isEditing
          ? `Akun Courier ${data.courier.name} diperbarui`
          : `Akun Courier ${data.courier.name} ditambahkan`,
      );
      onSaved(data.courier, isEditing ? "edit" : "create");
      onOpenChange(false);
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>
          {isEditing ? "Edit Akun Courier" : "Tambah Akun Courier"}
        </DialogTitle>
        <DialogDescription>
          Courier internal hanya dapat melihat dan mengantar Order milik Store
          Anda.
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
              <FieldLabel htmlFor="courier-name">Nama Courier</FieldLabel>
              <Input
                id="courier-name"
                placeholder="Adi Pratama"
                className="min-h-11"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
              />
              <FieldError errors={[errors.name]} />
            </Field>

            <Field data-invalid={Boolean(errors.email) || undefined}>
              <FieldLabel htmlFor="courier-email">Email (Opsional)</FieldLabel>
              <Input
                id="courier-email"
                type="email"
                placeholder="courier@jarak.id"
                className="min-h-11"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
              <FieldError errors={[errors.email]} />
            </Field>

            <Field data-invalid={Boolean(errors.phone) || undefined}>
              <FieldLabel htmlFor="courier-phone">
                Nomor HP (Opsional)
              </FieldLabel>
              <Input
                id="courier-phone"
                type="tel"
                placeholder="081234567890"
                className="min-h-11"
                aria-invalid={Boolean(errors.phone)}
                {...register("phone")}
              />
              <FieldDescription>
                Isi minimal salah satu: email atau nomor HP untuk login Courier.
              </FieldDescription>
              <FieldError errors={[errors.phone]} />
            </Field>

            <Field data-invalid={Boolean(errors.password) || undefined}>
              <FieldLabel htmlFor="courier-password">
                {isEditing ? "Password Baru (Opsional)" : "Password"}
              </FieldLabel>
              <Input
                id="courier-password"
                type="password"
                placeholder={
                  isEditing
                    ? "Kosongkan jika tidak mengubah password"
                    : "Minimal 8 karakter"
                }
                className="min-h-11"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
              <FieldError errors={[errors.password]} />
            </Field>
          </FieldGroup>
        </div>

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Spinner data-icon="inline-start" />}
            <span>
              {isSubmitting
                ? "Menyimpan..."
                : isEditing
                  ? "Simpan Perubahan"
                  : "Simpan Courier"}
            </span>
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function CourierFormDialog({
  open,
  courier,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  courier: SellerCourierItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: SellerCourierItem, mode: "create" | "edit") => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <CourierFormBody
          key={courier?.id ?? "create"}
          courier={courier}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}
