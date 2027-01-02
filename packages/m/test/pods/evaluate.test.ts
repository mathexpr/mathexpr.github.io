import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { evaluate } from "../../src/pods/evaluate.ts";
import { parseCasResult } from "../../src/pods/schema.ts";

// evaluate is deterministic; memoize per input so repeated pod
// lookups on expensive inputs ((10^100)!, large integers) run once.
const cache = new Map<string, ReturnType<typeof evaluate>>();
const ev = (input: string) => {
  let r = cache.get(input);
  if (!r) cache.set(input, (r = evaluate(input)));
  return r;
};
const pod = (input: string, title: string) => ev(input).pods.find((p) => p.title === title);
const titles = (input: string) => ev(input).pods.map((p) => p.title);

describe("evaluate pods: numbers", () => {
  test("integer pods are ordered, without Result/Decimal approximation", () => {
    expect(titles("12")).toEqual([
      "Input",
      "Prime factorization",
      "Divisors",
      "Previous prime",
      "Next prime",
      "Base conversions",
      "Roman numerals",
    ]);
    expect(pod("12", "Previous prime")!.text).toBe("11");
    expect(pod("12", "Next prime")!.text).toBe("13");
    // Adjacent primes are shown for a positive integer, including
    // prime inputs (neighbours, not itself). When no adjacent
    // prime exists (no previous prime for n <= 2) the pod is
    // omitted entirely, never shown as "none".
    expect(pod("1", "Previous prime")).toBeUndefined();
    expect(pod("1", "Next prime")!.text).toBe("2");
    expect(pod("2", "Previous prime")).toBeUndefined();
    expect(pod("2", "Next prime")!.text).toBe("3");
    expect(titles("1")).toEqual(["Input", "Next prime"]);
    expect(pod("97", "Previous prime")!.text).toBe("89");
    expect(pod("97", "Next prime")!.text).toBe("101");
    expect(pod("1111111111111111111", "Previous prime")!.text).toBe("1111111111111111037");
    expect(pod("1111111111111111111", "Next prime")!.text).toBe("1111111111111111171");
    expect(pod("10^100", "Previous prime")!.text).toBe(
      `${(10n ** 100n - 797n).toString()} (probable prime, Baillie-PSW)`,
    );
    expect(pod("10^100", "Next prime")!.text).toBe(
      `${(10n ** 100n + 267n).toString()} (probable prime, Baillie-PSW)`,
    );
    expect(pod("360", "Divisors")!.text.startsWith("1, 2, 3, 4, 5, 6")).toBe(true);
    expect(pod("2^10", "Prime factorization")!.text).toContain("2^{10}");
    expect(pod("360", "Prime factorization")!.text).toContain("2^{3}");
    expect(ev("97").pods.some((p) => p.text.includes("is prime"))).toBe(true);
    // Large integers always get a Prime factorization pod: the
    // 17-digit repunit is composite, the 19-digit one is prime.
    expect(pod("11111111111111111", "Prime factorization")!.text).toBe(
      "2071723 \\times 5363222357",
    );
    expect(pod("1111111111111111111", "Prime factorization")!.text).toBe(
      "1111111111111111111 is prime",
    );
    for (const s of ["12", "100", "97"]) {
      expect(titles(s)).not.toContain("Decimal approximation");
      expect(titles(s)).not.toContain("Result");
    }
    // A computed integer is a Result, directly after Input; a bare
    // integer gets number properties with no Result restating it.
    expect(titles("1+1").slice(0, 2)).toEqual(["Input", "Result"]);
    expect(pod("1+1", "Result")!.text).toBe("2");
    expect(titles("1+1")).not.toContain("Expanded form");
    // A trailing "=" is accepted wherever it makes sense.
    expect(pod("1+1=", "Result")!.text).toBe("2");
    // Result identical to Input is omitted: sqrt(2) goes straight
    // to Decimal approximation.
    expect(titles("sqrt(2)")).toEqual(["Input", "Decimal approximation"]);
    expect(pod("e", "Result")).toBeUndefined();
    expect(pod("sin(x)=", "Indefinite integral")!.text).toContain("-cos(x) + C");
    expect(pod("1, 1, 2, 3, 5, 8, ...=", "Closed form")!.text).toContain("sqrt(5)");
    // An equation already containing "=" does not accept another.
    expect(ev("x^2=1=").ok).toBe(false);
    expect(ev("1+1==").ok).toBe(false);
    expect(titles("10!").slice(0, 2)).toEqual(["Input", "Result"]);
    const t = titles("12");
    expect(t.indexOf("Divisors")).toBe(t.indexOf("Prime factorization") + 1);
    expect(t.indexOf("Previous prime")).toBe(t.indexOf("Divisors") + 1);
    expect(t.indexOf("Next prime")).toBe(t.indexOf("Previous prime") + 1);
  });
  test("non-integer exact values keep Decimal approximation", () => {
    expect(pod("sqrt(2)", "Decimal approximation")!.text).toContain("1.4142135623730951");
    expect(pod("1/3", "Result")).toBeUndefined();
  });
  test("sqrt of negative rationals is imaginary", () => {
    expect(pod("sqrt(-1)", "Result")!.text).toBe("i");
    expect(pod("sqrt(-1)", "Result")!.tex).toBe("i");
    expect(pod("sqrt(-4)", "Result")!.text).toBe("2i");
    expect(pod("sqrt(-2)", "Result")!.text).toBe("i*sqrt(2)");
  });
  test("constants and elementary functions", () => {
    expect(titles("pi")).toContain("Continued fraction");
    expect(pod("abs(-3)", "Result")!.text).toBe("3");
    // Constant expressions get a Result, not an Expanded form;
    // Expanded form is for algebraic expressions only.
    expect(pod("gcd(12,18)", "Result")!.text).toBe("6");
    expect(pod("binom(5,2)", "Result")!.text).toBe("10");
    expect(pod("sum(k, k, 1, 10)", "Result")!.text).toBe("55");
    expect(pod("(x+1)^2", "Expanded form")!.text).toBe("x^2 + 2x + 1");
    // Already-expanded input gets no Expanded form restating it.
    expect(pod("x^2-1=0", "Expanded form")).toBeUndefined();
    expect(pod("(x+1)^2=0", "Expanded form")!.text).toBe("x^2 + 2x + 1 = 0");
    expect(pod("x^2-1=1", "Expanded form")!.text).toBe("x^2 - 2 = 0");
    expect(pod("sin(x)+x^2", "Expanded form")).toBeUndefined();
    expect(pod("limit(sin(x)/x, x, 0)", "Limit (approx.)")!.text).toBe("1");
    expect(ev("2pi").ok).toBe(true);
    expect(ev("5!").pods.some((p) => p.text === "120")).toBe(true);
  });
  test("division by zero is (undefined), huge exponents have no arbitrary cap", () => {
    expect(ev("1/0").ok).toBe(true);
    expect(pod("1/0", "Result")!.text).toBe("(undefined)");
    // x^100000 is computed, not refused by a size cap.
    expect(pod("x^100000", "Derivative")!.text).toContain("100000");
    // An expansion that cannot finish within the time budget
    // is a budget note, never a size-cap error or a freeze.
    expect(pod("9^9^9", "Note")!.text).toContain("over time budget");
  });
});

