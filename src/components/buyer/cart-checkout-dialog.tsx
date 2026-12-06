"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  MessageCircleIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import {
  getSavedBuyerCheckoutDefaults,
  saveBuyerCheckoutProfile,
} from "@/lib/buyer/buyer-profile";
import {
  clearBuyerCart,
  removeCartLine,
  updateCartLineNotes,
  updateCartLineQuantity,
  type BuyerCart,
} from "@/lib/buyer/cart";
import { formatRupiah } from "@/lib/format";
import type { BuyerLocationState } from "@/lib/geo/client-location";
import {
  checkoutFormSchema,
  type CheckoutFormValues,
} from "@/lib/validators/orders";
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
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

interface CompletedOrderState {
  orderCode: string;
  storeName: string;
  total: number;
  whatsappUrl: string;
}

function CartCheckoutBody({
  cart,
  locationState,
  canOrderByGeofence,
  storeIsOpen,
  onOrderCompleted,
  onOpenChange,
}: {
  cart: BuyerCart;
  locationState: BuyerLocationState;
  canOrderByGeofence: boolean;
  storeIsOpen: boolean;
  onOrderCompleted: (completed: CompletedOrderState) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);

  const savedDefaults = getSavedBuyerCheckoutDefaults(cart.buildingSlug);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      buyerName: savedDefaults.buyerName,
      deliveryPoint: savedDefaults.deliveryPoint,
      notes: "",
    },
  });

  const subtotal = cart.lines.reduce(
    (sum, line) => sum + line.unitPrice * line.quantity,
    0,
  );
  const total = subtotal + cart.deliveryFee;

  let blockedReason: string | null = null;
  if (cart.lines.length === 0) {
    blockedReason = "Keranjang masih kosong.";
  } else if (!storeIsOpen) {
    blockedReason = `${cart.storeName ?? "Warung"} sedang Tutup dan tidak menerima pesanan.`;
  } else if (!canOrderByGeofence || locationState.status !== "ready") {
    blockedReason =
      "Lokasi GPS Anda harus berada di dalam jangkauan lokasi untuk memesan.";
  }

  async function onSubmit(values: CheckoutFormValues) {
    if (
      blockedReason !== null ||
      locationState.status !== "ready" ||
      !cart.buildingSlug ||
      !cart.storeId
    ) {
      return;
    }

    setServerError(null);
    try {
      const response = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          buildingSlug: cart.buildingSlug,
          storeId: cart.storeId,
          buyerName: values.buyerName,
          deliveryPoint: values.deliveryPoint,
          notes: values.notes || null,
          latitude: locationState.location.latitude,
          longitude: locationState.location.longitude,
          lines: cart.lines.map((line) => ({
            productId: line.productId,
            variantId: line.variantId,
            quantity: line.quantity,
            notes: line.notes || null,
          })),
        }),
      });

      const data = (await response.json()) as {
        order?: {
          orderCode: string;
          storeName: string;
          total: number;
        };
        whatsappUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.order || !data.whatsappUrl) {
        setServerError(data.error ?? "Gagal mencatat pesanan");
        return;
      }

      saveBuyerCheckoutProfile({
        buyerName: values.buyerName,
        buildingSlug: cart.buildingSlug,
        deliveryPoint: values.deliveryPoint,
      });
      clearBuyerCart();

      const nextCompleted: CompletedOrderState = {
        orderCode: data.order.orderCode,
        storeName: data.order.storeName,
        total: data.order.total,
        whatsappUrl: data.whatsappUrl,
      };
      onOrderCompleted(nextCompleted);
      toast.success(`Pesanan ${data.order.orderCode} tercatat — membuka WhatsApp`);

      const opened = window.open(
        data.whatsappUrl,
        "_blank",
        "noopener,noreferrer",
      );
      if (!opened) {
        window.location.assign(data.whatsappUrl);
      }
    } catch {
      setServerError("Terjadi gangguan jaringan saat mengirim pesanan.");
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Keranjang & Pesan via WhatsApp</DialogTitle>
        <DialogDescription>
          {cart.storeName
            ? `Pesanan ke ${cart.storeName} (${cart.buildingName})`
            : "Periksa rincian menu sebelum mengirim pesanan ke WhatsApp."}
        </DialogDescription>
      </DialogHeader>

      {cart.lines.length === 0 ? (
        <Empty className="py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBagIcon />
            </EmptyMedia>
            <EmptyTitle>Keranjang Kosong</EmptyTitle>
            <EmptyDescription>
              Pilih menu dari warung untuk ditambahkan ke keranjang.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="flex flex-col gap-4 py-1">
            <div className="flex flex-col gap-2">
              {cart.lines.map((line) => (
                <div
                  key={line.key}
                  className="flex flex-col gap-2 rounded-lg border p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium text-foreground">
                        {line.productName}
                      </span>
                      {line.variantName && (
                        <span className="text-xs text-muted-foreground">
                          Varian: {line.variantName}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatRupiah(line.unitPrice)} × {line.quantity} ={" "}
                        <strong className="text-foreground">
                          {formatRupiah(line.unitPrice * line.quantity)}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        aria-label={`Kurangi ${line.productName}`}
                        onClick={() =>
                          updateCartLineQuantity(line.key, line.quantity - 1)
                        }
                      >
                        <MinusIcon />
                      </Button>
                      <span className="min-w-6 text-center text-xs font-semibold tabular-nums">
                        {line.quantity}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        aria-label={`Tambah ${line.productName}`}
                        onClick={() =>
                          updateCartLineQuantity(line.key, line.quantity + 1)
                        }
                      >
                        <PlusIcon />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-label={`Hapus ${line.productName}`}
                        onClick={() => removeCartLine(line.key)}
                      >
                        <Trash2Icon />
                      </Button>
                    </div>
                  </div>

                  <FieldGroup>
                    <Field>
                      <FieldLabel
                        htmlFor={`cart-line-notes-${line.key}`}
                        className="sr-only"
                      >
                        Catatan {line.productName}
                      </FieldLabel>
                      <Input
                        id={`cart-line-notes-${line.key}`}
                        value={line.notes}
                        maxLength={200}
                        onChange={(e) =>
                          updateCartLineNotes(line.key, e.target.value)
                        }
                        placeholder="Catatan untuk menu ini (opsional)"
                      />
                    </Field>
                  </FieldGroup>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ongkir</span>
                <span className="tabular-nums">
                  {cart.deliveryFee === 0
                    ? "Gratis"
                    : formatRupiah(cart.deliveryFee)}
                </span>
              </div>
              <Separator className="my-1" />
              <div className="flex justify-between font-heading text-base font-bold text-foreground">
                <span>Total</span>
                <span className="tabular-nums">{formatRupiah(total)}</span>
              </div>
            </div>

            {blockedReason && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Checkout Tidak Tersedia</AlertTitle>
                <AlertDescription>{blockedReason}</AlertDescription>
              </Alert>
            )}

            {serverError && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Gagal Mencatat Pesanan</AlertTitle>
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            )}

            <FieldGroup>
              <Field data-invalid={Boolean(errors.buyerName) || undefined}>
                <FieldLabel htmlFor="checkout-name">Nama Lengkap</FieldLabel>
                <Input
                  id="checkout-name"
                  placeholder="Andi Wijaya"
                  className="min-h-11"
                  aria-invalid={Boolean(errors.buyerName)}
                  {...register("buyerName")}
                />
                <FieldError errors={[errors.buyerName]} />
              </Field>

              <Field data-invalid={Boolean(errors.deliveryPoint) || undefined}>
                <FieldLabel htmlFor="checkout-delivery-point">
                  Titik Antar (Delivery Point)
                </FieldLabel>
                <Input
                  id="checkout-delivery-point"
                  placeholder="Lantai 8, Ruang Meeting B"
                  className="min-h-11"
                  aria-invalid={Boolean(errors.deliveryPoint)}
                  {...register("deliveryPoint")}
                />
                <FieldError errors={[errors.deliveryPoint]} />
              </Field>

              <Field data-invalid={Boolean(errors.notes) || undefined}>
                <FieldLabel htmlFor="checkout-notes">
                  Catatan Pesanan (Opsional)
                </FieldLabel>
                <Textarea
                  id="checkout-notes"
                  rows={2}
                  placeholder="Titip ke resepsionis bila belum diangkat."
                  aria-invalid={Boolean(errors.notes)}
                  {...register("notes")}
                />
                <FieldError errors={[errors.notes]} />
              </Field>
            </FieldGroup>
          </div>

          <DialogFooter className="mt-4 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Tutup
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || blockedReason !== null}
              className="min-h-11"
            >
              {isSubmitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <MessageCircleIcon data-icon="inline-start" />
              )}
              <span>
                {isSubmitting
                  ? "Memproses Pesanan..."
                  : `Pesan via WhatsApp · ${formatRupiah(total)}`}
              </span>
            </Button>
          </DialogFooter>
        </form>
      )}
    </DialogContent>
  );
}

