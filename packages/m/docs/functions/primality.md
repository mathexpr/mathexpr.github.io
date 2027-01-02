[**m**](../README.md)

---

[m](../README.md) / primality

# Function: primality()

> **primality**(`n0`): [`Primality`](../type-aliases/Primality.md)

Defined in: [packages/m/src/numeric/prime.ts:298](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/numeric/prime.ts#L298)

Primality of an integer: "prime" when proven (n < 2^64),
"probable-prime" when Baillie-PSW plus extra Miller-Rabin bases
pass above that, "composite" otherwise (always certain).

## Parameters

### n0

`bigint`

## Returns

[`Primality`](../type-aliases/Primality.md)
