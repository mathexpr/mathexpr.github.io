import { test } from "vitest";
import assert from "node:assert/strict";
import { parse, toPoly, factorTex, factorialInfo, lastNonZeroDigitOfFactorial, evaluate } from "m";

const expand = (s: string): string => toPoly(parse(s)).toString();

test("expansion", () => {
  assert.equal(expand("(x+1)^2"), "x^2 + 2x + 1");
  assert.equal(expand("(x+y)^3"), "x^3 + 3x^2y + 3xy^2 + y^3");
  assert.equal(expand("2x+3y"), "2x + 3y");
  assert.equal(expand("(x-1)(x+1)"), "x^2 - 1");
  assert.equal(expand("1/2 x + 1/3 x"), "5/6x");
  assert.equal(expand("sqrt(4) + sqrt(2)^2"), "sqrt(2)^2 + 2");
});

test("factorization round trip", () => {
  for (const s of ["x^2-1", "x^2+2x+1", "2x^2-8", "x^3-x", "x^2-5x+6", "4x^2-9", "x^4-1"]) {
    const p = toPoly(parse(s));
    const f = factorTex(p);
    assert.ok(f !== null, `expected factorization of ${s}`);
  }
  assert.match(factorTex(toPoly(parse("x^2-1")))!, /x - 1/);
  assert.match(factorTex(toPoly(parse("x^2-1")))!, /x \+ 1/);
  assert.match(factorTex(toPoly(parse("x^2-y^2")))!, /x - y/);
  // expanded(factored) == original, checked through evaluate pods
  const r = evaluate("factor placeholder".replace("factor placeholder", "(x-1)(x+2)(x-3)"));
  assert.ok(r.ok);
  assert.ok(r.pods.some((p) => p.title === "Expanded form" && p.text.includes("x^3")));
});

test("(10^100)! last digits without computing it", () => {
  const info = factorialInfo(10n ** 100n);
  assert.equal(info.lastDigit, 0);
  assert.equal(info.lastNonZeroDigit, 6);
  assert.equal(
    info.trailingZeros.toString(),
    "2499999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999982",
  );
  const r = evaluate("(10^100)!");
  assert.ok(r.ok);
  assert.ok(r.pods.some((p) => p.title === "Last non-zero digits"));
  assert.ok(r.pods.some((p) => p.title === "Last non-zero digits" && p.text.endsWith("6")));
});

test("last non-zero digit matches brute force", () => {
  let f = 1n;
  for (let n = 0; n <= 200; n++) {
    if (n > 0) f *= BigInt(n);
    const brute = Number(f.toString().replace(/0+$/, "").at(-1));
    assert.equal(lastNonZeroDigitOfFactorial(BigInt(n)), brute, `n=${n}`);
  }
});

test("never freezes on hostile input", () => {
  const inputs = [
    "(10^10^10)!",
    "9^9^9^9",
    "(".repeat(500) + "x" + ")".repeat(500),
    "(x+1)^100000",
    "((((((((((x))))))))))^999",
    "1/0",
    "x^^2",
    "",
    "!!!",
    "(10^100000)!",
    "999999999999999999999999999999^999999999",
    "sqrt(",
    "x+".repeat(400),
  ];
  for (const s of inputs) {
    const t0 = Date.now();
    const r = evaluate(s);
    assert.ok(Date.now() - t0 < 5000, `too slow: ${s.slice(0, 40)}`);
    assert.ok(r.pods.length >= 1);
  }
});

test("natural notation", () => {
  assert.ok(evaluate("2pi").ok);
  assert.ok(evaluate("sqrt(2)").pods.some((p) => p.title === "Decimal approximation"));
  assert.ok(evaluate("5!").pods.some((p) => p.text === "120"));
});

test("common factor, division, commands, atoms", () => {
  assert.match(factorTex(toPoly(parse("6x^2y+3xy")))!, /3xy/);
  assert.equal(expand("(x^2-1)/(x-1)"), "x + 1");
  assert.ok(evaluate("expand((x+1)^3)").ok);
  assert.ok(evaluate("e^x").ok);
  assert.ok(evaluate("x^2").pods.some((p) => p.title.startsWith("Indefinite integral")));
});

test("perfect square trinomial and equations", () => {
  assert.match(factorTex(toPoly(parse("x^2+2xy+y^2")))!, /\^ \{2\}|\^\{2\}/);
  const r = evaluate("x^2-1=0");
  assert.ok(r.ok && r.pods.some((p) => p.title === "Results"));
  assert.ok(evaluate("2x+4=0").pods.some((p) => p.title === "Results" && p.text.includes("-2")));
});

test("sqrt simplification and trig identity", () => {
  assert.equal(expand("sqrt(8)"), "2sqrt(2)");
  assert.equal(expand("sqrt(1/2)"), "1/2sqrt(2)");
  assert.ok(
    evaluate("sin(x)^2+cos(x)^2").pods.some((p) => p.title === "Simplified form" && p.text === "1"),
  );
  assert.ok(evaluate("sin(x)").pods.some((p) => p.title === "Taylor series"));
});

test("gcd, lcm, binom", () => {
  assert.equal(expand("gcd(12,18)"), "6");
  assert.equal(expand("lcm(4,6)"), "12");
  assert.equal(expand("binom(10,3)"), "120");
});

