import { describe, expect, test } from "vitest";
import { parse } from "../../src/language/parser.ts";
import { toPoly } from "../../src/algebra/convert.ts";
import { monoKey, parseKey, Poly } from "../../src/algebra/poly.ts";
import { Rat } from "../../src/algebra/rat.ts";

describe("monomial keys", () => {
  test("monoKey/parseKey round trip", () => {
    const m = new Map([
      ["y", 1],
      ["x", 2],
    ]);
    expect(parseKey(monoKey(m))).toEqual(m);
    expect(parseKey("")).toEqual(new Map());
    expect(monoKey(new Map([["x", 0]]))).toBe("");
  });
});

describe("Poly", () => {
  test("construction and inspection", () => {
    const p = toPoly(parse("(x+1)^2"));
    expect(p.degree()).toBe(2);
    expect(p.variables()).toEqual(["x"]);
    expect(p.derivative("x").toString()).toBe("2x + 2");
    expect(p.integral("x").toString()).toBe("1/3x^3 + x^2 + x");
    expect(Poly.zero().isZero()).toBe(true);
    expect(Poly.zero().constantValue()!.toString()).toBe("0");
    expect(Poly.constant(Rat.of(3)).constantValue()!.toString()).toBe("3");
    expect(Poly.constant(Rat.of(0)).isZero()).toBe(true);
    expect(Poly.variable("y").toString()).toBe("y");
    expect(p.constantValue()).toBeNull();
  });
  test("arithmetic", () => {
    const x = Poly.variable("x");
    const one = Poly.constant(Rat.of(1));
    expect(x.add(one).toString()).toBe("x + 1");
    expect(x.sub(one).toString()).toBe("x - 1");
    expect(x.neg().toString()).toBe("-x");
    expect(x.scale(Rat.of(3)).toString()).toBe("3x");
    expect(x.scale(Rat.of(0)).isZero()).toBe(true);
    expect(x.add(one).mul(x.sub(one)).toString()).toBe("x^2 - 1");
    expect(x.add(one).pow(3).toString()).toBe("x^3 + 3x^2 + 3x + 1");
    expect(x.pow(0).toString()).toBe("1");
    expect(() => x.pow(-1)).toThrow();
  });
  test("clone is independent", () => {
    const p = toPoly(parse("x+1"));
    const q = p.clone();
    q.terms.clear();
    expect(p.toString()).toBe("x + 1");
  });
  test("tex rendering", () => {
    expect(toPoly(parse("x^2+2x+1")).tex()).toContain("x^{2}");
    expect(parse("x").t).toBe("var");
  });
});
