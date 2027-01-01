import { describe, expect, test } from "vitest";
import m, {
  CasError,
  Poly,
  Rat,
  approxValue,
  astTex,
  evaluate,
  factorialDigits,
  factorialInfo,
  intValue,
  lastNonZeroDigitOfFactorial,
  lastNonZeroDigitsOfFactorial,
  parse,
  parseCasResult,
  polyDivide,
  polyGcd,
  toPoly,
} from "m";

const pod = (input: string, title: string) => m.evaluate(input).pods.find((p) => p.title === title);
const titles = (input: string) => m.evaluate(input).pods.map((p) => p.title);

describe("m.expand / m.factor / calculus API", () => {
  test("expand polynomials, including exact division", () => {
    expect(m.expand("(a+b)^2")).toBe("a^2 + 2ab + b^2");
    expect(m.expand("(x^2-1)/(x-1)")).toBe("x + 1");
    expect(m.expand("0.1+0.2")).toBe("3/10");
    expect(() => m.expand("1/(x+1)")).toThrow(CasError);
    // function calls are polynomial atoms: expand leaves them as-is
    expect(m.expand("sin(x)")).toBe("sin(x)");
  });
  test("factor returns TeX or null", () => {
    expect(m.factor("x^2+2x+1")).toContain("\\left(x + 1\\right)^{2}");
    expect(m.factor("x^2+1")).toBeNull();
    expect(m.factor("sin(x)")).toBeNull();
  });
  test("differentiate and integrate", () => {
    expect(m.differentiate("x^3")).toBe("3x^2");
    expect(m.differentiate("x^2*y", "y")).toBe("x^2");
    expect(m.differentiate("sin(x)")).toContain("cos");
    expect(m.differentiate("exp(x)")).toContain("exp");
    expect(m.integrate("x^2+2x")).toBe("1/3x^3 + x^2 + C");
    // sin(x) is an atom, integrated as a constant factor
    expect(m.integrate("sin(x)")).toBe("sin(x)x + C");
  });
  test("parse builds an AST and rejects bad input", () => {
    expect(m.parse("x+1").t).toBe("add");
    expect(m.parse("2x").t).toBe("mul");
    expect(() => m.parse(")(")).toThrow(CasError);
    expect(() => m.parse("")).toThrow(CasError);
    expect(() => m.parse("factor x^2-1")).toThrow();
  });
  test("instance mirrors statics", () => {
    const inst = new m();
    expect(inst.expand("(x+1)^2")).toBe("x^2 + 2x + 1");
    expect(inst.evaluate("12").ok).toBe(true);
  });
});

describe("evaluate pods: numbers", () => {
  test("integer pods are ordered, without Result/Decimal approximation", () => {
    expect(titles("12")).toEqual([
      "Input",
      "Prime factorization",
      "Divisors",
      "Roman numerals",
      "Binary form",
    ]);
    expect(pod("360", "Divisors")!.text.startsWith("1, 2, 3, 4, 5, 6")).toBe(true);
    expect(pod("2^10", "Prime factorization")!.text).toContain("2^{10}");
  });
  test("non-integer exact values keep Decimal approximation", () => {
    expect(pod("sqrt(2)", "Decimal approximation")!.text).toContain("1.4142135623730951");
    expect(pod("1/3", "Result")!.text).toBe("1/3");
  });
  test("sqrt of negative rationals is imaginary", () => {
    expect(pod("sqrt(-1)", "Result")!.text).toBe("i");
    expect(pod("sqrt(-4)", "Result")!.text).toBe("2i");
    expect(pod("sqrt(-2)", "Result")!.tex).toContain("\\sqrt{2}i");
  });
  test("constants and elementary functions", () => {
    expect(titles("pi")).toContain("Continued fraction");
    expect(pod("abs(-3)", "Decimal approximation")!.text).toBe("3");
    expect(pod("gcd(12,18)", "Expanded form")!.text).toBe("6");
    expect(pod("binom(5,2)", "Expanded form")!.text).toBe("10");
    expect(pod("sum(k, k, 1, 10)", "Expanded form")!.text).toBe("55");
    expect(pod("limit(sin(x)/x, x, 0)", "Limit (approx.)")!.text).toBe("1");
  });
  test("division by zero and huge exponents are notes, not crashes", () => {
    expect(m.evaluate("1/0").ok).toBe(true);
    expect(pod("1/0", "Note")!.text).toContain("division by zero");
    expect(pod("x^100000", "Note")!.text).toContain("exponent too large");
  });
});

