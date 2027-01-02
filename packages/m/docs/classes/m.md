[**m**](../README.md)

---

[m](../README.md) / m

# Class: m

Defined in: [packages/m/src/api/m.ts:71](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L71)

The M language implementation: a computer algebra system with
exact rational arithmetic, multivariate polynomials, symbolic
calculus, matrices, sequences, differential equations, and
huge-factorial digit analysis. Every operation is budgeted, so
no input can freeze the caller.

## Example

```ts
import m from "m";

m.expand("(a+b)^2"); // "a^2 + 2ab + b^2"
m.evaluate("(10^100)!"); // JSON result pods
m.integrate("sin(x)"); // "-cos(x) + C"
```

All methods are static; instance access mirrors them, so both
`m.expand(...)` and `new m().expand(...)` work. Inputs are M
language text (ASCII mathematical notation); see the repository
README for the grammar. Unless stated otherwise, methods throw
`CasError` on malformed or unsupported input; `evaluate` never
throws and reports errors in its JSON instead.

## Constructors

### Constructor

> **new m**(): `m`

#### Returns

`m`

## Properties

### differentiate

> **differentiate**: (`input`, `variable`) => `string` = `m.differentiate`

Defined in: [packages/m/src/api/m.ts:278](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L278)

Differentiate an expression with respect to a variable
(default "x"), returning plain text when the derivative is a
polynomial and TeX otherwise.

#### Parameters

##### input

`string`

##### variable?

`string` = `"x"`

#### Returns

`string`

---

### eigen

> **eigen**: (`input`) => [`EigenResult`](../interfaces/EigenResult.md) = `m.eigen`

Defined in: [packages/m/src/api/m.ts:280](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L280)

Eigenvalues and eigenvectors of a matrix input such as
"[[2,1],[1,2]]": exact expressions (TeX and text) with algebraic
multiplicities, the characteristic polynomial, and one
eigenvector per pair. Rational eigenvalues get an exact rational
nullspace basis (free variable set to 1); irrational or complex
ones an adjugate column with the eigenvalue substituted (not
normalized). Throws CasError on a malformed matrix.

#### Parameters

##### input

`string`

#### Returns

[`EigenResult`](../interfaces/EigenResult.md)

---

### eigenvalues

> **eigenvalues**: (`input`) => [`EigenValue`](../interfaces/EigenValue.md)[] = `m.eigenvalues`

Defined in: [packages/m/src/api/m.ts:281](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L281)

Eigenvalues only, e.g. m.eigenvalues("[[2,1],[1,2]]") -> 3 and 1.

#### Parameters

##### input

`string`

#### Returns

[`EigenValue`](../interfaces/EigenValue.md)[]

---

### eigenvectors

> **eigenvectors**: (`input`) => [`EigenPair`](../interfaces/EigenPair.md)[] = `m.eigenvectors`

Defined in: [packages/m/src/api/m.ts:282](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L282)

Eigenvalue/eigenvector pairs only.

#### Parameters

##### input

`string`

#### Returns

[`EigenPair`](../interfaces/EigenPair.md)[]

---

### evaluate

> **evaluate**: (`input`) => `object` = `m.evaluate`

Defined in: [packages/m/src/api/m.ts:275](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L275)

Evaluate an M language input and return the full result as JSON:
`{ ok, pods: [{ title, tex, text, plot?, note? }], error? }`.
This is exactly what the SPA displays: each pod is one titled
section, `tex` its TeX source, `text` a plain-text form, and
`plot` optional `{ x, y }` points (a null entry is a break in
the curve, e.g. tan(x) at an asymptote), `note` optional
supplementary plain text rendered small under the body,
`noteTex` the same as TeX lines when it contains mathematics,
and `details` optional step-by-step solution lines in TeX.
The Input pod is always first; a computed constant is a Result
pod directly after it.
Errors are reported in the
JSON (`ok: false` with an Error pod), never thrown.

#### Parameters

##### input

`string`

#### Returns

`object`

##### error?

> `optional` **error?**: `string`

##### ok

