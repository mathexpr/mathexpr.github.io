[**m**](../README.md)

---

[m](../README.md) / factorInteger

# Function: factorInteger()

> **factorInteger**(`n0`, `maxIterations?`): [`Factorization`](../interfaces/Factorization.md)

Defined in: [packages/m/src/numeric/prime.ts:494](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L494)

Factor |n| into primes. Trial division, deterministic
Miller-Rabin / Baillie-PSW primality, Pollard-Brent splitting
under a shared iteration budget (default sized to finish well
inside the SPA worker's hard timeout even for a 100-digit
unfactorable semiprime). On budget exhaustion the result is
explicitly incomplete: known prime factors plus the unfactored
composite remainder.

## Parameters

### n0

`bigint`

### maxIterations?

`number` = `4_000_000`

## Returns

[`Factorization`](../interfaces/Factorization.md)
