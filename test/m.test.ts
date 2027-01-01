import { test } from "vitest";
import assert from "node:assert/strict";
import m from "m";

test("m.expand", () => {
  assert.equal(m.expand("(a+b)^2"), "a^2 + 2ab + b^2");
  assert.equal(m.expand("(x+1)^2"), "x^2 + 2x + 1");
  assert.throws(() => m.expand("1/(x+1)"));
});

test("m.evaluate returns JSON pods", () => {
  const r = m.evaluate("(10^100)!");
  assert.ok(r.ok);
  assert.deepEqual(
    r.pods.map((p) => p.title),
    [
      "Input",
      "Power of 10 representation",
      "First few digits",
      "Number length",
      "Number of trailing zeroes",
      "Last non-zero digits",
    ],
  );
  // the result is plain JSON, exactly what the SPA renders
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
  assert.ok(!m.evaluate("factor x^2-1").ok);
});

test("m.factor, m.differentiate, m.integrate, m.parse", () => {
  assert.match(m.factor("x^2-1")!, /x - 1/);
  assert.equal(m.factor("x^2+1"), null);
  assert.equal(m.differentiate("x^3"), "3x^2");
  assert.match(m.differentiate("sin(x)"), /cos/);
  assert.equal(m.integrate("x^2"), "1/3x^3 + C");
  assert.equal(m.parse("x+1").t, "add");
  assert.equal(new m().expand("(a+b)^2"), "a^2 + 2ab + b^2");
});

test("calculus pods show the operation on the left-hand side", () => {
  const r = m.evaluate("x^3");
  const d = r.pods.find((p) => p.title === "Derivative (d/dx)")!;
  assert.equal(d.tex, "\\frac{d}{dx}\\left(x^{3}\\right) = 3x^{2}");
  const i = r.pods.find((p) => p.title === "Indefinite integral (dx)")!;
  assert.equal(i.tex, "\\int \\left(x^{3}\\right) \\, dx = \\frac{1}{4}x^{4} + C");
  assert.match(m.evaluate("integrate(x^2)").pods[0]!.tex, /^\\int .* = .* \+ C$/);
  assert.match(m.evaluate("differentiate(x^3)").pods[1]!.tex, /^\\frac\{d\}\{dx\}.* = 3x\^\{2\}$/);
  assert.match(
    m.evaluate("sin(x)").pods.find((p) => p.title.startsWith("Derivative"))!.tex,
    /^\\frac\{d\}\{dx\}\\left\(\\sin\\left\(x\\right\)\\right\) = \\cos/,
  );
});

test("calculus pods only for the main variable", () => {
  // Main variable: alphabetically first of t, u, v, w, x, y, z present;
  // fallback to the alphabetically first variable when none occurs.
  const cases: [string, string][] = [
    ["(x+y)^3", "x"],
    ["(y+z)^2", "y"],
    ["t*x", "t"],
    ["w+x", "w"],
    ["a+b", "a"],
    ["a^2+b^2", "a"],
    ["sin(x)", "x"],
  ];
  for (const [input, v] of cases) {
    const titles = m
      .evaluate(input)
      .pods.map((p) => p.title)
      .filter((t) => t.startsWith("Derivative") || t.startsWith("Indefinite"));
    assert.ok(titles.includes(`Derivative (d/d${v})`), `${input}: ${titles}`);
    assert.ok(
      titles.every((t) => t.includes(`d${v}`) || t.includes(`d/d${v}`)),
      `${input}: calculus pods not only for ${v}: ${titles}`,
    );
  }
  const r = m.evaluate("(x+y)^3");
  assert.ok(!r.pods.some((p) => p.title.includes("dy")));
  assert.ok(
    r.pods.find((p) => p.title === "Derivative (d/dx)")!.text.includes("3x^2 + 6xy + 3y^2"),
  );
  // commands keep working, also with the main variable
  assert.match(m.evaluate("differentiate((x+y)^3)").pods[1]!.tex, /d\}\{dx\}/);
  assert.match(m.evaluate("integrate((y+z)^2)").pods[0]!.tex, /d y|dy/);
});

test("cubic equations solve symbolically by Cardano", () => {
  const res = m.evaluate("ax^3+bx^2+cx+d=0").pods.find((p) => p.title === "Results")!;
  assert.ok(res.tex.includes("\\alpha = \\frac{b}{a}"), res.tex);
  assert.ok(res.tex.includes("\\left(a \\ne 0\\right)"), res.tex);
  assert.ok(res.text.includes("assuming a != 0"), res.text);
  assert.ok(res.tex.includes("\\Delta = \\left(\\frac{q}{2}\\right)^{2}"), res.tex);
  assert.ok(res.tex.includes("uv = -\\frac{p}{3}"), res.tex);
  assert.ok(res.tex.includes("\\omega^{2} u + \\omega v - \\frac{\\alpha}{3}"), res.tex);
  // numeric cubics: rational roots exact, otherwise Cardano with
  // exact rational p, q, Delta
  assert.equal(
    m.evaluate("x^3-6x^2+11x-6=0").pods.find((p) => p.title === "Results")!.text,
    "x = 1, x = 2, x = 3",
  );
  assert.equal(
    m.evaluate("x^3-3x+2=0").pods.find((p) => p.title === "Results")!.text,
    "x = 1 (double root), x = -2",
  );
  const cardano = m.evaluate("x^3-2x-5=0").pods.find((p) => p.title === "Results")!;
  assert.ok(cardano.text.includes("p = -2, q = -5, Delta = 643/108"), cardano.text);
  assert.ok(
    cardano.tex.includes("\\sqrt[3]{\\frac{5}{2} + \\sqrt{\\frac{643}{108}}}"),
    cardano.tex,
  );
  assert.ok(
    m
      .evaluate("x^3-2=0")
      .pods.find((p) => p.title === "Results")!
      .text.includes("x = cubert(2)"),
  );
  // bare cubic expression gets exact Roots too
  assert.ok(
    m
      .evaluate("x^3-6x^2+11x-6")
      .pods.some((p) => p.title === "Roots" && p.text === "x = 1, x = 2, x = 3"),
  );
});

