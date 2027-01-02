import { describe, expect, test } from "vitest";
import { CasError } from "../../src/core/budget.ts";
import { decimalToRat, parse } from "../../src/language/parser.ts";

describe("parse", () => {
  test("builds an AST with implicit multiplication", () => {
    expect(parse("x+1").t).toBe("add");
    expect(parse("2x").t).toBe("mul");
    expect(parse("xy").t).toBe("mul");
    expect(parse("(x+1)(x-1)").t).toBe("mul");
    expect(parse("-x").t).toBe("neg");
    expect(parse("5!").t).toBe("fact");
    expect(parse("x^2").t).toBe("pow");
    expect(parse("pi")).toEqual({ t: "var", name: "pi" });
  });
  test("function calls carry arguments", () => {
    const a = parse("binom(5,2)");
    expect(a.t).toBe("call");
    if (a.t === "call") {
      expect(a.name).toBe("binom");
      expect(a.args).toHaveLength(2);
    }
    expect(parse("sin(x)").t).toBe("call");
  });
  test("non-ASCII input is ill-defined (the M language is ASCII-only)", () => {
    expect(() => parse("ζ(2)")).toThrow(CasError);
    expect(() => parse("2π")).toThrow(CasError);
    expect(() => parse("3×4")).toThrow(CasError);
    expect(() => parse("6÷2")).toThrow(CasError);
    expect(() => parse("−x")).toThrow(CasError);
    expect(parse("zeta(2)").t).toBe("call");
  });
  test("rejects bad input", () => {
    expect(() => parse(")(")).toThrow(CasError);
    expect(() => parse("")).toThrow(CasError);
    expect(() => parse("factor x^2-1")).toThrow(CasError);
    expect(() => parse("expand (x+1)^2")).toThrow(CasError);
    expect(() => parse("x^^2")).toThrow(CasError);
    expect(() => parse("((x")).toThrow(CasError);
    // No arbitrary size caps: long and deeply nested input parses.
    expect(parse("x".repeat(1001)).t).toBe("mul");
    expect(parse("(".repeat(500) + "x" + ")".repeat(500)).t).toBe("var");
  });
});

describe("decimalToRat", () => {
  test("exact decimal conversion", () => {
    expect(decimalToRat("0.1").toString()).toBe("1/10");
    expect(decimalToRat("1.5e3").toString()).toBe("1500");
    expect(decimalToRat("2.5e-2").toString()).toBe("1/40");
    expect(decimalToRat(".5").toString()).toBe("1/2");
    // No arbitrary exponent cap: exact at any size.
    expect(decimalToRat("1e10001").toString()).toBe(`1${"0".repeat(10001)}`);
  });
});

describe("gamma and the imaginary unit", () => {
  test("gamma(z) and Gamma(z) are recognized", () => {
    const a = parse("gamma(1+i)");
    expect(a.t).toBe("call");
    if (a.t === "call") expect(a.name).toBe("gamma");
    const b = parse("Gamma(5)");
    expect(b.t).toBe("call");
    if (b.t === "call") expect(b.name).toBe("gamma");
  });
  test("i parses as a constant symbol", () => {
    expect(parse("i")).toEqual({ t: "var", name: "i" });
    expect(parse("2i").t).toBe("mul");
    expect(parse("i!").t).toBe("fact");
  });
});
