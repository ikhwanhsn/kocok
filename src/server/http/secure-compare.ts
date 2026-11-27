import { timingSafeEqual } from "crypto";

/** Constant-time string compare for secrets (e.g. CRON_SECRET). */
export function secureCompare(a: string | null | undefined, b: string): boolean {
  if (a == null) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
