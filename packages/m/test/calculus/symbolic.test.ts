import { describe, expect, test } from "vitest";
import { toPoly } from "../../src/algebra/convert.ts";
import { parse } from "../../src/language/parser.ts";
import {
  astDerivative,
  astIntegral,
  mainVariable,
  quadraticRoots,
  simplifyAst,
} from "../../src/calculus/symbolic.ts";
import { astText, astTex } from "../../src/language/tex.ts";

describe("mainVariable", () => {
  test("alphabetically first of t, u, v, w, x, y, z present", () => {
    expect(mainVariable(["x", "y"])).toBe("x");
    expect(mainVariable(["y", "z"])).toBe("y");
    expect(mainVariable(["t", "x"])).toBe("t");
    expect(mainVariable(["w", "x"])).toBe("w");
  });
  test("fallback to alphabetically first variable; null when none", () => {
    expect(mainVariable(["b", "a"])).toBe("a");
    expect(mainVariable([])).toBeNull();
  });
});

describe("astDerivative", () => {
  const d = (s: string, v = "x") => simplifyAst(astDerivative(parse(s), v));
  test("polynomial derivatives", () => {
    expect(toPoly(d("x^3")).toString()).toBe("3x^2");
    expect(toPoly(d("x^2*y", "y")).toString()).toBe("x^2");
    expect(toPoly(d("5")).toString()).toBe("0");
  });
  test("function derivatives", () => {
    expect(astTex(d("sin(x)"))).toContain("cos");
    expect(astTex(d("exp(x)"))).toContain("exp");
    expect(astTex(d("exp(x^2)"))).toContain("exp");
  });
});

describe("simplifyAst", () => {
  test("constant folding", () => {
    expect(simplifyAst(parse("x+0")).t).toBe("var");
    expect(simplifyAst(parse("1*x")).t).toBe("var");
  });
});

describe("quadraticRoots", () => {
  const q = (s: string) => quadraticRoots(toPoly(parse(s)), "x");
  test("exact roots", () => {
    // One root per line; a ± pair is two lines.
    expect(q("x^2+4")!.textLines).toEqual(["x = 2i", "x = -2i"]);
    expect(q("x^2-2")!.textLines).toEqual(["x = sqrt(2)", "x = -sqrt(2)"]);
    expect(q("x^2+2x+1")!.textLines).toEqual(["x = -1"]);
    expect(q("x^2-5x+6")!.textLines).toEqual(["x = 3", "x = 2"]);
  });
  test("non-quadratic returns null", () => {
    expect(q("x+1")).toBeNull();
    expect(q("x^3-1")).toBeNull();
  });
});

describe("astIntegral", () => {
  const integral = (s: string, v = "x") => {
    const r = astIntegral(parse(s), v);
    return r === null ? null : astText(r);
  };
  test("elementary functions of a linear argument", () => {
    expect(integral("sin(x)")).toBe("-cos(x)");
    expect(integral("cos(x)")).toBe("sin(x)");
    expect(integral("tan(x)")).toBe("-ln(abs(cos(x)))");
    expect(integral("exp(x)")).toBe("exp(x)");
    expect(integral("ln(x)")).toBe("x*ln(x) - x");
    expect(integral("cos(2x)")).toBe("sin(2*x)/2");
    expect(integral("sin(x)+x^2")).toBe("-cos(x) + (x^3)/3");
    expect(integral("e^x")).toBe("e^x");
    expect(integral("2^x")).toBe("(2^x)/ln(2)");
  });
  test("rational functions and parts", () => {
    expect(integral("1/x")).toBe("ln(abs(x))");
    expect(integral("1/(x+1)")).toBe("ln(abs(x + 1))");
    expect(integral("1/(x^2+1)")).toBe("arctan(x)");
    expect(integral("x*sin(x)")).toBe("-(x*cos(x)) + sin(x)");
    expect(integral("x*ln(x)")).toContain("ln(x)");
    expect(integral("sin(x)^2")).toBe("x/2 - (sin(2*x)/4)");
  });
  test("unidentified integrals are null, never wrong", () => {
    expect(integral("sin(x^2)")).toBeNull();
    expect(integral("gamma(x)")).toBeNull();
    expect(integral("x^x")).toBeNull();
  });
});
