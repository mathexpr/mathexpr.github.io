[**m**](../README.md)

---

[m](../README.md) / AdjacentPrime

# Interface: AdjacentPrime

Defined in: [packages/m/src/prime.ts:320](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L320)

## Properties

### complete

> **complete**: `boolean`

Defined in: [packages/m/src/prime.ts:328](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L328)

False when the search span ran out before finding a prime;
true when the answer (including "none exists") is definite.

---

### prime

> **prime**: `bigint` \| `null`

Defined in: [packages/m/src/prime.ts:322](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L322)

The adjacent prime, or null when none exists / none was found.

---

### proven

> **proven**: `boolean`

Defined in: [packages/m/src/prime.ts:325](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L325)

True when primality is proven (prime < 2^64); false for a
Baillie-PSW probable prime above that.
