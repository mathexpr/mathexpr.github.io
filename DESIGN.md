# Design

## The M language and the `m` module

The input language is the **M language**: a formal language definition
of mathematical expressions. Its implementation is the private npm
module **`m`** (`packages/m/`, `private: true`, never published).
`m` is the formal name, not a placeholder: friendly method names
(`evaluate`, `expand`, `factor`, `differentiate`, `integrate`,
`parse`) on the one-letter class `m`.

## Layers

1. **`m` module** (`packages/m/`, public API in `src/m.ts` / `src/index.ts`)
   - No DOM, UI, or MathJax dependency. Pure TypeScript + `bigint`.
     Usable from local Node.js via `import m from "m"` (workspace
     member; built JS + type declarations in `packages/m/dist/`).
   - Parser (`parser.ts`, `ast.ts`): natural mathematical notation to
     an AST (`Ast`).
   - Exact arithmetic (`rat.ts`): `Rat`, rational numbers on `bigint`.
   - Symbolic algebra (`poly.ts`, `polyops.ts`, `convert.ts`,
     `factor.ts`): multivariate polynomials (`Poly`) over the
     rationals — expansion, factorization, division, GCD, derivatives,
     integrals. Calculus pods use only the main variable
     (`mainVariable` in `symbolic.ts`): the alphabetically first of
     t, u, v, w, x, y, z present, else the alphabetically first
     variable present.
   - Equation solving (`solve.ts`): linear, quadratic, and cubic
     (Cardano, auxiliary quantities defined first) with symbolic
     coefficients, leading coefficient assumed nonzero and stated;
     numeric coefficients get exact rational roots first. Quartic
     formula not implemented; degree >= 5 stated as Abel–Ruffini.
   - Huge-factorial analysis (`factorial.ts`) without materializing
     the number, e.g. the last non-zero digits and trailing zeros of
     `(10^100)!`.
   - Every operation is budgeted (`budget.ts`); no input can freeze
     the caller. Public entry points reset the budget per call.
   - `m.evaluate(input)` returns Wolfram Alpha-style pods as plain
     JSON (`{ ok, pods: [{ title, tex, text, plot? }], error? }`),
     validated against the zod schema in `src/schema.ts`
     (`casResultSchema`, also exported for consumers).
     TeX generation (`tex.ts`) lives in the core because it is a
     property of the expression, not of the renderer; rendering
     (MathJax, Neo Euler font) lives in the SPA.
2. **Static SPA** (`index.html`, `src/main.ts`, `src/worker.ts`)
   - A wrapper around `m.evaluate`: the input box sends its text to a
     Web Worker, the worker calls `m.evaluate(...)`, and the SPA
     renders the returned JSON pods. It adds no computation of its own.
   - Computation runs in a Web Worker with a hard timeout; the worker
     is terminated and respawned on timeout. UI state
     (idle/computing/done/error) is an xstate machine
     (`src/state.ts`); styling is tailwind (`src/styles.css`,
     built to `dist/styles.css`).
   - The page title shows the input, e.g. `(10^100)! - Math`.

The two layers are loosely coupled through the workspace dependency
`"m": "workspace:*"`: the SPA imports only the public API of `m`, and
`m` knows nothing about the SPA.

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

Tests run locally only; there is no test CI on GitHub (the Pages
workflow only deploys). The `m` module's tests live inside the module,
in `packages/m/test/`, mirroring `packages/m/src/` file by file
(`src/parser.ts` → `test/parser.test.ts`, and so on for every source
file): each test file imports its module directly, so the module is
tested standalone (`pnpm --filter m test`, also `nx run m:test`) with
no dependency on the SPA. They cover the public `m` API, API/pod
behaviour, zod schema, and fast-check property tests (expansion
idempotence/commutativity, derivative of integral, exact factorial
digits, schema-valid evaluate JSON), distributed into the mirrored
file of the module they exercise. The repository root `test/` holds
only the SPA tests (the xstate state machine); `pnpm test` at the root
runs both suites.
`pnpm run test:coverage` reports v8 coverage. `pnpm run test:e2e`
runs the playwright E2E tests in `e2e/` against a locally served
build. Stryker mutation testing is configured
(`stryker.config.json`) but deliberately not run. `pnpm run lint`
(oxlint), `pnpm run format:check` (oxfmt), `pnpm run knip`, and
`pnpm run typecheck` (TypeScript 7) cover static checks; nx runs
the same tasks per project (`math`, `m`). The workspace is managed
by pnpm; bun remains only as the SPA bundler.