> **ok**: `boolean`

##### pods

> **pods**: `object`[]

---

### expand

> **expand**: (`input`) => `string` = `m.expand`

Defined in: [packages/m/src/api/m.ts:276](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L276)

Expand an expression to a polynomial and return it as plain text,
e.g. m.expand("(a+b)^2") === "a^2 + 2ab + b^2".
Throws CasError when the expression is not a polynomial
(e.g. division by a polynomial, or a huge factorial).

#### Parameters

##### input

`string`

#### Returns

`string`

---

### factor

> **factor**: (`input`) => `string` \| `null` = `m.factor`

Defined in: [packages/m/src/api/m.ts:277](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L277)

Factor an expression, returning the factored form as TeX,
e.g. m.factor("x^2-1") contains "x - 1" and "x + 1".
Returns null when no nontrivial factorization is found.
Throws CasError when the expression is not a polynomial.

#### Parameters

##### input

`string`

#### Returns

`string` \| `null`

---

### factorial

> **factorial**: (`input`) => `object` = `m.factorial`

Defined in: [packages/m/src/api/m.ts:285](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L285)

Factorial extended to the complex plane, z! = Gamma(z + 1):
m.factorial("i") approx 0.4980 - 0.1549i, m.factorial("1/2")
is sqrt(pi)/2 exactly. Throws CasError at z = -1, -2, ....

#### Parameters

##### input

`string`

#### Returns

`object`

##### approx

> **approx**: [`Complex`](../interfaces/Complex.md) \| `null`

##### tex

> **tex**: `string`

##### text

> **text**: `string`

---

### factorInteger

> **factorInteger**: (`input`) => [`Factorization`](../interfaces/Factorization.md) = `m.factorInteger`

Defined in: [packages/m/src/api/m.ts:288](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L288)

Prime factorization of an integer (decimal string or bigint) by
trial division, Miller-Rabin / Baillie-PSW, and Pollard-Brent
rho under an iteration budget. When the budget runs out on a
hard composite the result is explicitly incomplete, with the
unfactored composite remainder, never a silent omission.

#### Parameters

##### input

`string` \| `bigint`

#### Returns

[`Factorization`](../interfaces/Factorization.md)

---

### gamma

> **gamma**: (`input`) => `object` = `m.gamma`

Defined in: [packages/m/src/api/m.ts:283](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L283)

Gamma function of an expression, e.g. m.gamma("1/2") is
sqrt(pi) exactly and m.gamma("i") approx -0.1549 - 0.4980i.
Returns the exact form (TeX and text) when there is one, plus
the numeric approximation. Throws CasError at the poles
gamma(0), gamma(-1), ....

#### Parameters

##### input

`string`

#### Returns

`object`

##### approx

> **approx**: [`Complex`](../interfaces/Complex.md) \| `null`

##### tex

> **tex**: `string`

##### text

> **text**: `string`

---

### integrate

> **integrate**: (`input`, `variable`) => `string` = `m.integrate`

Defined in: [packages/m/src/api/m.ts:279](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L279)

Integrate an expression with respect to a variable (default
"x"), returning plain text with "+ C" appended: polynomials,
sin/cos/tan/exp/ln of a linear argument, 1/x, a^x, rational
functions with distinct linear factors, and more.
Throws CasError when no elementary antiderivative is identified.

#### Parameters

##### input

`string`

##### variable?

`string` = `"x"`

#### Returns

`string`

---

### isPrime

> **isPrime**: (`input`) => `boolean` = `m.isPrime`

Defined in: [packages/m/src/api/m.ts:287](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L287)

True when the integer is prime or a Baillie-PSW probable prime.

#### Parameters

##### input

`string` \| `bigint`

#### Returns

`boolean`

---

### nextPrime

> **nextPrime**: (`input`) => [`AdjacentPrime`](../interfaces/AdjacentPrime.md) = `m.nextPrime`

Defined in: [packages/m/src/api/m.ts:290](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L290)

The smallest prime strictly above the integer. See previousPrime.

#### Parameters

##### input

