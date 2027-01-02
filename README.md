# Math

Live site: https://mathinput.github.io/

A computer algebra system in TypeScript: natural mathematical notation, polynomial expansion and factorization, and huge-factorial digit analysis (e.g. `(10^100)!`) without computing the number itself. Results are shown Wolfram Alpha-style, in pods, typeset by MathJax with the Neo Euler font. Computation runs in a Web Worker with a hard timeout and internal budgets, so no input can freeze the page.

## The M language and the `m` module

Philosophically, the input is the **M language**: a formal language definition of mathematical expressions. The M language is ASCII-only for now: non-ASCII characters are ill-defined input and are rejected (write `zeta(s)`, `pi`, `*`, `/`, `-`, not Greek letters or typographic symbols). Its implementation is the private npm module **`m`** in `packages/m/` (not published to npm; `private: true`). The static SPA is only a wrapper around it: the input box sends its text to a Web Worker that calls `m.evaluate(...)` and renders the returned JSON pods.

API documentation (generated once with TypeDoc, in Markdown) is in [packages/m/docs](packages/m/docs/README.md).

`m` also works directly on local Node.js, from anywhere in this repository after `pnpm install`:

```js
import m from "m";

m.expand("(a+b)^2"); // "a^2 + 2ab + b^2"
m.factor("x^2-1"); // "\\left(x - 1\\right)\\left(x + 1\\right)" (TeX, or null)
m.differentiate("x^3"); // "3x^2"
m.integrate("x^2"); // "1/3x^3 + C"
m.eigenvalues("[[2,1],[1,2]]"); // [{ text: "1", ... }, { text: "3", ... }]
m.eigenvectors("[[2,1],[1,2]]"); // eigenvalue/eigenvector pairs
m.gamma("1/2"); // { text: "sqrt(pi)", approx: { re: 1.7724..., im: 0 } }
m.zeta("2"); // { text: "pi^2/6", approx: { re: 1.6449..., im: 0 } }
m.factorial("i"); // z! = Gamma(z + 1): approx { re: 0.4980..., im: -0.1549... }
m.isPrime("1111111111111111111"); // true (proven prime, below 2^64)
m.factorInteger("11111111111111111"); // { factors: [[2071723n, 1], [5363222357n, 1]], complete: true, ... }
m.previousPrime("12"); // { prime: 11n, proven: true, complete: true }
m.nextPrime("1111111111111111111"); // { prime: 1111111111111111171n, ... }
m.primePi(10000000); // 664579
m.evaluate("(10^100)!"); // JSON result pods, exactly what the SPA displays
```

`m.evaluate(input)` returns plain JSON:

```json
{
  "ok": true,
  "pods": [
    { "title": "Input", "tex": "\\left(10^{100}\\right)!", "text": "(10^100)!" },
    {
      "title": "Result",
      "tex": "162940433245933737341793465\\ldots735616000\\ldots000",
      "text": "162940433245933737341793465...73561600...0",
      "note": "(9.95657×10^101 decimal digits)\n(2.49999×10^99 trailing zeroes)",
      "noteTex": [
        "\\left(9.95657\\times 10^{101}\\ \\text{decimal digits}\\right)",
        "\\left(2.49999\\times 10^{99}\\ \\text{trailing zeroes}\\right)"
      ]
    }
  ]
}
```

### Pods

| Field                | Meaning                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `title`              | Pod title                                                                                      |
| `tex`                | TeX source of the body                                                                         |
| `text`               | Plain-text form of the body                                                                    |
| `plot` (optional)    | `{x, y}` points; a `null` entry breaks the curve, e.g. `tan(x)` at its asymptotes              |
| `note` (optional)    | Supplementary plain text, rendered small under the body                                        |
| `noteTex` (optional) | The same as TeX lines, when it contains mathematics                                            |
| `details` (optional) | Step-by-step solution lines in TeX, rendered in a full-width details disclosure under the body |

