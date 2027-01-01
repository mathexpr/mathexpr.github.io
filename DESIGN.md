# Design

## Layers

1. **CAS core** (`src/cas.ts`, public API in `src/index.ts`)
   - No DOM, UI, or MathJax dependency. Pure TypeScript + `bigint`.
   - Parser: natural mathematical notation to an AST (`Ast`).
   - Exact arithmetic: `Rat` (rational numbers on `bigint`).
   - Symbolic algebra: multivariate polynomials (`Poly`) over the rationals —
     expansion, factorization, division, GCD, derivatives, integrals.
   - Analysis of huge values without materializing them, e.g. the last
     digit, last non-zero digit, and trailing zeros of `(10^100)!`.
   - Every operation is budgeted; no input can freeze the caller.
   - `evaluate(input)` returns Wolfram Alpha-style pods
     (`{ title, tex, text, plot? }`). TeX generation lives in the core
     because it is a property of the expression, not of the renderer;
     rendering (MathJax, Neo Euler font) lives in the SPA.
2. **Static SPA** (`index.html`, `src/main.ts`, `src/worker.ts`)
   - Input box, example links, pod rendering, MathJax + Neo Euler.
   - Computation runs in a Web Worker with a hard timeout; the worker
     is terminated and respawned on timeout.
   - The SPA only calls the public API (`evaluate`) from `src/index.ts`.

## Toward a Turing-complete pseudolanguage

The core is structured so it can grow into an interpreter without
rewriting the algebra:

- **Expressions** are already a separate AST (`Ast`) with a parser,
  a simplifier (`simplifyAst`), and evaluators (`toPoly`, `intValue`,
  `approxValue`). A statement layer (assignment, sequencing, `if`,
  loops) can be added as new AST node kinds beside expressions.
- **Environment**: variables are currently free symbols in `Poly`.
  An environment mapping names to values (numbers, polynomials,
  functions) can be threaded through evaluation without changing the
  polynomial representation.
- **Evaluator separation**: parsing, symbolic evaluation, numeric
  evaluation, and TeX generation are separate functions over the same
  AST, so a pseudolanguage evaluator can reuse all of them.
- **Budgets**: the existing computation budget is the natural place
  for step limits in a Turing-complete language, keeping the
  "never freezes" guarantee.

## Tests

`npm test` runs the module tests (`test/cas.test.ts`) directly against
the core API, with no browser involved.