`string` \| `bigint`

#### Returns

[`AdjacentPrime`](../interfaces/AdjacentPrime.md)

---

### parse

> **parse**: (`input`) => [`Ast`](../type-aliases/Ast.md) = `m.parse`

Defined in: [packages/m/src/api/m.ts:292](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L292)

Parse M language input text into its AST. Throws CasError on bad input.

#### Parameters

##### input

`string`

#### Returns

[`Ast`](../type-aliases/Ast.md)

---

### previousPrime

> **previousPrime**: (`input`) => [`AdjacentPrime`](../interfaces/AdjacentPrime.md) = `m.previousPrime`

Defined in: [packages/m/src/api/m.ts:289](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L289)

The largest prime strictly below the integer (decimal string
or bigint): { prime, proven, complete }. prime is null with
complete: true when none exists (n <= 2), and complete: false
when the search span ran out. Above 2^64 the result is a
Baillie-PSW probable prime (proven: false).

#### Parameters

##### input

`string` \| `bigint`

#### Returns

[`AdjacentPrime`](../interfaces/AdjacentPrime.md)

---

### primality

> **primality**: (`input`) => `"composite"` \| `"prime"` \| `"probable-prime"` = `m.primality`

Defined in: [packages/m/src/api/m.ts:286](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L286)

Primality of an integer (decimal string or bigint): proven
below 2^64 by deterministic Miller-Rabin, Baillie-PSW probable
prime above. Returns "prime" | "probable-prime" | "composite".

#### Parameters

##### input

`string` \| `bigint`

#### Returns

`"composite"` \| `"prime"` \| `"probable-prime"`

---

### primePi

> **primePi**: (`x`) => `number` = `m.primePi`

Defined in: [packages/m/src/api/m.ts:291](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L291)

pi(x): the number of primes <= x, for x up to 10^7 (bitmap).

#### Parameters

##### x

`number`

#### Returns

`number`

---

### zeta

> **zeta**: (`input`) => `object` = `m.zeta`

Defined in: [packages/m/src/api/m.ts:284](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L284)

Riemann zeta function of an expression, e.g. m.zeta("2") is
pi^2/6 exactly, m.zeta("0") is -1/2, m.zeta("-1") is -1/12,
and m.zeta("1/2") approx -1.4603545088. Numeric values use
Euler-Maclaurin summation with analytic continuation (the
functional equation for Re(s) < 0), about 12 significant
digits for moderate |s|. Throws CasError at the pole s = 1.

#### Parameters

##### input

`string`

#### Returns

`object`

##### approx

> **approx**: [`Complex`](../interfaces/Complex.md) \| `null`

##### tex

> **tex**: `string`

##### text

> **text**: `string`

## Methods

### differentiate()

> `static` **differentiate**(`input`, `variable?`): `string`

Defined in: [packages/m/src/api/m.ts:118](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L118)

Differentiate an expression with respect to a variable
(default "x"), returning plain text when the derivative is a
polynomial and TeX otherwise.

#### Parameters

##### input

`string`

##### variable?

`string` = `"x"`

#### Returns

`string`

---

### eigen()

> `static` **eigen**(`input`): [`EigenResult`](../interfaces/EigenResult.md)

Defined in: [packages/m/src/api/m.ts:157](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L157)

Eigenvalues and eigenvectors of a matrix input such as
"[[2,1],[1,2]]": exact expressions (TeX and text) with algebraic
multiplicities, the characteristic polynomial, and one
eigenvector per pair. Rational eigenvalues get an exact rational
nullspace basis (free variable set to 1); irrational or complex
ones an adjugate column with the eigenvalue substituted (not
normalized). Throws CasError on a malformed matrix.

#### Parameters

##### input

`string`

#### Returns

[`EigenResult`](../interfaces/EigenResult.md)

---

### eigenvalues()

> `static` **eigenvalues**(`input`): [`EigenValue`](../interfaces/EigenValue.md)[]

Defined in: [packages/m/src/api/m.ts:163](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L163)

