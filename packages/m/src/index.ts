// Public API of the m module: the M language implementation.
//
// The friendly entry point is the default export, class m:
//
//   import m from "m";
//   m.expand("(a+b)^2");
//   m.evaluate("(10^100)!");
//
// The named exports below are the lower-level building blocks (parser,
// exact rationals, polynomials, factorization, factorial analysis)
// for consumers that need them directly. This module has no DOM, UI,
// or MathJax dependency; the static SPA is only one possible consumer.

export { m, m as default } from "./m.ts";

export { CasError } from "./budget.ts";
export { Rat } from "./rat.ts";
export { Poly } from "./poly.ts";
export { parse } from "./parser.ts";
export { astText, astTex } from "./tex.ts";
export { simplifyAst, astDerivative, astIntegral } from "./symbolic.ts";
export { toPoly } from "./convert.ts";
export { polyDivide, polyGcd } from "./polyops.ts";
export { factorTex } from "./factor.ts";
export { intValue, approxValue } from "./values.ts";
export {
  factorialInfo,
  factorialDigits,
  lastNonZeroDigitOfFactorial,
  lastNonZeroDigitsOfFactorial,
} from "./factorial.ts";
export { evaluate } from "./evaluate.ts";
export { identifySequence, parseSequence, sequencePods } from "./sequence.ts";
export { odePods } from "./ode.ts";
export {
  complexValue,
  factorialComplex,
  formatComplex,
  formatGaussian,
  gammaComplex,
  gaussianValue,
} from "./complex.ts";
export type { Complex, Gaussian } from "./complex.ts";
export { containsTrigFunction, samplePlot } from "./plot.ts";
export { bernoulli, zetaComplex, zetaExact } from "./zeta.ts";
export type { ZetaExact } from "./zeta.ts";
export { characteristicPolynomial, eigen, matrixDeterminant, parseMatrix } from "./matrix.ts";
export {
  SMALL_PRIME_LIMIT,
  factorInteger,
  isPrime,
  nextPrime,
  previousPrime,
  primePi,
  primality,
  smallPrimesUpTo,
} from "./prime.ts";
export type { AdjacentPrime, Factorization, Primality } from "./prime.ts";
export type { EigenPair, EigenResult, EigenValue } from "./matrix.ts";
export type { Ast } from "./ast.ts";
export { casResultSchema, parseCasResult, plotPointSchema, podSchema } from "./schema.ts";
export type { CasResult, PlotPoint, Pod } from "./schema.ts";
export type { FactorialInfo } from "./factorial.ts";
