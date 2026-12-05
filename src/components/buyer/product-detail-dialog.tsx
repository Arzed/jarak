"use client";

import Image from "next/image";
import { useState } from "react";
import {
  AlertCircleIcon,
  CheckIcon,
  ImageIcon,
  ShoppingBagIcon,
} from "lucide-react";
import { toast } from "sonner";
import { formatRupiah } from "@/lib/format";
import type { PublicProductItem } from "@/components/buyer/buyer-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Separator } from "@/components/ui/separator";

function ProductDetailBody({
  product,
  storeName,
  storeIsOpen,
  canOrderByGeofence,
  onOpenChange,
}: {
  product: PublicProductItem;
  storeName: string;
  storeIsOpen: boolean;
  canOrderByGeofence: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const firstAvailableVariant = product.variants.find((v) => v.isAvailable);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    firstAvailableVariant?.id ?? product.variants[0]?.id ?? null,
  );

  const hasVariants = product.variants.length > 0;
  const selectedVariant = hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) ?? null
    : null;

  const activePrice = hasVariants
    ? (selectedVariant?.price ?? product.basePrice)
    : product.basePrice;

  let blockedReason: string | null = null;
  if (!storeIsOpen) {
    blockedReason = `${storeName} sedang Tutup dan tidak menerima Order.`;
  } else if (!canOrderByGeofence) {
    blockedReason =
      "Mode baca aktif. Anda harus berada dalam radius Building untuk memesan.";
  } else if (!product.isAvailable) {
    blockedReason = "Product ini sedang habis (Unavailable).";
  } else if (hasVariants && !selectedVariant?.isAvailable) {
    blockedReason = "Pilih Product Variant yang tersedia untuk memesan.";
  }

  const canOrder = blockedReason === null;

  function handleOrderClick() {
    if (!canOrder) return;
    const label = selectedVariant
      ? `${product.name} (${selectedVariant.name})`
      : product.name;
    toast.info(
      `Siap dipesan: ${label} · ${formatRupiah(activePrice)}. Keranjang & checkout WhatsApp akan terhubung pada tahap berikutnya.`,
    );
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle>{product.name}</DialogTitle>
          <Badge variant={product.isAvailable ? "secondary" : "destructive"}>
            {product.isAvailable ? "Available" : "Unavailable"}
          </Badge>
        </div>
        <DialogDescription>
          {product.description ?? `Menu dari ${storeName}`}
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
              <div
                role="radiogroup"
                aria-label="Pilih Product Variant"
                className="flex flex-col gap-2"
              >
                {product.variants.map((variant) => {
                  const selected = variant.id === selectedVariantId;
                  return (
                    <Button
                      key={variant.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      variant={selected ? "default" : "outline"}
                      disabled={!variant.isAvailable}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className="h-auto min-h-11 justify-between px-3 py-2 text-left"
                    >
                      <span className="flex items-center gap-2">
                        {selected && <CheckIcon data-icon="inline-start" />}
                        <span className="font-medium">{variant.name}</span>
                        {!variant.isAvailable && (
                          <Badge variant="destructive">Habis</Badge>
                        )}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(variant.price)}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>
          </>
        )}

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
          onClick={handleOrderClick}
          className="min-h-11"
        >
          <ShoppingBagIcon data-icon="inline-start" />
          <span>Pesan · {formatRupiah(activePrice)}</span>
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function ProductDetailDialog({
  product,
  storeName,
  storeIsOpen,
  canOrderByGeofence,
  onOpenChange,
}: {
  product: PublicProductItem | null;
  storeName: string;
  storeIsOpen: boolean;
  canOrderByGeofence: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={Boolean(product)} onOpenChange={onOpenChange}>
      {product && (
        <ProductDetailBody
          key={product.id}
          product={product}
          storeName={storeName}
          storeIsOpen={storeIsOpen}
          canOrderByGeofence={canOrderByGeofence}
          onOpenChange={onOpenChange}
        />
      )}
    </Dialog>
  );
}
