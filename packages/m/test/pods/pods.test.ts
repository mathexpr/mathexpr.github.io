import { describe, expect, test } from "vitest";
import { parse } from "../../src/language/parser.ts";
import { derivativePod, freeVariables, integralPod } from "../../src/pods/pods.ts";

describe("calculus pods", () => {
  test("derivative pod shows the operation on the left-hand side", () => {
    const p = derivativePod("x", "x^{3}", "x^3", "3x^{2}", "3x^2");
    expect(p.title).toBe("Derivative");
    expect(p.tex).toBe("\\frac{d}{dx}\\left(x^{3}\\right) = 3x^{2}");
    expect(p.text).toBe("d/dx (x^3) = 3x^2");
  });
  test("integral pod shows the operation on the left-hand side", () => {
    const p = integralPod("y", "y^{2}", "y^2", "\\frac{1}{3}y^{3}", "1/3y^3");
    expect(p.title).toBe("Indefinite integral");
    expect(p.tex).toBe("\\int \\left(y^{2}\\right) \\, dy = \\frac{1}{3}y^{3} + C");
    expect(p.text).toBe("integral (y^2) dy = 1/3y^3 + C");
  });
});

describe("freeVariables", () => {
  test("collects variables, excluding pi and e", () => {
    expect([...freeVariables(parse("x+y+pi+e"))].sort()).toEqual(["x", "y"]);
    expect([...freeVariables(parse("sin(x)+binom(y,2)"))].sort()).toEqual(["x", "y"]);
    expect([...freeVariables(parse("42"))]).toEqual([]);
    expect([...freeVariables(parse("-x!"))]).toEqual(["x"]);
  });
});

describe("freeVariables: i is a constant", () => {
  test("i is excluded like pi and e", () => {
    expect([...freeVariables(parse("x+i"))]).toEqual(["x"]);
    expect([...freeVariables(parse("sin(i)"))]).toEqual([]);
    expect([...freeVariables(parse("exp(i*pi)"))]).toEqual([]);
  });
});
