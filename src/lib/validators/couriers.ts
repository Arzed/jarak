import { z } from "zod";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import {
  optionalEmailSchema,
  optionalPhoneSchema,
} from "@/lib/validators/auth";

export const createCourierSchema = z
  .object({
    name: z.string().trim().min(2, "Nama Courier minimal 2 karakter").max(120),
    email: optionalEmailSchema,
    phone: optionalPhoneSchema,
    password: z.string().min(8, "Password minimal 8 karakter"),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });

export const updateCourierSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama Courier minimal 2 karakter")
      .max(120)
      .optional(),
    email: z
      .union([z.string(), z.null()])
      .optional()
      .transform((val) => {
        if (val === undefined) return undefined;
        if (val === null) return null;
        const trimmed = val.trim();
        return trimmed.length > 0 ? normalizeEmail(trimmed) : null;
      })
      .refine(
        (val) =>
          val === undefined ||
          val === null ||
          z.string().email().safeParse(val).success,
        "Format email tidak valid",
      ),
    phone: z
      .union([z.string(), z.null()])
      .optional()
      .transform((val) => {
        if (val === undefined) return undefined;
        if (val === null) return null;
        const trimmed = val.trim();
        return trimmed.length > 0 ? normalizePhone(trimmed) : null;
      })
      .refine(
        (val) => val === undefined || val === null || /^\d{9,15}$/.test(val),
        "Nomor HP harus 9–15 digit angka",
      ),
    password: z
      .string()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined))
      .refine(
        (val) => val === undefined || val.length >= 8,
        "Password minimal 8 karakter",
      ),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.email !== undefined ||
      data.phone !== undefined ||
      data.password !== undefined ||
      data.isActive !== undefined,
    "Sertakan minimal satu perubahan data Courier",
  );

const baseCourierFormSchema = z.object({
  name: z.string().trim().min(2, "Nama Courier minimal 2 karakter").max(120),
  email: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || optionalEmailSchema.safeParse(val).success,
      "Format email tidak valid",
    ),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || optionalPhoneSchema.safeParse(val).success,
      "Nomor HP harus 9–15 digit angka",
    ),
});

export const courierCreateFormSchema = baseCourierFormSchema
  .extend({
    password: z.string().min(8, "Password minimal 8 karakter"),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });

export type CourierCreateFormValues = z.infer<typeof courierCreateFormSchema>;

export const courierEditFormSchema = baseCourierFormSchema
  .extend({
    password: z
      .string()
      .refine(
        (val) => val === "" || val.length >= 8,
        "Password baru minimal 8 karakter",
      ),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });

export type CourierEditFormValues = z.infer<typeof courierEditFormSchema>;

export const courierCompleteOrderSchema = z.object({
  markPaid: z.boolean().optional().default(false),
});
