"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  LayersIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { formatRupiah } from "@/lib/format";
import {
  variantFormSchema,
  type VariantFormValues,
} from "@/lib/validators/catalog";
import type {
  CatalogProductItem,
  CatalogProductVariantItem,
} from "@/components/seller/catalog-types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

function VariantForm({
  productId,
  editingVariant,
  onSaved,
  onCancelEdit,
}: {
  productId: string;
  editingVariant: CatalogProductVariantItem | null;
  onSaved: (
    variant: CatalogProductVariantItem,
    mode: "create" | "edit",
  ) => void;
  onCancelEdit: () => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const isEditing = Boolean(editingVariant);

  const {
    register,
    control,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VariantFormValues>({
    resolver: zodResolver(variantFormSchema),
    defaultValues: {
      name: editingVariant?.name ?? "",
      price: editingVariant ? String(editingVariant.price) : "",
      isAvailable: editingVariant?.isAvailable ?? true,
    },
  });

  async function onSubmit(values: VariantFormValues) {
    setServerError(null);
    try {
      const response = await fetch(
        editingVariant
          ? `/api/seller/products/${productId}/variants/${editingVariant.id}`
          : `/api/seller/products/${productId}/variants`,
        {
          method: editingVariant ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: values.name,
            price: Number(values.price),
            isAvailable: values.isAvailable,
          }),
        },
      );

      const data = (await response.json()) as {
        variant?: CatalogProductVariantItem;
        error?: string;
      };
      if (!response.ok || !data.variant) {
        setServerError(data.error ?? "Gagal menyimpan Product Variant");
        return;
      }

      toast.success(
        isEditing
          ? "Product Variant diperbarui"
          : "Product Variant ditambahkan",
      );
      onSaved(data.variant, isEditing ? "edit" : "create");
      if (!isEditing) {
        reset({ name: "", price: "", isAvailable: true });
      }
    } catch {
      setServerError("Terjadi gangguan jaringan. Silakan coba lagi.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">
          {isEditing
            ? `Edit Product Variant: ${editingVariant?.name}`
            : "Tambah Product Variant"}
        </span>
        {isEditing && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onCancelEdit}
          >
            <XIcon data-icon="inline-start" />
            <span>Batal Edit</span>
          </Button>
        )}
      </div>

      {serverError && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Gagal Menyimpan Varian</AlertTitle>
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <FieldGroup className="grid grid-cols-1 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.name) || undefined}>
            <FieldLabel htmlFor="variant-name">Nama Varian</FieldLabel>
            <Input
              id="variant-name"
              placeholder="Regular / Large"
              className="min-h-10"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
            <FieldError errors={[errors.name]} />
          </Field>

          <Field data-invalid={Boolean(errors.price) || undefined}>
            <FieldLabel htmlFor="variant-price">Harga Varian (Rp)</FieldLabel>
            <InputGroup className="min-h-10">
              <InputGroupAddon align="inline-start">
                <InputGroupText>Rp</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                id="variant-price"
                inputMode="numeric"
                placeholder="24000"
                aria-invalid={Boolean(errors.price)}
                {...register("price")}
              />
            </InputGroup>
            <FieldError errors={[errors.price]} />
          </Field>
        </FieldGroup>

        <Field orientation="horizontal">
          <FieldLabel htmlFor="variant-available" className="flex-1">
            Varian tersedia (Available)
          </FieldLabel>
          <Controller
            control={control}
            name="isAvailable"
            render={({ field }) => (
              <Switch
                id="variant-available"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </Field>
      </FieldGroup>

      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <PlusIcon data-icon="inline-start" />
          )}
          <span>
            {isSubmitting
              ? "Menyimpan..."
              : isEditing
                ? "Simpan Varian"
                : "Tambah Varian"}
          </span>
        </Button>
      </div>
    </form>
  );
}

function VariantManagerBody({
  product,
  onVariantsChange,
  onOpenChange,
}: {
  product: CatalogProductItem;
  onVariantsChange: (
    productId: string,
    variants: CatalogProductVariantItem[],
  ) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const [editingVariant, setEditingVariant] =
    useState<CatalogProductVariantItem | null>(null);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);

  function handleSaved(
    saved: CatalogProductVariantItem,
    mode: "create" | "edit",
  ) {
    const next =
      mode === "create"
        ? [...product.variants, saved]
        : product.variants.map((v) => (v.id === saved.id ? saved : v));
    onVariantsChange(product.id, next);
    setEditingVariant(null);
  }

  async function handleToggleAvailable(
    variant: CatalogProductVariantItem,
    checked: boolean,
  ) {
    setBusyVariantId(variant.id);
    try {
      const response = await fetch(
        `/api/seller/products/${product.id}/variants/${variant.id}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ isAvailable: checked }),
        },
      );
      const data = (await response.json()) as {
        variant?: CatalogProductVariantItem;
        error?: string;
      };
      if (!response.ok || !data.variant) {
        toast.error(data.error ?? "Gagal mengubah status varian");
        return;
      }
      const next = product.variants.map((v) =>
        v.id === variant.id ? data.variant! : v,
      );
      onVariantsChange(product.id, next);
      toast.success(
        checked
          ? `${variant.name} ditandai Available`
          : `${variant.name} ditandai Unavailable`,
      );
    } catch {
      toast.error("Terjadi gangguan jaringan saat mengubah status varian");
    } finally {
      setBusyVariantId(null);
    }
  }

  async function handleDeleteVariant(variant: CatalogProductVariantItem) {
    setBusyVariantId(variant.id);
    try {
      const response = await fetch(
        `/api/seller/products/${product.id}/variants/${variant.id}`,
        { method: "DELETE" },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Gagal menghapus Product Variant");
        return;
      }
      const next = product.variants.filter((v) => v.id !== variant.id);
      onVariantsChange(product.id, next);
      if (editingVariant?.id === variant.id) {
        setEditingVariant(null);
      }
      toast.success(`Varian ${variant.name} dihapus`);
    } catch {
      toast.error("Terjadi gangguan jaringan saat menghapus varian");
    } finally {
      setBusyVariantId(null);
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Kelola Varian: {product.name}</DialogTitle>
        <DialogDescription>
          Harga dasar Product saat ini {formatRupiah(product.basePrice)}.
          Tambahkan 0..N Product Variant satu tingkat dengan harga masing-masing.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4 py-1">
        {product.variants.length === 0 ? (
          <Empty className="py-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>Belum Ada Product Variant</EmptyTitle>
              <EmptyDescription>
                Tanpa Product Variant, harga dasar {formatRupiah(product.basePrice)}{" "}
                otomatis berlaku untuk Product ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2">
            {product.variants.map((variant) => (
              <div
                key={variant.id}
                className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-foreground">
                      {variant.name}
                    </span>
                    <Badge
                      variant={variant.isAvailable ? "secondary" : "outline"}
                    >
                      {variant.isAvailable ? "Available" : "Unavailable"}
                    </Badge>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-foreground">
                    {formatRupiah(variant.price)}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Switch
                    aria-label={`Ketersediaan varian ${variant.name}`}
                    checked={variant.isAvailable}
                    disabled={busyVariantId === variant.id}
                    onCheckedChange={(checked) =>
                      handleToggleAvailable(variant, checked)
                    }
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyVariantId === variant.id}
                    onClick={() => setEditingVariant(variant)}
                  >
                    <PencilIcon data-icon="inline-start" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busyVariantId === variant.id}
                    aria-label={`Hapus varian ${variant.name}`}
                    onClick={() => handleDeleteVariant(variant)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Separator />

        <VariantForm
          key={editingVariant?.id ?? "new"}
          productId={product.id}
          editingVariant={editingVariant}
          onSaved={handleSaved}
          onCancelEdit={() => setEditingVariant(null)}
        />
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
        >
          Tutup
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function VariantManagerDialog({
  product,
  onOpenChange,
  onVariantsChange,
}: {
  product: CatalogProductItem | null;
  onOpenChange: (open: boolean) => void;
  onVariantsChange: (
    productId: string,
    variants: CatalogProductVariantItem[],
  ) => void;
}) {
  return (
    <Dialog open={Boolean(product)} onOpenChange={onOpenChange}>
      {product && (
        <VariantManagerBody
          key={product.id}
          product={product}
          onVariantsChange={onVariantsChange}
          onOpenChange={onOpenChange}
        />
      )}
    </Dialog>
  );
}
