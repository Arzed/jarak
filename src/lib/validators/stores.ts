import { z } from "zod";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";

const WHATSAPP_ERROR =
  "Nomor WhatsApp harus format Indonesia yang valid (misal 62812... atau 0812...)";
const LOGO_URL_ERROR = "URL foto harus diawali https://, http://, atau gambar upload";
const DELIVERY_FEE_ERROR =
  "Delivery Fee harus berupa bilangan bulat non-negatif (minimal Rp0)";
const STORE_NAME_ERROR = "Nama Store minimal 2 karakter";

export function normalizeWhatsapp(raw: string): string {
  return normalizePhone(raw);
}

export function isValidWhatsapp(raw: string): boolean {
  return /^62\d{8,13}$/.test(normalizeWhatsapp(raw));
}

export function isValidLogoUrl(raw: string): boolean {
  if (raw === "") return true;
  return (
    raw.startsWith("https://") ||
    raw.startsWith("http://") ||
    raw.startsWith("data:image/")
  );
}

export function isValidDeliveryFee(n: number): boolean {
  return Number.isInteger(n) && n >= 0;
}

function isValidOptionalEmail(val: string): boolean {
  return val === "" || z.string().email().safeParse(normalizeEmail(val)).success;
}

function isValidOptionalPhone(val: string): boolean {
  return val === "" || /^\d{9,15}$/.test(normalizePhone(val));
}

export const sellerRegisterFormSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
    email: z
      .string()
      .trim()
      .refine(isValidOptionalEmail, "Format email tidak valid"),
    phone: z
      .string()
      .trim()
      .refine(isValidOptionalPhone, "Nomor HP harus 9–15 digit angka"),
    password: z.string().min(8, "Password minimal 8 karakter"),
  })
  .refine((data) => data.email !== "" || data.phone !== "", {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });

export type SellerRegisterFormValues = z.infer<typeof sellerRegisterFormSchema>;

export const sellerRegisterSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
    email: z
      .string()
      .trim()
      .optional()
      .transform((val) =>
        val && val.length > 0 ? normalizeEmail(val) : undefined,
      )
      .refine(
        (val) => val === undefined || z.string().email().safeParse(val).success,
        "Format email tidak valid",
      ),
    phone: z
      .string()
      .trim()
      .optional()
      .transform((val) =>
        val && val.length > 0 ? normalizePhone(val) : undefined,
      )
      .refine(
        (val) => val === undefined || /^\d{9,15}$/.test(val),
        "Nomor HP harus 9–15 digit angka",
      ),
    password: z.string().min(8, "Password minimal 8 karakter"),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });

const storeNameSchema = z
  .string()
  .trim()
  .min(2, STORE_NAME_ERROR)
  .max(120, "Nama Store maksimal 120 karakter");

const storeDescriptionSchema = z
  .string()
  .trim()
  .max(500, "Deskripsi maksimal 500 karakter");

const whatsappSchema = z
  .string()
  .trim()
  .refine(isValidWhatsapp, WHATSAPP_ERROR)
  .transform(normalizeWhatsapp);

const logoUrlInputSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(
    (val) => val === undefined || val === null || isValidLogoUrl(val),
    LOGO_URL_ERROR,
  );

const deliveryFeeSchema = z.coerce
  .number({ message: DELIVERY_FEE_ERROR })
  .refine(isValidDeliveryFee, DELIVERY_FEE_ERROR);

export const createStoreSchema = z.object({
  buildingId: z.string().uuid("Pilih Building yang valid"),
  name: storeNameSchema,
  description: storeDescriptionSchema
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  whatsappNumber: whatsappSchema,
  logoUrl: logoUrlInputSchema,
  deliveryFee: deliveryFeeSchema.default(0),
});

export const updateSellerStoreSchema = z.object({
  name: storeNameSchema.optional(),
  description: z
    .union([storeDescriptionSchema, z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      return val.length > 0 ? val : null;
    }),
  whatsappNumber: whatsappSchema.optional(),
  logoUrl: logoUrlInputSchema,
  deliveryFee: deliveryFeeSchema.optional(),
  isOpen: z.boolean().optional(),
});

export const adminUpdateStoreSchema = z
  .object({
    isActive: z.boolean().optional(),
    buildingId: z.string().uuid("ID Building tidak valid").optional(),
  })
  .refine(
    (data) => data.isActive !== undefined || data.buildingId !== undefined,
    "Sertakan minimal isActive atau buildingId",
  );

export const storeEditFormSchema = z.object({
  name: storeNameSchema,
  description: storeDescriptionSchema,
  whatsappNumber: z
    .string()
    .trim()
    .refine(isValidWhatsapp, WHATSAPP_ERROR),
  logoUrl: z.string().trim().refine(isValidLogoUrl, LOGO_URL_ERROR),
  deliveryFee: z
    .string()
    .trim()
    .min(1, "Delivery Fee wajib diisi")
    .refine((val) => isValidDeliveryFee(Number(val)), DELIVERY_FEE_ERROR),
});

export const storeSetupFormSchema = storeEditFormSchema.extend({
  buildingId: z.string().uuid("Pilih Building tempat Store beroperasi"),
});

export type StoreEditFormValues = z.infer<typeof storeEditFormSchema>;
export type StoreSetupFormValues = z.infer<typeof storeSetupFormSchema>;

export const adminStoreModerationFormSchema = z.object({
  buildingId: z.string().uuid("Pilih Building yang valid"),
  isActive: z.boolean(),
});

export type AdminStoreModerationFormValues = z.infer<
  typeof adminStoreModerationFormSchema
>;
