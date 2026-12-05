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

export const buildingSlugSchema = z
  .string()
  .trim()
  .transform(normalizeSlug)
  .refine(
    (val) => val.length >= 2 && val.length <= 80 && SLUG_REGEX.test(val),
    "Slug Building harus 2–80 karakter (huruf kecil, angka, dan tanda hubung)",
  );

const latitudeSchema = z.coerce
  .number({ message: "Latitude harus berupa angka" })
  .finite("Latitude tidak valid")
  .min(-90, "Latitude minimal -90")
  .max(90, "Latitude maksimal 90");

const longitudeSchema = z.coerce
  .number({ message: "Longitude harus berupa angka" })
  .finite("Longitude tidak valid")
  .min(-180, "Longitude minimal -180")
  .max(180, "Longitude maksimal 180");

const radiusMetersSchema = z.coerce
  .number({ message: "Radius harus berupa angka bulat" })
  .int("Radius harus berupa bilangan bulat")
  .min(10, "Radius minimal 10 meter")
  .max(10000, "Radius maksimal 10.000 meter");

export const createBuildingSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama Building minimal 2 karakter")
      .max(120, "Nama Building maksimal 120 karakter"),
    slug: z.string().trim().optional(),
    address: z
      .string()
      .trim()
      .min(5, "Alamat Building minimal 5 karakter")
      .max(300, "Alamat Building maksimal 300 karakter"),
    latitude: latitudeSchema,
    longitude: longitudeSchema,
    radiusMeters: radiusMetersSchema.default(DEFAULT_BUILDING_RADIUS_METERS),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const rawSlug = data.slug && data.slug.length > 0 ? data.slug : data.name;
    const normalized = normalizeSlug(rawSlug);
    if (
      normalized.length < 2 ||
      normalized.length > 80 ||
      !SLUG_REGEX.test(normalized)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Slug Building harus 2–80 karakter (huruf kecil, angka, dan tanda hubung)",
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
  name: z
    .string()
    .trim()
    .min(2, "Nama Building minimal 2 karakter")
    .max(120, "Nama Building maksimal 120 karakter")
    .optional(),
  slug: buildingSlugSchema.optional(),
  address: z
    .string()
    .trim()
    .min(5, "Alamat Building minimal 5 karakter")
    .max(300, "Alamat Building maksimal 300 karakter")
    .optional(),
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
  radiusMeters: radiusMetersSchema.optional(),
  isActive: z.boolean().optional(),
});

export const buildingFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama Building minimal 2 karakter")
    .max(120, "Nama Building maksimal 120 karakter"),
  slug: z
    .string()
    .trim()
    .transform(normalizeSlug)
    .refine(
      (val) => val.length >= 2 && val.length <= 80 && SLUG_REGEX.test(val),
      "Slug Building harus 2–80 karakter (huruf kecil, angka, dan tanda hubung)",
    ),
  address: z
    .string()
    .trim()
    .min(5, "Alamat Building minimal 5 karakter")
    .max(300, "Alamat Building maksimal 300 karakter"),
  latitude: z
    .string()
    .trim()
    .min(1, "Latitude wajib diisi")
    .refine((val) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= -90 && n <= 90;
    }, "Latitude harus di antara -90 hingga 90"),
  longitude: z
    .string()
    .trim()
    .min(1, "Longitude wajib diisi")
    .refine((val) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= -180 && n <= 180;
    }, "Longitude harus di antara -180 hingga 180"),
  radiusMeters: z
    .string()
    .trim()
    .min(1, "Radius wajib diisi")
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= 10 && n <= 10000;
    }, "Radius harus bilangan bulat 10–10.000 meter"),
  isActive: z.boolean(),
});

export type BuildingFormValues = z.input<typeof buildingFormSchema>;