test("quartic and quintic equations state their status", () => {
  // numeric quartic with rational roots + quadratic remainder: exact
  assert.ok(
    m
      .evaluate("x^4-16=0")
      .pods.find((p) => p.title === "Results")!
      .tex.includes("\\pm 2i"),
  );
  assert.ok(
    m
      .evaluate("ax^4+bx^3+cx^2+dx+e=0")
      .pods.find((p) => p.title === "Results")!
      .text.includes("Ferrari"),
  );
  assert.ok(
    m
      .evaluate("ax^5+bx^4+cx^3+dx^2+ex+f=0")
      .pods.find((p) => p.title === "Results")!
      .text.includes("Abel-Ruffini"),
  );
  // simplified quadratic roots
  assert.equal(m.evaluate("x^2+4=0").pods.find((p) => p.title === "Results")!.tex, "x = \\pm 2i");
  assert.equal(
    m.evaluate("x^2-2=0").pods.find((p) => p.title === "Results")!.tex,
    "x = \\pm \\sqrt{2}",
  );
});

test("symbolic-coefficient equations solve with stated assumption", () => {
  const r = m.evaluate("ax^2+bx+c=0");
  const res = r.pods.find((p) => p.title === "Results")!;
  assert.equal(
    res.tex,
    "x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a} \\quad \\left(a \\ne 0\\right)",
  );
  assert.ok(res.text.includes("assuming a != 0"));
  const lin = m.evaluate("ax+b=0").pods.find((p) => p.title === "Results")!;
  assert.ok(lin.tex.includes("\\frac{-b}{a}") && lin.text.includes("assuming a != 0"));
  // numeric equations keep their exact simplified roots
  assert.ok(
    m.evaluate("x^2+2x+1=0").pods.some((p) => p.title === "Results" && p.text === "x = -1"),
  );
  assert.ok(m.evaluate("2x=0").pods.some((p) => p.title === "Results" && p.text === "x = 0"));
});

test("factorial input has no factorial-function note", () => {
  for (const s of ["(10^100)!", "10!"]) {
    const r = m.evaluate(s);
    assert.ok(!r.pods.some((p) => p.tex.includes("factorial function")), s);
  }
});

test("Taylor series TeX is not corrupted by JS escapes", () => {
  for (const [s, frag] of [
    ["sin(x)", "\\frac{x^{3}}{6}"],
    ["cos(x)", "\\frac{x^{2}}{2}"],
    ["tan(x)", "\\frac{x^{3}}{3}"],
    ["exp(x)", "\\frac{x^{2}}{2}"],
  ] as const) {
    const pod = m.evaluate(s).pods.find((p) => p.title === "Taylor series")!;
    assert.ok(pod.tex.includes(frag), `${s}: ${pod.tex}`);
    assert.ok(pod.tex.includes("\\cdots"), `${s}: ${pod.tex}`);
    // oxlint-disable-next-line eslint/no-control-regex -- intentionally matching control chars
    assert.ok(!/[\u0000-\u001f]/.test(pod.tex), `${s}: control char in ${JSON.stringify(pod.tex)}`);
    assert.ok(pod.tex.includes(" = "), `${s}: ${pod.tex}`);
  }
});

test("integers: no Decimal approximation or Result, Divisors under Prime factorization", () => {
  for (const s of ["12", "100", "97", "10!"]) {
    const titles = m.evaluate(s).pods.map((p) => p.title);
    assert.ok(!titles.includes("Decimal approximation"), `${s}: ${titles}`);
    assert.ok(!titles.includes("Result"), `${s}: ${titles}`);
  }
  const titles = m.evaluate("12").pods.map((p) => p.title);
  assert.equal(titles.indexOf("Divisors"), titles.indexOf("Prime factorization") + 1);
  // non-integers keep their decimal approximation
  assert.ok(m.evaluate("sqrt(2)").pods.some((p) => p.title === "Decimal approximation"));
});

test("sqrt of a negative number is imaginary", () => {
  assert.ok(
    m
      .evaluate("sqrt(-1)")
      .pods.some((p) => p.title === "Result" && p.tex === "i" && p.text === "i"),
  );
  assert.ok(m.evaluate("sqrt(-4)").pods.some((p) => p.title === "Result" && p.tex === "2i"));
  assert.ok(
    m.evaluate("sqrt(-2)").pods.some((p) => p.title === "Result" && p.tex === "\\sqrt{2}i"),
  );
});
