import { describe, expect, test } from "vitest";
import { toPoly } from "../../src/algebra/convert.ts";
import { parse } from "../../src/language/parser.ts";
import { Rat } from "../../src/algebra/rat.ts";
import { numericRoots, symbolicSolve } from "../../src/calculus/solve.ts";

const solve = (s: string) => symbolicSolve(toPoly(parse(s)));
// Evaluate a written-out root expression (plain text form) at numeric
// coefficient values, in complex arithmetic: cubert is the real cube
// root for a real radicand and the principal root otherwise, sqrt is
// principal. This verifies the displayed roots themselves, not a
// re-derivation of Cardano's formula.
type Cx = { re: number; im: number };
const cx = (re: number, im = 0): Cx => ({ re, im });
function evalRootText(text: string, vars: Record<string, number>): Cx {
  const tokens: (string | number)[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === " ") i++;
    else if (/[0-9.]/.test(ch)) {
      const m = /^\d+\.?\d*/.exec(text.slice(i))!;
      tokens.push(Number(m[0]));
      i += m[0].length;
    } else if (/[a-zA-Z]/.test(ch)) {
      const m = /^[a-zA-Z]+/.exec(text.slice(i))!;
      // cubert/sqrt are functions; other names are single-letter variables
      if (m[0] === "cubert" || m[0] === "sqrt") {
        tokens.push(m[0]);
        i += m[0].length;
      } else {
        tokens.push(ch);
        i++;
      }
    } else {
      tokens.push(ch);
      i++;
    }
  }
  let pos = 0;
  const peek = () => tokens[pos];
  const add = (x: Cx, y: Cx): Cx => cx(x.re + y.re, x.im + y.im);
  const mul = (x: Cx, y: Cx): Cx => cx(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re);
  function expr(): Cx {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = tokens[pos++];
      const w = term();
      v = op === "+" ? add(v, w) : add(v, cx(-w.re, -w.im));
    }
    return v;
  }
  function term(): Cx {
    let v = factor();
    for (;;) {
      if (peek() === "*" || peek() === "/") {
        const op = tokens[pos++];
        const w = factor();
        v =
          op === "*"
            ? mul(v, w)
            : mul(v, cx(w.re / (w.re ** 2 + w.im ** 2), -w.im / (w.re ** 2 + w.im ** 2)));
      } else if (
        typeof peek() === "number" ||
        peek() === "(" ||
        (typeof peek() === "string" && /^[a-zA-Z]/.test(peek() as string))
      ) {
        v = mul(v, factor()); // implicit multiplication
      } else return v;
    }
  }
  function factor(): Cx {
    let v = unary();
    if (peek() === "^") {
      pos++;
      const e = factor();
      let r = cx(1);
      for (let k = 0; k < e.re; k++) r = mul(r, v);
      v = r;
    }
    return v;
  }
  function unary(): Cx {
    if (peek() === "-") {
      pos++;
      const v = unary();
      return cx(-v.re, -v.im);
    }
    if (peek() === "+") {
      pos++;
      return unary();
    }
    return primary();
  }
  function primary(): Cx {
    const t = tokens[pos++];
    if (typeof t === "number") return cx(t);
    if (t === "(") {
      const v = expr();
      pos++; // )
      return v;
    }
    if (t === "sqrt" || t === "cubert") {
      pos++; // (
      const v = expr();
      pos++; // )
      if (t === "cubert" && v.im === 0) return cx(Math.cbrt(v.re));
      const r = Math.hypot(v.re, v.im) ** (t === "sqrt" ? 1 / 2 : 1 / 3);
      const angle = Math.atan2(v.im, v.re) / (t === "sqrt" ? 2 : 3);
      return cx(r * Math.cos(angle), r * Math.sin(angle));
    }
    if (t === "i") return cx(0, 1);
    return cx(vars[t as string]!);
  }
  return expr();
}

// One root per line: "x = ..." lines, assumption on the last line.
function rootTexts(text: string): string[] {
  return text
    .replace(/ \(assuming [^)]*\)$/, "")
    .split("\n")
    .map((part) => part.replace(/^x = /, "").replace(/ \((double|triple) root\)$/, ""));
}

