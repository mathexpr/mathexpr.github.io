[**m**](../README.md)

---

[m](../README.md) / Rat

# Class: Rat

Defined in: [packages/m/src/rat.ts:14](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L14)

## Constructors

### Constructor

> **new Rat**(`n`, `d?`): `Rat`

Defined in: [packages/m/src/rat.ts:17](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L17)

#### Parameters

##### n

`bigint`

##### d?

`bigint` = `1n`

#### Returns

`Rat`

## Properties

### d

> **d**: `bigint`

Defined in: [packages/m/src/rat.ts:16](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L16)

---

### n

> **n**: `bigint`

Defined in: [packages/m/src/rat.ts:15](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L15)

## Methods

### add()

> **add**(`o`): `Rat`

Defined in: [packages/m/src/rat.ts:34](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L34)

#### Parameters

##### o

`Rat`

#### Returns

`Rat`

---

### div()

> **div**(`o`): `Rat`

Defined in: [packages/m/src/rat.ts:43](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L43)

#### Parameters

##### o

`Rat`

#### Returns

`Rat`

---

### isOne()

> **isOne**(): `boolean`

Defined in: [packages/m/src/rat.ts:58](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L58)

#### Returns

`boolean`

---

### isZero()

> **isZero**(): `boolean`

Defined in: [packages/m/src/rat.ts:55](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L55)

#### Returns

`boolean`

---

### mul()

> **mul**(`o`): `Rat`

Defined in: [packages/m/src/rat.ts:40](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L40)

#### Parameters

##### o

`Rat`

#### Returns

`Rat`

---

### neg()

> **neg**(): `Rat`

Defined in: [packages/m/src/rat.ts:47](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L47)

#### Returns

`Rat`

---

### pow()

> **pow**(`k`): `Rat`

Defined in: [packages/m/src/rat.ts:50](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L50)

#### Parameters

##### k

`number`

#### Returns

`Rat`

---

### sign()

> **sign**(): `number`

Defined in: [packages/m/src/rat.ts:61](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L61)

#### Returns

`number`

---

### sub()

> **sub**(`o`): `Rat`

Defined in: [packages/m/src/rat.ts:37](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L37)

#### Parameters

##### o

`Rat`

#### Returns

`Rat`

---

### tex()

> **tex**(): `string`

Defined in: [packages/m/src/rat.ts:70](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L70)

#### Returns

`string`

---

### toNumber()

> **toNumber**(): `number`

Defined in: [packages/m/src/rat.ts:64](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L64)

#### Returns

`number`

---

### toString()

> **toString**(): `string`

Defined in: [packages/m/src/rat.ts:67](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L67)

#### Returns

`string`

---

### of()

> `static` **of**(`n`): `Rat`

Defined in: [packages/m/src/rat.ts:31](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/rat.ts#L31)

#### Parameters

##### n

`number` \| `bigint`

#### Returns

`Rat`