Eigenvalues only, e.g. m.eigenvalues("[[2,1],[1,2]]") -> 3 and 1.

#### Parameters

##### input

`string`

#### Returns

[`EigenValue`](../interfaces/EigenValue.md)[]

---

### eigenvectors()

> `static` **eigenvectors**(`input`): [`EigenPair`](../interfaces/EigenPair.md)[]

Defined in: [packages/m/src/api/m.ts:168](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L168)

Eigenvalue/eigenvector pairs only.

#### Parameters

##### input

`string`

#### Returns

[`EigenPair`](../interfaces/EigenPair.md)[]

---

### evaluate()

> `static` **evaluate**(`input`): `object`

Defined in: [packages/m/src/api/m.ts:87](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L87)

Evaluate an M language input and return the full result as JSON:
`{ ok, pods: [{ title, tex, text, plot?, note? }], error? }`.
This is exactly what the SPA displays: each pod is one titled
section, `tex` its TeX source, `text` a plain-text form, and
`plot` optional `{ x, y }` points (a null entry is a break in
the curve, e.g. tan(x) at an asymptote), `note` optional
supplementary plain text rendered small under the body,
`noteTex` the same as TeX lines when it contains mathematics,
and `details` optional step-by-step solution lines in TeX.
The Input pod is always first; a computed constant is a Result
pod directly after it.
Errors are reported in the
JSON (`ok: false` with an Error pod), never thrown.

#### Parameters

##### input

`string`

#### Returns

`object`

##### error?

> `optional` **error?**: `string`

##### ok

> **ok**: `boolean`

##### pods

> **pods**: `object`[]

---

### expand()

> `static` **expand**(`input`): `string`

Defined in: [packages/m/src/api/m.ts:97](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L97)

Expand an expression to a polynomial and return it as plain text,
e.g. m.expand("(a+b)^2") === "a^2 + 2ab + b^2".
Throws CasError when the expression is not a polynomial
(e.g. division by a polynomial, or a huge factorial).

#### Parameters

##### input

`string`

#### Returns

`string`

---

### factor()

> `static` **factor**(`input`): `string` \| `null`

Defined in: [packages/m/src/api/m.ts:108](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L108)

Factor an expression, returning the factored form as TeX,
e.g. m.factor("x^2-1") contains "x - 1" and "x + 1".
Returns null when no nontrivial factorization is found.
Throws CasError when the expression is not a polynomial.

#### Parameters

##### input

`string`

#### Returns

`string` \| `null`

---

### factorial()

> `static` **factorial**(`input`): `object`

Defined in: [packages/m/src/api/m.ts:200](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L200)

Factorial extended to the complex plane, z! = Gamma(z + 1):
m.factorial("i") approx 0.4980 - 0.1549i, m.factorial("1/2")
is sqrt(pi)/2 exactly. Throws CasError at z = -1, -2, ....

#### Parameters

##### input

`string`

#### Returns

`object`

##### approx

> **approx**: [`Complex`](../interfaces/Complex.md) \| `null`

##### tex

> **tex**: `string`

##### text

> **text**: `string`

---

### factorInteger()

> `static` **factorInteger**(`input`): [`Factorization`](../interfaces/Factorization.md)

Defined in: [packages/m/src/api/m.ts:243](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L243)

Prime factorization of an integer (decimal string or bigint) by
trial division, Miller-Rabin / Baillie-PSW, and Pollard-Brent
rho under an iteration budget. When the budget runs out on a
hard composite the result is explicitly incomplete, with the
unfactored composite remainder, never a silent omission.

#### Parameters

##### input

`string` \| `bigint`

#### Returns

[`Factorization`](../interfaces/Factorization.md)

---

### gamma()

> `static` **gamma**(`input`): `object`

Defined in: [packages/m/src/api/m.ts:179](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L179)

Gamma function of an expression, e.g. m.gamma("1/2") is
sqrt(pi) exactly and m.gamma("i") approx -0.1549 - 0.4980i.
Returns the exact form (TeX and text) when there is one, plus
the numeric approximation. Throws CasError at the poles
gamma(0), gamma(-1), ....