describe("symbolicSolve", () => {
  test("linear and quadratic, numeric and symbolic", () => {
    expect(solve("2x+4")!.text).toBe("x = -2");
    expect(solve("2x")!.text).toBe("x = 0");
    expect(solve("ax+b")!.text).toContain("assuming a != 0");
    expect(solve("ax+b")!.tex).toContain("\\frac{-b}{a}");
    expect(solve("ax^2+bx+c")!.text).toBe(
      "x = (-b + sqrt(b^2 - 4ac))/(2a)\nx = (-b - sqrt(b^2 - 4ac))/(2a) (assuming a != 0)",
    );
    expect(solve("ax^2+bx+c")!.tex).toContain("\\] \\[");
    expect(solve("ax^2+bx+c")!.tex).not.toContain("\\pm");
    expect(solve("ax^2+bx+c")!.text).toContain("assuming a != 0");
    expect(solve("x^2+2x+1")!.text).toBe("x = -1");
    expect(solve("x^2+4")!.text).toBe("x = 2i\nx = -2i");
    expect(solve("x^2-2")!.text).toBe("x = sqrt(2)\nx = -sqrt(2)");
  });
  test("cubic written out in full, no auxiliary variables", () => {
    const sym = solve("ax^3+bx^2+cx+d")!;
    // At most three roots, each x = expression in a, b, c, d only:
    // no alpha/beta/gamma/p/q/Delta/u/v/omega is introduced.
    expect(rootTexts(sym.text)).toHaveLength(3);
    expect(sym.tex).not.toMatch(/\\(alpha|beta|gamma|Delta|omega)\b/);
    expect(sym.text).not.toMatch(/\b(alpha|beta|gamma|Delta|omega)\b/);
    expect(sym.tex).not.toMatch(/(^|[^a-zA-Z])[pquv]([^a-zA-Z]|$)/);
    expect(sym.text).toContain("assuming a != 0");
    expect(sym.tex).toContain("\\left(a \\ne 0\\right)");
    expect(sym.text).toContain("sqrt(-3)");
    for (const letter of ["a", "b", "c", "d"]) expect(sym.text).toContain(letter);
    // Coefficient variables from the input may of course appear.
    const pqrs = solve("px^3+qx^2+rx+s")!;
    expect(rootTexts(pqrs.text)).toHaveLength(3);
    expect(pqrs.text).toContain("assuming p != 0");
    expect(pqrs.text).not.toMatch(/\b(alpha|beta|gamma|Delta|omega)\b/);
    expect(solve("x^3-6x^2+11x-6")!.text).toBe("x = 1\nx = 2\nx = 3");
    expect(solve("x^3-3x+2")!.text).toBe("x = 1 (double root)\nx = -2");
    const cardano = solve("x^3-2x-5")!;
    expect(rootTexts(cardano.text)).toHaveLength(3);
    expect(cardano.text).toContain("cubert(5/2 + sqrt((5/2)^2 + (-2/3)^3))");
    expect(cardano.text).not.toMatch(/\b(alpha|beta|gamma|Delta|omega|p|q|u|v)\b/);
    expect(solve("x^3-2")!.text).toContain("x = cubert(2)");
    expect(rootTexts(solve("x^3-2")!.text)).toHaveLength(3);
  });
  test("written-out cubic roots satisfy the equation numerically", () => {
    const cases: { input: string; vars: Record<string, number>; f: (x: Cx) => Cx }[] = [
      {
        input: "ax^3+bx^2+cx+d",
        vars: { a: 2, b: -3, c: 1, d: 5 },
        f: (x) => poly([5, 1, -3, 2], x),
      },
      {
        input: "ax^3+bx^2+cx+d",
        vars: { a: 3, b: 2, c: -7, d: 1 },
        f: (x) => poly([1, -7, 2, 3], x),
      },
      {
        input: "ax^3+bx^2+cx+d",
        vars: { a: 1, b: 0, c: 3, d: -1 },
        f: (x) => poly([-1, 3, 0, 1], x),
      },
      { input: "x^3-2x-5", vars: {}, f: (x) => poly([-5, -2, 0, 1], x) },
      { input: "x^3-2", vars: {}, f: (x) => poly([-2, 0, 0, 1], x) },
      { input: "x^3+x+1", vars: {}, f: (x) => poly([1, 1, 0, 1], x) },
      {
        // (x-a)^2 (x-b) with a=2, b=5: double root, written out in a, b
        input: "x^3-(2a+b)x^2+(a^2+2ab)x-a^2b",
        vars: { a: 2, b: 5 },
        f: (x) => poly([-20, 24, -9, 1], x),
      },
      {
        // (x-a)^3 with a=2: triple root
        input: "x^3-3ax^2+3a^2x-a^3",
        vars: { a: 2 },
        f: (x) => poly([-8, 12, -6, 1], x),
      },
    ];
    function poly(coeffs: number[], x: Cx): Cx {
      let acc = cx(0);
      for (let i = coeffs.length - 1; i >= 0; i--)
        acc = cx(acc.re * x.re - acc.im * x.im + coeffs[i]!, acc.re * x.im + acc.im * x.re);
      return acc;
    }
    for (const { input, vars, f } of cases) {
      const roots = rootTexts(solve(input)!.text);
      expect(roots.length, input).toBeLessThanOrEqual(3);
      for (const root of roots) {
        const value = evalRootText(root, vars);
        const residual = f(value);
        expect(Math.hypot(residual.re, residual.im), `${input}: ${root}`).toBeLessThan(1e-8);
      }
    }
  });
  test("quartic by Ferrari, quintic status is stated", () => {
    expect(solve("x^4-16")!.text).toBe("x = 2\nx = -2\nx = 2i\nx = -2i");
    const quartic = solve("ax^4+bx^3+cx^2+dx+e")!.text;
    expect(quartic.split("\n")).toHaveLength(4);
    expect(quartic).toContain("cubert(");
    expect(quartic).not.toMatch(/\b(alpha|beta|gamma|Delta|omega)\b/);
    expect(solve("ax^5+bx^4+cx^3+dx^2+ex+f")!.text).toContain("Abel-Ruffini");
    expect(solve("x^5-x")!.text).toContain("0");
  });
});

describe("numericRoots", () => {
  test("cubic without rational roots falls back to Cardano", () => {
    // x^3 - x - 2, coefficients constant-first (ascending)
    const r = numericRoots([Rat.of(-2), Rat.of(-1), Rat.of(0), Rat.of(1)], "x");
    expect(r.complete).toBe(true);
    expect(rootTexts(r.text)).toHaveLength(3);
    expect(r.text).not.toMatch(/\b(alpha|beta|gamma|Delta|omega)\b/);
  });
  test("rational roots factored out exactly", () => {
    // x^3 - 6x^2 + 11x - 6
    const r = numericRoots([Rat.of(-6), Rat.of(11), Rat.of(-6), Rat.of(1)], "x");
    expect(r.text).toBe("x = 1\nx = 2\nx = 3");
    expect(r.complete).toBe(true);
  });
});
