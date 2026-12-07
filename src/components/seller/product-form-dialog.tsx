"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircleIcon } from "lucide-react";
import { toast } from "sonner";
import { formatCurrencyInput, parseCurrencyInput } from "@/lib/format";
import {
  CATEGORY_NONE_VALUE,
  productFormSchema,
  type ProductFormValues,
} from "@/lib/validators/catalog";
import { ImageUploadField } from "@/components/media/image-upload-field";
import type {
  CatalogCategoryItem,
  CatalogProductItem,
} from "@/components/seller/catalog-types";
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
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
import { Textarea } from "@/components/ui/textarea";

function ProductFormDialogBody({
  product,
  categories,
  onOpenChange,
  onSaved,
}: {
  product: CatalogProductItem | null;
  categories: CatalogCategoryItem[];
  onOpenChange: (open: boolean) => void;
  onSaved: (product: CatalogProductItem, mode: "create" | "edit") => void;
}) {
  const isEditing = Boolean(product);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      imageUrl: product?.imageUrl ?? "",
      categoryId: product?.categoryId ?? CATEGORY_NONE_VALUE,
      basePrice: product ? formatCurrencyInput(product.basePrice) : "0",
      isAvailable: product?.isAvailable ?? true,
    },
  });

  async function onSubmit(values: ProductFormValues) {
    setServerError(null);
    const normalizedCategoryId =
      values.categoryId && values.categoryId !== CATEGORY_NONE_VALUE
        ? values.categoryId
        : null;

    try {
      const response = await fetch(
        product ? `/api/seller/products/${product.id}` : "/api/seller/products",
        {
          method: product ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: values.name,
            description: values.description || null,
            imageUrl: values.imageUrl || null,
            categoryId: normalizedCategoryId,
            basePrice: parseCurrencyInput(values.basePrice),
            isAvailable: values.isAvailable,
          }),
        },
      );

      const data = (await response.json()) as {
        product?: CatalogProductItem;
        error?: string;
      };
      if (!response.ok || !data.product) {
        setServerError(data.error ?? "Gagal menyimpan menu");
        return;
      }

      toast.success(
        isEditing ? "Menu berhasil diperbarui" : "Menu berhasil ditambahkan",
      );
      onSaved(data.product, isEditing ? "edit" : "create");
      onOpenChange(false);
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{isEditing ? "Ubah Menu" : "Tambah Menu"}</DialogTitle>
        <DialogDescription>
          Atur detail menu dan harga untuk katalog warung Anda.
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
              <FieldLabel htmlFor="product-name">Nama Menu</FieldLabel>
              <Input
                id="product-name"
                placeholder="Es Kopi Susu Gula Aren"
                className="min-h-11"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
              />
              <FieldError errors={[errors.name]} />
            </Field>

            <Field data-invalid={Boolean(errors.categoryId) || undefined}>
              <FieldLabel htmlFor="product-category">Kategori Menu</FieldLabel>
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="product-category"
                      className="min-h-11 w-full"
                      aria-invalid={Boolean(errors.categoryId)}
                    >
                      <SelectValue placeholder="Pilih kategori (opsional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={CATEGORY_NONE_VALUE}>
                          Tanpa Kategori
                        </SelectItem>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.categoryId]} />
            </Field>

            <Field data-invalid={Boolean(errors.basePrice) || undefined}>
              <FieldLabel htmlFor="product-base-price">Harga (Rp)</FieldLabel>
              <Controller
                control={control}
                name="basePrice"
                render={({ field }) => (
                  <InputGroup className="min-h-11">
                    <InputGroupAddon align="inline-start">
                      <InputGroupText>Rp</InputGroupText>
                    </InputGroupAddon>
                    <InputGroupInput
                      id="product-base-price"
                      type="text"
                      inputMode="numeric"
                      placeholder="18.000"
                      aria-invalid={Boolean(errors.basePrice)}
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      value={field.value}
                      onChange={(e) =>
                        field.onChange(formatCurrencyInput(e.target.value))
                      }
                    />
                  </InputGroup>
                )}
              />
              <FieldError errors={[errors.basePrice]} />
            </Field>

            <Field data-invalid={Boolean(errors.description) || undefined}>
              <FieldLabel htmlFor="product-description">
                Deskripsi (Opsional)
              </FieldLabel>
              <Textarea
                id="product-description"
                rows={3}
                placeholder="Espresso house blend dengan susu segar dan gula aren."
                aria-invalid={Boolean(errors.description)}
                {...register("description")}
              />
              <FieldError errors={[errors.description]} />
            </Field>

            <Controller
              control={control}
              name="imageUrl"
              render={({ field }) => (
                <ImageUploadField
                  idPrefix="product-photo"
                  label="Foto Menu (Opsional)"
                  alt="Foto Menu"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.imageUrl}
                  successToast="Foto menu berhasil diunggah"
                  errorToast="Gagal mengunggah foto menu"
                />
              )}
            />

            <Field orientation="horizontal">
              <FieldLabel htmlFor="product-available" className="flex-1">
                Status Tersedia (tampil untuk dipesan pembeli)
              </FieldLabel>
              <Controller
                control={control}
                name="isAvailable"
                render={({ field }) => (
                  <Switch
                    id="product-available"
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
                  : "Tambah Menu"}
            </span>
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function ProductFormDialog({
  open,
  product,
  categories,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  product: CatalogProductItem | null;
  categories: CatalogCategoryItem[];
  onOpenChange: (open: boolean) => void;
  onSaved: (product: CatalogProductItem, mode: "create" | "edit") => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <ProductFormDialogBody
          key={product?.id ?? "create"}
          product={product}
          categories={categories}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}
