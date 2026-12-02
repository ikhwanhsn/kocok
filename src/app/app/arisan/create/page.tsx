"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDot,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { arisanService } from "@/services";
import { formatApproxIdr, formatUsdc, parseUsdc } from "@/lib/formatters/usdc";
import { formatDateShort } from "@/lib/formatters/date";
import {
  createArisanStep1Schema,
  createArisanStep2Schema,
  createArisanStep3Schema,
  createArisanSchema,
  type CreateArisanFormValues,
} from "@/lib/validations/arisan";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { categoryLabel, frequencyLabel } from "@/lib/labels";

const getSteps = () =>
  [
    { id: 1, title: t("Basics", "Info dasar"), subtitle: t("Name & members", "Nama & anggota") },
    { id: 2, title: t("Contribution", "Iuran"), subtitle: t("Amount & schedule", "Nominal & jadwal") },
    { id: 3, title: t("Rules", "Aturan"), subtitle: t("Draw & eligibility", "Undian & syarat") },
    { id: 4, title: t("Confirm", "Konfirmasi"), subtitle: t("Review", "Tinjau data") },
  ] as const;

const CATEGORIES = ["Komunitas", "Kampus", "Keluarga", "Profesional"];

const defaultValues: CreateArisanFormValues = {
  name: "",
  description: "",
  category: "",
  maxMembers: 12,
  contributionAmountUsdc: "25",
  frequency: "bulanan",
  totalPeriods: 12,
  startDate: "",
  drawMethod: "random",
  eligibilityNotes: "",
  rules: "",
};

