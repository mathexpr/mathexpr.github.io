[**m**](../README.md)

---

[m](../README.md) / Factorization

# Interface: Factorization

Defined in: [packages/m/src/numeric/prime.ts:46](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L46)

## Properties

### complete

> **complete**: `boolean`

Defined in: [packages/m/src/numeric/prime.ts:50](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L50)

True when every factor is accounted for.

---

### factors

> **factors**: \[`bigint`, `number`\][]

Defined in: [packages/m/src/numeric/prime.ts:48](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L48)

Prime factors with multiplicities, ascending.

---

### proven

> **proven**: `boolean`

Defined in: [packages/m/src/numeric/prime.ts:52](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L52)

True when primality of every factor is proven (all < 2^64).

---

### unfactored

> **unfactored**: `bigint` \| `null`

Defined in: [packages/m/src/numeric/prime.ts:54](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L54)

Composite remainder that could not be split within budget.
