[**m**](../README.md)

---

[m](../README.md) / AdjacentPrime

# Interface: AdjacentPrime

Defined in: [packages/m/src/numeric/prime.ts:320](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L320)

## Properties

### complete

> **complete**: `boolean`

Defined in: [packages/m/src/numeric/prime.ts:328](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L328)

False when the search span ran out before finding a prime;
true when the answer (including "none exists") is definite.

---

### prime

> **prime**: `bigint` \| `null`

Defined in: [packages/m/src/numeric/prime.ts:322](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L322)

The adjacent prime, or null when none exists / none was found.

---

### proven

> **proven**: `boolean`

Defined in: [packages/m/src/numeric/prime.ts:325](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L325)

True when primality is proven (prime < 2^64); false for a
Baillie-PSW probable prime above that.
