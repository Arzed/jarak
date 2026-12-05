"use client";

import Image from "next/image";
import { useState } from "react";
import {
  AlertCircleIcon,
  ImageIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
} from "lucide-react";
import { toast } from "sonner";
import { addLineToCart, replaceCartAndAddLine } from "@/lib/buyer/cart";
import { formatRupiah } from "@/lib/format";
import type {
  PublicBuildingItem,
  PublicProductItem,
  PublicStoreHeader,
} from "@/components/buyer/buyer-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

function ProductDetailBody({
  product,
  building,
  store,
  canOrderByGeofence,
  onOpenChange,
  onAddedToCart,
}: {
  product: PublicProductItem;
  building: PublicBuildingItem;
  store: PublicStoreHeader;
  canOrderByGeofence: boolean;
  onOpenChange: (open: boolean) => void;
  onAddedToCart?: () => void;
}) {
  const firstAvailableVariant = product.variants.find((v) => v.isAvailable);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    firstAvailableVariant?.id ?? product.variants[0]?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [conflictStoreName, setConflictStoreName] = useState<string | null>(
    null,
  );

  const hasVariants = product.variants.length > 0;
  const selectedVariant = hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) ?? null
    : null;

  const activePrice = hasVariants
    ? (selectedVariant?.price ?? product.basePrice)
    : product.basePrice;

  const lineTotal = activePrice * quantity;

  let blockedReason: string | null = null;
  if (!store.isOpen) {
    blockedReason = `${store.name} sedang Tutup dan tidak menerima Order.`;
  } else if (!canOrderByGeofence) {
    blockedReason =
      "Mode baca aktif. Anda harus berada dalam radius Building untuk memesan.";
  } else if (!product.isAvailable) {
    blockedReason = "Product ini sedang habis (Unavailable).";
  } else if (hasVariants && !selectedVariant?.isAvailable) {
    blockedReason = "Pilih Product Variant yang tersedia untuk memesan.";
  }

  const canOrder = blockedReason === null;

  const targetStore = {
    buildingSlug: building.slug,
    buildingName: building.name,
    storeId: store.id,
    storeName: store.name,
    deliveryFee: store.deliveryFee,
  };

  const cartLineInput = {
    productId: product.id,
    variantId: selectedVariant?.id ?? null,
    productName: product.name,
    variantName: selectedVariant?.name ?? null,
    unitPrice: activePrice,
    quantity,
    notes,
  };

  function handleAddToCart() {
    if (!canOrder) return;
    const result = addLineToCart(targetStore, cartLineInput);
    if (!result.ok) {
      setConflictStoreName(result.conflict.currentStoreName);
      return;
    }

    const label = selectedVariant
      ? `${product.name} (${selectedVariant.name})`
      : product.name;
    toast.success(`${label} ditambahkan ke keranjang`);
    onOpenChange(false);
    onAddedToCart?.();
  }

  function handleConfirmReplace() {
    replaceCartAndAddLine(targetStore, cartLineInput);
    setConflictStoreName(null);
    const label = selectedVariant
      ? `${product.name} (${selectedVariant.name})`
      : product.name;
    toast.success(`Keranjang diganti & ${label} ditambahkan`);
    onOpenChange(false);
    onAddedToCart?.();
  }

  return (
    <>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>{product.name}</DialogTitle>
            <Badge variant={product.isAvailable ? "secondary" : "destructive"}>
              {product.isAvailable ? "Available" : "Unavailable"}
            </Badge>
          </div>
          <DialogDescription>
            {product.description ?? `Product dari ${store.name}`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1">
          <div className="flex h-48 w-full items-center justify-center overflow-hidden rounded-lg border bg-muted">
            {product.imageUrl ? (
              <Image
                src={product.imageUrl}
                alt={product.name}
                width={480}
                height={320}
                unoptimized
                className="h-48 w-full object-cover"
              />
            ) : (
              <ImageIcon className="size-10 text-muted-foreground" />
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              {hasVariants ? "Harga Varian Dipilih" : "Harga Product"}
            </span>
            <span className="font-heading text-lg font-bold tabular-nums text-foreground">
              {formatRupiah(activePrice)}
            </span>
          </div>

          {hasVariants && (
            <>
              <Separator />
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-foreground">
                  Pilih Product Variant
                </span>
                <RadioGroup
                  value={selectedVariantId ?? undefined}
                  onValueChange={setSelectedVariantId}
                  aria-label="Pilih Product Variant"
                >
                  {product.variants.map((variant) => (
                    <Field
                      key={variant.id}
                      orientation="horizontal"
                      data-disabled={!variant.isAvailable || undefined}
                    >
                      <RadioGroupItem
                        id={`variant-option-${variant.id}`}
                        value={variant.id}
                        disabled={!variant.isAvailable}
                      />
                      <FieldLabel
                        htmlFor={`variant-option-${variant.id}`}
                        className="flex flex-1 cursor-pointer items-center justify-between gap-2 rounded-lg border p-3"
                      >
                        <span className="flex flex-wrap items-center gap-2">
                          <span>{variant.name}</span>
                          {!variant.isAvailable && (
                            <Badge variant="destructive">Habis</Badge>
                          )}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatRupiah(variant.price)}
                        </span>
                      </FieldLabel>
                    </Field>
                  ))}
                </RadioGroup>
              </div>
            </>
          )}

          <Separator />

          <FieldGroup>
            <Field orientation="horizontal">
              <FieldLabel htmlFor="detail-quantity" className="flex-1">
                Jumlah
              </FieldLabel>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Kurangi jumlah"
                  disabled={!canOrder || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <MinusIcon />
                </Button>
                <span
                  id="detail-quantity"
                  className="min-w-8 text-center text-sm font-semibold tabular-nums"
                >
                  {quantity}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Tambah jumlah"
                  disabled={!canOrder || quantity >= 99}
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                >
                  <PlusIcon />
                </Button>
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="detail-notes">
                Catatan Product (Opsional)
              </FieldLabel>
              <Textarea
                id="detail-notes"
                rows={2}
                maxLength={200}
                disabled={!canOrder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: es sedikit, pisah sambal"
              />
            </Field>
          </FieldGroup>

          {blockedReason && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{blockedReason}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>
          <Button
            type="button"
            disabled={!canOrder}
            onClick={handleAddToCart}
            className="min-h-11"
          >
            <ShoppingBagIcon data-icon="inline-start" />
            <span>Tambah ke Keranjang · {formatRupiah(lineTotal)}</span>
          </Button>
        </DialogFooter>
      </DialogContent>

      <AlertDialog
        open={Boolean(conflictStoreName)}
        onOpenChange={(open) => {
          if (!open) setConflictStoreName(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ganti Keranjang dari Store Lain?</AlertDialogTitle>
            <AlertDialogDescription>
              Keranjang Anda saat ini berisi Product dari {conflictStoreName}.
              Setiap Order hanya berlaku untuk satu Store. Ganti isi keranjang
              dengan Product dari {store.name}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmReplace}>
              Ganti Keranjang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function ProductDetailDialog({
  product,
  building,
  store,
  canOrderByGeofence,
  onOpenChange,
  onAddedToCart,
}: {
  product: PublicProductItem | null;
  building: PublicBuildingItem;
  store: PublicStoreHeader;
  canOrderByGeofence: boolean;
  onOpenChange: (open: boolean) => void;
  onAddedToCart?: () => void;
}) {
  return (
    <Dialog open={Boolean(product)} onOpenChange={onOpenChange}>
      {product && (
        <ProductDetailBody
          key={product.id}
          product={product}
          building={building}
          store={store}
          canOrderByGeofence={canOrderByGeofence}
          onOpenChange={onOpenChange}
          onAddedToCart={onAddedToCart}
        />
      )}
    </Dialog>
  );
}