- The `Input` pod is always first, even for input that does not parse.
- A computed constant value is a `Result` pod directly after it (`1+1` gives Result `2`); a Result identical to the Input is omitted (`sqrt(2)` goes straight to Decimal approximation), and an exact Result gets no Decimal approximation restating it (`e^(i pi)` is Result `-1`).
- `Expanded form` is for algebraic expressions with free variables only, and is omitted when the input is already expanded (`x^2-1=0` gets none).
- Division by zero is Result `(undefined)` (`0/0`, `1/0`), with no Note.
- Expression simplification (reduction, common denominators, exponent laws, cancellation) appears as Simplified form, or as Result when it collapses to a constant: `x^2*x^3` → `x^5`, `1/x+1/y` → `(y+x)/(xy)`, `exp(x)*exp(x)` → `exp(2x)`, `sqrt(x)^2` → `x`, `x/x` → Result `1`.
- Errors come back as `{ "ok": false, "pods": [...], "error": "..." }`, never thrown.
- Lower-level building blocks (`parse`, `Rat`, `Poly`, `factorTex`, factorial analysis, ...) are also exported as named exports from `m`.

### Constants and functions

- Constants: `pi`, `tau` (exactly `2pi`; `tau/2` gives `pi`), `phi` (the golden ratio `(1+sqrt(5))/2`), `e`, and `i`, the imaginary unit (`i^2 = -1`), a constant and never a variable, so it cannot be an unknown or a calculus variable.
- `log` and `ln` are both the natural logarithm (base `e`).
- Trigonometric: `sin`, `cos`, `tan`, `csc`, `sec`, `cot`; inverse: `arcsin`, `arccos`, `arctan`, `arccsc`, `arcsec`, `arccot` (aliases `asin`, `acos`, `atan`, `acsc`, `asec`, `acot`); hyperbolic: `sinh`, `cosh`, `tanh`, `csch`, `sech`, `coth`. All have numeric values (complex included), derivatives, and indefinite integrals where elementary.
- Absolute value: `abs(x)` or `|x|`.
- Complex numbers are recognized everywhere. Exact Gaussian-rational arithmetic is used where possible (`(1+i)^2 = 2i`, `1/(1+i) = 1/2 - (1/2)i`, `sqrt(3+4i) = 2 + i`, `sqrt(i) = (1+i)/sqrt(2)`, `exp(i*pi) = -1`, `sin(i) = i*sinh(1)`), with a decimal approximation alongside; coefficients and matrix entries may involve `i` (`ix+1=0` gives `x = i`, `[[i,0],[0,1]]` has eigenvalues `1` and `i`).

### Sequences

A comma-separated list of exact rational terms, optionally ending in `...`, is a sequence. Pods: Input, Sequence identification (when named), Closed form, Continuation (the following terms, ending in `...`), Recurrence relation. The first given term is `a_0`.

- `1, 1, 2, 3, 5, 8, ...` is identified as the Fibonacci numbers, with Binet's formula written out in full (no undefined constant), the recurrence `a_n = a_{n-1} + a_{n-2}` with its initial values, and Continuation `13, 21, 34, 55, ...`.
- Polynomial, geometric, factorial-like, Catalan, derangement (subfactorial), and constant-coefficient linear-recurrence sequences are identified the same way.

### Differential equations

Ordinary differential equations in prime notation are solved with a step-by-step solution in the Solution pod's `details`; arbitrary constants are `C_1, C_2, ...`.

- `y'' = -y` gives `y = C_1 cos(x) + C_2 sin(x)` by the characteristic equation.
- Initial conditions determine the constants, including at a singular point: `(x^2 y')'/x^2 = -1, y(0) = 1, y'(0) = 0` gives `y = 1 - x^2/6`, the singular homogeneous term forcing its constant to 0.
- Covered: separable first-order equations (`y' = y` by separation of variables), linear constant-coefficient equations (real, repeated, and complex characteristic roots; polynomial right-hand sides by undetermined coefficients, others by variation of parameters), first-order linear equations by integrating factor, `y'' = f(x)` by integrating twice, reduction-of-order equations `y'' + (k/x) y' = f(x)`, and Euler equations.

### Plots

- Expressions containing a trigonometric function get a Plots pod sampled numerically over `[-5, 5]` in their sole free variable (`sin(x)`, `sin(x)+cos(2x)`, `tan(x)`; no graph when another free variable remains, as in `sin(x)+y`), as do single-variable polynomials.
- Equations `y = f(x)` (and `x = f(y)`) get their graph: `y = x`, `y = x^2`.

### Factorial and gamma

