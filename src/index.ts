// Public API of the computer algebra module.
//
// This module is deliberately decoupled from the static SPA: it has no
// DOM, UI, or MathJax dependency. The SPA (src/main.ts, src/worker.ts)
// is only one possible consumer; the same core can be used from a CLI,
// a server, or a future Turing-complete pseudolanguage interpreter
// (see DESIGN.md).
export {
  CasError,
  Rat,
  Poly,
  parse,
  astTex,
  simplifyAst,
  astDerivative,
  toPoly,
  polyDivide,
  polyGcd,
  factorTex,
  intValue,
  approxValue,
  factorialInfo,
  factorialDigits,
  lastNonZeroDigitOfFactorial,
  lastNonZeroDigitsOfFactorial,
  evaluate,
} from "./cas.ts";
export type { Ast, Pod, CasResult, FactorialInfo } from "./cas.ts";
