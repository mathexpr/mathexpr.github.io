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

export { m, m as default } from "./api/m.ts";

export { CasError } from "./core/budget.ts";
export { Rat } from "./algebra/rat.ts";
export { Poly } from "./algebra/poly.ts";
export { parse } from "./language/parser.ts";
export { astText, astTex } from "./language/tex.ts";
export { simplifyAst, astDerivative, astIntegral } from "./calculus/symbolic.ts";
export { toPoly } from "./algebra/convert.ts";
export { polyDivide, polyGcd } from "./algebra/polyops.ts";
export { factorTex } from "./algebra/factor.ts";
export { intValue, approxValue } from "./numeric/values.ts";
export {
  factorialInfo,
  factorialDigits,
  lastNonZeroDigitOfFactorial,
  lastNonZeroDigitsOfFactorial,
} from "./numeric/factorial.ts";
export { evaluate } from "./pods/evaluate.ts";
export { identifySequence, parseSequence, sequencePods } from "./pods/sequence.ts";
export { odePods } from "./calculus/ode.ts";
export {
  complexValue,
  factorialComplex,
  formatComplex,
  formatGaussian,
  gammaComplex,
  gaussianValue,
} from "./numeric/complex.ts";
export type { Complex, Gaussian } from "./numeric/complex.ts";
export { containsTrigFunction, samplePlot } from "./numeric/plot.ts";
export { bernoulli, zetaComplex, zetaExact } from "./numeric/zeta.ts";
export type { ZetaExact } from "./numeric/zeta.ts";
export {
  characteristicPolynomial,
  eigen,
  matrixDeterminant,
  parseMatrix,
} from "./matrix/matrix.ts";
export {
  SMALL_PRIME_LIMIT,
  factorInteger,
  isPrime,
  nextPrime,
  previousPrime,
  primePi,
  primality,
  smallPrimesUpTo,
} from "./numeric/prime.ts";
export type { AdjacentPrime, Factorization, Primality } from "./numeric/prime.ts";
export type { EigenPair, EigenResult, EigenValue } from "./matrix/matrix.ts";
export type { Ast } from "./language/ast.ts";
export { casResultSchema, parseCasResult, plotPointSchema, podSchema } from "./pods/schema.ts";
export type { CasResult, PlotPoint, Pod } from "./pods/schema.ts";
export type { FactorialInfo } from "./numeric/factorial.ts";
