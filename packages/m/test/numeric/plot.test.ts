import { describe, expect, test } from "vitest";
import { parse } from "../../src/language/parser.ts";
import { containsTrigFunction, PLOT_Y_LIMIT, samplePlot } from "../../src/numeric/plot.ts";

describe("containsTrigFunction", () => {
  test("detects sin/cos/tan anywhere in the expression", () => {
    expect(containsTrigFunction(parse("sin(x)"))).toBe(true);
    expect(containsTrigFunction(parse("x+cos(2x)"))).toBe(true);
    expect(containsTrigFunction(parse("tan(x)^2"))).toBe(true);
    expect(containsTrigFunction(parse("x^2+exp(x)"))).toBe(false);
    expect(containsTrigFunction(parse("sqrt(x)"))).toBe(false);
  });
});

describe("samplePlot", () => {
  test("sin(x) over [-5, 5]", () => {
    const points = samplePlot(parse("sin(x)"), "x");
    const real = points.filter((p) => p !== null);
    expect(real.length).toBeGreaterThan(300);
    expect(points).not.toContain(null);
    expect(real[0]!.x).toBeCloseTo(-5, 10);
    expect(real[real.length - 1]!.x).toBeCloseTo(5, 10);
    const atZero = real.find((p) => Math.abs(p.x) < 1e-9)!;
    expect(atZero.y).toBeCloseTo(0, 10);
    expect(Math.max(...real.map((p) => p.y))).toBeCloseTo(1, 2);
  });
  test("sin(x) + cos(2x) samples the sum", () => {
    const points = samplePlot(parse("sin(x)+cos(2x)"), "x").filter((p) => p !== null);
    const atZero = points.find((p) => Math.abs(p.x) < 1e-9)!;
    expect(atZero.y).toBeCloseTo(1, 10);
  });
  test("tan(x) breaks at its asymptotes and clips |y|", () => {
    const points = samplePlot(parse("tan(x)"), "x");
    // Asymptotes at -3pi/2, -pi/2, pi/2, 3pi/2 inside [-5, 5].
    expect(points.filter((p) => p === null)).toHaveLength(4);
    for (const p of points) if (p !== null) expect(Math.abs(p.y)).toBeLessThanOrEqual(PLOT_Y_LIMIT);
    expect(points[0]).not.toBeNull();
    expect(points[points.length - 1]).not.toBeNull();
  });
});
