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
export { m, m as default } from "./m.js";
export { CasError } from "./budget.js";
export { Rat } from "./rat.js";
export { Poly } from "./poly.js";
export { parse } from "./parser.js";
export { astText, astTex } from "./tex.js";
export { simplifyAst, astDerivative, astIntegral } from "./symbolic.js";
export { toPoly } from "./convert.js";
export { polyDivide, polyGcd } from "./polyops.js";
export { factorTex } from "./factor.js";
export { intValue, approxValue } from "./values.js";
export { factorialInfo, factorialDigits, lastNonZeroDigitOfFactorial, lastNonZeroDigitsOfFactorial, } from "./factorial.js";
export { evaluate } from "./evaluate.js";
export { identifySequence, parseSequence, sequencePods } from "./sequence.js";
export { odePods } from "./ode.js";
export { complexValue, factorialComplex, formatComplex, formatGaussian, gammaComplex, gaussianValue, } from "./complex.js";
export { containsTrigFunction, samplePlot } from "./plot.js";
export { bernoulli, zetaComplex, zetaExact } from "./zeta.js";
export { characteristicPolynomial, eigen, matrixDeterminant, parseMatrix } from "./matrix.js";
export { SMALL_PRIME_LIMIT, factorInteger, isPrime, nextPrime, previousPrime, primePi, primality, smallPrimesUpTo, } from "./prime.js";
export { casResultSchema, parseCasResult, plotPointSchema, podSchema } from "./schema.js";
