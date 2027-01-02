import { describe, expect, test } from "vitest";
import { substitute, type Ast } from "../../src/language/ast.ts";
import { parse } from "../../src/language/parser.ts";
import { Rat } from "../../src/algebra/rat.ts";

const num = (n: number): Ast => ({ t: "num", v: Rat.of(n) });

describe("substitute", () => {
  test("replaces matching variables only", () => {
    const r = substitute(parse("x+y"), "x", num(3));
    expect(r).toEqual({ t: "add", a: num(3), b: { t: "var", name: "y" } });
  });
  test("numbers are unchanged", () => {
    expect(substitute(num(5), "x", num(3))).toEqual(num(5));
  });
  test("recurses into neg, fact, and binary nodes", () => {
    expect(substitute(parse("-x!"), "x", num(2))).toEqual({
      t: "neg",
      a: { t: "fact", a: num(2) },
    });
    expect(substitute(parse("x^x"), "x", num(2))).toEqual({ t: "pow", a: num(2), b: num(2) });
  });
  test("recurses into call arguments", () => {
    const r = substitute(parse("binom(x,2)"), "x", num(5));
    expect(r.t).toBe("call");
    if (r.t === "call") {
      expect(r.a).toEqual(num(5));
      expect(r.args?.[0]).toEqual(num(5));
      expect(r.args?.[1]).toEqual(num(2));
    }
  });
});
