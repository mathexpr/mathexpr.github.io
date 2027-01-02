import { describe, expect, test } from "vitest";
import { toPoly } from "../../src/algebra/convert.ts";
import { parse } from "../../src/language/parser.ts";

const expand = (s: string): string => toPoly(parse(s)).toString();

describe("toPoly (expansion)", () => {
  test("expansion", () => {
    expect(expand("(x+1)^2")).toBe("x^2 + 2x + 1");
    expect(expand("(x+y)^3")).toBe("x^3 + 3x^2y + 3xy^2 + y^3");
    expect(expand("2x+3y")).toBe("2x + 3y");
    expect(expand("(x-1)(x+1)")).toBe("x^2 - 1");
    expect(expand("1/2 x + 1/3 x")).toBe("5/6x");
    expect(expand("sqrt(4) + sqrt(2)^2")).toBe("sqrt(2)^2 + 2");
    expect(expand("0.1+0.2")).toBe("3/10");
  });
  test("exact division and rejection of non-polynomials", () => {
    expect(expand("(x^2-1)/(x-1)")).toBe("x + 1");
    expect(() => expand("1/(x+1)")).toThrow();
  });
  test("sqrt simplification", () => {
    expect(expand("sqrt(8)")).toBe("2sqrt(2)");
    expect(expand("sqrt(1/2)")).toBe("1/2sqrt(2)");
  });
  test("gcd, lcm, binom, sum, product", () => {
    expect(expand("gcd(12,18)")).toBe("6");
    expect(expand("lcm(4,6)")).toBe("12");
    expect(expand("binom(10,3)")).toBe("120");
    expect(expand("sum(k^2,k,1,10)")).toBe("385");
    expect(expand("product(k,k,1,5)")).toBe("120");
    expect(expand("gcd(x^2-1,x^2-2x+1)")).toBe("x - 1");
  });
  test("function calls are polynomial atoms", () => {
    expect(expand("sin(x)")).toBe("sin(x)");
  });
});

describe("complex conversion", () => {
  test("i^2 reduces, Gaussian division, sqrt of negatives", () => {
    expect(expand("(1+i)^2")).toBe("2i");
    expect(expand("i^3")).toBe("-i");
    expect(expand("1/i")).toBe("-i");
    expect(expand("(x^2+1)/(x+i)")).toBe("x - i");
    expect(expand("sqrt(-4)")).toBe("2i");
    expect(expand("sqrt(-2)")).toBe("i*sqrt(2)");
    expect(expand("sqrt(3+4i)")).toBe("2 + i");
  });
  test("gamma and half-integer factorial exact values", () => {
    expect(expand("gamma(5)")).toBe("24");
    expect(expand("gamma(1/2)")).toBe("sqrt(pi)");
    expect(expand("(1/2)!")).toBe("1/2sqrt(pi)");
    expect(() => expand("gamma(0)")).toThrow();
    expect(() => expand("(-1)!")).toThrow();
  });
});
