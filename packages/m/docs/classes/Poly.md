[**m**](../README.md)

---

[m](../README.md) / Poly

# Class: Poly

Defined in: [packages/m/src/poly.ts:32](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L32)

## Constructors

### Constructor

> **new Poly**(): `Poly`

#### Returns

`Poly`

## Properties

### terms

> **terms**: `Map`\<`string`, [`Rat`](Rat.md)\>

Defined in: [packages/m/src/poly.ts:33](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L33)

## Methods

### add()

> **add**(`o`): `Poly`

Defined in: [packages/m/src/poly.ts:88](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L88)

#### Parameters

##### o

`Poly`

#### Returns

`Poly`

---

### clone()

> **clone**(): `Poly`

Defined in: [packages/m/src/poly.ts:47](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L47)

#### Returns

`Poly`

---

### constantValue()

> **constantValue**(): [`Rat`](Rat.md) \| `null`

Defined in: [packages/m/src/poly.ts:55](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L55)

#### Returns

[`Rat`](Rat.md) \| `null`

---

### degree()

> **degree**(): `number`

Defined in: [packages/m/src/poly.ts:65](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L65)

#### Returns

`number`

---

### derivative()

> **derivative**(`v`): `Poly`

Defined in: [packages/m/src/poly.ts:137](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L137)

#### Parameters

##### v

`string`

#### Returns

`Poly`

---

### integral()

> **integral**(`v`): `Poly`

Defined in: [packages/m/src/poly.ts:148](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L148)

#### Parameters

##### v

`string`

#### Returns

`Poly`

---

### isZero()

> **isZero**(): `boolean`

Defined in: [packages/m/src/poly.ts:52](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L52)

#### Returns

`boolean`

---

### mul()

> **mul**(`o`): `Poly`

Defined in: [packages/m/src/poly.ts:110](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L110)

#### Parameters

##### o

`Poly`

#### Returns

`Poly`

---

### neg()

> **neg**(): `Poly`

Defined in: [packages/m/src/poly.ts:96](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L96)

#### Returns

`Poly`

---

### pow()

> **pow**(`k`): `Poly`

Defined in: [packages/m/src/poly.ts:124](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L124)

#### Parameters

##### k

`number`

#### Returns

`Poly`

---

### scale()

> **scale**(`c`): `Poly`

Defined in: [packages/m/src/poly.ts:104](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L104)

#### Parameters

##### c

[`Rat`](Rat.md)

#### Returns

`Poly`

---

### sortedTerms()

> **sortedTerms**(): \[`string`, [`Rat`](Rat.md)\][]

Defined in: [packages/m/src/poly.ts:158](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L158)

#### Returns

\[`string`, [`Rat`](Rat.md)\][]

---

### sub()

> **sub**(`o`): `Poly`

Defined in: [packages/m/src/poly.ts:101](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L101)

#### Parameters

##### o

`Poly`

#### Returns

`Poly`

---

### tex()

> **tex**(): `string`

Defined in: [packages/m/src/poly.ts:195](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L195)

#### Returns

`string`

---

### toString()

> **toString**(): `string`

Defined in: [packages/m/src/poly.ts:177](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L177)

#### Returns

`string`

---

### variables()

> **variables**(): `string`[]

Defined in: [packages/m/src/poly.ts:60](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L60)

#### Returns

`string`[]

---

### constant()

> `static` **constant**(`c`): `Poly`

Defined in: [packages/m/src/poly.ts:37](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L37)

#### Parameters

##### c

[`Rat`](Rat.md)

#### Returns

`Poly`

---

### variable()

> `static` **variable**(`name`): `Poly`

Defined in: [packages/m/src/poly.ts:42](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L42)

#### Parameters

##### name

`string`

#### Returns

`Poly`

---

### zero()

> `static` **zero**(): `Poly`

Defined in: [packages/m/src/poly.ts:34](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/poly.ts#L34)

#### Returns

`Poly`
