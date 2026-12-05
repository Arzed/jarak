import { z } from "zod";
import { isValidWhatsapp, normalizeWhatsapp } from "@/lib/validators/stores";

const BUYER_NAME_ERROR = "Nama lengkap minimal 2 karakter";
const WHATSAPP_ERROR =
  "Nomor WhatsApp harus format Indonesia yang valid (misal 0812... atau 62812...)";
const DELIVERY_POINT_ERROR = "Delivery Point wajib diisi (minimal 2 karakter)";

const optionalNotesSchema = z
  .union([
    z.string().trim().max(500, "Catatan maksimal 500 karakter"),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined || val === null) return null;
    return val.length > 0 ? val : null;
  });

const optionalLineNotesSchema = z
  .union([
    z.string().trim().max(200, "Catatan Product maksimal 200 karakter"),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined || val === null) return null;
    return val.length > 0 ? val : null;
  });

export const createOrderLineSchema = z.object({
  productId: z.string().uuid("ID Product tidak valid"),
  variantId: z
    .union([z.string().uuid("ID Product Variant tidak valid"), z.null()])
    .optional()
    .transform((val) => val ?? null),
  quantity: z
    .number({ message: "Jumlah harus berupa angka" })
    .int("Jumlah harus bilangan bulat")
    .min(1, "Jumlah minimal 1")
    .max(99, "Jumlah maksimal 99 per baris"),
  notes: optionalLineNotesSchema,
});

export const createOrderSchema = z.object({
  buildingSlug: z.string().trim().min(1, "Building tidak valid"),
  storeId: z.string().uuid("ID Store tidak valid"),
  buyerName: z
    .string()
    .trim()
    .min(2, BUYER_NAME_ERROR)
    .max(100, "Nama lengkap maksimal 100 karakter"),
  buyerWhatsapp: z
    .string()
    .trim()
    .refine(isValidWhatsapp, WHATSAPP_ERROR)
    .transform(normalizeWhatsapp),
  deliveryPoint: z
    .string()
    .trim()
    .min(2, DELIVERY_POINT_ERROR)
    .max(200, "Delivery Point maksimal 200 karakter"),
  notes: optionalNotesSchema,
  latitude: z
    .number({ message: "Koordinat GPS tidak valid" })
    .finite("Koordinat GPS tidak valid")
    .min(-90, "Latitude tidak valid")
    .max(90, "Latitude tidak valid"),
  longitude: z
    .number({ message: "Koordinat GPS tidak valid" })
    .finite("Koordinat GPS tidak valid")
    .min(-180, "Longitude tidak valid")
    .max(180, "Longitude tidak valid"),
  lines: z
    .array(createOrderLineSchema)
    .min(1, "Minimal pilih satu Product untuk membuat Order")
    .max(50, "Maksimal 50 baris Product per Order"),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const checkoutFormSchema = z.object({
  buyerName: z
    .string()
    .trim()
    .min(2, BUYER_NAME_ERROR)
    .max(100, "Nama lengkap maksimal 100 karakter"),
  buyerWhatsapp: z.string().trim().refine(isValidWhatsapp, WHATSAPP_ERROR),
  deliveryPoint: z
    .string()
    .trim()
    .min(2, DELIVERY_POINT_ERROR)
    .max(200, "Delivery Point maksimal 200 karakter"),
  notes: z.string().trim().max(500, "Catatan maksimal 500 karakter"),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

export const sellerOrderStatusFilterSchema = z.enum([
  "ALL",
  "PENDING",
  "PREPARING",
  "READY",
  "DELIVERING",
  "COMPLETED",
  "CANCELLED",
]);

export const sellerUpdateOrderSchema = z
  .object({
    status: z
      .enum(["PREPARING", "READY", "DELIVERING", "COMPLETED", "CANCELLED"])
      .optional(),
    paymentStatus: z.enum(["UNPAID", "PAID"]).optional(),
  })
  .refine(
    (data) => data.status !== undefined || data.paymentStatus !== undefined,
    "Sertakan minimal status atau status pembayaran Order",
  );
