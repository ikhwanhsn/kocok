import { z } from "zod";
import { msg } from "@/i18n";
import { parseUsdc } from "@/lib/formatters/usdc";

export const createArisanStep1Schema = z.object({
  name: z.string().min(3, msg("Group name must be at least 3 characters", "Nama arisan minimal 3 karakter")),
  description: z.string().min(10, msg("Description must be at least 10 characters", "Deskripsi minimal 10 karakter")),
  category: z.string().min(1, msg("Choose a category", "Pilih kategori")),
  maxMembers: z.coerce
    .number()
    .min(3, msg("At least 3 members", "Minimal 3 anggota"))
    .max(50, msg("At most 50 members", "Maksimal 50 anggota")),
});

export const createArisanStep2Schema = z.object({
  contributionAmountUsdc: z
    .string()
    .min(1, msg("Contribution amount is required", "Nominal iuran wajib diisi"))
    .refine((value) => {
      try {
        return parseUsdc(value) > 0n;
      } catch {
        return false;
      }
    }, msg("Invalid USDC amount (max. 6 decimals)", "Nominal USDC tidak valid (maks. 6 desimal)")),
  frequency: z.enum(["mingguan", "dua-mingguan", "bulanan"]),
  totalPeriods: z.coerce
    .number()
    .min(3, msg("At least 3 rounds", "Minimal 3 periode"))
    .max(36, msg("At most 36 rounds", "Maksimal 36 periode")),
  startDate: z.string().min(1, msg("Start date is required", "Tanggal mulai wajib diisi")),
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
