"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { toast } from "sonner";
import {
  categoryFormSchema,
  type CategoryFormValues,
} from "@/lib/validators/catalog";
import type { CatalogCategoryItem } from "@/components/seller/catalog-types";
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
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

function CategoryFormDialogBody({
  category,
  onOpenChange,
  onSaved,
}: {
  category: CatalogCategoryItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (category: CatalogCategoryItem, mode: "create" | "edit") => void;
}) {
  const isEditing = Boolean(category);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: category?.name ?? "",
    },
  });

  async function onSubmit(values: CategoryFormValues) {
    setServerError(null);
    try {
      const response = await fetch(
        category
          ? `/api/seller/categories/${category.id}`
          : "/api/seller/categories",
        {
          method: category ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: values.name }),
        },
      );
      const data = (await response.json()) as {
        category?: CatalogCategoryItem;
        error?: string;
      };
      if (!response.ok || !data.category) {
        setServerError(data.error ?? "Gagal menyimpan Product Category");
        return;
      }

      toast.success(
        isEditing
          ? "Product Category berhasil diperbarui"
          : "Product Category berhasil ditambahkan",
      );
      onSaved(data.category, isEditing ? "edit" : "create");
      onOpenChange(false);
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>
          {isEditing ? "Edit Product Category" : "Tambah Product Category"}
        </DialogTitle>
        <DialogDescription>
          Kelompokkan daftar Product di Store agar Buyer mudah memilih.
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
              <FieldLabel htmlFor="category-name">
                Nama Product Category
              </FieldLabel>
              <Input
                id="category-name"
                placeholder="Minuman Dingin"
                className="min-h-11"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
              />
              <FieldError errors={[errors.name]} />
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
                  : "Tambah Kategori"}
            </span>
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function CategoryFormDialog({
  open,
  category,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  category: CatalogCategoryItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (category: CatalogCategoryItem, mode: "create" | "edit") => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <CategoryFormDialogBody
          key={category?.id ?? "create"}
          category={category}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}
