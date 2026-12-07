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
import { formatCurrency } from "@/lib/format";
import type {
  PublicBuildingItem,
  PublicProductItem,
  PublicStoreHeader,
} from "@/components/buyer/buyer-types";
import { ReplaceCartAlertDialog } from "@/components/buyer/replace-cart-alert-dialog";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

function ProductDetailBody({
  product,
  building,
  store,
  canOrderByGeofence,
  onOpenChange,
}: {
  product: PublicProductItem;
  building: PublicBuildingItem;
  store: PublicStoreHeader;
  canOrderByGeofence: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [conflictStoreName, setConflictStoreName] = useState<string | null>(
    null,
  );

  const lineTotal = product.basePrice * quantity;

  let blockedReason: string | null = null;
  if (!store.isOpen) {
    blockedReason = `${store.name} sedang Tutup dan tidak menerima pesanan.`;
  } else if (!canOrderByGeofence) {
    blockedReason =
      "Mode baca aktif. Anda harus berada dalam jangkauan lokasi untuk memesan.";
  } else if (!product.isAvailable) {
    blockedReason = "Menu ini sedang habis.";
  }

  const canOrder = blockedReason === null;

  const targetStore = {
    buildingSlug: building.slug,
    buildingName: building.name,
    storeId: store.id,
    storeName: store.name,
    storeWhatsapp: store.whatsappNumber,
    deliveryFee: store.deliveryFee,
  };

  const cartLineInput = {
    productId: product.id,
    productName: product.name,
    unitPrice: product.basePrice,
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

    toast.success(`${product.name} ditambahkan ke keranjang`);
    onOpenChange(false);
  }

  function handleConfirmReplace() {
    replaceCartAndAddLine(targetStore, cartLineInput);
    setConflictStoreName(null);
    toast.success(`Keranjang diganti & ${product.name} ditambahkan`);
    onOpenChange(false);
  }

  return (
    <>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>{product.name}</DialogTitle>
            <Badge variant={product.isAvailable ? "secondary" : "destructive"}>
              {product.isAvailable ? "Tersedia" : "Habis"}
            </Badge>
          </div>
          <DialogDescription>
            {product.description ?? `Menu dari ${store.name}`}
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
            <span className="text-sm text-muted-foreground">Harga Menu</span>
            <span className="font-heading text-lg font-bold tabular-nums text-foreground">
              {formatCurrency(product.basePrice)}
            </span>
          </div>

          <Separator />

          <FieldGroup>
            <Field orientation="horizontal">
              <span className="flex-1 text-sm font-medium text-foreground">
                Jumlah
              </span>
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
                <span className="min-w-8 text-center text-sm font-semibold tabular-nums">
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
                Catatan Menu (Opsional)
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
            <span>Tambah ke Keranjang · {formatCurrency(lineTotal)}</span>
          </Button>
        </DialogFooter>
      </DialogContent>

      <ReplaceCartAlertDialog
        open={Boolean(conflictStoreName)}
        conflictStoreName={conflictStoreName}
        targetStoreName={store.name}
        onOpenChange={(open) => {
          if (!open) setConflictStoreName(null);
        }}
        onConfirm={handleConfirmReplace}
      />
    </>
  );
}

export function ProductDetailDialog({
  product,
  building,
  store,
  canOrderByGeofence,
  onOpenChange,
}: {
  product: PublicProductItem | null;
  building: PublicBuildingItem;
  store: PublicStoreHeader;
  canOrderByGeofence: boolean;
  onOpenChange: (open: boolean) => void;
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
        />
      )}
    </Dialog>
  );
}
