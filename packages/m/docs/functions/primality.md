[**m**](../README.md)

---

[m](../README.md) / primality

# Function: primality()

> **primality**(`n0`): [`Primality`](../type-aliases/Primality.md)

Defined in: [packages/m/src/prime.ts:298](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/prime.ts#L298)

Primality of an integer: "prime" when proven (n < 2^64),
"probable-prime" when Baillie-PSW plus extra Miller-Rabin bases
pass above that, "composite" otherwise (always certain).

## Parameters

### n0

`bigint`

## Returns

[`Primality`](../type-aliases/Primality.md)