- The factorial extends to the complex plane as `z! = Gamma(z + 1)`; `gamma(z)` (also `Gamma(z)`) is recognized.
- A top-level gamma input shows its Factorial form (`gamma(6)` shows `5!`, `gamma(z)` shows `(z - 1)!`, and even the poles convert: `gamma(0)` shows `(-1)!`); a factorial shows its Gamma form only when the argument is not a natural number (`x!` shows `Gamma(x + 1)`, `(1/2)!` shows `Gamma(3/2)`, `(-1)!` shows `Gamma(0)`; a pure natural factorial such as `5!` needs no Gamma form).
- A huge natural factorial is a Result in abbreviated digit form (`(10^100)!` gives `162940433245933737341793465...73561600...0`: first 27 digits, last non-zero digits, trailing zeroes), with the digit count and trailing-zero count in scientific notation appended as a small TeX-rendered note (`(9.95657×10^101 decimal digits)`, `(2.49999×10^99 trailing zeroes)`).
- `i! = Gamma(1+i) approx 0.498015668118 - 0.154949828302i`, `(1/2)! = sqrt(pi)/2`, `gamma(1/2) = sqrt(pi)`; `(-1)!`, `gamma(0)` and the other poles are explicitly undefined.

### Zeta

The Riemann zeta function is recognized as `zeta(s)`:

- Exact values at `zeta(0) = -1/2`, negative integers (`zeta(-1) = -1/12`, trivial zeros at negative even integers), and positive even integers (`zeta(2) = pi^2/6`, `zeta(4) = pi^4/90`, via Bernoulli numbers).
- A pole at `zeta(1)`, stated explicitly.
- Numeric values elsewhere by Euler-Maclaurin summation with analytic continuation (the functional equation for `Re(s) < 0`), about 12 significant digits for moderate `|s|` (`zeta(1/2) approx -1.46035450881`, `zeta(3) approx 1.20205690316`, `zeta(1/2 + 14.134725141734693i) approx 0` at the first nontrivial zero).
- `zeta(x)` gets a Dirichlet-series expansion pod and a plot.

### Calculus

- Calculus pods show the operation itself on the left-hand side (e.g. `d/dx (x^3) = 3x^2`, `\int (x^2) dx = 1/3 x^3 + C`, `\int (sin(x)) dx = -cos(x) + C`), only for the main variable: the alphabetically first of `t, u, v, w, x, y, z` that occurs in the expression (so `(x+y)^3` differentiates with respect to `x` alone), falling back to the alphabetically first variable present when none of those occurs.
- Indefinite integrals cover polynomials, `sin`/`cos`/`tan`/`exp`/`ln`/`log`/`sqrt` of a linear argument, `1/x`, `a^x`, rational functions with distinct linear factors, `1/(x^2+1)`, polynomial times `sin`/`cos`/`exp` by parts, `x*ln(x)`, and `sin(x)^2`/`cos(x)^2`/`tan(x)^2`; an integral with no identified elementary form is omitted rather than guessed.

### Equations

- Equations with symbolic coefficients are solved assuming the leading coefficient is nonzero and stating that assumption in the result: linear and quadratic by formula (e.g. `ax^2+bx+c=0` gives the two roots `x = (-b + sqrt(b^2 - 4ac))/(2a)` and `x = (-b - sqrt(b^2 - 4ac))/(2a)`, one per line, assuming `a != 0`), cubic by Cardano's formula written out in full, quartic by Ferrari's formula likewise (`ax^4+bx^3+cx^2+dx+e=0` gives four roots, assuming `a != 0`).
- The solutions pod is titled Solutions. Multiple solutions are always listed one per line (newline-separated text, each root its own display equation so long roots wrap mid-expression; a `±` pair is two lines).
- No auxiliary variables are introduced: each root is written as `x = ...` using only the coefficients present in the input (for `ax^3+bx^2+cx+d=0`, only `a`, `b`, `c`, `d`, numbers, arithmetic and radicals; the primitive cube roots of unity appear as `(-1 ± sqrt(-3))/2`), however long the expression becomes.
- Numeric coefficients get exact rational roots first, and a numeric cubic with no rational root uses the same written-out Cardano form.
- Degree 5 or higher has no general solution by radicals (Abel–Ruffini), stated in the result.

### Matrices