describe("evaluate pods: algebra and calculus", () => {
  test("polynomial pods: plot, roots, derivative, integral", () => {
    const r = m.evaluate("x^2-1");
    expect(r.pods.find((p) => p.title === "Plots")!.plot!.length).toBeGreaterThan(50);
    expect(pod("x^2-1", "Roots")!.text).toBe("x = 1, x = -1");
    expect(pod("x^2-1", "Derivative (d/dx)")!.text).toBe("d/dx (x^2-1) = 2x");
  });
  test("commands factor/expand/differentiate/integrate", () => {
    expect(pod("factor(x^2-1)", "Result")!.tex).toContain("x - 1");
    expect(pod("expand((x+1)^2)", "Result")!.tex).toContain("x^{2} + 2x + 1");
    expect(titles("differentiate(x^3)")).toContain("Derivative (d/dx)");
    expect(titles("integrate(x^2)")).toEqual(["Indefinite integral (dx)", "Plots"]);
  });
  test("series expansions render correct TeX", () => {
    expect(pod("sin(x)", "Taylor series")!.tex).toBe(
      "\\sin\\left(x\\right) = x - \\frac{x^{3}}{6} + \\frac{x^{5}}{120} - \\cdots",
    );
    expect(pod("cos(x)", "Taylor series")!.tex).toContain("\\cos");
    expect(pod("exp(x)", "Taylor series")!.tex).toContain("\\exp");
    expect(pod("tan(x)", "Taylor series")!.tex).toContain("\\tan");
    for (const f of ["sin(x)", "cos(x)", "exp(x)", "tan(x)"]) {
      expect(pod(f, "Taylor series")!.tex).not.toContain("\f");
    }
  });
  test("matrix pods", () => {
    expect(pod("[[1,2],[3,4]]", "Determinant")!.text).toBe("-2");
    expect(titles("[[1,2],[3,4]]")).toContain("Inverse");
    expect(pod("[[1,2],[3,4]]", "Trace")!.text).toBe("5");
    expect(m.evaluate("[[1,2,3],[4,5,6]]").ok).toBe(false);
  });
  test("linear systems via solve()", () => {
    expect(pod("solve(x+y=3, x-y=1)", "Results")!.text).toContain("x = 2");
    expect(m.evaluate("solve(x+y=3)").ok).toBe(false);
    expect(m.evaluate("solve(x^2=1)").ok).toBe(false);
  });
});

describe("evaluate pods: equations", () => {
  test("linear and quadratic, numeric and symbolic", () => {
    expect(pod("2x+4=0", "Results")!.text).toBe("x = -2");
    expect(pod("ax+b=0", "Results")!.text).toContain("assuming a != 0");
    expect(pod("ax^2+bx+c=0", "Results")!.tex).toContain("\\sqrt{b^{2} - 4ac}");
    expect(pod("x^2+4=0", "Results")!.tex).toContain("\\pm 2i");
    expect(pod("x^2-2=0", "Results")!.tex).toContain("\\pm \\sqrt{2}");
  });
  test("cubic numeric and symbolic", () => {
    expect(pod("x^3-6x^2+11x-6=0", "Results")!.text).toBe("x = 1, x = 2, x = 3");
    expect(pod("ax^3+bx^2+cx+d=0", "Results")!.text).toContain("assuming a != 0");
  });
  test("quartic/quintic status is stated", () => {
    expect(pod("ax^4+bx^3+cx^2+dx+e=0", "Results")!.text).toContain("Ferrari");
    expect(pod("x^5-x=0", "Results")!.text).toContain("0");
  });
});