describe("evaluate pods: algebra and calculus", () => {
  test("polynomial pods: plot, roots, derivative, integral", () => {
    const r = evaluate("x^2-1");
    expect(r.pods.find((p) => p.title === "Plots")!.plot!.length).toBeGreaterThan(50);
    expect(pod("x^2-1", "Roots")!.text).toBe("x = 1\nx = -1");
    expect(pod("x^2-1", "Derivative")!.text).toBe("d/dx (x^2-1) = 2x");
    expect(titles("x^2-1").slice(0, 5)).toEqual([
      "Input",
      "Plots",
      "Geometric figure",
      "Alternate form",
      "Roots",
    ]);
  });
  test("calculus pods show the operation on the left-hand side", () => {
    const d = pod("x^3", "Derivative")!;
    expect(d.tex).toBe("\\frac{d}{dx}\\left(x^{3}\\right) = 3x^{2}");
    const i = pod("x^3", "Indefinite integral")!;
    expect(i.tex).toBe("\\int \\left(x^{3}\\right) \\, dx = \\frac{1}{4}x^{4} + C");
    expect(ev("integrate(x^2)").pods[0]!.title).toBe("Input");
    expect(ev("integrate(x^2)").pods[1]!.tex).toMatch(/^\\int .* = .* \+ C$/);
    // Indefinite integrals for elementary functions, sin included.
    expect(pod("sin(x)", "Indefinite integral")!.text).toBe("integral (sin(x)) dx = -cos(x) + C");
    expect(pod("cos(x)", "Indefinite integral")!.text).toContain("sin(x) + C");
    expect(pod("exp(x)", "Indefinite integral")!.text).toContain("exp(x) + C");
    expect(pod("1/x", "Indefinite integral")!.text).toContain("ln(abs(x)) + C");
    expect(pod("integrate(sin(x))", "Indefinite integral")!.text).toContain("-cos(x) + C");
    expect(ev("differentiate(x^3)").pods[1]!.tex).toMatch(/^\\frac\{d\}\{dx\}.* = 3x\^\{2\}$/);
    expect(ev("sin(x)").pods.find((p) => p.title.startsWith("Derivative"))!.tex).toMatch(
      /^\\frac\{d\}\{dx\}\\left\(\\sin\\left\(x\\right\)\\right\) = \\cos/,
    );
  });
  test("calculus pods only for the main variable", () => {
    // Main variable: alphabetically first of t, u, v, w, x, y, z present;
    // fallback to the alphabetically first variable when none occurs.
    const cases: [string, string][] = [
      ["(x+y)^3", "x"],
      ["(y+z)^2", "y"],
      ["t*x", "t"],
      ["w+x", "w"],
      ["a+b", "a"],
      ["a^2+b^2", "a"],
      ["sin(x)", "x"],
    ];
    for (const [input, v] of cases) {
      const calculus = ev(input).pods.filter(
        (p) => p.title === "Derivative" || p.title === "Indefinite integral",
      );
      expect(
        calculus.map((p) => p.title),
        input,
      ).toContain("Derivative");
      // Titles carry no (d/dx) parenthetical; the variable is on the
      // left-hand side of the displayed equation instead.
      expect(
        calculus.every((p) => p.text.includes(`d/d${v}`) || p.text.includes(`d${v} =`)),
        `${input}: calculus pods not only for ${v}: ${calculus.map((p) => p.text)}`,
      ).toBe(true);
    }
    expect(ev("(x+y)^3").pods.some((p) => p.text.includes("d/dy"))).toBe(false);
    expect(pod("(x+y)^3", "Derivative")!.text).toContain("3x^2 + 6xy + 3y^2");
    expect(ev("differentiate((x+y)^3)").pods[1]!.tex).toMatch(/d\}\{dx\}/);
    expect(ev("integrate((y+z)^2)").pods[1]!.tex).toMatch(/d y|dy/);
  });
  test("commands factor/expand/differentiate/integrate", () => {
    expect(pod("factor(x^2-1)", "Result")!.tex).toContain("x - 1");
    expect(titles("factor(x^2-1)")).toEqual(["Input", "Result", "Plots"]);
    expect(pod("expand((x+1)^2)", "Result")!.tex).toContain("x^{2} + 2x + 1");
    expect(titles("differentiate(x^3)")).toContain("Derivative");
    expect(titles("integrate(x^2)")).toEqual(["Input", "Indefinite integral", "Plots"]);
    expect(ev("expand((x+1)^3)").ok).toBe(true);
  });
  test("series expansions render correct TeX", () => {
    expect(pod("sin(x)", "Taylor series")!.tex).toBe(
      "\\sin\\left(x\\right) = x - \\frac{1}{6}x^{3} + \\frac{1}{120}x^{5} - \\frac{1}{5040}x^{7} + \\cdots",
    );
    for (const [s, frag] of [
      ["sin(x)", "\\frac{1}{6}x^{3}"],
      ["cos(x)", "\\frac{1}{2}x^{2}"],
      ["tan(x)", "\\frac{1}{3}x^{3}"],
      ["exp(x)", "\\frac{1}{2}x^{2}"],
    ] as const) {
      const p = pod(s, "Taylor series")!;
      expect(p.tex, s).toContain(frag);
      expect(p.tex, s).toContain("\\cdots");
      // oxlint-disable-next-line eslint/no-control-regex -- intentionally matching control chars
      expect(/[\u0000-\u001f]/.test(p.tex), `${s}: control char`).toBe(false);
      expect(p.tex, s).toContain(" = ");
    }
  });
  test("trig identity, partial fractions, numeric roots", () => {
    expect(pod("sin(x)^2+cos(x)^2", "Simplified form")!.text).toBe("1");
    expect(titles("1/(x^2-1)")).toContain("Partial fraction decomposition");
    const r = evaluate("x^3-x-2");
    expect(r.pods.some((p) => p.title.startsWith("Real roots") && p.text.includes("1.521"))).toBe(
      true,
    );
    expect(
      ev("x^3-6x^2+11x-6").pods.some(
        (p) => p.title === "Roots" && p.text === "x = 1\nx = 2\nx = 3",
      ),
    ).toBe(true);
  });
  test("matrix pods", () => {
    expect(pod("[[1,2],[3,4]]", "Determinant")!.text).toBe("-2");
    expect(titles("[[1,2],[3,4]]")).toContain("Inverse");
    expect(pod("[[1,2],[3,4]]", "Trace")!.text).toBe("5");
    expect(ev("[[1,2,3],[4,5,6]]").ok).toBe(false);
    expect(pod("[[x,1],[0,x]]", "Determinant")!.text).toBe("x^2");
    expect(pod("[[2,1],[1,2]]", "Characteristic polynomial")!.text).toBe("lambda^2 - 4lambda + 3");
    expect(pod("[[2,1],[1,2]]", "Eigenvalues")!.text).toBe("lambda1 = 1, lambda2 = 3");
    expect(pod("[[2,1],[1,2]]", "Eigenvectors")!.text).toContain("eigenvalue 3: [1, 1]");
    expect(pod("[[0,-1],[1,0]]", "Eigenvalues")!.text).toBe("lambda1 = i, lambda2 = -i");
    expect(pod("[[a,b],[c,d]]", "Eigenvalues")!.text).toContain("sqrt(a^2 - 2ad + 4bc + d^2)");
  });
  test("linear systems via solve()", () => {
    expect(pod("solve(x+y=3, x-y=1)", "Solutions")!.text).toContain("x = 2");
    expect(pod("solve(x+y=3,x-y=1)", "Solutions")!.text).toContain("x = 2");
    expect(ev("solve(x+y=3)").ok).toBe(false);
    expect(ev("solve(x^2=1)").ok).toBe(false);
  });
  test("x^x pod structure", () => {
    expect(titles("x^x").slice(0, 4)).toEqual([
      "Input",
      "Plots",
      "Roots",
      "Properties as a real function",
    ]);
    expect(ev("x^x").pods[0]!.tex).toBe("x^{x}");
    expect(ev("(x^x)^x").pods[0]!.tex).toContain("\\left(x^{x}\\right)^{x}");
    expect(ev("e^x").ok).toBe(true);
  });
});

