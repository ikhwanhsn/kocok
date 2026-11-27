import { describe, expect, it } from "vitest";
import {
  formatApproxIdr,
  formatUsdc,
  parseUsdc,
} from "../../src/lib/formatters/usdc";

describe("parseUsdc", () => {
  it("parses whole USDC to base units", () => {
    expect(parseUsdc("25")).toBe(25_000_000n);
  });

  it("parses fractional USDC exactly (no floats)", () => {
    expect(parseUsdc("25.5")).toBe(25_500_000n);
    expect(parseUsdc("0.000001")).toBe(1n);
    expect(parseUsdc("1.234567")).toBe(1_234_567n);
  });

  it("rejects more than 6 decimals", () => {
    expect(() => parseUsdc("1.2345678")).toThrow();
  });

  it("rejects non-positive amounts", () => {
    expect(() => parseUsdc("0")).toThrow();
    expect(() => parseUsdc("0.0")).toThrow();
  });

  it("rejects invalid strings", () => {
    expect(() => parseUsdc("")).toThrow();
    expect(() => parseUsdc("abc")).toThrow();
    expect(() => parseUsdc("01.2")).toThrow();
  });
});

describe("formatUsdc", () => {
  it("formats base units", () => {
    expect(formatUsdc(25_000_000n)).toBe("25 USDC");
    expect(formatUsdc("25500000")).toBe("25.5 USDC");
    expect(formatUsdc(1n)).toBe("0.000001 USDC");
  });
});

describe("formatApproxIdr", () => {
  it("labels approximate IDR from constant rate", () => {
    expect(formatApproxIdr(25_000_000n)).toMatch(/^≈ Rp/);
  });
});