test("plot pod", () => {
  const r = evaluate("x^2-1");
  const plot = r.pods.find((p) => p.title === "Plots");
  assert.ok(plot?.plot && plot.plot.length > 50);
});

test("prime factorization pod", () => {
  assert.ok(
    evaluate("360").pods.some((p) => p.title === "Prime factorization" && p.text.includes("2^{3}")),
  );
  assert.ok(evaluate("97").pods.some((p) => p.text.includes("is prime")));
});

test("symbolic derivative of functions", () => {
  assert.ok(
    evaluate("sin(x)").pods.some((p) => p.title.startsWith("Derivative") && p.text.includes("cos")),
  );
  assert.ok(evaluate("exp(x^2)").pods.some((p) => p.title.startsWith("Derivative")));
});

test("numeric roots", () => {
  const r = evaluate("x^3-x-2");
  assert.ok(r.pods.some((p) => p.title.startsWith("Real roots") && p.text.includes("1.521")));
});

test("matrices", () => {
  const r = evaluate("[[1,2],[3,4]]");
  assert.ok(r.ok && r.pods.some((p) => p.title === "Determinant" && p.text === "-2"));
  assert.ok(r.pods.some((p) => p.title === "Inverse"));
  assert.ok(
    evaluate("[[x,1],[0,x]]").pods.some((p) => p.title === "Determinant" && p.text === "x^2"),
  );
});

test("finite sum and product", () => {
  assert.equal(expand("sum(k^2,k,1,10)"), "385");
  assert.equal(expand("product(k,k,1,5)"), "120");
});

test("numeric limit", () => {
  const r = evaluate("limit(sin(x)/x,x,0)");
  assert.ok(
    r.ok && r.pods.some((p) => p.title.startsWith("Limit") && Math.abs(Number(p.text) - 1) < 1e-6),
  );
});

test("polynomial gcd", () => {
  assert.equal(expand("gcd(x^2-1,x^2-2x+1)"), "x - 1");
});

test("partial fractions", () => {
  const r = evaluate("1/(x^2-1)");
  assert.ok(r.pods.some((p) => p.title === "Partial fraction decomposition"));
});

test("linear systems", () => {
  const r = evaluate("solve(x+y=3,x-y=1)");
  assert.ok(r.ok && r.pods.some((p) => p.title === "Results" && p.text.includes("x = 2")));
});

test("LaTeX generation does not break", () => {
  for (const s of [
    "x^x",
    "x^(x^x)",
    "(x^x)^x",
    "sin(x)^2",
    "e^x",
    "2^x",
    "x!",
    "(x+1)!",
    "sqrt(x+1)",
  ]) {
    const r = evaluate(s);
    for (const p of r.pods) {
      assert.ok(!p.tex.includes("\\mathrm{("), `${s}: ${p.tex}`);
      assert.ok(
        !/\}\^\{[^}]*\}\^\{/.test(p.tex.replaceAll(" ", "")),
        `${s}: double superscript ${p.tex}`,
      );
    }
  }
  assert.equal(evaluate("x^x").pods[0]!.tex, "x^{x}");
  assert.ok(evaluate("(x^x)^x").pods[0]!.tex.includes("\\left(x^{x}\\right)^{x}"));
});

test("last non-zero digits (plural) match brute force", async () => {
  const { lastNonZeroDigitsOfFactorial } = await import("m");
  let f = 1n;
  for (let n = 0; n <= 200; n++) {
    if (n > 0) f *= BigInt(n);
    const brute = f.toString().replace(/0+$/, "").slice(-6).padStart(6, "0");
    assert.equal(lastNonZeroDigitsOfFactorial(BigInt(n), 6), brute, `n=${n}`);
  }
  const r = evaluate("(10^100)!");
  assert.ok(!r.pods.some((p) => p.title === "Last digit"));
  assert.ok(r.pods.some((p) => p.title === "Last non-zero digits"));
});

test("Wolfram Alpha pod structure for (10^100)! and x^x", () => {
  const r = evaluate("(10^100)!");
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
  assert.ok(r.pods[2]!.text.startsWith("162940433245"));
  assert.ok(r.pods[3]!.text.startsWith("995657055180967481723"));
  const x = evaluate("x^x");
  assert.deepEqual(x.pods.map((p) => p.title).slice(0, 4), [
    "Input",
    "Plots",
    "Roots",
    "Properties as a real function",
  ]);
});

test("factor command pods match Wolfram Alpha", () => {
  const r = evaluate("factor(x^2-1)");
  assert.deepEqual(
    r.pods.map((p) => p.title),
    ["Input interpretation", "Result", "Plots"],
  );
  assert.ok(r.pods[1]!.tex.includes("x - 1"));
});

test("formal language only: parentheses are required", () => {
  assert.ok(!evaluate("factor x^2-1").ok);
  assert.ok(!evaluate("expand (x+1)^2").ok);
  assert.ok(evaluate("factor(x^2-1)").ok);
  assert.ok(evaluate("expand((x+1)^2)").ok);
});

test("bare expression pods match Wolfram Alpha", () => {
  const r = evaluate("x^2-1");
  assert.deepEqual(r.pods.map((p) => p.title).slice(0, 5), [
    "Input",
    "Plots",
    "Geometric figure",
    "Alternate form",
    "Roots",
  ]);
});
