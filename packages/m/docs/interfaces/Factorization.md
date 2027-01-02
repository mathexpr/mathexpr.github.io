[**m**](../README.md)

---

[m](../README.md) / Factorization

# Interface: Factorization

Defined in: [packages/m/src/prime.ts:46](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L46)

## Properties

### complete

> **complete**: `boolean`

Defined in: [packages/m/src/prime.ts:50](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L50)

True when every factor is accounted for.

---

### factors

> **factors**: \[`bigint`, `number`\][]

Defined in: [packages/m/src/prime.ts:48](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L48)

Prime factors with multiplicities, ascending.

---

### proven

> **proven**: `boolean`

Defined in: [packages/m/src/prime.ts:52](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L52)

True when primality of every factor is proven (all < 2^64).

---

### unfactored

> **unfactored**: `bigint` \| `null`

Defined in: [packages/m/src/prime.ts:54](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L54)

Composite remainder that could not be split within budget.
