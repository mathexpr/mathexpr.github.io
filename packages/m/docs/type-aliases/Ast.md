[**m**](../README.md)

---

[m](../README.md) / Ast

# Type Alias: Ast

> **Ast** = \{ `t`: `"num"`; `v`: [`Rat`](../classes/Rat.md); \} \| \{ `name`: `string`; `t`: `"var"`; \} \| \{ `a`: `Ast`; `b`: `Ast`; `t`: `"add"` \| `"sub"` \| `"mul"` \| `"div"` \| `"pow"`; \} \| \{ `a`: `Ast`; `t`: `"neg"` \| `"fact"`; \} \| \{ `a`: `Ast`; `args?`: `Ast`[]; `name`: `string`; `t`: `"call"`; \}

Defined in: [packages/m/src/language/ast.ts:4](https://github.com/mathinput/mathinput.github.io/blob/fdef1a324f5dfee24729a6786020b34bb8205220/packages/m/src/language/ast.ts#L4)
