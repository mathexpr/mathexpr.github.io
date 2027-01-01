import { describe, expect, test } from "vitest";
import mDefault, {
  approxValue,
  astDerivative,
  astTex,
  CasError,
  casResultSchema,
  characteristicPolynomial,
  eigen,
  evaluate,
  factorialDigits,
  factorialInfo,
  factorTex,
  intValue,
  lastNonZeroDigitOfFactorial,
  lastNonZeroDigitsOfFactorial,
  m,
  matrixDeterminant,
  parse,
  parseMatrix,
  parseCasResult,
  plotPointSchema,
  podSchema,
  Poly,
  polyDivide,
  polyGcd,
  Rat,
  simplifyAst,
  toPoly,
  zetaComplex,
  zetaExact,
} from "../src/index.ts";

describe("public API surface (src/index.ts)", () => {
  test("default export is class m", () => {
    expect(mDefault).toBe(m);
    expect(m.expand("(a+b)^2")).toBe("a^2 + 2ab + b^2");
  });
  test("named building blocks are exported", () => {
    for (const fn of [
      approxValue,
      characteristicPolynomial,
      eigen,
      matrixDeterminant,
      parseMatrix,
      characteristicPolynomial,
      astDerivative,
      astTex,
      evaluate,
      factorialDigits,
      factorialInfo,
      factorTex,
      intValue,
      lastNonZeroDigitOfFactorial,
      lastNonZeroDigitsOfFactorial,
      parse,
      parseCasResult,
      polyDivide,
      polyGcd,
      simplifyAst,
      toPoly,
      zetaComplex,
      zetaExact,
    ]) {
      expect(typeof fn).toBe("function");
    }
    expect(CasError.prototype).toBeInstanceOf(Error);
    expect(new Rat(1n, 2n).toString()).toBe("1/2");
    expect(Poly.variable("x").toString()).toBe("x");
    expect(casResultSchema.safeParse({ ok: true, pods: [] }).success).toBe(true);
    expect(podSchema.safeParse({ title: "t", tex: "x", text: "x" }).success).toBe(true);
    expect(plotPointSchema.safeParse({ x: 0, y: 0 }).success).toBe(true);
  });
});
