import { describe, expect, test } from "vitest";
import { toPoly } from "../src/convert.ts";
import { parse } from "../src/parser.ts";
import { astDerivative, mainVariable, quadraticRoots, simplifyAst } from "../src/symbolic.ts";
import { astTex } from "../src/tex.ts";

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
