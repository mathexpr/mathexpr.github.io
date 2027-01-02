// Wolfram Alpha-style result pods: the JSON returned by m.evaluate().
// The SPA renders exactly this JSON; it adds no computation of its own.
import type { Ast } from "../language/ast.ts";
import type { Pod } from "./schema.ts";

export type { CasResult, Pod } from "./schema.ts";

// Calculus pods always show the operation itself on the left-hand side:
// d/dx (x^3) = 3x^2, \int (x^2) dx = 1/3 x^3 + C.
export function derivativePod(
  v: string,
  exprTex: string,
  exprText: string,
  resultTex: string,
  resultText: string,
): Pod {
  return {
    title: "Derivative",
    tex: `\\frac{d}{d${v}}\\left(${exprTex}\\right) = ${resultTex}`,
    text: `d/d${v} (${exprText}) = ${resultText}`,
  };
}
export function integralPod(
  v: string,
  exprTex: string,
  exprText: string,
  resultTex: string,
  resultText: string,
): Pod {
  return {
    title: "Indefinite integral",
    tex: `\\int \\left(${exprTex}\\right) \\, d${v} = ${resultTex} + C`,
    text: `integral (${exprText}) d${v} = ${resultText} + C`,
  };
}
export function freeVariables(a: Ast, out = new Set<string>()): Set<string> {
  if (a.t === "var") {
    // pi, e, and the imaginary unit i are constants, not variables.
    if (a.name !== "pi" && a.name !== "tau" && a.name !== "phi" && a.name !== "e" && a.name !== "i")
      out.add(a.name);
  } else if (a.t === "call") {
    if ((a.name === "sum" || a.name === "product" || a.name === "limit") && a.args?.length) {
      // The second argument binds a variable in the first:
      // sum(k, k, 1, 10) has no free variables.
      const bound = a.args[1]?.t === "var" ? a.args[1].name : null;
      const inner = freeVariables(a.args[0]!);
      for (const name of inner) if (name !== bound) out.add(name);
      a.args.slice(2).forEach((x) => freeVariables(x, out));
    } else {
      freeVariables(a.a, out);
      a.args?.forEach((x) => freeVariables(x, out));
    }
  } else if (a.t !== "num") {
    freeVariables(a.a, out);
    if ("b" in a) freeVariables(a.b, out);
  }
  return out;
}
