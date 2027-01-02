import { describe, expect, test } from "vitest";
import {
  complexValue,
  factorialComplex,
  formatComplex,
  formatGaussian,
  gammaComplex,
  gaussianDiv,
  gaussianValue,
  sqrtGaussianExact,
  sqrtGaussianValue,
} from "../../src/numeric/complex.ts";
import { toPoly } from "../../src/algebra/convert.ts";
import { parse } from "../../src/language/parser.ts";
import { Rat } from "../../src/algebra/rat.ts";

const g = (re: number, im: number) => ({ re: Rat.of(re), im: Rat.of(im) });

describe("gaussianValue / formatGaussian", () => {
  test("extracts exact Gaussian rationals, i^2 = -1 already reduced", () => {
    expect(gaussianValue(toPoly(parse("1+i")))).toEqual(g(1, 1));
    expect(gaussianValue(toPoly(parse("(1+i)^2")))).toEqual(g(0, 2));
    expect(gaussianValue(toPoly(parse("i^2")))).toEqual(g(-1, 0));
    expect(gaussianValue(toPoly(parse("x+i")))).toBeNull();
    expect(gaussianValue(toPoly(parse("sin(i)")))).toBeNull();
  });
  test("formats real part first", () => {
    expect(formatGaussian(g(1, 1)).text).toBe("1 + i");
    expect(formatGaussian(g(0, 2)).text).toBe("2i");
    expect(formatGaussian(g(0, -1)).text).toBe("-i");
    expect(formatGaussian({ re: new Rat(1n, 2n), im: new Rat(-1n, 2n) }).text).toBe("1/2 - (1/2)i");
    expect(formatGaussian(g(-1, 0)).tex).toBe("-1");
  });
  test("gaussian division", () => {
    expect(gaussianDiv(g(1, 0), g(0, 1))).toEqual(g(0, -1));
    expect(gaussianDiv(g(1, 0), g(1, 1))).toEqual({
      re: new Rat(1n, 2n),
      im: new Rat(-1n, 2n),
    });
  });
});

describe("complexValue", () => {
  test("arithmetic, powers, functions", () => {
    expect(complexValue(parse("i"))).toEqual({ re: 0, im: 1 });
    expect(complexValue(parse("(1+i)^2"))).toEqual({ re: 0, im: 2 });
    expect(complexValue(parse("exp(i*pi)"))!.re).toBeCloseTo(-1, 12);
    expect(complexValue(parse("exp(i*pi)"))!.im).toBeCloseTo(0, 12);
    expect(complexValue(parse("sin(i)"))!.im).toBeCloseTo(Math.sinh(1), 12);
    expect(complexValue(parse("cos(i)"))!.re).toBeCloseTo(Math.cosh(1), 12);
    expect(complexValue(parse("sqrt(i)"))!.re).toBeCloseTo(Math.SQRT1_2, 12);
    expect(complexValue(parse("ln(-1)"))!.im).toBeCloseTo(Math.PI, 12);
    expect(complexValue(parse("abs(3+4i)"))).toEqual({ re: 5, im: 0 });
    expect(complexValue(parse("x+i"))).toBeNull();
    expect(complexValue(parse("x+i"), new Map([["x", 1]]))).toEqual({ re: 1, im: 1 });
  });
});

describe("gamma and complex factorial", () => {
  test("known values", () => {
    expect(gammaComplex({ re: 5, im: 0 })!.re).toBeCloseTo(24, 10);
    expect(gammaComplex({ re: 0.5, im: 0 })!.re).toBeCloseTo(Math.sqrt(Math.PI), 12);
    const gi = gammaComplex({ re: 0, im: 1 })!;
    expect(gi.re).toBeCloseTo(-0.154949828302, 10);
    expect(gi.im).toBeCloseTo(-0.498015668118, 10);
    const fi = factorialComplex({ re: 0, im: 1 })!;
    expect(fi.re).toBeCloseTo(0.498015668118, 10);
    expect(fi.im).toBeCloseTo(-0.154949828302, 10);
    expect(factorialComplex({ re: 0.5, im: 0 })!.re).toBeCloseTo(Math.sqrt(Math.PI) / 2, 12);
  });
  test("poles are null", () => {
    expect(gammaComplex({ re: 0, im: 0 })).toBeNull();
    expect(gammaComplex({ re: -1, im: 0 })).toBeNull();
    expect(gammaComplex({ re: -3, im: 0 })).toBeNull();
    expect(factorialComplex({ re: -1, im: 0 })).toBeNull();
    expect(factorialComplex({ re: -2, im: 0 })).toBeNull();
    expect(gammaComplex({ re: -0.5, im: 0 })!.re).toBeCloseTo(-2 * Math.sqrt(Math.PI), 10);
  });
  test("reflection identity Gamma(z) Gamma(1-z) = pi / sin(pi z)", () => {
    const z = { re: 0.3, im: 1.2 };
    const a = gammaComplex(z)!;
    const b = gammaComplex({ re: 1 - z.re, im: -z.im })!;
    const prod = { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
    const s = complexValue(parse("sin(pi*(0.3+1.2i))"))!;
    const rhs = {
      re: (Math.PI * s.re) / (s.re ** 2 + s.im ** 2),
      im: (-Math.PI * s.im) / (s.re ** 2 + s.im ** 2),
    };
    expect(prod.re).toBeCloseTo(rhs.re, 8);
    expect(prod.im).toBeCloseTo(rhs.im, 8);
  });
});

describe("sqrtGaussianExact", () => {
  test("exact forms", () => {
    expect(sqrtGaussianValue(g(3, 4))).toEqual(g(2, 1));
    expect(sqrtGaussianExact(g(3, 4)).text).toBe("2 + i");
    expect(sqrtGaussianExact(g(0, 1)).text).toBe("(1 + i)/sqrt(2)");
    expect(sqrtGaussianExact(g(-1, 0)).text).toBe("i");
    expect(sqrtGaussianExact(g(-2, 0)).text).toBe("i*sqrt(2)");
    expect(sqrtGaussianExact(g(0, -1)).text).toBe("(1 - i)/sqrt(2)");
  });
});

describe("formatComplex", () => {
  test("trims and signs", () => {
    expect(formatComplex({ re: -1, im: 1e-17 })).toBe("-1");
    expect(formatComplex({ re: 0, im: 1 })).toBe("i");
    expect(formatComplex({ re: 0.5, im: -0.25 })).toBe("0.5 - 0.25i");
  });
});
