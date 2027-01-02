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
export { m, m as default } from "./api/m.js";
export { CasError } from "./core/budget.js";
export { Rat } from "./algebra/rat.js";
export { Poly } from "./algebra/poly.js";
export { parse } from "./language/parser.js";
export { astText, astTex } from "./language/tex.js";
export { simplifyAst, astDerivative, astIntegral } from "./calculus/symbolic.js";
export { toPoly } from "./algebra/convert.js";
export { polyDivide, polyGcd } from "./algebra/polyops.js";
export { factorTex } from "./algebra/factor.js";
export { intValue, approxValue } from "./numeric/values.js";
export { factorialInfo, factorialDigits, lastNonZeroDigitOfFactorial, lastNonZeroDigitsOfFactorial, } from "./numeric/factorial.js";
export { evaluate } from "./pods/evaluate.js";
export { identifySequence, parseSequence, sequencePods } from "./pods/sequence.js";
export { odePods } from "./calculus/ode.js";
export { complexValue, factorialComplex, formatComplex, formatGaussian, gammaComplex, gaussianValue, } from "./numeric/complex.js";
export { containsTrigFunction, samplePlot } from "./numeric/plot.js";
export { bernoulli, zetaComplex, zetaExact } from "./numeric/zeta.js";
export { characteristicPolynomial, eigen, matrixDeterminant, parseMatrix, } from "./matrix/matrix.js";
export { SMALL_PRIME_LIMIT, factorInteger, isPrime, nextPrime, previousPrime, primePi, primality, smallPrimesUpTo, } from "./numeric/prime.js";
export { casResultSchema, parseCasResult, plotPointSchema, podSchema } from "./pods/schema.js";
