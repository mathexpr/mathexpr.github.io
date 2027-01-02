// m: the implementation of the M language.
//
// The M language is a formal language definition of mathematical
// expressions: natural mathematical notation with a precise grammar
// (see the repository README), no natural-language questions. This
// class is its reference implementation: a computer algebra system
// with exact rational arithmetic, multivariate polynomials, and
// huge-factorial digit analysis. Every operation is budgeted, so no
// input can freeze the caller.
//
// Usage (Node.js):
//
//   import m from "m";
//   m.expand("(a+b)^2");        // "a^2 + 2ab + b^2"
//   m.evaluate("(10^100)!");    // JSON result pods (see below)
//
// The static SPA is only a wrapper around m.evaluate(): it sends the
// input-box text to a Web Worker that calls m.evaluate() and renders
// the returned JSON pods.

import type { Ast } from "../language/ast.ts";
import { CasError } from "../core/budget.ts";
import { complexValue, type Complex } from "../numeric/complex.ts";
import { resetBudget, setTimeBudgetMs } from "../core/budget.ts";
import { toPoly } from "../algebra/convert.ts";
import { evaluate as evaluatePods, type CasResult } from "../pods/evaluate.ts";
import { factorTex } from "../algebra/factor.ts";
import {
  eigen as eigenMatrix,
  parseMatrix,
  type EigenPair,
  type EigenResult,
  type EigenValue,
} from "../matrix/matrix.ts";
import { parse } from "../language/parser.ts";
import {
  factorInteger as factorIntegerImpl,
  nextPrime as nextPrimeImpl,
  previousPrime as previousPrimeImpl,
  primePi,
  primality,
  type AdjacentPrime,
  type Factorization,
} from "../numeric/prime.ts";
import { astDerivative, astIntegral, simplifyAst } from "../calculus/symbolic.ts";
import { astText, astTex } from "../language/tex.ts";
import {
  computeConstantPart,
  primeConstantParts,
  setFactorialPartialOnly,
  trialLeadingDigits,
} from "../numeric/factorial.ts";

/**
 * The M language implementation: a computer algebra system with
 * exact rational arithmetic, multivariate polynomials, symbolic
 * calculus, matrices, sequences, differential equations, and
 * huge-factorial digit analysis. Every operation is budgeted, so
 * no input can freeze the caller.
 *
 * @example
 * ```ts
 * import m from "m";
 *
 * m.expand("(a+b)^2"); // "a^2 + 2ab + b^2"
 * m.evaluate("(10^100)!"); // JSON result pods
 * m.integrate("sin(x)"); // "-cos(x) + C"
 * ```
 *
 * All methods are static; instance access mirrors them, so both
 * `m.expand(...)` and `new m().expand(...)` work. Inputs are M
 * language text (ASCII mathematical notation); see the repository
 * README for the grammar. Unless stated otherwise, methods throw
 * `CasError` on malformed or unsupported input; `evaluate` never
 * throws and reports errors in its JSON instead.
 */
export class m {
  /**
   * Evaluate an M language input and return the full result as JSON:
   * `{ ok, pods: [{ title, tex, text, plot?, note? }], error? }`.
   * This is exactly what the SPA displays: each pod is one titled
   * section, `tex` its TeX source, `text` a plain-text form, and
   * `plot` optional `{ x, y }` points (a null entry is a break in
   * the curve, e.g. tan(x) at an asymptote), `note` optional
   * supplementary plain text rendered small under the body,
   * `noteTex` the same as TeX lines when it contains mathematics,
   * and `details` optional step-by-step solution lines in TeX.
   * The Input pod is always first; a computed constant is a Result
   * pod directly after it.
   * Errors are reported in the
   * JSON (`ok: false` with an Error pod), never thrown.
   */
  static evaluate(input: string): CasResult {
    return evaluatePods(input);
  }

  /** Compute one independent constant part (for Worker parallelism). */
  static computeConstantPart(bits: number, part: string): bigint {
    return computeConstantPart(bits, part);
  }

