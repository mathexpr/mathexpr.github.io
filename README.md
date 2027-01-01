# Math

Live site: https://mathexpr.github.io/

A computer algebra system in TypeScript: natural mathematical notation, polynomial expansion and factorization, and huge-factorial digit analysis (e.g. `(10^100)!`) without computing the number itself. Results are shown Wolfram Alpha-style, in pods, typeset by MathJax with the Neo Euler font. Computation runs in a Web Worker with a hard timeout and internal budgets, so no input can freeze the page.

- `src/cas.ts` — parser, exact rationals, multivariate polynomials, factorization, factorial digit algorithms
- `src/main.ts`, `src/worker.ts` — static SPA UI
- `test/cas.test.ts` — `npm test`
- Build: `bun run build`, then serve the repository root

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