export default function CreateArisanPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<CreateArisanFormValues>({
    defaultValues,
    mode: "onTouched",
  });

  const values = useWatch({ control: form.control }) as CreateArisanFormValues;

  const stepSchemas = [
    createArisanStep1Schema,
    createArisanStep2Schema,
    createArisanStep3Schema,
  ] as const;

  function clearStepErrors() {
    form.clearErrors();
  }

  function applyZodErrors(issues: { path: PropertyKey[]; message: string }[]) {
    for (const issue of issues) {
      const key = issue.path[0];
      if (typeof key === "string") {
        form.setError(key as keyof CreateArisanFormValues, {
          message: issue.message,
        });
      }
    }
  }

  function validateCurrentStep(): boolean {
    if (step > 3) return true;
    const schema = stepSchemas[step - 1];
    const result = schema.safeParse(form.getValues());
    if (!result.success) {
      applyZodErrors(result.error.issues);
      return false;
    }
    clearStepErrors();
    return true;
  }

  function goNext() {
    if (!validateCurrentStep()) {
      toast.error(t("Please fill in the required fields.", "Lengkapi field yang wajib diisi."));
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  }

  function goBack() {
    clearStepErrors();
    setStep((s) => Math.max(1, s - 1));
  }

  async function onSubmit() {
    const parsed = createArisanSchema.safeParse(form.getValues());
    if (!parsed.success) {
      applyZodErrors(parsed.error.issues);
      toast.error(t("Some details are missing. Please review the form.", "Data belum lengkap. Periksa kembali formulir."));
      return;
    }

    setSubmitting(true);
    try {
      const data = parsed.data;
      const rules = data.rules
        ?.split("\n")
        .map((r) => r.trim())
        .filter(Boolean);

      const group = await arisanService.create({
        name: data.name,
        description: data.description,
        category: data.category,
        maxMembers: data.maxMembers,
        contributionAmountUsdc: data.contributionAmountUsdc,
        frequency: data.frequency,
        totalPeriods: data.totalPeriods,
        startDate: data.startDate,
        drawMethod: data.drawMethod,
        eligibilityNotes: data.eligibilityNotes,
        rules,
      });

      if (group.signature && group.explorerUrl) {
        toast.success(t("Group created & initialized on-chain", "Arisan dibuat & diinisialisasi on-chain"), {
          description: group.name,
          action: {
            label: "Explorer",
            onClick: () => window.open(group.explorerUrl, "_blank"),
          },
        });
      } else {
        toast.success(t("Group created!", "Arisan berhasil dibuat!"), {
          description: t(`${group.name} saved off-chain (program not configured).`, `${group.name} tersimpan off-chain (program belum dikonfigurasi).`),
        });
      }
      router.push(`/app/arisan/${group.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Couldn't create the group. Please try again.", "Gagal membuat arisan. Coba lagi.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell
      title={t("Create group", "Buat Arisan")}
      description={t("Set up a new arisan group in a few quick steps.", "Atur grup arisan baru dalam beberapa langkah singkat.")}
      actions={
        <Button variant="outline" asChild>
          <Link href="/app/arisan">
            <ArrowLeft />
            {t("Back", "Kembali")}
          </Link>
        </Button>
      }
    >
      <div className="mx-auto max-w-3xl space-y-8 animate-fade-in">
        <nav aria-label={t("Group setup progress", "Progres pembuatan arisan")}>
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {getSteps().map((s) => {
              const done = step > s.id;
              const active = step === s.id;
              return (
                <li
                  key={s.id}
                  className={cn(
                    "rounded-xl border px-3 py-3 transition",
                    active
                      ? "border-primary/40 bg-mint/60"
                      : done
                        ? "border-primary/20 bg-[#F8F8F4]"
                        : "border-border bg-surface"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold",
                        active || done
                          ? "bg-primary text-white"
                          : "bg-[#f0f2f0] text-muted"
                      )}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : s.id}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{s.title}</p>
                      <p className="truncate text-[10px] text-muted">{s.subtitle}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <StepProgressBar step={step} total={4} />
        </nav>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {step === 4 ? (
                <>
                  <Sparkles className="h-5 w-5 text-primary" />
                  {t("Review & confirm", "Tinjau & konfirmasi")}
                </>
              ) : (
                getSteps()[step - 1].title
              )}
            </CardTitle>
            <CardDescription>
              {step === 1 &&
                t("Give your group an identity so members can recognize it.", "Berikan identitas grup agar anggota mudah mengenali arisanmu.")}
              {step === 2 &&
                t("Set the contribution amount, frequency, and number of rounds.", "Tentukan nominal iuran, frekuensi, dan durasi periode arisan.")}
              {step === 3 &&
                t("Set the draw method and member eligibility notes.", "Atur metode pengundian dan catatan kelayakan anggota.")}
              {step === 4 &&
                t("Make sure everything is correct before the group goes live.", "Pastikan semua data sudah benar sebelum grup dipublikasikan.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {step === 1 && (
              <>
                <Field
                  label={t("Group name", "Nama arisan")}
                  error={form.formState.errors.name?.message}
                >
                  <Input
                    {...form.register("name")}
                    placeholder={t("e.g. Neighborhood Savings Circle", "Contoh: Arisan Ibu RT 05")}
                  />
                </Field>
                <Field
                  label={t("Description", "Deskripsi")}
                  error={form.formState.errors.description?.message}
                >
                  <Textarea
                    {...form.register("description")}
                    rows={4}
                    placeholder={t("Describe the group's purpose and community…", "Jelaskan tujuan dan komunitas arisan...")}
                  />
                </Field>
                <Field
                  label={t("Category", "Kategori")}
                  error={form.formState.errors.category?.message}
                >
                  <Select
                    value={values.category}
                    onValueChange={(v) =>
                      form.setValue("category", v, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("Choose a category", "Pilih kategori")} />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {categoryLabel(c)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  label={t("Max members", "Maksimal anggota")}
                  error={form.formState.errors.maxMembers?.message}
                >
                  <Input
                    type="number"
                    min={3}
                    max={50}
                    {...form.register("maxMembers")}
                  />
                </Field>
              </>
            )}

            {step === 2 && (
              <>
                <Field
                  label={t("Contribution amount (USDC)", "Nominal iuran (USDC)")}
                  error={form.formState.errors.contributionAmountUsdc?.message}
                >
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder="25"
                    {...form.register("contributionAmountUsdc")}
                  />
                </Field>
                <Field
                  label={t("Contribution frequency", "Frekuensi iuran")}
                  error={form.formState.errors.frequency?.message}
                >
                  <Select
                    value={values.frequency}
                    onValueChange={(v) =>
                      form.setValue("frequency", v as CreateArisanFormValues["frequency"], {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mingguan">{frequencyLabel("mingguan")}</SelectItem>
                      <SelectItem value="dua-mingguan">{frequencyLabel("dua-mingguan")}</SelectItem>
                      <SelectItem value="bulanan">{frequencyLabel("bulanan")}</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  label={t("Total rounds", "Total periode")}
                  error={form.formState.errors.totalPeriods?.message}
                  hint={t("Usually equal to the number of active members.", "Biasanya sama dengan jumlah anggota aktif.")}
                >
                  <Input
                    type="number"
                    min={3}
                    max={36}
                    {...form.register("totalPeriods")}
                  />
                </Field>
                <Field
                  label={t("Start date", "Tanggal mulai")}
                  error={form.formState.errors.startDate?.message}
                >
                  <Input type="date" {...form.register("startDate")} />
                </Field>
              </>
            )}

            {step === 3 && (
              <>
                <Field
                  label={t("Draw method", "Metode pengundian")}
                  error={form.formState.errors.drawMethod?.message}
                >
                  <Select
                    value={values.drawMethod}
                    onValueChange={(v) =>
                      form.setValue("drawMethod", v as CreateArisanFormValues["drawMethod"], {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="random">{t("Random (fair)", "Acak (fair random)")}</SelectItem>
                      <SelectItem value="fixed">{t("Sequential (fixed order)", "Berurutan (urutan tetap)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  label={t("Draw eligibility notes", "Catatan kelayakan undian")}
                  hint={t("Optional — e.g. contributions must be on time.", "Opsional — misalnya syarat iuran tepat waktu.")}
                  error={form.formState.errors.eligibilityNotes?.message}
                >
                  <Textarea
                    {...form.register("eligibilityNotes")}
                    rows={3}
                    placeholder={t("Members must be paid up for the current round to be eligible.", "Anggota wajib lunas periode berjalan untuk ikut undian.")}
                  />
                </Field>
                <Field
                  label={t("Group rules", "Aturan grup")}
                  hint={t("One rule per line. Optional.", "Satu aturan per baris. Opsional.")}
                  error={form.formState.errors.rules?.message}
                >
                  <Textarea
                    {...form.register("rules")}
                    rows={5}
                    placeholder={
                      t(
                        "Contributions are paid before the due date.\nDraws are run transparently.",
                        "Iuran dibayar sebelum jatuh tempo.\nPengundian dilakukan secara transparan."
                      )
                    }
                  />
                </Field>
              </>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <ReviewSection title={t("Basics", "Info dasar")}>
                  <ReviewRow label={t("Name", "Nama")} value={values.name} />
                  <ReviewRow label={t("Category", "Kategori")} value={categoryLabel(values.category)} />
                  <ReviewRow label={t("Max members", "Anggota maks.")} value={String(values.maxMembers)} />
                  <ReviewRow label={t("Description", "Deskripsi")} value={values.description} />
                </ReviewSection>
                <ReviewSection title={t("Contribution & schedule", "Iuran & jadwal")}>
                  <ReviewRow
                    label={t("Amount", "Nominal")}
                    value={(() => { try { const b = parseUsdc(String(values.contributionAmountUsdc || "0")); return `${formatUsdc(b)} (${formatApproxIdr(b)})`; } catch { return "—"; } })()}
                  />
                  <ReviewRow
                    label={t("Frequency", "Frekuensi")}
                    value={frequencyLabel(values.frequency)}
                  />
                  <ReviewRow
                    label={t("Rounds", "Periode")}
                    value={t(`${values.totalPeriods} rounds`, `${values.totalPeriods} kali`)}
                  />
                  <ReviewRow
                    label={t("Start", "Mulai")}
                    value={
                      values.startDate
                        ? formatDateShort(values.startDate)
                        : "—"
                    }
                  />
                </ReviewSection>
                <ReviewSection title={t("Draw & rules", "Undian & aturan")}>
                  <ReviewRow
                    label={t("Method", "Metode")}
                    value={
                      values.drawMethod === "random" ? t("Random", "Acak") : t("Sequential", "Berurutan")
                    }
                  />
                  <ReviewRow
                    label={t("Eligibility", "Kelayakan")}
                    value={values.eligibilityNotes || "—"}
                  />
                  <ReviewRow
                    label={t("Rules", "Aturan")}
                    value={
                      values.rules?.trim()
                        ? values.rules.split("\n").filter(Boolean).join(" · ")
                        : t("System default rules", "Aturan default sistem")
                    }
                  />
                </ReviewSection>
                <p className="rounded-xl border border-border bg-mint/40 px-4 py-3 text-sm text-muted">
                  {t(
                    "By creating this arisan, you agree to record contributions and draws transparently on KOCOK.",
                    "Dengan membuat arisan, kamu setuju mencatat kontribusi dan pengundian secara transparan di KOCOK."
                  )}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={goBack}
            disabled={step === 1 || submitting}
          >
            <ArrowLeft />
            {t("Previous", "Sebelumnya")}
          </Button>
          {step < 4 ? (
            <Button type="button" onClick={goNext}>
              {t("Next", "Lanjut")}
              <ArrowRight />
            </Button>
          ) : (
            <Button type="button" onClick={onSubmit} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  {t("Creating…", "Membuat...")}
                </>
              ) : (
                <>
                  <CircleDot />
                  {t("Confirm & create group", "Konfirmasi & buat arisan")}
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </PageShell>
  );
}

function StepProgressBar({ step, total }: { step: number; total: number }) {
  const pct = ((step - 1) / (total - 1)) * 100;
  return (
    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#f0f2f0]">
      <div
        className="h-full rounded-full bg-primary transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

function ReviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-[#F8F8F4] p-4">
      <p className="mb-3 text-sm font-semibold text-primary">{title}</p>
      <dl className="space-y-2">{children}</dl>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm font-medium sm:text-right">{value}</dd>
    </div>
  );
}