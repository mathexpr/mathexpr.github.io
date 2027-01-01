import { describe, expect, test } from "vitest";
import { factorInteger, isPrime, primality } from "../src/prime.ts";

describe("primality (src/prime.ts)", () => {
  test("small cases and Carmichael numbers", () => {
    expect(primality(0n)).toBe("composite");
    expect(primality(1n)).toBe("composite");
    expect(primality(2n)).toBe("prime");
    expect(primality(97n)).toBe("prime");
    expect(primality(561n)).toBe("composite");
    expect(primality(41041n)).toBe("composite");
    expect(isPrime(-7n)).toBe(true);
  });

  test("strong pseudoprimes do not fool the deterministic bases", () => {
    // Strong pseudoprime to base 2; to bases 2,3,5,7; and to the
    // first nine prime bases (still below 2^64, so proven composite).
    expect(primality(2047n)).toBe("composite");
    expect(primality(3215031751n)).toBe("composite");
    expect(primality(3825123056546413051n)).toBe("composite");
  });

  test("repunit examples: 17 digits composite, 19 digits prime", () => {
    expect(primality(11111111111111111n)).toBe("composite");
    expect(primality(1111111111111111111n)).toBe("prime");
  });

  test("largest prime below 2^64 is proven prime", () => {
    expect(primality(18446744073709551557n)).toBe("prime");
    expect(primality((1n << 64n) - 1n)).toBe("composite");
  });

  test("above 2^64: Baillie-PSW probable prime, composites certain", () => {
    const mersenne89 = (1n << 89n) - 1n; // prime, above 2^64
    expect(primality(mersenne89)).toBe("probable-prime");
    expect(primality(mersenne89 * ((1n << 61n) - 1n))).toBe("composite");
    expect(primality(mersenne89 * mersenne89)).toBe("composite");
  });
});

describe("factorInteger (src/prime.ts)", () => {
  test("repunit 17 digits factors completely", () => {
    const f = factorInteger(11111111111111111n);
    expect(f.complete).toBe(true);
    expect(f.proven).toBe(true);
    expect(f.factors).toEqual([
      [2071723n, 1],
      [5363222357n, 1],
    ]);
  });

  test("prime and prime powers", () => {
    expect(factorInteger(1111111111111111111n).factors).toEqual([[1111111111111111111n, 1]]);
    expect(factorInteger(2n ** 64n).factors).toEqual([[2n, 64]]);
    expect(factorInteger(97n ** 3n).factors).toEqual([[97n, 3]]);
    expect(factorInteger(12n).factors).toEqual([
      [2n, 2],
      [3n, 1],
    ]);
    expect(factorInteger(1n).factors).toEqual([]);
  });

  test("2^64 - 1 and a 24-digit semiprime with 12-digit factors", () => {
    expect(factorInteger((1n << 64n) - 1n).factors.map(([p]) => p)).toEqual([
      3n,
      5n,
      17n,
      257n,
      641n,
      65537n,
      6700417n,
    ]);
    const f = factorInteger(999999999989n * 999999999937n);
    expect(f.complete).toBe(true);
    expect(f.factors).toEqual([
      [999999999937n, 1],
      [999999999989n, 1],
    ]);
  });

  test("hard semiprime reports incomplete instead of omitting", () => {
    // Product of two 51-digit primes: Pollard-Brent cannot split it
    // within a small budget, and must say so explicitly.
    let p = 10n ** 50n + 151n;
    while (primality(p) === "composite") p += 2n;
    let q = 10n ** 50n + 1000003n;
    while (primality(q) === "composite") q += 2n;
    const f = factorInteger(p * q, 10_000);
    expect(f.complete).toBe(false);
    expect(f.unfactored).toBe(p * q);
    // With a known small factor, the known part is still reported.
    const g = factorInteger(3n * p * q, 10_000);
    expect(g.complete).toBe(false);
    expect(g.factors).toEqual([[3n, 1]]);
    expect(g.unfactored).toBe(p * q);
  });

  test("factors multiply back to n", () => {
    for (const n of [360n, 11111111111111111n, 123456789101112131415n, 2n ** 64n - 1n]) {
      const f = factorInteger(n);
      expect(f.complete).toBe(true);
      const product = f.factors.reduce((acc, [p, c]) => acc * p ** BigInt(c), 1n);
      expect(product).toBe(n);
    }
  });
});