- Matrix arithmetic is supported: addition, subtraction, multiplication (matrix and scalar, juxtaposition included), division by a scalar, and integer powers including the inverse (`[[1,2],[3,4]] + [[5,6],[7,8]]`, `2[[1,2],[3,4]]`, `[[1,2],[3,4]]^2`, `[[1,2],[3,4]]^-1`); rectangular matrices up to 4x4 are accepted, and a square result also gets Determinant and Trace pods.
- Matrices are written `[[1,2],[3,4]]` (square, at most 4x4) and get determinant, trace, characteristic polynomial, eigenvalues and eigenvectors pods: numeric 2x2 and 3x3 matrices exactly (rational roots first, then the quadratic formula or written-out Cardano), symbolic 2x2 matrices by the trace/determinant formula in the entries themselves, symbolic 3x3 eigenvalues written out from the characteristic coefficients.
- Eigenvectors for rational eigenvalues are an exact rational nullspace basis (free variable set to 1, geometric multiplicity stated when it is smaller than the algebraic multiplicity); for irrational or complex eigenvalues, an adjugate column of `A - lambda I` with the eigenvalue expression substituted, not normalized.
- `m.eigen(input)` returns the same data structured, with numeric approximations for numeric matrices; `m.eigenvalues` and `m.eigenvectors` return the respective parts.

### Integers and primes

