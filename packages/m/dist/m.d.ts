import type { Ast } from "./ast.ts";
import { type CasResult } from "./evaluate.ts";
export declare class m {
    /**
     * Evaluate an M language input and return the full result as JSON:
     * `{ ok, pods: [{ title, tex, text, plot? }], error? }`.
     * This is exactly what the SPA displays: each pod is one titled
     * section, `tex` its TeX source, `text` a plain-text form, and
     * `plot` optional `{ x, y }` points. Errors are reported in the
     * JSON (`ok: false` with an Error pod), never thrown.
     */
    static evaluate(input: string): CasResult;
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
     * Integrate a polynomial expression with respect to a variable
     * (default "x"), returning plain text with "+ C" appended.
     * Throws CasError when the expression is not a polynomial.
     */
    static integrate(input: string, variable?: string): string;
    /** Parse M language input text into its AST. Throws CasError on bad input. */
    static parse(input: string): Ast;
    evaluate: typeof m.evaluate;
    expand: typeof m.expand;
    factor: typeof m.factor;
    differentiate: typeof m.differentiate;
    integrate: typeof m.integrate;
    parse: typeof m.parse;
}
export default m;
