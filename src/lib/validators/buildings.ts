import { z } from "zod";

export const DEFAULT_BUILDING_RADIUS_METERS = 200;

export function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_ERROR =
  "Tautan gedung harus 2–80 karakter (huruf kecil, angka, dan tanda hubung)";
const LATITUDE_ERROR = "Garis lintang harus di antara -90 hingga 90";
const LONGITUDE_ERROR = "Garis bujur harus di antara -180 hingga 180";
const RADIUS_ERROR = "Radius harus bilangan bulat positif (minimal 1 meter)";

function isValidNormalizedSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 80 && SLUG_REGEX.test(slug);
}

function isValidLatitude(n: number): boolean {
  return Number.isFinite(n) && n >= -90 && n <= 90;
}

function isValidLongitude(n: number): boolean {
  return Number.isFinite(n) && n >= -180 && n <= 180;
}

function isValidPositiveRadius(n: number): boolean {
  return Number.isInteger(n) && n >= 1;
}

const nameSchema = z
  .string()
  .trim()
  .min(2, "Nama gedung minimal 2 karakter")
  .max(120, "Nama gedung maksimal 120 karakter");

const addressSchema = z
  .string()
  .trim()
  .min(5, "Alamat gedung minimal 5 karakter")
  .max(300, "Alamat gedung maksimal 300 karakter");

export const buildingSlugSchema = z
  .string()
  .trim()
  .transform(normalizeSlug)
  .refine(isValidNormalizedSlug, SLUG_ERROR);

const latitudeSchema = z.coerce
  .number({ message: "Garis lintang harus berupa angka" })
  .refine(isValidLatitude, LATITUDE_ERROR);

const longitudeSchema = z.coerce
  .number({ message: "Garis bujur harus berupa angka" })
  .refine(isValidLongitude, LONGITUDE_ERROR);

const radiusMetersSchema = z.coerce
  .number({ message: "Radius harus berupa bilangan bulat positif" })
  .refine(isValidPositiveRadius, RADIUS_ERROR);

export const createBuildingSchema = z
  .object({
    name: nameSchema,
    slug: z.string().trim().optional(),
    address: addressSchema,
    latitude: latitudeSchema,
    longitude: longitudeSchema,
    radiusMeters: radiusMetersSchema.default(DEFAULT_BUILDING_RADIUS_METERS),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const rawSlug = data.slug && data.slug.length > 0 ? data.slug : data.name;
    if (!isValidNormalizedSlug(normalizeSlug(rawSlug))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: SLUG_ERROR,
        path: ["slug"],
      });
    }
  })
  .transform((data) => ({
    ...data,
    slug: normalizeSlug(
      data.slug && data.slug.length > 0 ? data.slug : data.name,
    ),
  }));

export const updateBuildingSchema = z.object({
  name: nameSchema.optional(),
  slug: buildingSlugSchema.optional(),
  address: addressSchema.optional(),
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
  radiusMeters: radiusMetersSchema.optional(),
  isActive: z.boolean().optional(),
});

export const buildingFormSchema = z.object({
  name: nameSchema,
  slug: buildingSlugSchema,
  address: addressSchema,
  latitude: z
    .string()
    .trim()
    .min(1, "Garis lintang wajib diisi")
    .refine((val) => isValidLatitude(Number(val)), LATITUDE_ERROR),
  longitude: z
    .string()
    .trim()
    .min(1, "Garis bujur wajib diisi")
    .refine((val) => isValidLongitude(Number(val)), LONGITUDE_ERROR),
  radiusMeters: z
    .string()
    .trim()
    .min(1, "Radius wajib diisi")
    .refine((val) => isValidPositiveRadius(Number(val)), RADIUS_ERROR),
  isActive: z.boolean(),
});

export type BuildingFormValues = z.input<typeof buildingFormSchema>;
