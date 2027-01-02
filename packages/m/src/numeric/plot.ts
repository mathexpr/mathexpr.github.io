// Numeric plot sampling for expressions that are not polynomials,
// in particular expressions containing trigonometric functions:
// sin(x), cos(x), sin(x) + cos(2x), tan(x), x*sin(x), and so on.
// The caller decides eligibility (a trigonometric function occurs,
// and exactly one free variable remains, which becomes the plot
// variable); this module only samples.
import type { Ast } from "../language/ast.ts";
import type { PlotPoint } from "../pods/schema.ts";
import { approxValue } from "./values.ts";

// The SPA draws x in [-5, 5]; keep the sampled domain the same as
// the polynomial plots.
const PLOT_X_MIN = -5;
const PLOT_X_MAX = 5;
// Samples whose |y| exceeds this are dropped (with a break, below),
// so tan(x) asymptotes do not squash the whole graph.
export const PLOT_Y_LIMIT = 10;

const TRIG = new Set(["sin", "cos", "tan"]);

export function containsTrigFunction(a: Ast): boolean {
  switch (a.t) {
    case "num":
    case "var":
      return false;
    case "neg":
    case "fact":
      return containsTrigFunction(a.a);
    case "call":
      return (
        TRIG.has(a.name) ||
        containsTrigFunction(a.a) ||
        (a.args?.some((x) => containsTrigFunction(x)) ?? false)
      );
    default:
      return containsTrigFunction(a.a) || containsTrigFunction(a.b);
  }
}

// Sample y = a(v) on [PLOT_X_MIN, PLOT_X_MAX]. A null entry marks a
// break in the curve: the value is undefined/non-finite there or
// beyond PLOT_Y_LIMIT (tan(x) at its asymptotes, sin(x)/x at 0).
// Consecutive breaks collapse into one, and leading/trailing breaks
// are trimmed, so consumers can draw one path per segment.
export function samplePlot(a: Ast, v: string): (PlotPoint | null)[] {
  const steps = 400;
  const points: (PlotPoint | null)[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = PLOT_X_MIN + ((PLOT_X_MAX - PLOT_X_MIN) * i) / steps;
    const y = approxValue(a, new Map([[v, x]]));
    if (y === null || !Number.isFinite(y) || Math.abs(y) > PLOT_Y_LIMIT) {
      if (points.length && points[points.length - 1] !== null) points.push(null);
    } else {
      points.push({ x, y });
    }
  }
  while (points.length && points[points.length - 1] === null) points.pop();
  return points;
}
