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

import type { Ast } from "./ast.ts";
import { resetBudget } from "./budget.ts";
import { toPoly } from "./convert.ts";
import { evaluate as evaluatePods, type CasResult } from "./evaluate.ts";
import { factorTex } from "./factor.ts";
import {
  eigen as eigenMatrix,
  parseMatrix,
  type EigenPair,
  type EigenResult,
  type EigenValue,
} from "./matrix.ts";
import { parse } from "./parser.ts";
import { astDerivative, simplifyAst } from "./symbolic.ts";
import { astTex } from "./tex.ts";

export class m {
  /**
   * Evaluate an M language input and return the full result as JSON:
   * `{ ok, pods: [{ title, tex, text, plot? }], error? }`.
   * This is exactly what the SPA displays: each pod is one titled
   * section, `tex` its TeX source, `text` a plain-text form, and
   * `plot` optional `{ x, y }` points. Errors are reported in the
   * JSON (`ok: false` with an Error pod), never thrown.
   */
  static evaluate(input: string): CasResult {
    return evaluatePods(input);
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
   * Integrate a polynomial expression with respect to a variable
   * (default "x"), returning plain text with "+ C" appended.
   * Throws CasError when the expression is not a polynomial.
   */
  static integrate(input: string, variable = "x"): string {
    resetBudget();
    return `${toPoly(parse(input)).integral(variable).toString()} + C`;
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
  parse = m.parse;
}
