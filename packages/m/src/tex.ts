// TeX generation. TeX is a property of the expression, not of the
// renderer, so it lives in the core; rendering lives in the consumer.
import type { Ast } from "./ast.ts";
import { parse } from "./parser.ts";

export function texAtom(v: string): string {
  if (v === "pi") return "\\pi";
  if (v === "lambda") return "\\lambda";
  if (/^[a-zA-Z]$/.test(v)) return v;
  // composite atoms carry their structure in the name; render it as math,
  // never as \\mathrm{...} with raw parentheses/carets inside.
  try {
    return astTex(parse(v));
  } catch {
    return `\\mathrm{${v.replaceAll("_", "\\_").replaceAll("^", "\\^{\\ }")}}`;
  }
}

export function astTex(a: Ast): string {
  switch (a.t) {
    case "num":
      return a.v.tex();
    case "var":
      return texAtom(a.name);
    case "neg":
      return `-${wrap(a.a)}`;
    case "fact":
      return `${wrap(a.a)}!`;
    case "add":
      return `${astTex(a.a)} + ${astTex(a.b)}`;
    case "sub":
      return `${astTex(a.a)} - ${wrap(a.b)}`;
    case "mul":
      return `${wrap(a.a)}${wrap(a.b)}`;
    case "div":
      return `\\frac{${astTex(a.a)}}{${astTex(a.b)}}`;
    case "pow":
      return `${wrap(a.a)}^{${astTex(a.b)}}`;
    case "call":
      if (a.name === "binom" && a.args?.length === 2)
        return `\\binom{${astTex(a.args[0]!)}}{${astTex(a.args[1]!)}}`;
      return a.name === "sqrt"
        ? `\\sqrt{${astTex(a.a)}}`
        : `\\${a.name === "gamma" ? "Gamma" : a.name}\\left(${(a.args ?? [a.a]).map(astTex).join(", ")}\\right)`;
  }
}
function wrap(a: Ast): string {
  return a.t === "add" || a.t === "sub" || a.t === "neg" || a.t === "pow" || a.t === "fact"
    ? `\\left(${astTex(a)}\\right)`
    : astTex(a);
}