describe("evaluate pods: equations", () => {
  test("linear and quadratic, numeric and symbolic", () => {
    expect(pod("2x+4=0", "Solutions")!.text).toBe("x = -2");
    expect(pod("2x=0", "Solutions")!.text).toBe("x = 0");
    expect(pod("ax+b=0", "Solutions")!.text).toContain("a != 0,\n");
    expect(pod("ax^2+bx+c=0", "Solutions")!.tex).toContain("\\sqrt{b^{2} - 4ac}");
    expect(pod("x^2+2x+1=0", "Solutions")!.text).toBe("x = -1");
    expect(pod("x^2-1=0", "Solutions")).toBeDefined();
  });
  test("cubic, quartic, quintic", () => {
    expect(pod("x^3-6x^2+11x-6=0", "Solutions")!.text).toBe("x = 1\nx = 2\nx = 3");
    expect(pod("ax^3+bx^2+cx+d=0", "Solutions")!.text).toContain("a != 0,\n");
    const quartic = pod("ax^4+bx^3+cx^2+dx+e=0", "Solutions")!.text;
    expect(quartic.split("\n")).toHaveLength(5);
    expect(quartic).toContain("a != 0,\n");
    expect(pod("ax^5+bx^4+cx^3+dx^2+ex+f=0", "Solutions")!.text).toContain("Abel-Ruffini");
    expect(pod("x^5-x=0", "Solutions")!.text).toContain("0");
  });
});

