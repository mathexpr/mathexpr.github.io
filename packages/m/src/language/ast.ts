// Abstract syntax tree of the M language (formal mathematical notation).
import type { Rat } from "../algebra/rat.ts";

export type Ast =
  | { t: "num"; v: Rat }
  | { t: "var"; name: string }
  | { t: "add" | "sub" | "mul" | "div" | "pow"; a: Ast; b: Ast }
  | { t: "neg" | "fact"; a: Ast }
  | { t: "call"; name: string; a: Ast; args?: Ast[] | undefined };

export function substitute(a: Ast, v: string, value: Ast): Ast {
  switch (a.t) {
    case "var":
      return a.name === v ? value : a;
    case "num":
      return a;
    case "neg":
    case "fact":
      return { t: a.t, a: substitute(a.a, v, value) };
    case "call":
      return {
        ...a,
        a: substitute(a.a, v, value),
        args: a.args?.map((x) => substitute(x, v, value)),
      };
    default:
      return { t: a.t, a: substitute(a.a, v, value), b: substitute(a.b, v, value) };
  }
}
