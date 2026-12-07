import { z } from "zod";
import { normalizePhone } from "@/lib/auth/normalize";
import { parseCurrencyInput } from "@/lib/format";

const WHATSAPP_ERROR =
  "Nomor WhatsApp harus format Indonesia yang valid (misal 62812... atau 0812...)";
const LOGO_URL_ERROR =
  "URL foto harus diawali https://, http://, atau gambar upload";
const DELIVERY_FEE_ERROR =
  "Ongkir harus berupa bilangan bulat non-negatif (minimal Rp0)";
const STORE_NAME_ERROR = "Nama warung minimal 2 karakter";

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

const storeNameSchema = z
  .string()
  .trim()
  .min(2, STORE_NAME_ERROR)
  .max(120, "Nama warung maksimal 120 karakter");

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

const buildingIdsSchema = z
  .array(z.string().uuid("Pilih gedung yang valid"))
  .min(1, "Pilih minimal satu gedung")
  .transform((ids) => Array.from(new Set(ids)));

export const createStoreSchema = z.object({
  buildingIds: buildingIdsSchema,
  latitude: z
    .number({ message: "Koordinat GPS lokasi warung wajib diisi" })
    .finite("Koordinat GPS tidak valid")
    .min(-90, "Garis lintang tidak valid")
    .max(90, "Garis lintang tidak valid"),
  longitude: z
    .number({ message: "Koordinat GPS lokasi warung wajib diisi" })
    .finite("Koordinat GPS tidak valid")
    .min(-180, "Garis bujur tidak valid")
    .max(180, "Garis bujur tidak valid"),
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
    buildingIds: buildingIdsSchema.optional(),
  })
  .refine(
    (data) => data.isActive !== undefined || data.buildingIds !== undefined,
    "Sertakan minimal isActive atau buildingIds",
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
    .min(1, "Ongkir wajib diisi")
    .refine(
      (val) => isValidDeliveryFee(parseCurrencyInput(val)),
      DELIVERY_FEE_ERROR,
    ),
});

export const storeSetupFormSchema = storeEditFormSchema.extend({
  buildingIds: z
    .array(z.string().uuid("Pilih gedung yang valid"))
    .min(1, "Pilih minimal satu gedung terdekat"),
});

export type StoreEditFormValues = z.infer<typeof storeEditFormSchema>;
export type StoreSetupFormValues = z.infer<typeof storeSetupFormSchema>;

export const adminStoreModerationFormSchema = z.object({
  buildingIds: z
    .array(z.string().uuid("Pilih gedung yang valid"))
    .min(1, "Pilih minimal satu gedung"),
  isActive: z.boolean(),
});

export type AdminStoreModerationFormValues = z.infer<
  typeof adminStoreModerationFormSchema
>;
