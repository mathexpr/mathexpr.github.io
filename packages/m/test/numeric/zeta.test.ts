import { describe, expect, test } from "vitest";
import { evaluate } from "../../src/pods/evaluate.ts";
import { Rat } from "../../src/algebra/rat.ts";
import { bernoulli, zetaComplex, zetaExact } from "../../src/numeric/zeta.ts";

describe("bernoulli numbers", () => {
  test("exact rationals, B_1 = -1/2 convention", () => {
    expect(bernoulli(0).toString()).toBe("1");
    expect(bernoulli(1).toString()).toBe("-1/2");
    expect(bernoulli(2).toString()).toBe("1/6");
    expect(bernoulli(4).toString()).toBe("-1/30");
    expect(bernoulli(6).toString()).toBe("1/42");
    expect(bernoulli(12).toString()).toBe("-691/2730");
    expect(bernoulli(3).isZero()).toBe(true);
  });
});

describe("zetaExact", () => {
  const exact = (n: number) => {
    const r = zetaExact(Rat.of(n));
    if (r === null || r === "pole") throw new Error(`no exact zeta(${n})`);
    return r;
  };
  test("even positive integers are rational multiples of pi powers", () => {
    expect(exact(2).text).toBe("pi^2/6");
    expect(exact(2).tex).toBe("\\frac{\\pi^{2}}{6}");
    expect(exact(4).text).toBe("pi^4/90");
    expect(exact(6).text).toBe("pi^6/945");
    expect(exact(8).text).toBe("pi^8/9450");
    expect(exact(12).text).toBe("691*pi^12/638512875");
  });
  test("zero and negative integers", () => {
    expect(exact(0).text).toBe("-1/2");
    expect(exact(-1).text).toBe("-1/12");
    expect(exact(-2).text).toBe("0");
    expect(exact(-3).text).toBe("1/120");
    expect(exact(-4).text).toBe("0");
    expect(exact(-5).text).toBe("-1/252");
  });
  test("pole at 1, null elsewhere", () => {
    expect(zetaExact(Rat.of(1))).toBe("pole");
    expect(zetaExact(Rat.of(3))).toBeNull();
    expect(zetaExact(new Rat(1n, 2n))).toBeNull();
  });
});

describe("zetaComplex (Euler-Maclaurin + functional equation)", () => {
  const zeta = (re: number, im = 0) => {
    const z = zetaComplex({ re, im });
    if (z === null) throw new Error(`zeta(${re}+${im}i) null`);
    return z;
  };
  test("known real values", () => {
    expect(zeta(2).re).toBeCloseTo(Math.PI ** 2 / 6, 12);
    expect(zeta(0.5).re).toBeCloseTo(-1.4603545088095868, 11);
    expect(zeta(3).re).toBeCloseTo(1.2020569031595942, 11);
    expect(zeta(0).re).toBe(-0.5);
    expect(zeta(-1).re).toBeCloseTo(-1 / 12, 14);
    expect(zeta(-0.5).re).toBeCloseTo(-0.20788622497735457, 11);
    expect(zeta(-2).re).toBe(0);
  });
  test("complex values and the first nontrivial zero", () => {
    const z = zeta(1, 1);
    expect(z.re).toBeCloseTo(0.5821580597520037, 10);
    expect(z.im).toBeCloseTo(-0.9268485643308071, 10);
    const zero = zeta(0.5, 14.134725141734693);
    expect(Math.hypot(zero.re, zero.im)).toBeLessThan(1e-11);
  });
  test("pole and overflow are null", () => {
    expect(zetaComplex({ re: 1, im: 0 })).toBeNull();
    expect(zetaComplex({ re: Number.NaN, im: 0 })).toBeNull();
  });
});

describe("zeta in evaluate()", () => {
  const pods = (s: string) => evaluate(s).pods;
  test("exact results with decimal approximation", () => {
    const result = pods("zeta(2)").find((p) => p.title === "Result")!;
    expect(result.text).toBe("pi^2/6");
    expect(result.tex).toBe("\\frac{\\pi^{2}}{6}");
    expect(pods("zeta(0)").find((p) => p.title === "Result")!.text).toBe("-1/2");
    expect(pods("zeta(-1)").find((p) => p.title === "Result")!.text).toBe("-1/12");
  });
  test("numeric results state the approximation", () => {
    expect(pods("zeta(1/2)").find((p) => p.title === "Result")!.text).toContain(
      "approx -1.46035450880959",
    );
    expect(pods("zeta(3)").find((p) => p.title === "Result")!.text).toContain(
      "approx 1.20205690315959",
    );
  });
  test("zeta(1) is an explicit pole error", () => {
    const r = evaluate("zeta(1)");
    expect(r.ok).toBe(false);
    expect(r.error).toContain("pole at s = 1");
  });
  test("zeta(x) gets a series expansion and a plot", () => {
    const titles = pods("zeta(x)").map((p) => p.title);
    expect(titles).toContain("Series expansion");
    expect(titles).toContain("Plots");
    expect(pods("zeta(x)").find((p) => p.title === "Series expansion")!.tex).toContain("\\zeta");
  });
});