#### Parameters

##### input

`string`

#### Returns

`object`

##### approx

> **approx**: [`Complex`](../interfaces/Complex.md) \| `null`

##### tex

> **tex**: `string`

##### text

> **text**: `string`

---

### integrate()

> `static` **integrate**(`input`, `variable?`): `string`

Defined in: [packages/m/src/api/m.ts:135](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L135)

Integrate an expression with respect to a variable (default
"x"), returning plain text with "+ C" appended: polynomials,
sin/cos/tan/exp/ln of a linear argument, 1/x, a^x, rational
functions with distinct linear factors, and more.
Throws CasError when no elementary antiderivative is identified.

#### Parameters

##### input

`string`

##### variable?

`string` = `"x"`

#### Returns

`string`

---

### isPrime()

> `static` **isPrime**(`input`): `boolean`

Defined in: [packages/m/src/api/m.ts:232](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L232)

True when the integer is prime or a Baillie-PSW probable prime.

#### Parameters

##### input

`string` \| `bigint`

#### Returns

`boolean`

---

### nextPrime()

> `static` **nextPrime**(`input`): [`AdjacentPrime`](../interfaces/AdjacentPrime.md)

Defined in: [packages/m/src/api/m.ts:259](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L259)

The smallest prime strictly above the integer. See previousPrime.

#### Parameters

##### input

`string` \| `bigint`

#### Returns

[`AdjacentPrime`](../interfaces/AdjacentPrime.md)

---

### parse()

> `static` **parse**(`input`): [`Ast`](../type-aliases/Ast.md)

Defined in: [packages/m/src/api/m.ts:269](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L269)

Parse M language input text into its AST. Throws CasError on bad input.

#### Parameters

##### input

`string`

#### Returns

[`Ast`](../type-aliases/Ast.md)

---

### previousPrime()

> `static` **previousPrime**(`input`): [`AdjacentPrime`](../interfaces/AdjacentPrime.md)

Defined in: [packages/m/src/api/m.ts:254](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L254)

The largest prime strictly below the integer (decimal string
or bigint): { prime, proven, complete }. prime is null with
complete: true when none exists (n <= 2), and complete: false
when the search span ran out. Above 2^64 the result is a
Baillie-PSW probable prime (proven: false).

#### Parameters

##### input

`string` \| `bigint`

#### Returns

[`AdjacentPrime`](../interfaces/AdjacentPrime.md)

---

### primality()

> `static` **primality**(`input`): `"composite"` \| `"prime"` \| `"probable-prime"`

Defined in: [packages/m/src/api/m.ts:227](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L227)

Primality of an integer (decimal string or bigint): proven
below 2^64 by deterministic Miller-Rabin, Baillie-PSW probable
prime above. Returns "prime" | "probable-prime" | "composite".

#### Parameters

##### input

`string` \| `bigint`

#### Returns

`"composite"` \| `"prime"` \| `"probable-prime"`

---

### primePi()

> `static` **primePi**(`x`): `number`

Defined in: [packages/m/src/api/m.ts:264](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L264)

pi(x): the number of primes <= x, for x up to 10^7 (bitmap).

#### Parameters

##### x

`number`

#### Returns

`number`

---

### zeta()

> `static` **zeta**(`input`): `object`

Defined in: [packages/m/src/api/m.ts:191](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/api/m.ts#L191)

Riemann zeta function of an expression, e.g. m.zeta("2") is
pi^2/6 exactly, m.zeta("0") is -1/2, m.zeta("-1") is -1/12,
and m.zeta("1/2") approx -1.4603545088. Numeric values use
Euler-Maclaurin summation with analytic continuation (the
functional equation for Re(s) < 0), about 12 significant
digits for moderate |s|. Throws CasError at the pole s = 1.

#### Parameters

##### input

`string`

#### Returns

`object`

##### approx

> **approx**: [`Complex`](../interfaces/Complex.md) \| `null`

##### tex

> **tex**: `string`

##### text

> **text**: `string`
