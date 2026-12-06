"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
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
  buildWhatsAppAppUrl,
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  generateOrderCode,
  isMobileUserAgent,
  openWhatsAppOrder,
} from "@/lib/orders/whatsapp";
import {
  checkoutFormSchema,
  type CheckoutFormValues,
} from "@/lib/validators/orders";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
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
  storeWhatsapp,
  onOrderCompleted,
  onOpenChange,
}: {
  cart: BuyerCart;
  locationState: BuyerLocationState;
  canOrderByGeofence: boolean;
  storeIsOpen: boolean;
  storeWhatsapp?: string | null;
  onOrderCompleted: (completed: CompletedOrderState) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [expandedLineNotes, setExpandedLineNotes] = useState<
    Record<string, boolean>
  >({});
  const [showOrderNotes, setShowOrderNotes] = useState(false);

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
    const sellerWhatsapp = cart.storeWhatsapp ?? storeWhatsapp ?? null;
    const trimmedBuyerName = values.buyerName.trim();
    const trimmedDeliveryPoint = values.deliveryPoint.trim();
    const trimmedNotes = (values.notes ?? "").trim() || null;

    if (sellerWhatsapp) {
      const orderCode = generateOrderCode();
      const storeName = cart.storeName ?? "Warung";
      const whatsappMessage = buildWhatsAppOrderMessage({
        orderCode,
        storeName,
        buildingName: cart.buildingName ?? "",
        buyerName: trimmedBuyerName,
        deliveryPoint: trimmedDeliveryPoint,
        notes: trimmedNotes,
        deliveryFee: cart.deliveryFee,
        total,
        appUrl: window.location.origin,
        lines: cart.lines.map((line) => ({
          productName: line.productName,
          quantity: line.quantity,
          lineSubtotal: line.unitPrice * line.quantity,
          notes: line.notes.trim() || null,
        })),
      });
      const whatsappUrl = buildWhatsAppOrderUrl(
        sellerWhatsapp,
        whatsappMessage,
      );
      const whatsappAppUrl = buildWhatsAppAppUrl(
        sellerWhatsapp,
        whatsappMessage,
      );

      void fetch("/api/public/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          orderCode,
          buildingSlug: cart.buildingSlug,
          storeId: cart.storeId,
          buyerName: trimmedBuyerName,
          deliveryPoint: trimmedDeliveryPoint,
          notes: trimmedNotes,
          latitude: locationState.location.latitude,
          longitude: locationState.location.longitude,
          lines: cart.lines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            notes: line.notes || null,
          })),
        }),
      }).catch(() => {
        // Best-effort background save while Buyer proceeds straight to WhatsApp
      });

      saveBuyerCheckoutProfile({
        buyerName: trimmedBuyerName,
        buildingSlug: cart.buildingSlug,
        deliveryPoint: trimmedDeliveryPoint,
      });
      clearBuyerCart();

      onOrderCompleted({
        orderCode,
        storeName,
        total,
        whatsappUrl,
      });
      toast.success(`Pesanan ${orderCode} siap dikirim ke WhatsApp`);

      openWhatsAppOrder(whatsappUrl, { appUrl: whatsappAppUrl });
      return;
    }

    try {
      const response = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          buildingSlug: cart.buildingSlug,
          storeId: cart.storeId,
          buyerName: trimmedBuyerName,
          deliveryPoint: trimmedDeliveryPoint,
          notes: trimmedNotes,
          latitude: locationState.location.latitude,
          longitude: locationState.location.longitude,
          lines: cart.lines.map((line) => ({
            productId: line.productId,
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
        buyerName: trimmedBuyerName,
        buildingSlug: cart.buildingSlug,
        deliveryPoint: trimmedDeliveryPoint,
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

      openWhatsAppOrder(data.whatsappUrl);
    } catch {
      setServerError("Terjadi gangguan jaringan saat mengirim pesanan.");
    }
  }

  return (
    <DialogContent className="flex max-h-[88dvh] w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:w-full sm:max-w-lg">
      <DialogHeader className="min-w-0 shrink-0 gap-0.5 border-b px-3 py-2.5 pr-10 sm:px-4 sm:py-3">
        <DialogTitle className="truncate text-sm sm:text-base">
          Keranjang & Pesan via WhatsApp
        </DialogTitle>
        <DialogDescription className="truncate text-xs">
          {cart.storeName
            ? `Pesanan ke ${cart.storeName} (${cart.buildingName})`
            : "Periksa rincian menu sebelum mengirim pesanan ke WhatsApp."}
        </DialogDescription>
      </DialogHeader>

      {cart.lines.length === 0 ? (
        <Empty className="px-4 py-8">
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
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          <div
            data-testid="cart-dialog-scroll-area"
            className="flex min-w-0 flex-1 flex-col gap-2.5 overflow-x-hidden overflow-y-auto px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3"
          >
            <div className="flex min-w-0 flex-col gap-1.5">
              {cart.lines.map((line) => {
                const isLineNotesOpen =
                  Boolean(expandedLineNotes[line.key]) || line.notes.length > 0;
                return (
                  <div
                    key={line.key}
                    className="min-w-0 rounded-lg border px-2.5 py-2"
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {line.productName}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
                          <span>
                            {formatRupiah(line.unitPrice)} × {line.quantity} ={" "}
                            <strong className="text-foreground">
                              {formatRupiah(line.unitPrice * line.quantity)}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLineNotes((prev) => ({
                                ...prev,
                                [line.key]: !prev[line.key],
                              }))
                            }
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            {line.notes ? "Ubah catatan" : "+ Catatan"}
                          </button>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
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
                        <span className="min-w-5 text-center text-xs font-semibold tabular-nums">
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

                    {isLineNotesOpen && (
                      <FieldGroup className="mt-1.5 min-w-0">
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
                            className="h-8 w-full min-w-0 text-xs"
                            onChange={(e) =>
                              updateCartLineNotes(line.key, e.target.value)
                            }
                            placeholder="Catatan untuk menu ini (opsional)"
                          />
                        </Field>
                      </FieldGroup>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border bg-muted/40 px-2.5 py-2 text-xs sm:px-3">
              <div className="flex flex-wrap items-center gap-x-2 text-muted-foreground tabular-nums">
                <span>Subtotal {formatRupiah(subtotal)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Ongkir{" "}
                  {cart.deliveryFee === 0
                    ? "Gratis"
                    : formatRupiah(cart.deliveryFee)}
                </span>
              </div>
              <div className="shrink-0 font-heading text-sm font-bold text-foreground tabular-nums">
                Total {formatRupiah(total)}
              </div>
            </div>

            {blockedReason && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Pemesanan Tidak Tersedia</AlertTitle>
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

            <FieldGroup className="min-w-0 gap-2 sm:gap-2.5">
              <div className="grid min-w-0 grid-cols-2 gap-2 [&>*]:min-w-0 sm:gap-2.5">
                <Field data-invalid={Boolean(errors.buyerName) || undefined}>
                  <FieldLabel
                    htmlFor="checkout-name"
                    className="text-xs sm:text-sm"
                  >
                    Nama Lengkap
                  </FieldLabel>
                  <Input
                    id="checkout-name"
                    placeholder="Andi Wijaya"
                    className="h-9 w-full min-w-0"
                    aria-invalid={Boolean(errors.buyerName)}
                    {...register("buyerName")}
                  />
                  <FieldError errors={[errors.buyerName]} />
                </Field>

                <Field>
                  <FieldLabel
                    htmlFor="checkout-building"
                    className="text-xs sm:text-sm"
                  >
                    Gedung
                  </FieldLabel>
                  <Input
                    id="checkout-building"
                    readOnly
                    value={cart.buildingName ?? ""}
                    aria-readonly="true"
                    className="h-9 w-full min-w-0 bg-muted/50 text-muted-foreground read-only:cursor-default"
                  />
                </Field>
              </div>

              <Field data-invalid={Boolean(errors.deliveryPoint) || undefined}>
                <FieldLabel
                  htmlFor="checkout-delivery-point"
                  className="text-xs sm:text-sm"
                >
                  Titik Antar
                </FieldLabel>
                <Input
                  id="checkout-delivery-point"
                  placeholder="Lantai 8, Ruang Meeting B"
                  className="h-9 w-full min-w-0"
                  aria-invalid={Boolean(errors.deliveryPoint)}
                  {...register("deliveryPoint")}
                />
                <FieldError errors={[errors.deliveryPoint]} />
              </Field>

              {showOrderNotes || Boolean(errors.notes) ? (
                <Field data-invalid={Boolean(errors.notes) || undefined}>
                  <FieldLabel
                    htmlFor="checkout-notes"
                    className="text-xs sm:text-sm"
                  >
                    Catatan Pesanan (Opsional)
                  </FieldLabel>
                  <Textarea
                    id="checkout-notes"
                    rows={2}
                    className="w-full min-w-0"
                    placeholder="Titip ke resepsionis bila belum diangkat."
                    aria-invalid={Boolean(errors.notes)}
                    {...register("notes")}
                  />
                  <FieldError errors={[errors.notes]} />
                </Field>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowOrderNotes(true)}
                  className="inline-flex w-fit items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <PlusIcon className="size-3.5" />
                  <span>Tambah catatan pesanan (opsional)</span>
                </button>
              )}
            </FieldGroup>
          </div>

          <DialogFooter className="mx-0 mb-0 min-w-0 shrink-0 flex-row items-center justify-between gap-2 rounded-b-xl border-t bg-card px-3 py-2.5 sm:justify-between sm:px-4 sm:py-3">
            <Button
              type="button"
              variant="outline"
              className="h-10 shrink-0 px-3 text-xs sm:px-4 sm:text-sm"
              onClick={() => onOpenChange(false)}
            >
              Tutup
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || blockedReason !== null}
              className="h-10 min-w-0 flex-1 bg-[#25D366] px-2.5 text-xs font-semibold text-white hover:bg-[#1EBE5D] active:bg-[#19A851] focus-visible:ring-[#25D366]/40 sm:px-4 sm:text-sm"
            >
              {isSubmitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <WhatsAppIcon data-icon="inline-start" className="size-4" />
              )}
              <span className="truncate">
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
  storeWhatsapp,
  onOpenChange,
}: {
  open: boolean;
  cart: BuyerCart;
  locationState: BuyerLocationState;
  canOrderByGeofence: boolean;
  storeIsOpen: boolean;
  storeWhatsapp?: string | null;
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
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] overflow-y-auto sm:w-full sm:max-w-md">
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

          <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Tutup
            </Button>
            <Button
              asChild
              className="min-h-10 min-w-0 flex-1 bg-[#25D366] font-semibold text-white hover:bg-[#1EBE5D] active:bg-[#19A851] focus-visible:ring-[#25D366]/40 sm:flex-initial"
            >
              <a
                href={completedOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (isMobileUserAgent()) {
                    e.preventDefault();
                    openWhatsAppOrder(completedOrder.whatsappUrl);
                  }
                }}
              >
                <WhatsAppIcon data-icon="inline-start" className="size-4" />
                <span className="truncate">Buka WhatsApp</span>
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
          storeWhatsapp={storeWhatsapp}
          onOrderCompleted={setCompletedOrder}
          onOpenChange={handleOpenChange}
        />
      ) : null}
    </Dialog>
  );
}
