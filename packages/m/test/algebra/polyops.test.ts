import { describe, expect, test } from "vitest";
import { parse } from "../../src/language/parser.ts";
import { toPoly } from "../../src/algebra/convert.ts";
import { polyDivide, polyGcd } from "../../src/algebra/polyops.ts";

const p = (s: string) => toPoly(parse(s));

describe("polyDivide", () => {
  test("exact univariate division", () => {
    expect(polyDivide(p("x^2-1"), p("x-1"))!.toString()).toBe("x + 1");
    expect(polyDivide(p("x^2-1"), p("x+2"))).toBeNull();
    expect(polyDivide(p("x-1"), p("x^2-1"))).toBeNull();
  });
  test("multivariate input is not divided", () => {
    expect(polyDivide(p("x^2-y^2"), p("x-y"))).toBeNull();
  });
});

describe("polyGcd", () => {
  test("monic univariate gcd", () => {
    expect(polyGcd(p("x^2-1"), p("x-1"))!.toString()).toBe("x - 1");
    expect(polyGcd(p("x^2-1"), p("x^2-2x+1"))!.toString()).toBe("x - 1");
    expect(polyGcd(p("x+1"), p("x+2"))!.toString()).toBe("1");
  });
  test("multivariate input returns null", () => {
    expect(polyGcd(p("x^2-y^2"), p("x-y"))).toBeNull();
  });
});