  /** Install constant parts computed in parallel Workers. */
  static primeConstantParts(bits: number, parts: Record<string, bigint>): void {
    primeConstantParts(bits, parts);
  }
  /** Set the direct-call time budget; null disables it (UI clock budgets instead). */
  static setTimeBudgetMs(ms: number | null): void {
    setTimeBudgetMs(ms);
  }
  static setFactorialPartialOnly(v: boolean): void {
    setFactorialPartialOnly(v);
  }
  static trialLeadingDigits(deadline: number): never {
    return trialLeadingDigits(deadline);
  }

  /**
   * Expand an expression to a polynomial and return it as plain text,
   * e.g. m.expand("(a+b)^2") === "a^2 + 2ab + b^2".
   * Throws CasError when the expression is not a polynomial
   * (e.g. division by a polynomial, or a huge factorial).
   */
  static expand(input: string): string {
    resetBudget();
    return toPoly(parse(input)).toString();
  }

  /**
   * Factor an expression, returning the factored form as TeX,
   * e.g. m.factor("x^2-1") contains "x - 1" and "x + 1".
   * Returns null when no nontrivial factorization is found.
   * Throws CasError when the expression is not a polynomial.
   */
  static factor(input: string): string | null {
    resetBudget();
    return factorTex(toPoly(parse(input)));
  }

  /**
   * Differentiate an expression with respect to a variable
   * (default "x"), returning plain text when the derivative is a
   * polynomial and TeX otherwise.
   */
  static differentiate(input: string, variable = "x"): string {
    resetBudget();
    const derivative = simplifyAst(astDerivative(parse(input), variable));
    try {
      return toPoly(derivative).toString();
    } catch {
      return astTex(derivative);
    }
  }

  /**
   * Integrate an expression with respect to a variable (default
   * "x"), returning plain text with "+ C" appended: polynomials,
   * sin/cos/tan/exp/ln of a linear argument, 1/x, a^x, rational
   * functions with distinct linear factors, and more.
   * Throws CasError when no elementary antiderivative is identified.
   */
  static integrate(input: string, variable = "x"): string {
    resetBudget();
    const integral = astIntegral(parse(input), variable);
    if (integral === null) throw new CasError(`indefinite integral of ${input} not identified`);
    try {
      const poly = toPoly(integral);
      if (poly.variables().every((v) => /^[a-zA-Z]$/.test(v))) return `${poly.toString()} + C`;
    } catch {
      /* elementary form, not a polynomial */
    }
    return `${astText(integral)} + C`;
  }

  /**
   * Eigenvalues and eigenvectors of a matrix input such as
   * "[[2,1],[1,2]]": exact expressions (TeX and text) with algebraic
   * multiplicities, the characteristic polynomial, and one
   * eigenvector per pair. Rational eigenvalues get an exact rational
   * nullspace basis (free variable set to 1); irrational or complex
   * ones an adjugate column with the eigenvalue substituted (not
   * normalized). Throws CasError on a malformed matrix.
   */
  static eigen(input: string): EigenResult {
    resetBudget();
    return eigenMatrix(parseMatrix(input));
  }

  /** Eigenvalues only, e.g. m.eigenvalues("[[2,1],[1,2]]") -> 3 and 1. */
  static eigenvalues(input: string): EigenValue[] {
    return m.eigen(input).eigenvalues;
  }

  /** Eigenvalue/eigenvector pairs only. */
  static eigenvectors(input: string): EigenPair[] {
    return m.eigen(input).pairs;
  }

  /**
   * Gamma function of an expression, e.g. m.gamma("1/2") is
   * sqrt(pi) exactly and m.gamma("i") approx -0.1549 - 0.4980i.
   * Returns the exact form (TeX and text) when there is one, plus
   * the numeric approximation. Throws CasError at the poles
   * gamma(0), gamma(-1), ....
   */
  static gamma(input: string): { tex: string; text: string; approx: Complex | null } {
    return m.gammaLike(`gamma(${input})`);
  }

