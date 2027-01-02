import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  factorialDigits,
  factorialInfo,
  lastNonZeroDigitOfFactorial,
  lastNonZeroDigitsOfFactorial,
} from "../../src/numeric/factorial.ts";

describe("factorialInfo", () => {
  test("small factorials", () => {
    const info = factorialInfo(100n);
    expect(info.trailingZeros).toBe(24n);
    expect(info.lastNonZeroDigit).toBe(4);
    expect(factorialInfo(5n).lastDigit).toBe(0);
    expect(factorialInfo(4n).lastDigit).toBe(4);
  });
  test("(10^100)! last digits without computing it", () => {
    const info = factorialInfo(10n ** 100n);
    expect(info.lastDigit).toBe(0);
    expect(info.lastNonZeroDigit).toBe(6);
    expect(info.trailingZeros.toString()).toBe(
      "2499999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999982",
    );
  });
  test("property: trailing zeros and last non-zero digit match exact n!", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 200 }), (n) => {
        let fact = 1n;
        for (let k = 2n; k <= BigInt(n); k++) fact *= k;
        const s = fact.toString();
        const zeros = BigInt(s.length - s.replace(/0+$/, "").length);
        const info = factorialInfo(BigInt(n));
        return (
          info.trailingZeros === zeros &&
          info.lastNonZeroDigit === Number(s.replace(/0+$/, "").at(-1))
        );
      }),
      { numRuns: 100 },
    );
  });
});

describe("last non-zero digits", () => {
  test("digit matches brute force", () => {
    let fact = 1n;
    for (let n = 0; n <= 200; n++) {
      if (n > 0) fact *= BigInt(n);
      const brute = Number(fact.toString().replace(/0+$/, "").at(-1));
      expect(lastNonZeroDigitOfFactorial(BigInt(n)), `n=${n}`).toBe(brute);
    }
  });
  test("digits (plural) match brute force", () => {
    let fact = 1n;
    for (let n = 0; n <= 200; n++) {
      if (n > 0) fact *= BigInt(n);
      const brute = fact.toString().replace(/0+$/, "").slice(-6).padStart(6, "0");
      expect(lastNonZeroDigitsOfFactorial(BigInt(n), 6), `n=${n}`).toBe(brute);
    }
    expect(lastNonZeroDigitsOfFactorial(100n, 6)).toHaveLength(6);
  });
});

describe("factorialDigits", () => {
  test("first digits and length", () => {
    expect(factorialDigits(100n).numberLength).toBe(158n);
    expect(factorialDigits(100n).firstDigits.startsWith("932484762526")).toBe(true);
    expect(factorialDigits(10n).numberLength).toBe(7n);
  });
});
