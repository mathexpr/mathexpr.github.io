import { describe, expect, test } from "vitest";
import { parse } from "../../src/language/parser.ts";
import { approxValue, factorialBig, intValue, isqrt } from "../../src/numeric/values.ts";

describe("isqrt", () => {
  test("integer square root", () => {
    expect(isqrt(0n)).toBe(0n);
    expect(isqrt(1n)).toBe(1n);
    expect(isqrt(15n)).toBe(3n);
    expect(isqrt(16n)).toBe(4n);
    expect(isqrt(10n ** 20n)).toBe(10n ** 10n);
    expect(isqrt(-4n)).toBe(-1n);
  });
});

describe("factorialBig", () => {
  test("exact factorials", () => {
    expect(factorialBig(0n)).toBe(1n);
    expect(factorialBig(5n)).toBe(120n);
    expect(factorialBig(20n)).toBe(2432902008176640000n);
  });
});

describe("intValue", () => {
  test("exact integer expressions", () => {
    expect(intValue(parse("2^10"))).toBe(1024n);
    expect(intValue(parse("5!"))).toBe(120n);
    expect(intValue(parse("-3+7"))).toBe(4n);
    expect(intValue(parse("6/2"))).toBe(3n);
    expect(intValue(parse("0^0"))).toBe(1n);
  });
  test("non-integers return null", () => {
    expect(intValue(parse("x+1"))).toBeNull();
    expect(intValue(parse("1/2"))).toBeNull();
    expect(intValue(parse("2^-1"))).toBeNull();
    expect(intValue(parse("sqrt(4)"))).toBeNull();
  });
});

describe("approxValue", () => {
  test("floating approximations", () => {
    expect(approxValue(parse("sqrt(2)"))).toBeCloseTo(Math.SQRT2, 12);
    expect(approxValue(parse("pi"))).toBeCloseTo(Math.PI, 12);
    expect(approxValue(parse("e"))).toBeCloseTo(Math.E, 12);
    expect(approxValue(parse("5!"))).toBe(120);
    expect(approxValue(parse("abs(-3)"))).toBe(3);
  });
  test("variables and non-finite values return null", () => {
    expect(approxValue(parse("x+1"))).toBeNull();
    expect(approxValue(parse("1/0"))).toBeNull();
    expect(approxValue(parse("sqrt(-1)"))).toBeNull();
  });
});

describe("approxValue with an environment", () => {
  test("binds variables for plot sampling", () => {
    expect(approxValue(parse("sin(x)"), new Map([["x", 0]]))).toBe(0);
    expect(approxValue(parse("x^2"), new Map([["x", 3]]))).toBe(9);
    expect(approxValue(parse("x+y"), new Map([["x", 3]]))).toBeNull();
  });
});
