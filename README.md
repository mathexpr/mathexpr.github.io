# Math

Live site: https://mathexpr.github.io/

A computer algebra system in TypeScript: natural mathematical notation, polynomial expansion and factorization, and huge-factorial digit analysis (e.g. `(10^100)!`) without computing the number itself. Results are shown Wolfram Alpha-style, in pods, typeset by MathJax with the Neo Euler font. Computation runs in a Web Worker with a hard timeout and internal budgets, so no input can freeze the page.

## The M language and the `m` module

Philosophically, the input is the **M language**: a formal language definition of mathematical expressions (grammar below). Its implementation is the private npm module **`m`** in `packages/m/` (not published to npm; `private: true`). The static SPA is only a wrapper around it: the input box sends its text to a Web Worker that calls `m.evaluate(...)` and renders the returned JSON pods.

`m` also works directly on local Node.js, from anywhere in this repository after `pnpm install`:

```js
import m from "m";

m.expand("(a+b)^2"); // "a^2 + 2ab + b^2"
m.factor("x^2-1"); // "\\left(x - 1\\right)\\left(x + 1\\right)" (TeX, or null)
m.differentiate("x^3"); // "3x^2"
m.integrate("x^2"); // "1/3x^3 + C"
m.evaluate("(10^100)!"); // JSON result pods, exactly what the SPA displays
```

`m.evaluate(input)` returns plain JSON:

```json
{
  "ok": true,
  "pods": [
    { "title": "Input", "tex": "\\left(10^{100}\\right)!", "text": "(10^100)!" },
    { "title": "Last non-zero digits", "tex": "\\ldots 735616", "text": "...735616" }
  ]
}
```

Each pod has `title`, `tex` (TeX source), `text` (plain-text form), and optionally `plot` (`{x, y}` points). Calculus pods show the operation itself on the left-hand side (e.g. `d/dx (x^3) = 3x^2`, `\int (x^2) dx = 1/3 x^3 + C`), only for the main variable: the alphabetically first of `t, u, v, w, x, y, z` that occurs in the expression (so `(x+y)^3` differentiates with respect to `x` alone), falling back to the alphabetically first variable present when none of those occurs. Equations with symbolic coefficients are solved assuming the leading coefficient is nonzero and stating that assumption in the result: linear and quadratic by formula (e.g. `ax^2+bx+c=0` gives `x = (-b ± sqrt(b^2 - 4ac))/(2a)` assuming `a != 0`), cubic by Cardano's formula with the auxiliary quantities `alpha = b/a`, `beta = c/a`, `gamma = d/a`, `p`, `q`, `Delta`, `u`, `v` defined before the three roots. Numeric coefficients get exact rational roots first (a numeric cubic with no rational root uses Cardano with exact rational `p`, `q`, `Delta`). The quartic formula (Ferrari) is not implemented, and degree 5 or higher has no general solution by radicals (Abel–Ruffini); both are stated in the result. Errors come back as `{ "ok": false, "pods": [...], "error": "..." }`, never thrown. Lower-level building blocks (`parse`, `Rat`, `Poly`, `factorTex`, factorial analysis, ...) are also exported as named exports from `m`.

## Layout

- `packages/m/` — the `m` module (private npm package, workspace member)
  - `src/m.ts` — public API: class `m` (`evaluate`, `expand`, `factor`, `differentiate`, `integrate`, `parse`)
  - `src/parser.ts`, `src/ast.ts` — M language parser and AST
  - `src/rat.ts`, `src/poly.ts`, `src/polyops.ts`, `src/convert.ts`, `src/factor.ts` — exact rationals, multivariate polynomials, division/GCD, AST-to-polynomial conversion, factorization
  - `src/factorial.ts` — huge-factorial digit algorithms
  - `src/evaluate.ts`, `src/pods.ts` — result pods (the `m.evaluate` JSON)
  - `src/solve.ts` — algebraic equation solving (linear/quadratic/cubic, symbolic coefficients)
  - `src/symbolic.ts`, `src/values.ts`, `src/tex.ts`, `src/budget.ts` — calculus/simplification, exact/approximate values, TeX generation, computation budgets
  - `src/schema.ts` — zod schema for the `m.evaluate` JSON (`casResultSchema`); `evaluate` validates its own output
  - `dist/` — built JS + type declarations (`pnpm run build:m`)
- `index.html`, `src/main.ts`, `src/worker.ts` — static SPA (wrapper around `m.evaluate`); `src/state.ts` is its xstate state machine (idle/computing/done/error), `src/styles.css` its tailwind stylesheet
- `packages/m/test/` — the `m` module's vitest unit/property tests, mirroring `packages/m/src/` file by file (`src/parser.ts` → `test/parser.test.ts`); they import the `m` sources directly and run standalone with `pnpm --filter m test`, with no dependency on the SPA
- `test/` — SPA tests only (the xstate state machine); `e2e/` — playwright E2E tests

## Development

The workspace is managed by pnpm (`pnpm-workspace.yaml`, versions pinned in `package.json`); nx runs the workspace tasks. Bun is still used only to bundle the SPA. Tests run locally only: there is no test CI on GitHub (the Pages workflow only deploys).

```sh
pnpm install
pnpm run build        # m (tsc) + SPA bundle (bun) + tailwind CSS
pnpm run serve        # serve the repository root on http://localhost:4173
pnpm test             # vitest: m module tests (packages/m/test) + SPA tests (test/)
pnpm --filter m test  # the m module's tests alone, standalone
pnpm run test:coverage
pnpm run test:e2e     # playwright (needs: pnpm exec playwright install chromium)
pnpm run lint         # oxlint
pnpm run format       # oxfmt (format:check to verify)
pnpm run knip         # unused files/exports/dependencies
pnpm run typecheck    # TypeScript 7
pnpm exec nx run-many -t build   # same tasks through nx (math, m projects)
```

Stryker mutation testing is configured (`stryker.config.json`, `pnpm run test:mutation`) but not run: it is heavy, so it stays opt-in and local.

## Input language (formal language only)

Natural-language questions are not accepted. Input is a formal language
with natural mathematical notation:

```
input    := equation | expression
equation := expression "=" expression
expression := term (("+" | "-") term)*
term     := factor (("*" | "/" | juxtaposition) factor)*
factor   := ("-" | "+") factor | postfix ("^" factor)?
postfix  := atom "!"*
atom     := number | variable | "pi" | "(" expression ")"
          | function "(" arguments ")"
          | "[[" rows "]]"            (matrix)
function := sqrt | sin | cos | tan | exp | log | ln | abs
          | gcd | lcm | binom | sum | product | limit
          | factor | expand | differentiate | integrate | solve
```

Function names must be immediately followed by `(`: write
`factor(x^2-1)`, not `factor x^2-1`. Bare expressions are still
expanded and factored automatically in the result pods.