- Integer pods, in order: Prime factorization, Divisors (with the count in parentheses, e.g. `1, 2, 3, 6, 7, 14, 21, 42 (8 divisors)`), Previous prime, Next prime, Base conversions (binary, octal, and hexadecimal in a table), and Roman numerals last (only up to 9999).
- Positive integer inputs get Previous prime and Next prime pods (the neighbouring primes, not the input itself when it is prime; when no adjacent prime exists, as for the previous prime of n <= 2, the pod is simply omitted, never shown as `none`; up to 300 digits, above 2^64 labelled Baillie-PSW probable prime).
- Integer inputs up to 100 digits always get a Prime factorization pod: primality is proven below 2^64 by deterministic Miller-Rabin (Sinclair's seven bases), tested above that by Baillie-PSW plus extra Miller-Rabin bases and reported as probable prime (no counterexample is known), and composites are split by Pollard-Brent rho under an iteration budget; when the budget runs out on a hard composite the pod states that the factorization is incomplete and shows the unfactored composite remainder, rather than omitting it or calling it prime.
- Small primes up to 10^7 are stored in a mod-210 wheel bitmap (only the 48 residues coprime to 2*3*5*7, one bit each, 285,720 bytes), sieved lazily on first use (~20 ms once) instead of embedded in the bundle; it serves trial division, small primality, pi(x), and adjacent-prime search (bitmap scan up to 10^7, segmented sieve with bitmap filter primes beyond).

## Layout

- `packages/m/` — the `m` module (private npm package, workspace member), split into units each with an `index.ts` barrel; `test/` mirrors `src/` file by file
  - `src/index.ts` — public API surface; `src/api/m.ts` — class `m` (`evaluate`, `expand`, `factor`, `differentiate`, `integrate`, `eigen`, `eigenvalues`, `eigenvectors`, `gamma`, `zeta`, `factorial`, `primality`, `isPrime`, `factorInteger`, `parse`)
  - `src/language/` — M language AST, parser, TeX generation (`ast.ts`, `parser.ts`, `tex.ts`)
  - `src/algebra/` — exact rationals, multivariate polynomials, division/GCD, AST-to-polynomial conversion, factorization (`rat.ts`, `poly.ts`, `polyops.ts`, `convert.ts`, `factor.ts`)
  - `src/calculus/` — differentiation/integration/simplification, equation solving (linear/quadratic/cubic/quartic written out in full), ODEs with step-by-step solutions (`symbolic.ts`, `solve.ts`, `ode.ts`)
  - `src/numeric/` — exact/approximate values, complex numbers, Riemann zeta, huge-factorial digit algorithms, primality/factorization/adjacent primes (mod-210 wheel bitmap, Miller-Rabin, Baillie-PSW, Pollard-Brent rho), plot sampling (`values.ts`, `complex.ts`, `zeta.ts`, `factorial.ts`, `prime.ts`, `plot.ts`)
  - `src/matrix/` — matrices `[[1,2],[3,4]]`: arithmetic, determinant, characteristic polynomial, eigenvalues/eigenvectors (`matrix.ts`)
  - `src/pods/` — result pods (the `m.evaluate` JSON), zod schema (`casResultSchema`; `evaluate` validates its own output), sequence identification (`evaluate.ts`, `pods.ts`, `schema.ts`, `sequence.ts`)
  - `src/core/` — computation budgets (`budget.ts`)
  - `docs/` — API documentation generated once with TypeDoc, in Markdown
  - `dist/` — built JS + type declarations (`pnpm exec nx build m`)
- `app/` — Next.js (React) front end, statically exported for GitHub Pages (wrapper around `m.evaluate`); `src/worker.ts` is the Web Worker entry, `src/i18n.ts` the UI translations, `src/styles.css` its tailwind stylesheet. MathJax is stored locally in the project (the `mathjax` npm package, copied to `public/mathjax/` at build time), never loaded from a CDN
- `packages/m/test/` — the `m` module's vitest unit/property tests, mirroring `packages/m/src/` file by file (`src/language/parser.ts` → `test/language/parser.test.ts`); they import the `m` sources directly and run standalone with `pnpm --filter m test`, with no dependency on the SPA
- `e2e/` — playwright E2E tests

## Layers

1. **`m` module** (`packages/m/`, public API in `src/api/m.ts` / `src/index.ts`)
   - No DOM, UI, or MathJax dependency. Pure TypeScript + `bigint`, usable from local Node.js via `import m from "m"` (workspace member; built JS + type declarations in `packages/m/dist/`). `m` is the formal name, not a placeholder: friendly method names on the one-letter class `m`.
   - Parser (`parser.ts`, `ast.ts`): natural mathematical notation to an AST (`Ast`). Exact arithmetic (`rat.ts`): `Rat`, rational numbers on `bigint`. Symbolic algebra (`poly.ts`, `polyops.ts`, `convert.ts`, `factor.ts`): multivariate polynomials (`Poly`) over the rationals — expansion, factorization, division, GCD, derivatives, integrals.
   - Huge-factorial analysis (`factorial.ts`) without materializing the number. Every operation is budgeted (`budget.ts`); no input can freeze the caller, and public entry points reset the budget per call.
   - `m.evaluate(input)` returns Wolfram Alpha-style pods as plain JSON, validated against the zod schema in `src/schema.ts` (`casResultSchema`, also exported for consumers). TeX generation (`tex.ts`) lives in the core because it is a property of the expression, not of the renderer; rendering (MathJax, stored locally) lives in the front end.
2. **Next.js front end** (`app/`, `src/worker.ts`)
   - A wrapper around `m.evaluate`: the input box sends its text to a Web Worker, the worker calls `m.evaluate(...)`, and the front end renders the returned JSON pods. It adds no computation of its own.
   - Computation runs in a Web Worker with a hard timeout; the worker is terminated and respawned on timeout. Navigation never reloads the page (pushState throughout) and a service worker (`public/sw.js`) caches the app shell and MathJax for offline use; styling is tailwind (`src/styles.css`). The page title shows the input, e.g. `(10^100)! - Math`. Results are a centered narrow column (max-width 40rem), left-aligned.

The two layers are loosely coupled through the workspace dependency `"m": "workspace:*"`: the front end imports only the public API of `m`, and `m` knows nothing about the front end.

## Toward a Turing-complete pseudolanguage

The core is structured so it can grow into an interpreter without rewriting the algebra:

- **Expressions** are already a separate AST (`Ast`) with a parser, a simplifier (`simplifyAst`), and evaluators (`toPoly`, `intValue`, `approxValue`). A statement layer (assignment, sequencing, `if`, loops) can be added as new AST node kinds beside expressions.
- **Environment**: variables are currently free symbols in `Poly`. An environment mapping names to values (numbers, polynomials, functions) can be threaded through evaluation without changing the polynomial representation.
- **Evaluator separation**: parsing, symbolic evaluation, numeric evaluation, and TeX generation are separate functions over the same AST, so a pseudolanguage evaluator can reuse all of them.
- **Budgets**: the existing computation budget is the natural place for step limits in a Turing-complete language, keeping the "never freezes" guarantee.

## Development

The workspace is managed by pnpm (`pnpm-workspace.yaml`; dependencies are `^` ranges at their latest versions, `pnpm outdated -r` empty). Tasks are Nx targets in `project.json` (root `math` project and `packages/m/project.json` for `m`); `package.json` scripts hold only `test*` and `mutate`. Bun is used only to bundle the Web Worker. Tests run locally only: there is no test CI on GitHub (the Pages workflow only deploys the static export in `out/`).

```sh
pnpm install
pnpm exec nx build        # m (tsc) + local MathJax + worker bundle + next build (static export)
pnpm exec nx dev          # Next.js dev server
pnpm exec nx serve        # serve the static export on http://localhost:4173
pnpm exec nx test         # vitest: m module tests (packages/m/test)
pnpm exec nx test-changed # only tests related to uncommitted changes
pnpm exec nx test m       # the m module's tests alone, standalone
pnpm exec nx test-coverage
pnpm exec nx e2e          # playwright (needs: pnpm exec playwright install chromium)
pnpm exec nx check        # typecheck + lint + check-format
pnpm exec nx check-exports # knip: unused files/exports/dependencies
pnpm exec nx format       # oxfmt
```

- The `m` module's tests live inside the module, in `packages/m/test/`, mirroring `packages/m/src/` file by file (`src/language/parser.ts` → `test/language/parser.test.ts`, and so on for every source file): each test file imports its module directly, so the module is tested standalone (`pnpm --filter m test`, also `pnpm exec nx test m`) with no dependency on the front end. They cover the public `m` API, pod behaviour, the zod schema, and fast-check property tests (expansion idempotence/commutativity, derivative of integral, exact factorial digits, schema-valid evaluate JSON), distributed into the mirrored file of the module they exercise. Expected values come from the specification and mathematical facts, never from the implementation's current output; tests construct their own fixtures and pass in a fresh worktree with no build behind them.
- Test workers are reused across files (`isolate: false`): the tests are pure and share no mutable fixtures, so per-file isolation was pure startup cost.
- `pnpm exec nx e2e` runs the playwright E2E tests in `e2e/` against a locally served build.
- Stryker mutation testing is configured (`stryker.config.json`, `pnpm exec nx test-mutation`) but deliberately not run: it is heavy, so it stays opt-in and local.
- TypeScript is strict, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; do not weaken compiler options to silence errors.

## Input language (formal language only)

Natural-language questions are not accepted. Input is a formal language with natural mathematical notation, ASCII-only:

```
input    := equation | expression ["="] | sequence | ode
                                       (a trailing "=" is accepted:
                                       1+1= means 1+1; not after an
                                       equation)
equation := expression "=" expression  (y = f(x) also gets its graph)
sequence := term ("," term)+ ["..."]  (exact rational terms; at
                                       least 3 with "...", else 4)
ode      := expression "=" expression ["," initial-condition]*
                                       (with y', y'', y''' or dy/dx,
                                       d^2y/dx^2; initial conditions
                                       y(0) = 1, y'(0) = 0)
expression := term (("+" | "-") term)*
term     := factor (("*" | "/" | juxtaposition) factor)*
                                       (juxtaposition is implicit
                                       multiplication: 2x, 2(x+1), 2|x|)
factor   := ("-" | "+") factor | postfix ("^" factor)?
postfix  := atom "!"*
atom     := number | variable | constant | "(" expression ")"
          | "|" expression "|"        (absolute value, also abs(x))
          | function "(" arguments ")"
          | "[[" rows "]]"            (matrix: rows of comma-separated
                                       entries, square, at most 4x4,
                                       e.g. [[1,2],[3,4]])
constant := pi | tau | phi | e | i    (tau = 2pi, phi = (1+sqrt(5))/2,
                                       i the imaginary unit; constants,
                                       never variables)
function := sqrt | exp | log | ln | abs | gamma | Gamma | zeta
          | sin | cos | tan | csc | sec | cot
          | arcsin | arccos | arctan | arccsc | arcsec | arccot
          | asin | acos | atan | acsc | asec | acot   (aliases)
          | sinh | cosh | tanh | csch | sech | coth
          | gcd | lcm | binom | sum | product | limit
          | factor | expand | differentiate | integrate | solve
```

- `log` and `ln` are both the natural logarithm (base `e`).
- Function names must be immediately followed by `(`: write `factor(x^2-1)`, not `factor x^2-1`. Bare expressions are still expanded and factored automatically in the result pods.
