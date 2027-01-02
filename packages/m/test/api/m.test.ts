import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { CasError } from "../../src/core/budget.ts";
import { m } from "../../src/api/m.ts";

// Small integer polynomials in x, as M language text.
const polyText = fc
  .array(fc.integer({ min: -5, max: 5 }), { minLength: 1, maxLength: 5 })
  .map((cs) => cs.map((c, i) => `(${c})*x^${i}`).join("+"));

describe("m.expand", () => {
  test("expands polynomials", () => {
    expect(m.expand("(a+b)^2")).toBe("a^2 + 2ab + b^2");
    expect(m.expand("(x+1)^2")).toBe("x^2 + 2x + 1");
    expect(m.expand("(x^2-1)/(x-1)")).toBe("x + 1");
    expect(m.expand("0.1+0.2")).toBe("3/10");
    expect(() => m.expand("1/(x+1)")).toThrow(CasError);
    // function calls are polynomial atoms: expand leaves them as-is
    expect(m.expand("sin(x)")).toBe("sin(x)");
  });
  test("property: expansion is idempotent and multiplication commutes", () => {
    fc.assert(
      fc.property(polyText, polyText, (a, b) => {
        const ab = m.expand(`(${a})*(${b})`);
        return ab === m.expand(`(${b})*(${a})`) && m.expand(ab) === ab;
      }),
      { numRuns: 200 },
    );
  });
});

describe("m.evaluate", () => {
  test("returns JSON pods", () => {
    // Cheap input: the huge-factorial pod shape is covered once in
    // evaluate.test.ts, not re-evaluated here.
    const r = m.evaluate("42");
    expect(r.ok).toBe(true);
    expect(r.pods.map((p) => p.title)).toEqual([
      "Input",
      "Prime factorization",
      "Divisors",
      "Previous prime",
      "Next prime",
      "Base conversions",
      "Roman numerals",
    ]);
    // the result is plain JSON, exactly what the SPA renders
    expect(JSON.parse(JSON.stringify(r))).toEqual(r);
    expect(m.evaluate("factor x^2-1").ok).toBe(false);
  });
});

describe("m.factor, m.differentiate, m.integrate, m.parse", () => {
  test("friendly API", () => {
    expect(m.factor("x^2-1")).toMatch(/x - 1/);
    expect(m.factor("x^2+2x+1")).toContain("\\left(x + 1\\right)^{2}");
    expect(m.factor("x^2+1")).toBeNull();
    expect(m.factor("sin(x)")).toBeNull();
    expect(m.differentiate("x^3")).toBe("3x^2");
    expect(m.differentiate("x^2*y", "y")).toBe("x^2");
    expect(m.differentiate("sin(x)")).toContain("cos");
    expect(m.differentiate("exp(x)")).toContain("exp");
    expect(m.integrate("x^2")).toBe("1/3x^3 + C");
    expect(m.integrate("x^2+2x")).toBe("1/3x^3 + x^2 + C");
    expect(m.integrate("sin(x)")).toBe("-cos(x) + C");
    expect(m.integrate("1/x")).toBe("ln(abs(x)) + C");
    expect(m.parse("x+1").t).toBe("add");
    expect(m.parse("2x").t).toBe("mul");
    expect(() => m.parse(")(")).toThrow(CasError);
    expect(() => m.parse("")).toThrow(CasError);
    expect(() => m.parse("factor x^2-1")).toThrow();
  });
  test("eigenvalues and eigenvectors", () => {
    expect(m.eigenvalues("[[2,1],[1,2]]").map((e) => e.text)).toEqual(["1", "3"]);
    expect(m.eigenvectors("[[2,1],[1,2]]").map((p) => p.eigenvector!.text)).toEqual([
      "[-1, 1]",
      "[1, 1]",
    ]);
    const r = m.eigen("[[0,-1],[1,0]]");
    expect(r.characteristicPolynomial.text).toBe("lambda^2 + 1");
    expect(r.eigenvalues.map((e) => e.approx)).toEqual([
      { re: 0, im: 1 },
      { re: 0, im: -1 },
    ]);
    expect(() => m.eigen("[[1,2,3],[4,5,6]]")).toThrow(CasError);
  });
  test("instance mirrors statics", () => {
    const inst = new m();
    expect(inst.expand("(a+b)^2")).toBe("a^2 + 2ab + b^2");
    expect(inst.evaluate("12").ok).toBe(true);
    expect(inst.eigenvalues("[[2,1],[1,2]]").map((e) => e.text)).toEqual(["1", "3"]);
  });
  test("property: derivative of integral is the original polynomial", () => {
    fc.assert(
      fc.property(polyText, (a) => {
        const integral = m.integrate(a).replace(/ \+ C$/, "");
        return m.differentiate(integral) === m.expand(a);
      }),
      { numRuns: 200 },
    );
  });
});

describe("m.gamma, m.factorial", () => {
  test("complex gamma and factorial", () => {
    expect(m.gamma("1/2").text).toBe("sqrt(pi)");
    expect(m.gamma("1/2").approx!.re).toBeCloseTo(Math.sqrt(Math.PI), 12);
    expect(m.factorial("i").text).toContain("Gamma(1 + i) approx");
    expect(m.factorial("i").approx!.re).toBeCloseTo(0.498015668118, 10);
    expect(m.factorial("i").approx!.im).toBeCloseTo(-0.154949828302, 10);
    expect(m.factorial("5").approx!.re).toBeCloseTo(120, 10);
    expect(() => m.gamma("0")).toThrow(CasError);
    expect(() => m.factorial("-1")).toThrow(CasError);
    expect(new m().gamma("5").approx!.re).toBeCloseTo(24, 10);
  });
  test("complex expand", () => {
    expect(m.expand("(1+i)^2")).toBe("2i");
    expect(m.expand("1/(1+i)")).toBe("1/2 - 1/2i");
    expect(m.expand("(x^2+1)/(x+i)")).toBe("x - i");
  });
});

describe("m.zeta", () => {
  test("exact and numeric Riemann zeta values", () => {
    expect(m.zeta("2").text).toBe("pi^2/6");
    expect(m.zeta("2").approx!.re).toBeCloseTo(Math.PI ** 2 / 6, 12);
    expect(m.zeta("0").text).toBe("-1/2");
    expect(m.zeta("-1").text).toBe("-1/12");
    expect(m.zeta("1/2").approx!.re).toBeCloseTo(-1.4603545088095868, 11);
    expect(() => m.zeta("1")).toThrow(CasError);
    expect(new m().zeta("4").text).toBe("pi^4/90");
  });
});

describe("m.primality, m.isPrime, m.factorInteger", () => {
  test("repunit examples and structured factorization", () => {
    expect(m.primality("1111111111111111111")).toBe("prime");
    expect(m.isPrime("11111111111111111")).toBe(false);
    expect(m.factorInteger("11111111111111111").factors).toEqual([
      [2071723n, 1],
      [5363222357n, 1],
    ]);
    expect(new m().isPrime(97n)).toBe(true);
  });

  test("adjacent primes and primePi", () => {
    expect(m.previousPrime("12").prime).toBe(11n);
    expect(m.nextPrime(12n).prime).toBe(13n);
    expect(m.previousPrime(2n).prime).toBeNull();
    expect(new m().nextPrime("1111111111111111111").prime).toBe(1111111111111111171n);
    expect(m.primePi(100)).toBe(25);
    expect(m.primePi(10_000_000)).toBe(664579);
  });
});