describe("evaluate pods: factorial and errors", () => {
  test("small factorial is a Result, with no Gamma form", () => {
    expect(pod("10!", "Result")!.text).toBe("3628800");
    expect(pod("10!", "Gamma form")).toBeUndefined();
    expect(titles("10!")).not.toContain("Expanded form");
  });
  test("huge factorial: Result in abbreviated digit form, counts as a note", () => {
    const r = evaluate("(10^100)!");
    expect(r.ok).toBe(true);
    expect(r.pods.map((p) => p.title)).toEqual(["Input", "Result", "Power of 10 representation"]);
    expect(JSON.stringify(r)).not.toContain("factorial function");
    expect(r.pods.some((p) => p.title === "Gamma form")).toBe(false);
    const result = r.pods[1]!;
    expect(result.text).toBe("162940433245933737341793465...73561600...0");
    // Supplementary counts are a note in scientific notation,
    // with TeX lines for rendering.
    expect(result.note).toBe(
      "(9.95657\u00d710^101 decimal digits)\n(2.49999\u00d710^99 trailing zeroes)",
    );
    expect(result.noteTex![0]).toContain("9.95657\\times 10^{101}");
    expect(result.noteTex![1]).toContain("2.49999\\times 10^{99}");
    expect(r.pods.some((p) => p.title === "Last digit")).toBe(false);
    const r10000 = evaluate("(10^10000)!");
    expect(r10000.pods[1]!.text).toBe("150705667794642589669545764...16691200...0");
    const r1000 = evaluate("(10^1000)!");
    expect(r1000.pods[1]!.text).toBe("210182699602167823907894527...47974400...0");
    for (const s of ["(10^100)!", "10!"]) {
      expect(ev(s).pods.some((p) => p.tex.includes("factorial function"))).toBe(false);
    }
  });
  test("tau is 2pi", () => {
    expect(titles("tau")).toEqual([
      "Input",
      "Decimal approximation",
      "Symbol",
      "Definition",
      "Continued fraction",
    ]);
    expect(pod("tau", "Definition")!.text).toContain("tau = 2pi");
    expect(pod("tau/2", "Result")!.text).toBe("pi");
    expect(pod("exp(i*tau)", "Result")!.text).toBe("1");
  });
  test("phi, abs bars, csc/sinh, log base e, undefined, Euler identity", () => {
    expect(pod("phi", "Definition")!.text).toContain("golden ratio");
    expect(pod("phi", "Decimal approximation")!.text).toContain("1.6180339887");
    expect(pod("0/0", "Result")!.text).toBe("(undefined)");
    expect(pod("1/0", "Result")!.text).toBe("(undefined)");
    expect(pod("0/0", "Note")).toBeUndefined();
    expect(titles("|x|")).toContain("Input");
    expect(pod("|-3|", "Result")!.text).toBe("3");
    expect(pod("e^(i pi)", "Result")!.text).toBe("-1");
    expect(pod("e^(i pi)", "Decimal approximation")).toBeUndefined();
    expect(pod("csc(x)", "Derivative")!.text).toContain("csc(x)*cot(x)");
    expect(pod("sinh(x)", "Derivative")!.text).toContain("cosh(x)");
    expect(pod("log(e)", "Result")!.text).toBe("1");
    expect(pod("ln(e)", "Result")!.text).toBe("1");
  });
  test("expression simplification: reduction, common denominator, exponent laws", () => {
    expect(pod("2/4", "Result")!.text).toBe("1/2");
    expect(pod("1/2+1/3", "Result")!.text).toBe("5/6");
    expect(pod("x^2*x^3", "Simplified form")!.text).toBe("x^5");
    expect(pod("(x^2)^3", "Simplified form")!.text).toBe("x^6");
    expect(pod("x^3/x", "Simplified form")!.text).toBe("x^2");
    expect(pod("x/x", "Result")!.text).toBe("1");
    expect(pod("1/x+1/y", "Simplified form")!.text).toBe("(y + x)/(x*y)");
    expect(pod("exp(x)*exp(x)", "Simplified form")!.text).toBe("exp(2*x)");
    expect(pod("sqrt(x)^2", "Simplified form")!.text).toBe("x");
  });
  test("all inverse trigonometric functions", () => {
    for (const f of ["arcsin", "arccos", "arctan", "arccsc", "arcsec", "arccot"]) {
      expect(pod(`${f}(x)`, "Derivative"), f).toBeDefined();
      expect(pod(`${f}(x)`, "Indefinite integral"), f).toBeDefined();
    }
    expect(pod("arccsc(2)", "Decimal approximation")!.text).toContain("0.523598775598");
    expect(pod("arcsec(2)", "Decimal approximation")!.text).toContain("1.047197551196");
    expect(pod("arccot(1)", "Decimal approximation")!.text).toContain("0.785398163397");
    expect(pod("asin(1)", "Decimal approximation")!.text).toContain("1.570796326794");
    expect(pod("acot(1)", "Decimal approximation")!.text).toContain("0.785398163397");
  });
  test("Divisors directly below Prime factorization, above Previous prime", () => {
    const t = titles("42");
    expect(t.indexOf("Divisors")).toBe(t.indexOf("Prime factorization") + 1);
    expect(t.indexOf("Previous prime")).toBe(t.indexOf("Divisors") + 1);
  });
  test("Divisors count and y = f(x) graph", () => {
    expect(pod("42", "Divisors")!.text).toBe("1, 2, 3, 6, 7, 14, 21, 42");
    expect(pod("42", "Divisors")!.note).toBe("(8 divisors)");
    expect(pod("42", "Divisors")!.noteInline).toBe(true);
    expect(pod("7", "Divisors")!.note).toBe("(2 divisors)");
    expect(pod("y=x", "Plots")!.plot!.filter(Boolean).length).toBeGreaterThan(2);
    expect(pod("y=x^2", "Plots")).toBeDefined();
    expect(pod("x=y", "Plots")).toBeDefined();
  });
  test("matrix arithmetic: add, subtract, multiply, scalar, power, inverse", () => {
    expect(pod("[[1,2],[3,4]]+[[5,6],[7,8]]", "Result")!.text).toBe("[[6,8],[10,12]]");
    expect(pod("[[1,2],[3,4]]-[[1,0],[0,1]]", "Result")!.text).toBe("[[0,2],[3,3]]");
    expect(pod("[[1,2],[3,4]]*[[5,6],[7,8]]", "Result")!.text).toBe("[[19,22],[43,50]]");
    expect(pod("2[[1,2],[3,4]]", "Result")!.text).toBe("[[2,4],[6,8]]");
    expect(pod("[[1,2],[3,4]]^2", "Result")!.text).toBe("[[7,10],[15,22]]");
    expect(pod("[[1,2],[3,4]]^-1", "Result")!.text).toBe("[[-2,1],[3/2,-1/2]]");
    expect(pod("[[1,2],[3,4]]^0", "Result")!.text).toBe("[[1,0],[0,1]]");
    expect(pod("[[1,2,3]]*[[1],[2],[3]]", "Result")!.text).toBe("[[14]]");
  });
  test("base conversions table; roman numerals last, capped at 9999", () => {
    expect(pod("255", "Base conversions")!.text).toBe("binary 11111111, octal 377, hexadecimal FF");
    expect(titles("255").at(-1)).toBe("Roman numerals");
    expect(pod("10000", "Roman numerals")).toBeUndefined();
    expect(pod("9999", "Roman numerals")!.text).toBe("MMMMMMMMMCMXCIX");
  });
  test("Taylor series for scaled and composite expressions", () => {
    expect(pod("2 sin(x)", "Taylor series")!.text).toBe(
      "2 sin(x) = 2*x - 1/3*x^3 + 1/60*x^5 - 1/2520*x^7 + ...",
    );
    expect(pod("ln(1+x)", "Taylor series")!.text).toContain("x - 1/2*x^2 + 1/3*x^3");
  });
  test("long solutions break within each root at top-level terms", () => {
    const tex = pod("ax^3+bx^2+cx+d=0", "Solutions")!.tex;
    expect(tex).toContain("\\begin{aligned}");
    expect(tex).toContain("&\\quad + \\sqrt[3]");
  });
  test("errors are JSON, never thrown", () => {
    for (const bad of ["", ")(", "factor x^2-1", "((x", "x^^2", "expand (x+1)^2"]) {
      const r = evaluate(bad);
      expect(r.ok, bad).toBe(false);
      // Input is always the first pod, even when it does not parse;
      // empty input has only the Error pod.
      expect(r.pods[0]!.title).toBe(bad === "" ? "Error" : "Input");
      expect(r.pods.at(-1)!.title).toBe("Error");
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
  test("property: evaluate always returns schema-valid JSON", () => {
    const polyText = fc
      .array(fc.integer({ min: -5, max: 5 }), { minLength: 1, maxLength: 5 })
      .map((cs) => cs.map((c, i) => `(${c})*x^${i}`).join("+"));
    fc.assert(
      fc.property(polyText, (a) => {
        const r = evaluate(a);
        return r.ok && parseCasResult(r).ok;
      }),
      { numRuns: 100 },
    );
  });
  test("never freezes on hostile input", () => {
    const inputs = [
      "(10^10^10)!",
      "9^9^9^9",
      "(".repeat(500) + "x" + ")".repeat(500),
      "(x+1)^100000",
      "((((((((((x))))))))))^999",
      "1/0",
      "x^^2",
      "",
      "!!!",
      "(10^100000)!",
      "999999999999999999999999999999^999999999",
      "sqrt(",
      "x+".repeat(400),
    ];
    for (const s of inputs) {
      const t0 = Date.now();
      const r = evaluate(s);
      // 5s budget plus reveal margin.
      expect(Date.now() - t0, `too slow: ${s.slice(0, 40)}`).toBeLessThan(6500);
      expect(r.pods.length).toBeGreaterThanOrEqual(1);
    }
    // Each input may spend its own 5s budget; the test
    // timeout must cover the sum, not one budget.
  }, 60000);
});

describe("evaluate pods: complex numbers, gamma, trig plots", () => {
  test("i is the imaginary unit, never a variable", () => {
    expect(pod("i", "Result")).toBeUndefined();
    expect(pod("i", "Definition")!.text).toContain("imaginary unit");
    expect(titles("i")).not.toContain("Plots");
    expect(pod("1+i", "Result")).toBeUndefined();
    expect(pod("(1+i)^2", "Result")!.text).toBe("2i");
    expect(pod("i^2", "Result")!.text).toBe("-1");
    expect(pod("1/i", "Result")!.text).toBe("-i");
    expect(pod("1/(1+i)", "Result")!.text).toBe("1/2 - (1/2)i");
    expect(pod("(x+i)^2", "Expanded form")!.text).toBe("x^2 + 2ix - 1");
    expect(pod("(x+i)^2", "Derivative")!.text).toBe("d/dx ((x+i)^2) = 2x + 2i");
  });
  test("complex functions: exact form plus approximation", () => {
    expect(pod("sin(i)", "Result")!.text).toBe("i*sinh(1)");
    expect(pod("sin(i)", "Decimal approximation")!.text).toContain("1.1752011936438i");
    expect(pod("cos(i)", "Result")!.text).toBe("cosh(1)");
    expect(pod("exp(i*pi)", "Result")!.text).toBe("-1");
    expect(pod("exp(i*pi/2)", "Result")!.text).toBe("i");
    expect(pod("sqrt(i)", "Result")!.text).toBe("(1 + i)/sqrt(2)");
    expect(pod("sqrt(3+4i)", "Result")!.text).toBe("2 + i");
    expect(pod("ln(-1)", "Result")!.text).toBe("i*pi");
    expect(pod("abs(1+i)", "Result")!.text).toBe("sqrt(2)");
  });
  test("equations with i in the coefficients", () => {
    expect(pod("x+i=0", "Solutions")!.text).toBe("x = -i");
    expect(pod("ix+1=0", "Solutions")!.text).toBe("x = i");
    expect(pod("x^2+i=0", "Solutions")!.text.split("\n")).toHaveLength(2);
    expect(pod("solve(x+y=i, x-y=1)", "Solutions")!.text).toBe(
      "x = 1/2 + (1/2)i\ny = -1/2 + (1/2)i",
    );
  });
  test("cubic solutions are one per line", () => {
    const r = pod("ax^3+bx^2+cx+d=0", "Solutions")!;
    expect(r.text.split("\n")).toHaveLength(4);
    expect(r.text.startsWith("a != 0,\n")).toBe(true);
    // One aligned LaTeX formula, line breaks kept as rows.
    expect(r.tex.startsWith("\\begin{aligned}&a \\ne 0,")).toBe(true);
    expect(r.tex).not.toContain("\\] \\[");
  });
  test("trig expressions get a Plots pod", () => {
    for (const s of ["sin(x)", "cos(x)", "sin(x)+cos(2x)", "tan(x)", "x*sin(x)"]) {
      const plot = pod(s, "Plots")!;
      expect(plot, s).toBeDefined();
      expect(plot.plot!.filter((p) => p !== null).length, s).toBeGreaterThan(100);
    }
    // tan(x) breaks at its asymptotes.
    expect(pod("tan(x)", "Plots")!.plot).toContain(null);
    // Another free variable besides the plot variable: no graph.
    expect(pod("sin(x)+y", "Plots")).toBeUndefined();
    expect(pod("sin(a*x)", "Plots")).toBeUndefined();
  });
  test("complex factorial and gamma", () => {
    expect(pod("i!", "Result")!.text).toBe(
      "Gamma(1 + i) approx 0.498015668118356 - 0.154949828301811i",
    );
    expect(pod("(1/2)!", "Result")!.text).toBe("(1/2)*sqrt(pi)");
    expect(pod("gamma(1/2)", "Result")!.text).toBe("sqrt(pi)");
    expect(pod("gamma(-1/2)", "Result")!.text).toBe("(-2)*sqrt(pi)");
    expect(pod("gamma(i)", "Result")!.text).toContain("Gamma(i) approx");
    expect(pod("Gamma(5)", "Result")!.text).toBe("24");
    for (const s of ["(-1)!", "(-2)!", "gamma(0)", "gamma(-1)"]) {
      const r = evaluate(s);
      expect(r.ok, s).toBe(false);
      expect(r.error, s).toContain("undefined");
      expect(r.error, s).toContain("pole");
    }
  });
  test("factorial/gamma conversion: natural factorial needs no Gamma form", () => {
    // Pure natural factorial: no Gamma form. The reverse is shown.
    expect(pod("5!", "Gamma form")).toBeUndefined();
    expect(pod("0!", "Gamma form")).toBeUndefined();
    expect(pod("5!", "Result")!.text).toBe("120");
    expect(pod("gamma(6)", "Factorial form")!.text).toBe("5!");
    expect(pod("gamma(1)", "Factorial form")!.text).toBe("0!");
    expect(pod("(1/2)!", "Gamma form")!.text).toBe("Gamma(3/2)");
    expect(pod("gamma(1/2)", "Factorial form")!.text).toBe("(-1/2)!");
    expect(pod("x!", "Gamma form")!.text).toBe("Gamma(x + 1)");
    expect(pod("gamma(z)", "Factorial form")!.text).toBe("(z - 1)!");
    expect(pod("gamma(x+1)", "Factorial form")!.text).toBe("x!");
    expect(pod("gamma(i)", "Factorial form")!.text).toBe("(-1 + i)!");
    // i! already states Gamma(1 + i) in its Result; no duplicate pod.
    expect(pod("i!", "Gamma form")).toBeUndefined();
    // Huge natural factorial: Result after Input, no Gamma form.
    const huge = ev("(10^100)!");
    expect(huge.pods[1]!.title).toBe("Result");
    expect(huge.pods.some((p) => p.title === "Gamma form")).toBe(false);
    // Poles convert too: both sides are undefined.
    expect(pod("(-1)!", "Gamma form")!.text).toBe("Gamma(0)");
    expect(pod("gamma(0)", "Factorial form")!.text).toBe("(-1)!");
  });
});
