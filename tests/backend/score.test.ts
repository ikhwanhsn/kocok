import { describe, expect, it } from "vitest";

/**
 * Pure formula mirror of docs/DATABASE.md Skor Arisan v1.
 */
function scoreFrom(parts: {
  punctuality: number;
  consistency: number;
  completion: number;
  historyLength: number;
}) {
  return Math.round(
    0.35 * parts.punctuality +
      0.3 * parts.consistency +
      0.2 * parts.completion +
      0.15 * parts.historyLength
  );
}

describe("Skor Arisan formula", () => {
  it("is deterministic", () => {
    expect(
      scoreFrom({
        punctuality: 100,
        consistency: 100,
        completion: 100,
        historyLength: 100,
      })
    ).toBe(100);
  });

  it("weights punctuality highest", () => {
    const a = scoreFrom({
      punctuality: 100,
      consistency: 0,
      completion: 0,
      historyLength: 0,
    });
    const b = scoreFrom({
      punctuality: 0,
      consistency: 100,
      completion: 0,
      historyLength: 0,
    });
    expect(a).toBeGreaterThan(b);
  });
});
