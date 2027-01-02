[**m**](../README.md)

---

[m](../README.md) / previousPrime

# Function: previousPrime()

> **previousPrime**(`n`, `maxSpan?`): [`AdjacentPrime`](../interfaces/AdjacentPrime.md)

Defined in: [packages/m/src/prime.ts:398](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L398)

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
