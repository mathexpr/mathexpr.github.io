import { describe, expect, test } from "vitest";
import { toPoly } from "../../src/algebra/convert.ts";
import { factorTex, findRationalRoot } from "../../src/algebra/factor.ts";
import { parse } from "../../src/language/parser.ts";
import { Rat } from "../../src/algebra/rat.ts";

const f = (s: string) => factorTex(toPoly(parse(s)));

describe("factorTex", () => {
  test("factorization round trip", () => {
    for (const s of ["x^2-1", "x^2+2x+1", "2x^2-8", "x^3-x", "x^2-5x+6", "4x^2-9", "x^4-1"]) {
      expect(f(s), `expected factorization of ${s}`).not.toBeNull();
    }
    expect(f("x^2-1")).toMatch(/x - 1/);
    expect(f("x^2-1")).toMatch(/x \+ 1/);
    expect(f("x^2-y^2")).toMatch(/x - y/);
    expect(f("x^2+2x+1")).toContain("\\left(x + 1\\right)^{2}");
  });
  test("common factor and perfect square trinomial", () => {
    expect(f("6x^2y+3xy")).toMatch(/3xy/);
    expect(f("x^2+2xy+y^2")).toMatch(/\^ \{2\}|\^\{2\}/);
  });
  test("irreducible polynomials return null", () => {
    expect(f("x^2+1")).toBeNull();
    expect(f("sin(x)")).toBeNull();
  });
});

describe("findRationalRoot", () => {
  test("finds rational roots of coefficient lists (constant first)", () => {
    // x^2 - 5x + 6 = (x-2)(x-3)
    const r = findRationalRoot([Rat.of(6), Rat.of(-5), Rat.of(1)]);
    expect(r).not.toBeNull();
    expect([2n, 3n]).toContain(r!.n);
    // x^3 - 6x^2 + 11x - 6
    expect(findRationalRoot([Rat.of(-6), Rat.of(11), Rat.of(-6), Rat.of(1)])).not.toBeNull();
    // x^2 + 1 has no rational root
    expect(findRationalRoot([Rat.of(1), Rat.of(0), Rat.of(1)])).toBeNull();
    // zero constant term: root 0
    expect(findRationalRoot([Rat.of(0), Rat.of(1)])!.isZero()).toBe(true);
  });
});
