export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRupiahCompact(amount: number): string {
  if (amount >= 1_000_000) {
    const juta = amount / 1_000_000;
    return `Rp${juta % 1 === 0 ? juta.toFixed(0) : juta.toFixed(1)}jt`;
  }
  if (amount >= 1_000) {
    return `Rp${Math.round(amount / 1_000)}rb`;
  }
  return formatRupiah(amount);
}
