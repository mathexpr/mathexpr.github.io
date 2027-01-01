import * as fc from "fast-check";
import { describe, test } from "vitest";
import m, { Rat, factorialInfo, parseCasResult } from "m";

// Small integer polynomials in x, as M language text.
const polyText = fc
  .array(fc.integer({ min: -5, max: 5 }), { minLength: 1, maxLength: 5 })
  .map((cs) => cs.map((c, i) => `(${c})*x^${i}`).join("+"));

describe("property-based tests (fast-check)", () => {
  test("expansion is idempotent and multiplication commutes", () => {
    fc.assert(
      fc.property(polyText, polyText, (a, b) => {
        const ab = m.expand(`(${a})*(${b})`);
        return ab === m.expand(`(${b})*(${a})`) && m.expand(ab) === ab;
      }),
      { numRuns: 200 },
    );
  });
  test("derivative of integral is the original polynomial", () => {
    fc.assert(
      fc.property(polyText, (a) => {
        const integral = m.integrate(a).replace(/ \+ C$/, "");
        return m.differentiate(integral) === m.expand(a);
      }),
      { numRuns: 200 },
    );
  });
  test("evaluate always returns schema-valid JSON", () => {
    fc.assert(
      fc.property(polyText, (a) => {
        const r = m.evaluate(a);
        return r.ok && parseCasResult(r).ok;
      }),
      { numRuns: 100 },
    );
  });
  test("Rat arithmetic: (a/b) * (b/a) = 1 and addition commutes", () => {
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
  test("factorial trailing zeros and last non-zero digit match exact n!", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 200 }), (n) => {
        let f = 1n;
        for (let k = 2n; k <= BigInt(n); k++) f *= k;
        const s = f.toString();
        const zeros = BigInt(s.length - s.replace(/0+$/, "").length);
        const info = factorialInfo(BigInt(n));
        return (
          info.trailingZeros === zeros &&
          info.lastNonZeroDigit === Number(s.replace(/0+$/, "").at(-1))
        );
      }),
      { numRuns: 100 },
    );
  });
});
