import { test } from "node:test";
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
  assert.deepEqual(r.pods.map((p) => p.title),
    ["Input", "Power of 10 representation", "First few digits", "Number length",
     "Number of trailing zeroes", "Last non-zero digits"]);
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
