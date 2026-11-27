import { z } from "zod";
import { parseUsdc } from "@/lib/formatters/usdc";

export const createArisanStep1Schema = z.object({
  name: z.string().min(3, "Nama arisan minimal 3 karakter"),
  description: z.string().min(10, "Deskripsi minimal 10 karakter"),
  category: z.string().min(1, "Pilih kategori"),
  maxMembers: z.coerce
    .number()
    .min(3, "Minimal 3 anggota")
    .max(50, "Maksimal 50 anggota"),
});

export const createArisanStep2Schema = z.object({
  contributionAmountUsdc: z
    .string()
    .min(1, "Nominal iuran wajib diisi")
    .refine((value) => {
      try {
        return parseUsdc(value) > 0n;
      } catch {
        return false;
      }
    }, "Nominal USDC tidak valid (maks. 6 desimal)"),
  frequency: z.enum(["mingguan", "dua-mingguan", "bulanan"]),
  totalPeriods: z.coerce
    .number()
    .min(3, "Minimal 3 periode")
    .max(36, "Maksimal 36 periode"),
  startDate: z.string().min(1, "Tanggal mulai wajib diisi"),
});

export const createArisanStep3Schema = z.object({
  drawMethod: z.enum(["random", "fixed"]),
  eligibilityNotes: z.string().optional(),
  rules: z.string().optional(),
});

export const createArisanSchema = createArisanStep1Schema
  .merge(createArisanStep2Schema)
  .merge(createArisanStep3Schema);

export type CreateArisanFormValues = z.infer<typeof createArisanSchema>;