describe("evaluate pods: factorial and errors", () => {
  test("small factorial expands exactly", () => {
    expect(pod("10!", "Expanded form")!.text).toBe("3628800");
  });
  test("huge factorial pods, no factorial-function note", () => {
    const r = m.evaluate("(10^100)!");
    expect(r.ok).toBe(true);
    expect(JSON.stringify(r)).not.toContain("factorial function");
    expect(r.pods.at(-1)!.text.endsWith("735616")).toBe(true);
  });
  test("errors are JSON, never thrown", () => {
    for (const bad of ["", ")(", "factor x^2-1", "((x", "x^^2"]) {
      const r = m.evaluate(bad);
      expect(r.ok).toBe(false);
      expect(r.pods[0]!.title).toBe("Error");
      expect(typeof r.error).toBe("string");
    }
  });
  test("result is plain JSON and schema-valid", () => {
    for (const s of ["x^2-1", "12", "sin(x)", "(10^100)!", "ax^3+bx^2+cx+d=0", ""]) {
      const r = evaluate(s);
      expect(JSON.parse(JSON.stringify(r))).toEqual(r);
      expect(parseCasResult(r)).toEqual(r);
    }
  });
});

describe("lower-level building blocks", () => {
  test("Rat arithmetic is exact and normalized", () => {
    expect(new Rat(2n, 4n).toString()).toBe("1/2");
    expect(new Rat(1n, -2n).toString()).toBe("-1/2");
    expect(new Rat(1n, 2n).add(new Rat(1n, 3n)).toString()).toBe("5/6");
    expect(new Rat(2n, 3n).pow(-2).toString()).toBe("9/4");
    expect(new Rat(-3n, 4n).tex()).toBe("-\\frac{3}{4}");
    expect(() => new Rat(1n, 0n)).toThrow(CasError);
    expect(Rat.of(5).isOne()).toBe(false);
    expect(Rat.of(0).sign()).toBe(0);
  });
  test("Poly operations", () => {
    const p = toPoly(parse("(x+1)^2"));
    expect(p.degree()).toBe(2);
    expect(p.variables()).toEqual(["x"]);
    expect(p.derivative("x").toString()).toBe("2x + 2");
    expect(Poly.zero().isZero()).toBe(true);
    expect(Poly.constant(Rat.of(3)).constantValue()!.toString()).toBe("3");
    expect(Poly.variable("y").toString()).toBe("y");
  });
  test("polyDivide and polyGcd", () => {
    const a = toPoly(parse("x^2-1")),
      b = toPoly(parse("x-1"));
    expect(polyDivide(a, b)!.toString()).toBe("x + 1");
    expect(polyDivide(a, toPoly(parse("x+2")))).toBeNull();
    expect(polyGcd(a, b)!.toString()).toBe("x - 1");
  });
  test("intValue and approxValue", () => {
    expect(intValue(parse("2^10"))).toBe(1024n);
    expect(intValue(parse("x+1"))).toBeNull();
    expect(approxValue(parse("sqrt(2)"))).toBeCloseTo(Math.SQRT2, 12);
    expect(approxValue(parse("x+1"))).toBeNull();
  });
  test("factorial analysis", () => {
    const info = factorialInfo(100n);
    expect(info.trailingZeros).toBe(24n);
    expect(info.lastNonZeroDigit).toBe(4);
    expect(factorialDigits(100n).numberLength).toBe(158n);
    expect(factorialDigits(100n).firstDigits.startsWith("932484762526")).toBe(true);
    expect(lastNonZeroDigitOfFactorial(100n)).toBe(4);
    expect(lastNonZeroDigitsOfFactorial(100n, 6).length).toBe(6);
  });
  test("astTex", () => {
    expect(astTex(parse("x^2+1"))).toContain("x^{2}");
    expect(astTex(parse("sin(x)"))).toContain("\\sin");
  });
});
