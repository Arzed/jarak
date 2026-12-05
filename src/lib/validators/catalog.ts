import { z } from "zod";
import { isValidLogoUrl } from "@/lib/validators/stores";

export const CATEGORY_NONE_VALUE = "__none__";

const CATEGORY_NAME_ERROR = "Nama Product Category wajib diisi (1-80 karakter)";
const PRODUCT_NAME_ERROR = "Nama Product minimal 2 karakter";
const VARIANT_NAME_ERROR = "Nama Product Variant wajib diisi (1-80 karakter)";
const IMAGE_URL_ERROR =
  "URL foto harus diawali https://, http://, atau gambar upload";
const PRICE_ERROR =
  "Harga harus berupa bilangan bulat non-negatif (minimal Rp0)";
const SORT_ORDER_ERROR =
  "Urutan harus berupa bilangan bulat non-negatif (minimal 0)";

const nonNegativeIntSchema = z
  .number({ message: PRICE_ERROR })
  .int(PRICE_ERROR)
  .min(0, PRICE_ERROR);

const sortOrderSchema = z
  .number({ message: SORT_ORDER_ERROR })
  .int(SORT_ORDER_ERROR)
  .min(0, SORT_ORDER_ERROR);

const categoryNameSchema = z
  .string()
  .trim()
  .min(1, CATEGORY_NAME_ERROR)
  .max(80, "Nama Product Category maksimal 80 karakter");

const productNameSchema = z
  .string()
  .trim()
  .min(2, PRODUCT_NAME_ERROR)
  .max(120, "Nama Product maksimal 120 karakter");

const productDescriptionSchema = z
  .string()
  .trim()
  .max(1000, "Deskripsi Product maksimal 1000 karakter");

const variantNameSchema = z
  .string()
  .trim()
  .min(1, VARIANT_NAME_ERROR)
  .max(80, "Nama Product Variant maksimal 80 karakter");

const nullableDescriptionInputSchema = z
  .union([productDescriptionSchema, z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    return val.length > 0 ? val : null;
  });

const nullableImageUrlInputSchema = z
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
    IMAGE_URL_ERROR,
  );

const nullableCategoryIdInputSchema = z
  .union([
    z.string().uuid("ID Product Category tidak valid"),
    z.literal(""),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    return val;
  });

export const createCategorySchema = z.object({
  name: categoryNameSchema,
  sortOrder: sortOrderSchema.optional(),
});

export const updateCategorySchema = z
  .object({
    name: categoryNameSchema.optional(),
    sortOrder: sortOrderSchema.optional(),
  })
  .refine(
    (data) => data.name !== undefined || data.sortOrder !== undefined,
    "Sertakan minimal nama atau urutan Product Category",
  );

export const reorderCategoriesSchema = z.object({
  categoryIds: z
    .array(z.string().uuid("ID Product Category tidak valid"))
    .min(1, "Minimal sertakan satu Product Category")
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Daftar Product Category tidak boleh duplikat",
    ),
});

export const createProductSchema = z.object({
  name: productNameSchema,
  description: nullableDescriptionInputSchema,
  imageUrl: nullableImageUrlInputSchema,
  categoryId: nullableCategoryIdInputSchema,
  basePrice: nonNegativeIntSchema,
  isAvailable: z.boolean().optional(),
});

export const updateProductSchema = z
  .object({
    name: productNameSchema.optional(),
    description: nullableDescriptionInputSchema,
    imageUrl: nullableImageUrlInputSchema,
    categoryId: nullableCategoryIdInputSchema,
    basePrice: nonNegativeIntSchema.optional(),
    isAvailable: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.imageUrl !== undefined ||
      data.categoryId !== undefined ||
      data.basePrice !== undefined ||
      data.isAvailable !== undefined,
    "Sertakan minimal satu perubahan Product",
  );

export const createVariantSchema = z.object({
  name: variantNameSchema,
  price: nonNegativeIntSchema,
  isAvailable: z.boolean().optional(),
  sortOrder: sortOrderSchema.optional(),
});

export const updateVariantSchema = z
  .object({
    name: variantNameSchema.optional(),
    price: nonNegativeIntSchema.optional(),
    isAvailable: z.boolean().optional(),
    sortOrder: sortOrderSchema.optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.price !== undefined ||
      data.isAvailable !== undefined ||
      data.sortOrder !== undefined,
    "Sertakan minimal satu perubahan Product Variant",
  );

const nonNegativePriceStringSchema = z
  .string()
  .trim()
  .min(1, "Harga wajib diisi")
  .regex(/^\d+$/, PRICE_ERROR)
  .refine((val) => {
    const num = Number(val);
    return Number.isSafeInteger(num) && num >= 0;
  }, PRICE_ERROR);

export const categoryFormSchema = z.object({
  name: categoryNameSchema,
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const productFormSchema = z.object({
  name: productNameSchema,
  description: productDescriptionSchema,
  imageUrl: z.string().trim().refine(isValidLogoUrl, IMAGE_URL_ERROR),
  categoryId: z
    .string()
    .refine(
      (val) =>
        val === "" ||
        val === CATEGORY_NONE_VALUE ||
        z.string().uuid().safeParse(val).success,
      "Pilih Product Category yang valid",
    ),
  basePrice: nonNegativePriceStringSchema,
  isAvailable: z.boolean(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export const variantFormSchema = z.object({
  name: variantNameSchema,
  price: nonNegativePriceStringSchema,
  isAvailable: z.boolean(),
});

export type VariantFormValues = z.infer<typeof variantFormSchema>;
