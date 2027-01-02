import { describe, expect, test } from "vitest";
import { parse } from "../../src/language/parser.ts";
import { astTex, texAtom } from "../../src/language/tex.ts";

describe("astTex", () => {
  test("basic expressions", () => {
    expect(astTex(parse("x^2+1"))).toContain("x^{2}");
    expect(astTex(parse("sin(x)"))).toContain("\\sin");
    expect(astTex(parse("x^x"))).toBe("x^{x}");
    expect(astTex(parse("(x^x)^x"))).toContain("\\left(x^{x}\\right)^{x}");
    expect(astTex(parse("1/2"))).toBe("\\frac{1}{2}");
    expect(astTex(parse("sqrt(x+1)"))).toBe("\\sqrt{x + 1}");
    expect(astTex(parse("binom(5,2)"))).toBe("\\binom{5}{2}");
    expect(astTex(parse("ln(x)"))).toContain("\\ln");
    expect(astTex(parse("-x"))).toBe("-x");
    expect(astTex(parse("(x+1)!"))).toContain("!");
  });
  test("no double superscripts or raw mathrm parentheses", () => {
    for (const s of ["x^x", "x^(x^x)", "(x^x)^x", "sin(x)^2", "e^x", "2^x", "x!", "(x+1)!"]) {
      const tex = astTex(parse(s));
      expect(tex).not.toContain("\\mathrm{(");
      expect(/}\^\{[^}]*}\^\{/.test(tex.replaceAll(" ", ""))).toBe(false);
    }
  });
});

describe("texAtom", () => {
  test("pi, single letters, composite atoms", () => {
    expect(texAtom("pi")).toBe("\\pi");
    expect(texAtom("x")).toBe("x");
    expect(texAtom("sin(x)")).toContain("\\sin");
  });
});