  /**
   * Riemann zeta function of an expression, e.g. m.zeta("2") is
   * pi^2/6 exactly, m.zeta("0") is -1/2, m.zeta("-1") is -1/12,
   * and m.zeta("1/2") approx -1.4603545088. Numeric values use
   * Euler-Maclaurin summation with analytic continuation (the
   * functional equation for Re(s) < 0), about 12 significant
   * digits for moderate |s|. Throws CasError at the pole s = 1.
   */
  static zeta(input: string): { tex: string; text: string; approx: Complex | null } {
    return m.gammaLike(`zeta(${input})`);
  }

  /**
   * Factorial extended to the complex plane, z! = Gamma(z + 1):
   * m.factorial("i") approx 0.4980 - 0.1549i, m.factorial("1/2")
   * is sqrt(pi)/2 exactly. Throws CasError at z = -1, -2, ....
   */
  static factorial(input: string): { tex: string; text: string; approx: Complex | null } {
    return m.gammaLike(`(${input})!`);
  }

  private static gammaLike(expression: string): {
    tex: string;
    text: string;
    approx: Complex | null;
  } {
    resetBudget();
    const result = evaluatePods(expression);
    if (!result.ok) throw new CasError(result.error ?? "undefined");
    const pod =
      result.pods.find((p) => p.title === "Result") ??
      result.pods.find((p) => p.title === "Expanded form");
    return {
      tex: pod?.tex ?? expression,
      text: pod?.text ?? expression,
      approx: complexValue(parse(expression)),
    };
  }

  /**
   * Primality of an integer (decimal string or bigint): proven
   * below 2^64 by deterministic Miller-Rabin, Baillie-PSW probable
   * prime above. Returns "prime" | "probable-prime" | "composite".
   */
  static primality(input: string | bigint): "prime" | "probable-prime" | "composite" {
    return primality(typeof input === "bigint" ? input : BigInt(input.trim()));
  }

  /** True when the integer is prime or a Baillie-PSW probable prime. */
  static isPrime(input: string | bigint): boolean {
    return m.primality(input) !== "composite";
  }

  /**
   * Prime factorization of an integer (decimal string or bigint) by
   * trial division, Miller-Rabin / Baillie-PSW, and Pollard-Brent
   * rho under an iteration budget. When the budget runs out on a
   * hard composite the result is explicitly incomplete, with the
   * unfactored composite remainder, never a silent omission.
   */
  static factorInteger(input: string | bigint): Factorization {
    return factorIntegerImpl(typeof input === "bigint" ? input : BigInt(input.trim()));
  }

  /**
   * The largest prime strictly below the integer (decimal string
   * or bigint): { prime, proven, complete }. prime is null with
   * complete: true when none exists (n <= 2), and complete: false
   * when the search span ran out. Above 2^64 the result is a
   * Baillie-PSW probable prime (proven: false).
   */
  static previousPrime(input: string | bigint): AdjacentPrime {
    return previousPrimeImpl(typeof input === "bigint" ? input : BigInt(input.trim()));
  }

  /** The smallest prime strictly above the integer. See previousPrime. */
  static nextPrime(input: string | bigint): AdjacentPrime {
    return nextPrimeImpl(typeof input === "bigint" ? input : BigInt(input.trim()));
  }

  /** pi(x): the number of primes <= x, for x up to 10^7 (bitmap). */
  static primePi(x: number): number {
    return primePi(x);
  }

  /** Parse M language input text into its AST. Throws CasError on bad input. */
  static parse(input: string): Ast {
    return parse(input);
  }

  // Instance access mirrors the statics, so both m.expand(...) and
  // new m().expand(...) work.
  evaluate = m.evaluate;
  expand = m.expand;
  factor = m.factor;
  differentiate = m.differentiate;
  integrate = m.integrate;
  eigen = m.eigen;
  eigenvalues = m.eigenvalues;
  eigenvectors = m.eigenvectors;
  gamma = m.gamma;
  zeta = m.zeta;
  factorial = m.factorial;
  primality = m.primality;
  isPrime = m.isPrime;
  factorInteger = m.factorInteger;
  previousPrime = m.previousPrime;
  nextPrime = m.nextPrime;
  primePi = m.primePi;
  parse = m.parse;
}
