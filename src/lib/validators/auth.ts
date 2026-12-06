import { z } from "zod";
import { normalizeEmail, normalizePhone } from "@/lib/auth/normalize";

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Masukkan email atau nomor HP yang valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const optionalEmailSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? normalizeEmail(val) : undefined))
  .refine(
    (val) => val === undefined || z.string().email().safeParse(val).success,
    "Format email tidak valid",
  );

export const optionalPhoneSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? normalizePhone(val) : undefined))
  .refine(
    (val) => val === undefined || /^\d{9,15}$/.test(val),
    "Nomor HP harus 9–15 digit angka",
  );

export const sellerRegisterFormSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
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
    password: z.string().min(8, "Kata sandi minimal 8 karakter"),
  })
  .refine((data) => data.email !== "" || data.phone !== "", {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });

export type SellerRegisterFormValues = z.infer<typeof sellerRegisterFormSchema>;

export const sellerRegisterSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
    email: optionalEmailSchema,
    phone: optionalPhoneSchema,
    password: z.string().min(8, "Kata sandi minimal 8 karakter"),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Isi minimal salah satu: email atau nomor HP",
    path: ["email"],
  });
