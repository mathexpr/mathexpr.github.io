[**m**](../README.md)

---

[m](../README.md) / Ast

# Type Alias: Ast

> **Ast** = \{ `t`: `"num"`; `v`: [`Rat`](../classes/Rat.md); \} \| \{ `name`: `string`; `t`: `"var"`; \} \| \{ `a`: `Ast`; `b`: `Ast`; `t`: `"add"` \| `"sub"` \| `"mul"` \| `"div"` \| `"pow"`; \} \| \{ `a`: `Ast`; `t`: `"neg"` \| `"fact"`; \} \| \{ `a`: `Ast`; `args?`: `Ast`[]; `name`: `string`; `t`: `"call"`; \}

Defined in: [packages/m/src/ast.ts:4](https://github.com/mathexpr/mathexpr.github.io/blob/0bc9d5519ac732bd8e7bf9e0b8a35b08e405c79e/packages/m/src/ast.ts#L4)
