"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ROLE_LABELS, USER_ROLES, type UserRole } from "@/lib/auth/roles";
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

export interface UserItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const userDialogSchema = z
  .object({
    mode: z.enum(["create", "edit"]),
    name: z.string().trim().min(2, "Nama minimal 2 karakter"),
    email: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || z.string().email().safeParse(val).success,
        "Format email tidak valid",
      ),
    phone: z
      .string()
      .trim()
      .refine((val) => {
        if (val === "") return true;
        const digits = val.replace(/[^\d+]/g, "").replace(/^\+/, "");
        const normalized = digits.startsWith("0")
          ? `62${digits.slice(1)}`
          : digits;
        return /^\d{9,15}$/.test(normalized);
      }, "Nomor HP harus 9–15 digit angka"),
    password: z.string(),
    role: z.enum(USER_ROLES),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.email === "" && data.phone === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Isi minimal salah satu: email atau nomor HP",
        path: ["email"],
      });
    }
    if (data.mode === "create" && data.password.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password minimal 8 karakter",
        path: ["password"],
      });
    }
    if (
      data.mode === "edit" &&
      data.password.length > 0 &&
      data.password.length < 8
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password baru minimal 8 karakter",
        path: ["password"],
      });
    }
  });

type UserDialogValues = z.infer<typeof userDialogSchema>;

export function UserFormDialog({
  open,
  onOpenChange,
  editingUser,
  currentUserId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingUser: UserItem | null;
  currentUserId: string;
  onSaved: (user: UserItem, mode: "create" | "edit") => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <UserFormDialogBody
          key={editingUser?.id ?? "create"}
          editingUser={editingUser}
          currentUserId={currentUserId}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function UserFormDialogBody({
  onOpenChange,
  editingUser,
  currentUserId,
  onSaved,
}: {
  onOpenChange: (open: boolean) => void;
  editingUser: UserItem | null;
  currentUserId: string;
  onSaved: (user: UserItem, mode: "create" | "edit") => void;
}) {
  const mode: "create" | "edit" = editingUser ? "edit" : "create";
  const isSelf = editingUser?.id === currentUserId;
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UserDialogValues>({
    resolver: zodResolver(userDialogSchema),
    defaultValues: editingUser
      ? {
          mode: "edit",
          name: editingUser.name,
          email: editingUser.email ?? "",
          phone: editingUser.phone ?? "",
          password: "",
          role: editingUser.role,
          isActive: editingUser.isActive,
        }
      : {
          mode: "create",
          name: "",
          email: "",
          phone: "",
          password: "",
          role: "PLATFORM_ADMIN",
          isActive: true,
        },
  });

  async function onSubmit(values: UserDialogValues) {
    setServerError(null);
    try {
      const endpoint =
        mode === "create"
          ? "/api/admin/users"
          : `/api/admin/users/${editingUser!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const payload =
        mode === "create"
          ? {
              name: values.name,
              email: values.email || undefined,
              phone: values.phone || undefined,
              password: values.password,
              role: values.role,
              isActive: values.isActive,
            }
          : {
              name: values.name,
              email: values.email || null,
              phone: values.phone || null,
              ...(values.password ? { password: values.password } : {}),
              role: values.role,
              isActive: values.isActive,
            };

      const response = await fetch(endpoint, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        user?: UserItem;
        error?: string;
      };

      if (!response.ok || !data.user) {
        setServerError(data.error ?? "Gagal menyimpan data pengguna");
        return;
      }

      toast.success(
        mode === "create"
          ? "Pengguna berhasil dibuat"
          : "Data pengguna berhasil diperbarui",
      );
      onSaved(data.user, mode);
      onOpenChange(false);
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Tambah Pengguna" : "Edit Pengguna"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Buat akun baru seperti Platform Admin atau pengguna terdaftar lainnya."
              : "Perbarui profil, role, atau status keaktifan pengguna."}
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
                <FieldLabel htmlFor="user-name">Nama Lengkap</FieldLabel>
                <Input
                  id="user-name"
                  placeholder="Nama pengguna"
                  className="min-h-10"
                  aria-invalid={Boolean(errors.name)}
                  {...register("name")}
                />
                <FieldError errors={[errors.name]} />
              </Field>

              <Field data-invalid={Boolean(errors.email) || undefined}>
                <FieldLabel htmlFor="user-email">Email</FieldLabel>
                <Input
                  id="user-email"
                  type="email"
                  placeholder="ops@jarak.id"
                  className="min-h-10"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
                <FieldError errors={[errors.email]} />
              </Field>

              <Field data-invalid={Boolean(errors.phone) || undefined}>
                <FieldLabel htmlFor="user-phone">Nomor HP</FieldLabel>
                <Input
                  id="user-phone"
                  type="tel"
                  placeholder="081234567890"
                  className="min-h-10"
                  aria-invalid={Boolean(errors.phone)}
                  {...register("phone")}
                />
                <FieldDescription>
                  Opsional jika email terisi. Format 08... otomatis menjadi 62...
                </FieldDescription>
                <FieldError errors={[errors.phone]} />
              </Field>

              <Field data-invalid={Boolean(errors.password) || undefined}>
                <FieldLabel htmlFor="user-password">
                  {mode === "create"
                    ? "Password"
                    : "Password Baru (Opsional)"}
                </FieldLabel>
                <Input
                  id="user-password"
                  type="password"
                  placeholder={
                    mode === "create"
                      ? "Minimal 8 karakter"
                      : "Kosongkan jika tidak diubah"
                  }
                  className="min-h-10"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
                <FieldError errors={[errors.password]} />
              </Field>

              <Field
                data-invalid={Boolean(errors.role) || undefined}
                data-disabled={isSelf || undefined}
              >
                <FieldLabel htmlFor="user-role">Role</FieldLabel>
                <Controller
                  name="role"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={isSelf}
                    >
                      <SelectTrigger
                        id="user-role"
                        className="min-h-10 w-full"
                        aria-invalid={Boolean(errors.role)}
                      >
                        <SelectValue placeholder="Pilih role" />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectGroup>
                          {USER_ROLES.map((role) => (
                            <SelectItem key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.role]} />
              </Field>

              <Field
                orientation="horizontal"
                data-disabled={isSelf || undefined}
              >
                <FieldLabel htmlFor="user-active" className="flex-1">
                  Status Akun Aktif
                </FieldLabel>
                <Controller
                  name="isActive"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      id="user-active"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isSelf}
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
                {mode === "create" ? "Simpan Pengguna" : "Simpan Perubahan"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
