import type { Ast } from "../language/ast.ts";
import { type Complex } from "../numeric/complex.ts";
import { type CasResult } from "../pods/evaluate.ts";
import { type EigenPair, type EigenResult, type EigenValue } from "../matrix/matrix.ts";
import { type AdjacentPrime, type Factorization } from "../numeric/prime.ts";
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
export declare class m {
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
    static evaluate(input: string): CasResult;
    /** Compute one independent constant part (for Worker parallelism). */
    static computeConstantPart(bits: number, part: string): bigint;
    /** Install constant parts computed in parallel Workers. */
    static primeConstantParts(bits: number, parts: Record<string, bigint>): void;
    /** Set the direct-call time budget; null disables it (UI clock budgets instead). */
    static setTimeBudgetMs(ms: number | null): void;
    static setFactorialPartialOnly(v: boolean): void;
    static trialLeadingDigits(deadline: number): never;
    /**
     * Expand an expression to a polynomial and return it as plain text,
     * e.g. m.expand("(a+b)^2") === "a^2 + 2ab + b^2".
     * Throws CasError when the expression is not a polynomial
     * (e.g. division by a polynomial, or a huge factorial).
     */
    static expand(input: string): string;
    /**
     * Factor an expression, returning the factored form as TeX,
     * e.g. m.factor("x^2-1") contains "x - 1" and "x + 1".
     * Returns null when no nontrivial factorization is found.
     * Throws CasError when the expression is not a polynomial.
     */
    static factor(input: string): string | null;
    /**
     * Differentiate an expression with respect to a variable
     * (default "x"), returning plain text when the derivative is a
     * polynomial and TeX otherwise.
     */
    static differentiate(input: string, variable?: string): string;
    /**
     * Integrate an expression with respect to a variable (default
     * "x"), returning plain text with "+ C" appended: polynomials,
     * sin/cos/tan/exp/ln of a linear argument, 1/x, a^x, rational
     * functions with distinct linear factors, and more.
     * Throws CasError when no elementary antiderivative is identified.
     */
    static integrate(input: string, variable?: string): string;
    /**
     * Eigenvalues and eigenvectors of a matrix input such as
     * "[[2,1],[1,2]]": exact expressions (TeX and text) with algebraic
     * multiplicities, the characteristic polynomial, and one
     * eigenvector per pair. Rational eigenvalues get an exact rational
     * nullspace basis (free variable set to 1); irrational or complex
     * ones an adjugate column with the eigenvalue substituted (not
     * normalized). Throws CasError on a malformed matrix.
     */
    static eigen(input: string): EigenResult;
    /** Eigenvalues only, e.g. m.eigenvalues("[[2,1],[1,2]]") -> 3 and 1. */
    static eigenvalues(input: string): EigenValue[];
    /** Eigenvalue/eigenvector pairs only. */
    static eigenvectors(input: string): EigenPair[];
    /**
     * Gamma function of an expression, e.g. m.gamma("1/2") is
     * sqrt(pi) exactly and m.gamma("i") approx -0.1549 - 0.4980i.
     * Returns the exact form (TeX and text) when there is one, plus
     * the numeric approximation. Throws CasError at the poles
     * gamma(0), gamma(-1), ....
     */
    static gamma(input: string): {
        tex: string;
        text: string;
        approx: Complex | null;
    };
    /**
     * Riemann zeta function of an expression, e.g. m.zeta("2") is
     * pi^2/6 exactly, m.zeta("0") is -1/2, m.zeta("-1") is -1/12,
     * and m.zeta("1/2") approx -1.4603545088. Numeric values use
     * Euler-Maclaurin summation with analytic continuation (the
     * functional equation for Re(s) < 0), about 12 significant
     * digits for moderate |s|. Throws CasError at the pole s = 1.
     */
    static zeta(input: string): {
        tex: string;
        text: string;
        approx: Complex | null;
    };
    /**
     * Factorial extended to the complex plane, z! = Gamma(z + 1):
     * m.factorial("i") approx 0.4980 - 0.1549i, m.factorial("1/2")
     * is sqrt(pi)/2 exactly. Throws CasError at z = -1, -2, ....
     */
    static factorial(input: string): {
        tex: string;
        text: string;
        approx: Complex | null;
    };
    private static gammaLike;
    /**
     * Primality of an integer (decimal string or bigint): proven
     * below 2^64 by deterministic Miller-Rabin, Baillie-PSW probable
     * prime above. Returns "prime" | "probable-prime" | "composite".
     */
    static primality(input: string | bigint): "prime" | "probable-prime" | "composite";
    /** True when the integer is prime or a Baillie-PSW probable prime. */
    static isPrime(input: string | bigint): boolean;
    /**
     * Prime factorization of an integer (decimal string or bigint) by
     * trial division, Miller-Rabin / Baillie-PSW, and Pollard-Brent
     * rho under an iteration budget. When the budget runs out on a
     * hard composite the result is explicitly incomplete, with the
     * unfactored composite remainder, never a silent omission.
     */
    static factorInteger(input: string | bigint): Factorization;
    /**
     * The largest prime strictly below the integer (decimal string
     * or bigint): { prime, proven, complete }. prime is null with
     * complete: true when none exists (n <= 2), and complete: false
     * when the search span ran out. Above 2^64 the result is a
     * Baillie-PSW probable prime (proven: false).
     */
    static previousPrime(input: string | bigint): AdjacentPrime;
    /** The smallest prime strictly above the integer. See previousPrime. */
    static nextPrime(input: string | bigint): AdjacentPrime;
    /** pi(x): the number of primes <= x, for x up to 10^7 (bitmap). */
    static primePi(x: number): number;
    /** Parse M language input text into its AST. Throws CasError on bad input. */
    static parse(input: string): Ast;
    evaluate: typeof m.evaluate;
    expand: typeof m.expand;
    factor: typeof m.factor;
    differentiate: typeof m.differentiate;
    integrate: typeof m.integrate;
    eigen: typeof m.eigen;
    eigenvalues: typeof m.eigenvalues;
    eigenvectors: typeof m.eigenvectors;
    gamma: typeof m.gamma;
    zeta: typeof m.zeta;
    factorial: typeof m.factorial;
    primality: typeof m.primality;
    isPrime: typeof m.isPrime;
    factorInteger: typeof m.factorInteger;
    previousPrime: typeof m.previousPrime;
    nextPrime: typeof m.nextPrime;
    primePi: typeof m.primePi;
    parse: typeof m.parse;
}
