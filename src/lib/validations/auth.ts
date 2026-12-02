import { z } from "zod";
import { msg } from "@/i18n";

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, msg("Email is required", "Email wajib diisi"))
    .email(msg("Enter a valid email address", "Format email tidak valid")),
  password: z
    .string()
    .min(1, msg("Password is required", "Kata sandi wajib diisi"))
    .min(6, msg("Password must be at least 6 characters", "Kata sandi minimal 6 karakter")),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, msg("Name must be at least 2 characters", "Nama minimal 2 karakter")),
    email: z
      .string()
      .min(1, msg("Email is required", "Email wajib diisi"))
      .email(msg("Enter a valid email address", "Format email tidak valid")),
    phone: z.string().optional(),
    password: z
      .string()
      .min(6, msg("Password must be at least 6 characters", "Kata sandi minimal 6 karakter"))
      .regex(/[A-Za-z]/, msg("Must contain a letter", "Harus mengandung huruf"))
      .regex(/[0-9]/, msg("Must contain a number", "Harus mengandung angka")),
    confirmPassword: z.string().min(1, msg("Please confirm your password", "Konfirmasi kata sandi wajib diisi")),
  })
  .refine((data) => data.password === data.confirmPassword, {
    ...msg("Passwords do not match", "Kata sandi tidak cocok"),
    path: ["confirmPassword"],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
