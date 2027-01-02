import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { CasError } from "../../src/core/budget.ts";
import { bgcd, R0, R1, Rat } from "../../src/algebra/rat.ts";

describe("bgcd", () => {
  test("greatest common divisor, sign-insensitive", () => {
    expect(bgcd(12n, 18n)).toBe(6n);
    expect(bgcd(-12n, 18n)).toBe(6n);
    expect(bgcd(7n, 0n)).toBe(7n);
    expect(bgcd(0n, 0n)).toBe(0n);
  });
});

describe("Rat", () => {
  test("arithmetic is exact and normalized", () => {
    expect(new Rat(2n, 4n).toString()).toBe("1/2");
    expect(new Rat(1n, -2n).toString()).toBe("-1/2");
    expect(new Rat(1n, 2n).add(new Rat(1n, 3n)).toString()).toBe("5/6");
    expect(new Rat(1n, 2n).sub(new Rat(1n, 3n)).toString()).toBe("1/6");
    expect(new Rat(2n, 3n).mul(new Rat(3n, 4n)).toString()).toBe("1/2");
    expect(new Rat(1n, 2n).div(new Rat(1n, 4n)).toString()).toBe("2");
    expect(new Rat(2n, 3n).neg().toString()).toBe("-2/3");
    expect(new Rat(2n, 3n).pow(-2).toString()).toBe("9/4");
    expect(new Rat(2n, 3n).pow(2).toString()).toBe("4/9");
    expect(new Rat(-3n, 4n).tex()).toBe("-\\frac{3}{4}");
    expect(new Rat(3n).tex()).toBe("3");
    expect(() => new Rat(1n, 0n)).toThrow(CasError);
    expect(() => R1.div(R0)).toThrow(CasError);
    expect(() => R0.pow(-1)).toThrow(CasError);
    expect(Rat.of(5).isOne()).toBe(false);
    expect(R1.isOne()).toBe(true);
    expect(R0.isZero()).toBe(true);
    expect(Rat.of(0).sign()).toBe(0);
    expect(Rat.of(-2).sign()).toBe(-1);
    expect(Rat.of(2).sign()).toBe(1);
    expect(new Rat(1n, 4n).toNumber()).toBe(0.25);
  });
  test("property: (a/b) * (b/a) = 1 and addition commutes", () => {
    const rat = fc
      .tuple(
        fc.bigInt({ min: -1000n, max: 1000n }).filter((n) => n !== 0n),
        fc.bigInt({ min: 1n, max: 1000n }),
      )
      .map(([n, d]) => new Rat(n, d));
    fc.assert(
      fc.property(rat, rat, (a, b) => {
        return (
          a.mul(new Rat(a.d, a.n)).isOne() &&
          a.add(b).toString() === b.add(a).toString() &&
          a.sub(a).isZero()
        );
      }),
      { numRuns: 200 },
    );
  });
});
