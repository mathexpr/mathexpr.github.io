[**m**](../README.md)

---

[m](../README.md) / previousPrime

# Function: previousPrime()

> **previousPrime**(`n`, `maxSpan?`): [`AdjacentPrime`](../interfaces/AdjacentPrime.md)

Defined in: [packages/m/src/numeric/prime.ts:398](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L398)

The largest prime strictly below n. `prime: null` with
`complete: true` when none exists (n <= 2); `complete: false`
when no prime was found within `maxSpan` below n.

## Parameters

### n

`bigint`

### maxSpan?

`number` = `1_000_000`

## Returns

[`AdjacentPrime`](../interfaces/AdjacentPrime.md)
