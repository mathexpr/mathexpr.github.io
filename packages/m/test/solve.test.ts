import { describe, expect, test } from "vitest";
import { toPoly } from "../src/convert.ts";
import { parse } from "../src/parser.ts";
import { Rat } from "../src/rat.ts";
import { numericRoots, symbolicSolve } from "../src/solve.ts";

const solve = (s: string) => symbolicSolve(toPoly(parse(s)));

describe("symbolicSolve", () => {
  test("linear and quadratic, numeric and symbolic", () => {
    expect(solve("2x+4")!.text).toBe("x = -2");
    expect(solve("2x")!.text).toBe("x = 0");
    expect(solve("ax+b")!.text).toContain("assuming a != 0");
    expect(solve("ax+b")!.tex).toContain("\\frac{-b}{a}");
    expect(solve("ax^2+bx+c")!.tex).toBe(
      "x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a} \\quad \\left(a \\ne 0\\right)",
    );
    expect(solve("ax^2+bx+c")!.text).toContain("assuming a != 0");
    expect(solve("x^2+2x+1")!.text).toBe("x = -1");
    expect(solve("x^2+4")!.tex).toBe("x = \\pm 2i");
    expect(solve("x^2-2")!.tex).toBe("x = \\pm \\sqrt{2}");
  });
  test("cubic by Cardano, numeric and symbolic", () => {
    const sym = solve("ax^3+bx^2+cx+d")!;
    expect(sym.tex).toContain("\\alpha = \\frac{b}{a}");
    expect(sym.tex).toContain("\\left(a \\ne 0\\right)");
    expect(sym.text).toContain("assuming a != 0");
    expect(sym.tex).toContain("\\Delta = \\left(\\frac{q}{2}\\right)^{2}");
    expect(sym.tex).toContain("uv = -\\frac{p}{3}");
    expect(sym.tex).toContain("\\omega^{2} u + \\omega v - \\frac{\\alpha}{3}");
    expect(solve("x^3-6x^2+11x-6")!.text).toBe("x = 1, x = 2, x = 3");
    expect(solve("x^3-3x+2")!.text).toBe("x = 1 (double root), x = -2");
    const cardano = solve("x^3-2x-5")!;
    expect(cardano.text).toContain("p = -2, q = -5, Delta = 643/108");
    expect(cardano.tex).toContain("\\sqrt[3]{\\frac{5}{2} + \\sqrt{\\frac{643}{108}}}");
    expect(solve("x^3-2")!.text).toContain("x = cubert(2)");
  });
  test("quartic and quintic status is stated", () => {
    expect(solve("x^4-16")!.tex).toContain("\\pm 2i");
    expect(solve("ax^4+bx^3+cx^2+dx+e")!.text).toContain("Ferrari");
    expect(solve("ax^5+bx^4+cx^3+dx^2+ex+f")!.text).toContain("Abel-Ruffini");
    expect(solve("x^5-x")!.text).toContain("0");
  });
});

describe("numericRoots", () => {
  test("cubic without rational roots falls back to Cardano", () => {
    // x^3 - x - 2, coefficients constant-first (ascending)
    const r = numericRoots([Rat.of(-2), Rat.of(-1), Rat.of(0), Rat.of(1)], "x");
    expect(r.complete).toBe(true);
    expect(r.text).toContain("Delta");
  });
  test("rational roots factored out exactly", () => {
    // x^3 - 6x^2 + 11x - 6
    const r = numericRoots([Rat.of(-6), Rat.of(11), Rat.of(-6), Rat.of(1)], "x");
    expect(r.text).toBe("x = 1, x = 2, x = 3");
    expect(r.complete).toBe(true);
  });
});
