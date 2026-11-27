/** USDC uses 6 decimal places. All money math uses integer base units (no floats). */

export const USDC_DECIMALS = 6;
export const USDC_FACTOR = 1_000_000n;

/**
 * Approximate IDR per 1 USDC for secondary UI hints only.
 * Not a live FX rate — always label as approximate.
 */
export const APPROX_IDR_PER_USDC = 16_000;

const USDC_DECIMAL_RE = /^(0|[1-9]\d*)(\.\d{1,6})?$/;

function toBaseUnits(value: bigint | string | number): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
      throw new Error("USDC base units must be a non-negative integer");
    }
    return BigInt(value);
  }
  const s = value.trim();
  if (!/^\d+$/.test(s)) {
    throw new Error("USDC base units must be an integer string");
  }
  return BigInt(s);
}

/**
 * Parse a human USDC decimal string (e.g. "25", "25.5", "0.000001")
 * into integer base units. Uses only string/bigint arithmetic — no floats.
 */
export function parseUsdc(decimal: string): bigint {
  const raw = decimal.trim();
  if (!raw || !USDC_DECIMAL_RE.test(raw)) {
    throw new Error("Invalid USDC amount");
  }

  const [wholePart, fracPart = ""] = raw.split(".");
  if (fracPart.length > USDC_DECIMALS) {
    throw new Error("USDC supports at most 6 decimal places");
  }

  const whole = BigInt(wholePart);
  const fracPadded = (fracPart + "0".repeat(USDC_DECIMALS)).slice(0, USDC_DECIMALS);
  const frac = fracPadded.length ? BigInt(fracPadded) : 0n;
  const base = whole * USDC_FACTOR + frac;
  if (base <= 0n) {
    throw new Error("USDC amount must be positive");
  }
  return base;
}

/**
 * Format USDC base units for display, e.g. 25000000n → "25 USDC".
 */
export function formatUsdc(baseUnits: bigint | string | number): string {
  let units: bigint;
  try {
    units = toBaseUnits(baseUnits);
  } catch {
    return "0 USDC";
  }

  const negative = units < 0n;
  const abs = negative ? -units : units;
  const whole = abs / USDC_FACTOR;
  const frac = abs % USDC_FACTOR;
  const fracStr = frac.toString().padStart(USDC_DECIMALS, "0").replace(/0+$/, "");
  const amount = fracStr ? `${whole.toString()}.${fracStr}` : whole.toString();
  return `${negative ? "-" : ""}${amount} USDC`;
}

/**
 * Secondary approximate IDR hint from USDC base units (constant rate).
 */
export function formatApproxIdr(baseUnits: bigint | string | number): string {
  let units: bigint;
  try {
    units = toBaseUnits(baseUnits);
  } catch {
    return "≈ Rp0";
  }
  const wholeUsdc = units / USDC_FACTOR;
  const idr = wholeUsdc * BigInt(APPROX_IDR_PER_USDC);
  const formatted = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(idr));
  return `≈ ${formatted}`;
}

export function usdcDisplay(baseUnits: bigint | string | number): {
  amount: string;
  display: string;
  approxIdr: string;
} {
  const amount =
    typeof baseUnits === "bigint" ? baseUnits.toString() : String(baseUnits);
  return {
    amount,
    display: formatUsdc(baseUnits),
    approxIdr: formatApproxIdr(baseUnits),
  };
}

/** Sum USDC base-unit amounts (string | number | bigint). */
export function sumUsdcBase(
  amounts: Array<bigint | string | number>
): bigint {
  return amounts.reduce<bigint>((sum, a) => {
    try {
      return sum + toBaseUnits(a);
    } catch {
      return sum;
    }
  }, 0n);
}

/** Multiply base units by a count (e.g. pool = contribution × members). */
export function mulUsdcBase(
  baseUnits: bigint | string | number,
  count: number
): bigint {
  return toBaseUnits(baseUnits) * BigInt(count);
}
