import { z } from "zod";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";
import { USER_ROLES } from "@/lib/auth/roles";
import {
  optionalEmailSchema,
  optionalPhoneSchema,
} from "@/lib/validators/auth";

export const createUserSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter"),
    email: optionalEmailSchema,
    phone: optionalPhoneSchema,
    password: z.string().min(8, "Kata sandi minimal 8 karakter"),
    role: z.enum(USER_ROLES),
    isActive: z.boolean().default(true),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });

export const updateUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").optional(),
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
      "Kata sandi minimal 8 karakter",
    ),
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
});

export type CreateUserInput = z.input<typeof createUserSchema>;
export type UpdateUserInput = z.input<typeof updateUserSchema>;
