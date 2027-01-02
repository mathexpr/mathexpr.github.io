import { describe, expect, test } from "vitest";
import { evaluate } from "../../src/pods/evaluate.ts";
import { odePods } from "../../src/calculus/ode.ts";

const pod = (input: string, title: string) => evaluate(input).pods.find((p) => p.title === title);

describe("ordinary differential equations", () => {
  test("y'' = -y: C_1 cos(x) + C_2 sin(x) with steps", () => {
    const input = "y'' = -y";
    expect(evaluate(input).pods.map((p) => p.title)).toEqual([
      "Input",
      "ODE classification",
      "Solution",
    ]);
    expect(pod(input, "ODE classification")!.text).toBe(
      "second-order linear homogeneous ordinary differential equation with constant coefficients",
    );
    const solution = pod(input, "Solution")!;
    expect(solution.text).toBe("y = C_1*cos(x) + C_2*sin(x)");
    expect(solution.tex).toContain("C_{1}");
    expect(solution.details!.join("\n")).toContain("Characteristic equation");
    expect(solution.details!.join("\n")).toContain("r^{2} + 1 = 0");
  });
  test("singular initial value problem (x^2 y')'/x^2 = -1", () => {
    const input = "(x^2 y')'/x^2 = -1, y(0) = 1, y'(0) = 0";
    const solution = pod(input, "Solution")!;
    expect(solution.tex).toBe("y = 1 - \\frac{1}{6}x^{2}");
    const steps = solution.details!.join("\n");
    expect(steps).toContain("Standard form");
    expect(steps).toContain("Integrating factor");
    expect(steps).toContain("singular at");
    expect(steps).toContain("C_1 = 1");
    expect(steps).toContain("C_2 = 0");
    expect(pod(input, "Plots")).toBeDefined();
  });
  test("initial conditions determine the constants", () => {
    expect(pod("y'' = -y, y(0)=1, y'(0)=0", "Solution")!.text).toBe("y = cos(x)");
    expect(pod("y' = 2x, y(0)=1", "Solution")!.text).toBe("y = 1 + x^2");
  });
  test("constant coefficients: repeated, real, and complex roots", () => {
    expect(pod("y'' + 2y' + y = 0", "Solution")!.text).toContain("x*(e^(-x))");
    expect(pod("y'' - 3y' + 2y = x", "Solution")!.text).toContain("(1/2)*x");
    expect(pod("y'' + 2y' + 2y = 0", "Solution")!.text).toContain("cos(x)");
    expect(pod("y' + y = sin(x)", "Solution")!.text).toContain("(1/2)*sin(x)");
  });
  test("Euler equation and reduction of order", () => {
    expect(pod("x^2 y'' + x y' - y = 0", "Solution")!.text).toBe("y = C_1*x + C_2*(x^-1)");
    expect(pod("x y'' + y' = 0", "Solution")!.text).toContain("ln(abs(x))");
  });
  test("y' = y by separation of variables", () => {
    const solution = pod("y' = y", "Solution")!;
    expect(solution.text).toBe("y = C_1*(e^x)");
    const steps = solution.details!.join("\n");
    expect(steps).toContain("Separate the variables");
    expect(steps).toContain("\\frac{dy}{y} = \\,dx");
    expect(steps).toContain("\\ln\\left|y\\right| = x + C_1");
    expect(steps).toContain("Exponentiate");
  });
  test("non-ODE input is not captured", () => {
    expect(odePods("1+1")).toBeNull();
    expect(odePods("x^2-1=0")).toBeNull();
  });
});