export function CartCheckoutDialog({
  open,
  cart,
  locationState,
  canOrderByGeofence,
  storeIsOpen,
  onOpenChange,
}: {
  open: boolean;
  cart: BuyerCart;
  locationState: BuyerLocationState;
  canOrderByGeofence: boolean;
  storeIsOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [completedOrder, setCompletedOrder] =
    useState<CompletedOrderState | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setCompletedOrder(null);
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {open && completedOrder ? (
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 text-primary">
              <CheckCircle2Icon className="size-5 shrink-0" />
              <DialogTitle>Pesanan Tercatat</DialogTitle>
            </div>
            <DialogDescription>
              Referensi <strong>{completedOrder.orderCode}</strong> untuk{" "}
              {completedOrder.storeName} ({formatRupiah(completedOrder.total)}).
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 py-2 text-sm text-muted-foreground">
            <p>
              Jika WhatsApp belum terbuka otomatis, tekan tombol di bawah untuk
              mengirim detail pesanan Anda ke {completedOrder.storeName}.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Tutup
            </Button>
            <Button asChild className="min-h-11">
              <a
                href={completedOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircleIcon data-icon="inline-start" />
                <span>Buka WhatsApp</span>
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : open ? (
        <CartCheckoutBody
          key={`${cart.buildingSlug ?? "none"}:${cart.storeId ?? "empty"}`}
          cart={cart}
          locationState={locationState}
          canOrderByGeofence={canOrderByGeofence}
          storeIsOpen={storeIsOpen}
          onOrderCompleted={setCompletedOrder}
          onOpenChange={handleOpenChange}
        />
      ) : null}
    </Dialog>
  );
}
