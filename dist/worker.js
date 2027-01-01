// packages/m/dist/budget.js
class CasError extends Error {
}
var MAX_INPUT = 1000;
var MAX_DEPTH = 100;
var MAX_TERMS = 4000;
var MAX_DEGREE = 400;
var MAX_COEFF_BITS = 20000;
var budget = 2000000;
function tick(n = 1) {
  budget -= n;
  if (budget < 0)
    throw new CasError("computation budget exceeded");
}
function resetBudget() {
  budget = 2000000;
}

// packages/m/dist/ast.js
function substitute(a, v, value) {
  switch (a.t) {
    case "var":
      return a.name === v ? value : a;
    case "num":
      return a;
    case "neg":
    case "fact":
      return { t: a.t, a: substitute(a.a, v, value) };
    case "call":
      return { ...a, a: substitute(a.a, v, value), args: a.args?.map((x) => substitute(x, v, value)) };
    default:
      return { t: a.t, a: substitute(a.a, v, value), b: substitute(a.b, v, value) };
  }
}

// packages/m/dist/rat.js
function bgcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

class Rat {
  n;
  d;
  constructor(n, d = 1n) {
    this.n = n;
    this.d = d;
    if (d === 0n)
      throw new CasError("division by zero");
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = bgcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
    if (this.n.toString(2).length > MAX_COEFF_BITS || this.d.toString(2).length > MAX_COEFF_BITS)
      throw new CasError("coefficient too large");
  }
  static of(n) {
    return new Rat(BigInt(n));
  }
  add(o) {
    return new Rat(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o) {
    return new Rat(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o) {
    return new Rat(this.n * o.n, this.d * o.d);
  }
  div(o) {
    if (o.n === 0n)
      throw new CasError("division by zero");
    return new Rat(this.n * o.d, this.d * o.n);
  }
  neg() {
    return new Rat(-this.n, this.d);
  }
  pow(k) {
    if (k >= 0)
      return new Rat(this.n ** BigInt(k), this.d ** BigInt(k));
    if (this.n === 0n)
      throw new CasError("division by zero");
    return new Rat(this.d ** BigInt(-k), this.n ** BigInt(-k));
  }
  isZero() {
    return this.n === 0n;
  }
  isOne() {
    return this.n === 1n && this.d === 1n;
  }
  sign() {
    return this.n > 0n ? 1 : this.n < 0n ? -1 : 0;
  }
  toNumber() {
    return Number(this.n) / Number(this.d);
  }
  toString() {
    return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`;
  }
  tex() {
    if (this.d === 1n)
      return `${this.n}`;
    const s = this.n < 0n ? "-" : "";
    return `${s}\\frac{${this.n < 0n ? -this.n : this.n}}{${this.d}}`;
  }
}
var R0 = Rat.of(0);
var R1 = Rat.of(1);

// packages/m/dist/parser.js
var FUNCTIONS = new Set(["sqrt", "sin", "cos", "tan", "exp", "log", "ln", "abs", "gcd", "lcm", "min", "max", "binom", "sum", "product", "limit", "factor", "expand", "differentiate", "integrate"]);
function parse(input) {
  if (input.length > MAX_INPUT)
    throw new CasError("input too long");
  const s = input.replaceAll("−", "-").replaceAll("×", "*").replaceAll("·", "*").replaceAll("÷", "/").replaceAll("π", "pi").replaceAll("{", "(").replaceAll("}", ")");
  let pos = 0;
  const peek = () => s[pos] ?? "";
  const skip = () => {
    while (peek() === " " || peek() === "\t")
      pos++;
  };
  function expr(depth) {
    if (depth > MAX_DEPTH)
      throw new CasError("expression nested too deeply");
    let a = term(depth);
    for (;; ) {
      skip();
      if (peek() === "+") {
        pos++;
        a = { t: "add", a, b: term(depth) };
      } else if (peek() === "-") {
        pos++;
        a = { t: "sub", a, b: term(depth) };
      } else
        return a;
    }
  }
  function term(depth) {
    let a = factor(depth);
    for (;; ) {
      skip();
      const c = peek();
      if (c === "*") {
        pos++;
        a = { t: "mul", a, b: factor(depth) };
      } else if (c === "/") {
        pos++;
        a = { t: "div", a, b: factor(depth) };
      } else if (c === "(" || /[0-9a-zA-Z]/.test(c))
        a = { t: "mul", a, b: factor(depth) };
      else
        return a;
    }
  }
  function factor(depth) {
    skip();
    if (peek() === "-") {
      pos++;
      return { t: "neg", a: factor(depth + 1) };
    }
    if (peek() === "+") {
      pos++;
      return factor(depth + 1);
    }
    let a = postfix(depth);
    skip();
    if (peek() === "^") {
      pos++;
      a = { t: "pow", a, b: factor(depth + 1) };
    }
    return a;
  }
  function postfix(depth) {
    let a = atom(depth);
    for (;; ) {
      skip();
      if (peek() === "!") {
        pos++;
        a = { t: "fact", a };
      } else
        return a;
    }
  }
  function atom(depth) {
    skip();
    const c = peek();
    if (c === "(") {
      pos++;
      const a = expr(depth + 1);
      skip();
      if (peek() !== ")")
        throw new CasError("missing closing parenthesis");
      pos++;
      return a;
    }
    if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(pos));
      if (!m)
        throw new CasError(`bad number at position ${pos}`);
      pos += m[0].length;
      return { t: "num", v: decimalToRat(m[0]) };
    }
    if (/[a-zA-Z]/.test(c)) {
      const m = /^[a-zA-Z]+/.exec(s.slice(pos));
      const name = m[0];
      if (["factor", "expand", "differentiate", "integrate", "solve"].includes(name) && s[pos + name.length] !== "(") {
        throw new CasError(`${name} is a function of the formal language; write ${name}(...) with parentheses`);
      }
      if (name === "pi" || FUNCTIONS.has(name)) {
        pos += name.length;
        if (FUNCTIONS.has(name)) {
          skip();
          if (peek() === "(") {
            pos++;
            const args = [expr(depth + 1)];
            skip();
            while (peek() === ",") {
              pos++;
              args.push(expr(depth + 1));
              skip();
            }
            if (peek() !== ")")
              throw new CasError(`missing ) after ${name}(`);
            pos++;
            return { t: "call", name, a: args[0], args };
          }
          return { t: "call", name, a: postfix(depth + 1) };
        }
        return { t: "var", name };
      }
      pos += 1;
      return { t: "var", name: c };
    }
    throw new CasError(c ? `unexpected character '${c}'` : "unexpected end of input");
  }
  const a = expr(0);
  skip();
  if (pos < s.length)
    throw new CasError(`unexpected trailing input at position ${pos}`);
  return a;
}
function decimalToRat(text) {
  const [mant, exp] = text.toLowerCase().split("e");
  const [ip, fp = ""] = mant.split(".");
  let r = new Rat(BigInt((ip || "0") + fp), 10n ** BigInt(fp.length));
  const e = exp ? Number(exp) : 0;
  if (Math.abs(e) > 1e4)
    throw new CasError("exponent too large");
  if (e > 0)
    r = r.mul(new Rat(10n ** BigInt(e)));
  if (e < 0)
    r = r.div(new Rat(10n ** BigInt(-e)));
  return r;
}

// packages/m/dist/tex.js
function texAtom(v) {
  if (v === "pi")
    return "\\pi";
  if (/^[a-zA-Z]$/.test(v))
    return v;
  try {
    return astTex(parse(v));
  } catch {
    return `\\mathrm{${v.replaceAll("_", "\\_").replaceAll("^", "\\^{\\ }")}}`;
  }
}
function astTex(a) {
  switch (a.t) {
    case "num":
      return a.v.tex();
    case "var":
      return texAtom(a.name);
    case "neg":
      return `-${wrap(a.a)}`;
    case "fact":
      return `${wrap(a.a)}!`;
    case "add":
      return `${astTex(a.a)} + ${astTex(a.b)}`;
    case "sub":
      return `${astTex(a.a)} - ${wrap(a.b)}`;
    case "mul":
      return `${wrap(a.a)}${wrap(a.b)}`;
    case "div":
      return `\\frac{${astTex(a.a)}}{${astTex(a.b)}}`;
    case "pow":
      return `${wrap(a.a)}^{${astTex(a.b)}}`;
    case "call":
      if (a.name === "binom" && a.args?.length === 2)
        return `\\binom{${astTex(a.args[0])}}{${astTex(a.args[1])}}`;
      return a.name === "sqrt" ? `\\sqrt{${astTex(a.a)}}` : `\\${a.name === "ln" ? "ln" : a.name}\\left(${(a.args ?? [a.a]).map(astTex).join(", ")}\\right)`;
  }
}
function wrap(a) {
  return a.t === "add" || a.t === "sub" || a.t === "neg" || a.t === "pow" || a.t === "fact" ? `\\left(${astTex(a)}\\right)` : astTex(a);
}

// packages/m/dist/poly.js
function monoKey(m) {
  return [...m.entries()].filter(([, e]) => e !== 0).sort(([a], [b]) => a < b ? -1 : 1).map(([v, e]) => `${v}\x02${e}`).join("\x01");
}
function parseKey(key) {
  const m = new Map;
  if (!key)
    return m;
  for (const part of key.split("\x01")) {
    const [v, e] = part.split("\x02");
    m.set(v, Number(e));
  }
  return m;
}
function monoDegree(m) {
  let s = 0;
  for (const e of m.values())
    s += e;
  return s;
}

class Poly {
  terms = new Map;
  static zero() {
    return new Poly;
  }
  static constant(c) {
    const p = new Poly;
    if (!c.isZero())
      p.terms.set("", c);
    return p;
  }
  static variable(name) {
    const p = new Poly;
    p.terms.set(monoKey(new Map([[name, 1]])), R1);
    return p;
  }
  clone() {
    const p = new Poly;
    p.terms = new Map(this.terms);
    return p;
  }
  isZero() {
    return this.terms.size === 0;
  }
  constantValue() {
    if (this.terms.size === 0)
      return R0;
    if (this.terms.size === 1 && this.terms.has(""))
      return this.terms.get("");
    return null;
  }
  variables() {
    const s = new Set;
    for (const k of this.terms.keys())
      for (const v of parseKey(k).keys())
        s.add(v);
    return [...s].sort();
  }
  degree() {
    let d = 0;
    for (const k of this.terms.keys())
      d = Math.max(d, monoDegree(parseKey(k)));
    return d;
  }
  addTerm(key, c) {
    if (c.isZero())
      return;
    const old = this.terms.get(key);
    const v = old ? old.add(c) : c;
    if (v.isZero())
      this.terms.delete(key);
    else
      this.terms.set(key, v);
    if (this.terms.size > MAX_TERMS)
      throw new CasError("too many terms");
  }
  add(o) {
    const p = this.clone();
    for (const [k, c] of o.terms) {
      tick();
      p.addTerm(k, c);
    }
    return p;
  }
  neg() {
    const p = new Poly;
    for (const [k, c] of this.terms)
      p.terms.set(k, c.neg());
    return p;
  }
  sub(o) {
    return this.add(o.neg());
  }
  scale(c) {
    if (c.isZero())
      return Poly.zero();
    const p = new Poly;
    for (const [k, v] of this.terms)
      p.terms.set(k, v.mul(c));
    return p;
  }
  mul(o) {
    const p = new Poly;
    for (const [k1, c1] of this.terms) {
      const m1 = parseKey(k1);
      for (const [k2, c2] of o.terms) {
        tick();
        const m = new Map(m1);
        for (const [v, e] of parseKey(k2))
          m.set(v, (m.get(v) ?? 0) + e);
        if (monoDegree(m) > MAX_DEGREE)
          throw new CasError("degree too large");
        p.addTerm(monoKey(m), c1.mul(c2));
      }
    }
    return p;
  }
  pow(k) {
    if (k < 0)
      throw new CasError("negative exponent of polynomial");
    if (k > MAX_DEGREE)
      throw new CasError("exponent too large");
    let result = Poly.constant(R1), base = this;
    while (k > 0) {
      if (k & 1)
        result = result.mul(base);
      k >>= 1;
      if (k)
        base = base.mul(base);
    }
    return result;
  }
  derivative(v) {
    const p = new Poly;
    for (const [k, c] of this.terms) {
      const m = parseKey(k);
      const e = m.get(v) ?? 0;
      if (!e)
        continue;
      m.set(v, e - 1);
      p.addTerm(monoKey(m), c.mul(Rat.of(e)));
    }
    return p;
  }
  integral(v) {
    const p = new Poly;
    for (const [k, c] of this.terms) {
      const m = parseKey(k);
      const e = (m.get(v) ?? 0) + 1;
      m.set(v, e);
      p.addTerm(monoKey(m), c.div(Rat.of(e)));
    }
    return p;
  }
  sortedTerms() {
    const vars = this.variables();
    return [...this.terms.entries()].sort(([a], [b]) => {
      const ma = parseKey(a), mb = parseKey(b);
      const da = monoDegree(ma), db = monoDegree(mb);
      if (da !== db)
        return db - da;
      for (const v of vars) {
        const d = (mb.get(v) ?? 0) - (ma.get(v) ?? 0);
        if (d)
          return d;
      }
      return a < b ? -1 : 1;
    });
  }
  toString() {
    if (this.isZero())
      return "0";
    return this.sortedTerms().map(([k, c], i) => {
      const neg = c.sign() < 0;
      const abs = neg ? c.neg() : c;
      const vars = [...parseKey(k).entries()].map(([v, e]) => e === 1 ? v : `${v}^${e}`).join("");
      const body = !k ? `${abs}` : abs.isOne() ? vars : `${abs}${vars}`;
      return i === 0 ? neg ? `-${body}` : body : neg ? ` - ${body}` : ` + ${body}`;
    }).join("");
  }
  tex() {
    if (this.isZero())
      return "0";
    return this.sortedTerms().map(([k, c], i) => {
      const neg = c.sign() < 0;
      const abs = neg ? c.neg() : c;
      const vars = k ? [...parseKey(k).entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([v, e]) => e === 1 ? texAtom(v) : `${texAtom(v)}^{${e}}`).join("") : "";
      const body = !k ? abs.tex() : abs.isOne() ? vars : `${abs.tex()}${vars}`;
      return i === 0 ? neg ? `-${body}` : body : neg ? ` - ${body}` : ` + ${body}`;
    }).join("");
  }
}

// packages/m/dist/polyops.js
function polyDivide(num, den) {
  const vars = [...new Set([...num.variables(), ...den.variables()])];
  if (vars.length !== 1)
    return null;
  const v = vars[0];
  const coeff = (p) => {
    const a = Array.from({ length: p.degree() + 1 }, () => R0);
    for (const [k, c] of p.terms)
      a[parseKey(k).get(v) ?? 0] = c;
    return a;
  };
  let rem = coeff(num);
  const d = coeff(den);
  if (d.length > rem.length)
    return null;
  const quot = Array.from({ length: rem.length - d.length + 1 }, () => R0);
  for (let i = rem.length - d.length;i >= 0; i--) {
    tick();
    const c = rem[i + d.length - 1].div(d[d.length - 1]);
    quot[i] = c;
    for (let j = 0;j < d.length; j++)
      rem[i + j] = rem[i + j].sub(c.mul(d[j]));
  }
  if (rem.some((c) => !c.isZero()))
    return null;
  const p = new Poly;
  quot.forEach((c, e) => {
    if (!c.isZero())
      p.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c);
  });
  return p;
}
function polyGcd(a, b) {
  const vars = [...new Set([...a.variables(), ...b.variables()])];
  if (vars.length !== 1)
    return null;
  const v = vars[0];
  const coeff = (p) => {
    const arr = Array.from({ length: p.degree() + 1 }, () => R0);
    for (const [k, c] of p.terms)
      arr[parseKey(k).get(v) ?? 0] = c;
    return arr;
  };
  const fromCoeff = (arr) => {
    const p = new Poly;
    arr.forEach((c, e) => {
      if (!c.isZero())
        p.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c);
    });
    return p;
  };
  const rem = (x, y) => {
    const r = [...x];
    while (r.length >= y.length && r.some((c) => !c.isZero())) {
      tick();
      const c = r[r.length - 1].div(y[y.length - 1]);
      const shift = r.length - y.length;
      for (let j = 0;j < y.length; j++)
        r[shift + j] = r[shift + j].sub(c.mul(y[j]));
      while (r.length && r[r.length - 1].isZero())
        r.pop();
    }
    return r;
  };
  let x = coeff(a), y = coeff(b);
  while (y.length && y.some((c) => !c.isZero())) {
    const r = rem(x, y);
    x = y;
    y = r;
  }
  if (!x.length)
    return null;
  const lead = x[x.length - 1];
  return fromCoeff(x.map((c) => c.div(lead)));
}

// packages/m/dist/values.js
function isqrt(n) {
  if (n < 0n)
    return -1n;
  if (n < 2n)
    return n;
  let x = n, y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x;
}
function factorialBig(n) {
  let r = 1n;
  for (let i = 2n;i <= n; i++) {
    tick();
    r *= i;
  }
  return r;
}
function intValue(a) {
  tick();
  switch (a.t) {
    case "num":
      return a.v.d === 1n ? a.v.n : null;
    case "neg": {
      const v = intValue(a.a);
      return v === null ? null : -v;
    }
    case "add":
    case "sub":
    case "mul": {
      const x = intValue(a.a), y = intValue(a.b);
      if (x === null || y === null)
        return null;
      const r = a.t === "add" ? x + y : a.t === "sub" ? x - y : x * y;
      if (r.toString().length > 1e5)
        throw new CasError("integer too large");
      return r;
    }
    case "div": {
      const x = intValue(a.a), y = intValue(a.b);
      if (x === null || y === null || y === 0n || x % y !== 0n)
        return null;
      return x / y;
    }
    case "pow": {
      const x = intValue(a.a), y = intValue(a.b);
      if (x === null || y === null || y < 0n)
        return null;
      if (x === 0n)
        return y === 0n ? 1n : 0n;
      if (x === 1n || x === -1n)
        return x ** y;
      const digits = Number(y) * Math.log10(Math.abs(Number(x)));
      if (!Number.isFinite(digits) || digits > 1e5)
        throw new CasError("power too large");
      return x ** y;
    }
    case "fact": {
      const v = intValue(a.a);
      if (v === null || v < 0n)
        return null;
      if (v > 5000n)
        throw new CasError("factorial too large for exact value");
      return factorialBig(v);
    }
    default:
      return null;
  }
}
function approxValue(a) {
  tick();
  switch (a.t) {
    case "num":
      return a.v.toNumber();
    case "var":
      return a.name === "pi" ? Math.PI : a.name === "e" ? Math.E : null;
    case "neg": {
      const v = approxValue(a.a);
      return v === null ? null : -v;
    }
    case "fact": {
      const v = approxValue(a.a);
      if (v === null || v < 0 || v > 170 || !Number.isInteger(v))
        return null;
      let r = 1;
      for (let i = 2;i <= v; i++)
        r *= i;
      return r;
    }
    case "call": {
      const v = approxValue(a.a);
      if (v === null)
        return null;
      const f = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, log: Math.log10, ln: Math.log, abs: Math.abs }[a.name];
      const r = f ? f(v) : null;
      return r !== null && Number.isFinite(r) ? r : null;
    }
    default: {
      const x = approxValue(a.a), y = approxValue(a.b);
      if (x === null || y === null)
        return null;
      const r = a.t === "add" ? x + y : a.t === "sub" ? x - y : a.t === "mul" ? x * y : a.t === "div" ? x / y : x ** y;
      return Number.isFinite(r) ? r : null;
    }
  }
}

// packages/m/dist/convert.js
function toPoly(a) {
  tick();
  switch (a.t) {
    case "num":
      return Poly.constant(a.v);
    case "var":
      return Poly.variable(a.name);
    case "neg":
      return toPoly(a.a).neg();
    case "add":
      return toPoly(a.a).add(toPoly(a.b));
    case "sub":
      return toPoly(a.a).sub(toPoly(a.b));
    case "mul":
      return toPoly(a.a).mul(toPoly(a.b));
    case "div": {
      const num = toPoly(a.a), den = toPoly(a.b);
      const dc = den.constantValue();
      if (dc !== null)
        return num.scale(R1.div(dc));
      const q = polyDivide(num, den);
      if (q !== null)
        return q;
      if (den.terms.size === 1) {
        const [[dk, dc2]] = [...den.terms.entries()];
        const dm = parseKey(dk);
        const p = new Poly;
        for (const [k, c] of num.terms) {
          const m = parseKey(k);
          for (const [v, e] of dm) {
            const ne = (m.get(v) ?? 0) - e;
            if (ne < 0)
              throw new CasError("not a polynomial (negative exponent)");
            m.set(v, ne);
          }
          p.terms.set(monoKey(m), c.div(dc2));
        }
        return p;
      }
      throw new CasError("not a polynomial (division by a polynomial)");
    }
    case "pow": {
      const e = toPoly(a.b).constantValue();
      if (e === null || e.d !== 1n) {
        return Poly.variable(atomName(a));
      }
      const k = Number(e.n);
      if (!Number.isSafeInteger(k))
        throw new CasError("exponent too large");
      if (k >= 0)
        return toPoly(a.a).pow(k);
      const base = toPoly(a.a);
      const bc = base.constantValue();
      if (bc !== null)
        return Poly.constant(bc.pow(k));
      return toPoly({ t: "div", a: { t: "num", v: R1 }, b: { t: "pow", a: a.a, b: { t: "num", v: Rat.of(-k) } } });
    }
    case "fact": {
      const v = intValue(a.a);
      if (v !== null) {
        if (v < 0n)
          throw new CasError("factorial of a negative integer");
        if (v <= 5000n)
          return Poly.constant(new Rat(factorialBig(v)));
        throw new CasError("factorial too large for exact expansion");
      }
      return Poly.variable(atomName(a));
    }
    case "call": {
      if ((a.name === "sum" || a.name === "product") && a.args?.length === 4) {
        const [body, varAst, loAst, hiAst] = a.args;
        if (varAst.t !== "var")
          throw new CasError("sum variable must be a variable");
        const lo = intValue(loAst), hi = intValue(hiAst);
        if (lo === null || hi === null)
          throw new CasError("sum bounds must be integers");
        if (hi - lo > 100000n || hi < lo - 1n)
          throw new CasError("sum range too large");
        let acc = a.name === "sum" ? Poly.zero() : Poly.constant(R1);
        for (let k = lo;k <= hi; k++) {
          tick(10);
          const term = toPoly(substitute(body, varAst.name, { t: "num", v: new Rat(k) }));
          acc = a.name === "sum" ? acc.add(term) : acc.mul(term);
        }
        return acc;
      }
      if (a.name === "gcd" && a.args?.length === 2) {
        const pa = toPoly(a.args[0]), pb = toPoly(a.args[1]);
        if (pa.variables().length || pb.variables().length) {
          const g = polyGcd(pa, pb);
          if (g)
            return g;
        }
      }
      if (["gcd", "lcm", "binom"].includes(a.name) && a.args) {
        const vals = a.args.map(intValue);
        if (vals.every((v) => v !== null)) {
          if (a.name === "gcd")
            return Poly.constant(new Rat(vals.reduce((x, y) => bgcd(x, y), 0n)));
          if (a.name === "lcm")
            return Poly.constant(new Rat(vals.reduce((x, y) => x === 0n || y === 0n ? 0n : x / bgcd(x, y) * (y < 0n ? -y : y), 1n)));
          const [n, k] = vals;
          if (k < 0n || k > n)
            return Poly.zero();
          if (n > 100000n)
            throw new CasError("binomial too large");
          let r = 1n;
          const kk = k > n - k ? n - k : k;
          for (let i = 1n;i <= kk; i++) {
            tick();
            r = r * (n - kk + i) / i;
          }
          return Poly.constant(new Rat(r));
        }
      }
      if (a.name === "sqrt") {
        const v = toPoly(a.a).constantValue();
        if (v !== null) {
          const rn = isqrt(v.n), rd = isqrt(v.d);
          if (v.n >= 0n && rn * rn === v.n && rd * rd === v.d)
            return Poly.constant(new Rat(rn, rd));
        }
        if (v !== null && v.n > 0n) {
          const extract = (n) => {
            let out = 1n, rest = n;
            for (let i = 2n;i * i <= rest && i < 100000n; i++) {
              tick();
              while (rest % (i * i) === 0n) {
                rest /= i * i;
                out *= i;
              }
            }
            return [out, rest];
          };
          const [on, rn] = extract(v.n);
          const [od, rd] = extract(v.d);
          if (rn === 1n && rd === 1n)
            return Poly.constant(new Rat(on, od));
          const coeff = new Rat(on, od * rd);
          const inside = rn * rd;
          return Poly.variable(`sqrt(${inside})`).scale(coeff);
        }
        return Poly.variable(`sqrt(${toPoly(a.a).toString()})`);
      }
      return Poly.variable(atomName(a));
    }
  }
}
function atomName(a) {
  switch (a.t) {
    case "var":
      return a.name;
    case "num":
      return a.v.toString();
    case "call":
      return `${a.name}(${atomName(a.a)})`;
    case "fact":
      return `(${atomName(a.a)})!`;
    case "pow":
      return `(${atomName(a.a)})^(${atomName(a.b)})`;
    case "neg":
      return `-(${atomName(a.a)})`;
    default:
      return `(${atomName(a.a)}${{ add: "+", sub: "-", mul: "*", div: "/" }[a.t]}${atomName(a.b)})`;
  }
}

// packages/m/dist/factor.js
function factorTex(p) {
  if (p.isZero() || p.terms.size < 2 && p.constantValue() !== null)
    return null;
  const vars = p.variables();
  if (vars.length === 1)
    return factorUnivariate(p, vars[0]);
  let g = R0;
  for (const c of p.terms.values())
    g = new Rat(bgcd(g.n * c.d, c.n * g.d || c.d), g.d * c.d / (bgcd(g.d, c.d) || 1n));
  const common = new Map;
  let first = true;
  for (const k of p.terms.keys()) {
    const m = parseKey(k);
    if (first) {
      for (const [v, e] of m)
        common.set(v, e);
      first = false;
    } else
      for (const [v, e] of common)
        common.set(v, Math.min(e, m.get(v) ?? 0));
  }
  const hasCommon = [...common.values()].some((e) => e > 0);
  if (hasCommon || (g.n !== 1n || g.d !== 1n) && g.sign() > 0) {
    const rest = new Poly;
    for (const [k, c] of p.terms) {
      const m = parseKey(k);
      for (const [v, e] of common)
        m.set(v, (m.get(v) ?? 0) - e);
      rest.terms.set(monoKey(m), g.isZero() ? c : c.div(g));
    }
    const mono = new Poly;
    mono.terms.set(monoKey(common), g.isZero() ? R1 : g);
    const inner = factorTex(rest);
    return `${mono.tex()}\\left(${inner ?? rest.tex()}\\right)`;
  }
  if (p.terms.size === 3) {
    const sqRoot = (k, c) => {
      const m = parseKey(k);
      for (const e of m.values())
        if (e % 2)
          return null;
      const rn = isqrt(c.n), rd = isqrt(c.d);
      if (c.n < 0n || rn * rn !== c.n || rd * rd !== c.d)
        return null;
      const q = new Poly;
      q.terms.set(monoKey(new Map([...m].map(([v, e]) => [v, e / 2]))), new Rat(rn, rd));
      return q;
    };
    const terms = p.sortedTerms();
    for (let i = 0;i < 3; i++)
      for (let j = 0;j < 3; j++) {
        if (i === j)
          continue;
        const A = sqRoot(terms[i][0], terms[i][1]);
        const B = sqRoot(terms[j][0], terms[j][1]);
        if (!A || !B)
          continue;
        const cross = A.mul(B).scale(Rat.of(2));
        const mid = terms[3 - i - j];
        const midPoly = new Poly;
        midPoly.terms.set(mid[0], mid[1]);
        if (cross.sub(midPoly).isZero())
          return `\\left(${A.add(B).tex()}\\right)^{2}`;
        if (cross.add(midPoly).isZero())
          return `\\left(${A.sub(B).tex()}\\right)^{2}`;
      }
  }
  if (p.terms.size === 2) {
    const [[k1, c1], [k2, c2]] = p.sortedTerms();
    const sq = (k, c) => {
      const m = parseKey(k);
      for (const e of m.values())
        if (e % 2)
          return null;
      const rn = isqrt(c.n < 0n ? -c.n : c.n), rd = isqrt(c.d);
      if (rn * rn !== (c.n < 0n ? -c.n : c.n) || rd * rd !== c.d)
        return null;
      const half = new Map([...m].map(([v, e]) => [v, e / 2]));
      const q = new Poly;
      q.terms.set(monoKey(half), new Rat(rn, rd));
      return q;
    };
    const A = c1.sign() > 0 ? sq(k1, c1) : null;
    const B = c2.sign() < 0 ? sq(k2, c2) : null;
    if (A && B)
      return `\\left(${A.sub(B).tex()}\\right)\\left(${A.add(B).tex()}\\right)`;
  }
  return null;
}
function factorUnivariate(p, v) {
  const deg = p.degree();
  if (deg < 2)
    return null;
  let coeffs = Array.from({ length: deg + 1 }, () => R0);
  for (const [k, c] of p.terms) {
    const e = parseKey(k).get(v) ?? 0;
    coeffs[e] = coeffs[e].add(c);
  }
  const factors = [];
  let cur = coeffs;
  let xk = 0;
  while (cur.length > 1 && cur[0].isZero()) {
    cur = cur.slice(1);
    xk++;
  }
  for (;; ) {
    tick();
    const d = cur.length - 1;
    if (d < 1)
      break;
    const root = findRationalRoot(cur);
    if (root === null)
      break;
    const next = Array.from({ length: d }, () => R0);
    let carry = R0;
    for (let i = d;i >= 1; i--) {
      carry = cur[i].add(carry.mul(root));
      next[i - 1] = carry;
    }
    cur = next;
    const ex = factors.find((f) => f.root.n === root.n && f.root.d === root.d);
    if (ex)
      ex.mult++;
    else
      factors.push({ root, mult: 1 });
  }
  if (!factors.length && !xk) {
    return null;
  }
  const parts = [];
  const lead = cur[cur.length - 1];
  if (!lead.isOne())
    parts.push(lead.tex());
  if (xk)
    parts.push(xk === 1 ? v : `${v}^{${xk}}`);
  for (const { root, mult } of factors) {
    const inner = root.isZero() ? v : root.sign() > 0 ? `${v} - ${root.tex()}` : `${v} + ${root.neg().tex()}`;
    parts.push(mult === 1 ? `\\left(${inner}\\right)` : `\\left(${inner}\\right)^{${mult}}`);
  }
  if (cur.length > 2 || cur.length === 2 && !lead.isOne() || cur.length > 1 && factors.length === 0) {
    const rem = new Poly;
    cur.forEach((c, e) => {
      if (!c.isZero())
        rem.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c.div(lead));
    });
    if (rem.degree() >= 1)
      parts.push(`\\left(${rem.tex()}\\right)`);
  }
  return parts.join("");
}
function divisors(n) {
  n = n < 0n ? -n : n;
  if (n === 0n || n > 10n ** 12n)
    return [];
  const out = [];
  for (let i = 1n;i * i <= n; i++) {
    tick();
    if (n % i === 0n) {
      out.push(i);
      if (i * i !== n)
        out.push(n / i);
    }
  }
  return out;
}
function findRationalRoot(coeffs) {
  const d = coeffs.length - 1;
  let lcm = 1n;
  for (const c of coeffs)
    lcm = lcm * c.d / (bgcd(lcm, c.d) || 1n);
  const ints = coeffs.map((c) => c.n * (lcm / c.d));
  const a0 = ints[0], an = ints[d];
  if (a0 === 0n)
    return R0;
  for (const p of divisors(a0))
    for (const q of divisors(an)) {
      for (const s of [1n, -1n]) {
        tick();
        const r = new Rat(s * p, q);
        let acc = R0;
        for (let i = d;i >= 0; i--)
          acc = acc.mul(r).add(coeffs[i]);
        if (acc.isZero())
          return r;
      }
    }
  return null;
}

// packages/m/dist/factorial.js
function factorialInfo(n) {
  if (n < 0n)
    throw new CasError("factorial of a negative integer");
  if (n.toString().length > 2000)
    throw new CasError("factorial argument too large for digit analysis");
  let zeros = 0n;
  for (let p = 5n;p <= n; p *= 5n) {
    tick();
    zeros += n / p;
    if (p > n / 5n)
      break;
  }
  const lastNonZeroDigit = lastNonZeroDigitOfFactorial(n);
  const nf = Number(n);
  let approxDigits;
  if (Number.isFinite(nf) && nf > 0) {
    const log10Fact = nf * (Math.log10(nf) - Math.LOG10E) + 0.5 * Math.log10(2 * Math.PI * nf);
    approxDigits = log10Fact < 1000000000000000 ? `${Math.floor(log10Fact) + 1}` : log10Fact.toExponential(6);
  } else {
    approxDigits = `\\approx ${n} \\cdot \\log_{10}(${n}/e)`;
  }
  return { n, lastDigit: n >= 5n ? 0 : Number(factorialBig(n) % 10n), trailingZeros: zeros, lastNonZeroDigit, approxDigits };
}
function lastNonZeroDigitOfFactorial(n) {
  const inv = { 1: 1, 3: 7, 7: 3, 9: 9 };
  const memo = new Map;
  const F = (m) => {
    if (m === 0n)
      return 1;
    const key = m.toString();
    const hit = memo.get(key);
    if (hit !== undefined)
      return hit;
    tick();
    const q = m / 10n, r = Number(m % 10n);
    let a = q % 2n === 0n ? 1 : 9;
    for (let i = 1;i <= r; i++)
      if (i % 2 && i % 5)
        a = a * i % 10;
    const v = a * F(m / 2n) % 10 * F(m / 5n) % 10 * inv[F(m / 10n)] % 10;
    memo.set(key, v);
    return v;
  };
  let e2 = 0n, e5 = 0n;
  for (let p = 2n;p <= n; ) {
    e2 += n / p;
    if (p > n / 2n)
      break;
    p *= 2n;
  }
  for (let p = 5n;p <= n; ) {
    e5 += n / p;
    if (p > n / 5n)
      break;
    p *= 5n;
  }
  const diff = e2 - e5;
  const pow2 = diff === 0n ? 1 : [6, 2, 4, 8][Number(diff % 4n)];
  return F(n) * pow2 % 10;
}
var prefixCache = new Map;
function lastNonZeroDigitsOfFactorial(n, k = 6) {
  if (k < 1 || k > 6)
    throw new CasError("last non-zero digits: k must be 1..6");
  const mod = 10n ** BigInt(k);
  const period = Number(mod);
  let prefix = prefixCache.get(k);
  if (!prefix) {
    prefix = new Float64Array(period + 1);
    prefix[0] = 1;
    for (let i = 1;i <= period; i++) {
      prefix[i] = i % 2 && i % 5 ? prefix[i - 1] * i % period : prefix[i - 1];
    }
    prefixCache.set(k, prefix);
  }
  const invMod = (a) => {
    let [oldR, r] = [a % mod, mod];
    let [oldS, s2] = [1n, 0n];
    while (r) {
      const q = oldR / r;
      [oldR, r] = [r, oldR - q * r];
      [oldS, s2] = [s2, oldS - q * s2];
    }
    return (oldS % mod + mod) % mod;
  };
  const memo = new Map;
  const F = (m) => {
    if (m === 0n)
      return 1n;
    const key = m.toString();
    const hit = memo.get(key);
    if (hit !== undefined)
      return hit;
    tick();
    const q = m / mod, r = Number(m % mod);
    const a = (q % 2n === 0n ? 1n : mod - 1n) * BigInt(prefix[r]) % mod;
    const v = a * F(m / 2n) % mod * F(m / 5n) % mod * invMod(F(m / 10n)) % mod;
    memo.set(key, v);
    return v;
  };
  let e2 = 0n, e5 = 0n;
  for (let p = 2n;p <= n; ) {
    e2 += n / p;
    if (p > n / 2n)
      break;
    p *= 2n;
  }
  for (let p = 5n;p <= n; ) {
    e5 += n / p;
    if (p > n / 5n)
      break;
    p *= 5n;
  }
  let pow2 = 1n, base = 2n, e = e2 - e5;
  while (e > 0n) {
    if (e & 1n)
      pow2 = pow2 * base % mod;
    base = base * base % mod;
    e >>= 1n;
  }
  return (F(n) * pow2 % mod).toString().padStart(k, "0");
}
function factorialDigits(n) {
  const SCALE = 10n ** 160n;
  const div = (a, b) => a * SCALE / b;
  const atanh = (x) => {
    let sum = 0n, term = x;
    const x2 = x * x / SCALE;
    for (let k = 1n;term > 0n; k += 2n) {
      sum += term / k;
      term = term * x2 / SCALE;
      tick();
    }
    return sum;
  };
  const ln2 = 2n * atanh(SCALE / 3n);
  const ln10 = 3n * ln2 + 2n * atanh(SCALE / 9n);
  const arctanInv = (m) => {
    let sum = 0n;
    let term = SCALE / m;
    const m2 = m * m;
    for (let k = 1n, sign = 1n;term > 0n; k += 2n, sign = -sign) {
      sum += sign * (term / k);
      term /= m2;
      tick();
    }
    return sum;
  };
  const pi = 16n * arctanInv(5n) - 4n * arctanInv(239n);
  const lnPi = ln2 + 2n * atanh((pi - 2n * SCALE) * SCALE / (pi + 2n * SCALE));
  const digits = n.toString();
  const k = BigInt(digits.length - 1);
  const mFixed = BigInt(digits.slice(0, 30).padEnd(30, "0")) * SCALE / 10n ** 29n;
  const lnM = 2n * atanh((mFixed - SCALE) * SCALE / (mFixed + SCALE));
  const lnN = lnM + k * ln10;
  const term1 = n * (lnN - SCALE) * SCALE / ln10;
  const term2 = (ln2 + lnPi + lnN) * SCALE / (2n * ln10);
  const total = term1 + term2;
  const intPart = total / SCALE;
  const frac = total % SCALE;
  const x = frac * ln10 / SCALE;
  let expSum = SCALE, expTerm = SCALE;
  for (let i = 1n;expTerm > 0n; i++) {
    expTerm = expTerm * x / SCALE / i;
    expSum += expTerm;
    tick();
  }
  const mantissa = expSum;
  const firstDigits = mantissa.toString().padStart(161, "0").slice(0, 12);
  return { firstDigits, numberLength: intPart + 1n };
}

// packages/m/dist/pods.js
function derivativePod(v, exprTex, exprText, resultTex, resultText) {
  return {
    title: `Derivative (d/d${v})`,
    tex: `\\frac{d}{d${v}}\\left(${exprTex}\\right) = ${resultTex}`,
    text: `d/d${v} (${exprText}) = ${resultText}`
  };
}
function integralPod(v, exprTex, exprText, resultTex, resultText) {
  return {
    title: `Indefinite integral (d${v})`,
    tex: `\\int \\left(${exprTex}\\right) \\, d${v} = ${resultTex} + C`,
    text: `integral (${exprText}) d${v} = ${resultText} + C`
  };
}
function freeVariables(a, out = new Set) {
  if (a.t === "var") {
    if (a.name !== "pi" && a.name !== "e")
      out.add(a.name);
  } else if (a.t === "call") {
    freeVariables(a.a, out);
    a.args?.forEach((x) => freeVariables(x, out));
  } else if (a.t !== "num") {
    freeVariables(a.a, out);
    if ("b" in a)
      freeVariables(a.b, out);
  }
  return out;
}

// packages/m/dist/symbolic.js
function quadraticRoots(p, v) {
  if (p.degree() !== 2)
    return null;
  const coeff = (e) => {
    for (const [k, c] of p.terms)
      if ((parseKey(k).get(v) ?? 0) === e)
        return c;
    return R0;
  };
  const a = coeff(2), b = coeff(1), c = coeff(0);
  const disc = b.mul(b).sub(a.mul(c).mul(Rat.of(4)));
  const two = a.mul(Rat.of(2));
  const sqrtRat = (r) => {
    let rest = r.n * r.d, extracted = 1n;
    for (let i = 2n;i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
      tick();
      while (rest % (i * i) === 0n) {
        rest /= i * i;
        extracted *= i;
      }
    }
    return { coeff: new Rat(extracted, r.d), radicand: rest };
  };
  if (disc.sign() < 0) {
    const { coeff: k0, radicand } = sqrtRat(disc.neg());
    if (radicand === 1n) {
      const imag = k0.div(two);
      const imagAbs = imag.sign() < 0 ? imag.neg() : imag;
      const imagTex = imagAbs.isOne() ? "i" : `${imagAbs.tex()}i`;
      if (b.isZero())
        return `${v} = \\pm ${imagTex}`;
      const real = b.neg().div(two);
      return `${v} = ${real.tex()} \\pm ${imagTex}`;
    }
    const sTex = k0.isOne() ? `\\sqrt{${radicand}}` : `${k0.tex()}\\sqrt{${radicand}}`;
    if (b.isZero()) {
      const k = k0.div(two);
      const kAbs = k.sign() < 0 ? k.neg() : k;
      return `${v} = \\pm ${kAbs.isOne() ? "" : kAbs.tex()}i\\sqrt{${radicand}}`;
    }
    return `${v} = \\frac{${b.neg().tex()} \\pm i${sTex}}{${two.tex()}}`;
  }
  const rn = isqrt(disc.n), rd = isqrt(disc.d);
  if (rn * rn === disc.n && rd * rd === disc.d) {
    const s = new Rat(rn, rd);
    const r1 = b.neg().add(s).div(two), r2 = b.neg().sub(s).div(two);
    return r1.n === r2.n && r1.d === r2.d ? `${v} = ${r1.tex()}` : `${v} = ${r1.tex()},\\quad ${v} = ${r2.tex()}`;
  }
  const { coeff: k0, radicand } = sqrtRat(disc);
  const sTex = k0.isOne() ? `\\sqrt{${radicand}}` : `${k0.tex()}\\sqrt{${radicand}}`;
  if (b.isZero()) {
    const k = k0.div(two);
    const kAbs = k.sign() < 0 ? k.neg() : k;
    return `${v} = \\pm ${kAbs.isOne() ? "" : kAbs.tex()}\\sqrt{${radicand}}`;
  }
  return `${v} = \\frac{${b.neg().tex()} \\pm ${sTex}}{${two.tex()}}`;
}
function mainVariable(vars) {
  const present = [...vars].filter((v) => /^[a-zA-Z]$/.test(v));
  for (const v of ["t", "u", "v", "w", "x", "y", "z"])
    if (present.includes(v))
      return v;
  return present.sort()[0] ?? null;
}
function astDerivative(a, v) {
  tick();
  const num = (n) => ({ t: "num", v: Rat.of(n) });
  switch (a.t) {
    case "num":
      return num(0);
    case "var":
      return num(a.name === v ? 1 : a.name === "pi" || a.name === "e" ? 0 : 0);
    case "neg":
      return { t: "neg", a: astDerivative(a.a, v) };
    case "add":
      return { t: "add", a: astDerivative(a.a, v), b: astDerivative(a.b, v) };
    case "sub":
      return { t: "sub", a: astDerivative(a.a, v), b: astDerivative(a.b, v) };
    case "mul":
      return {
        t: "add",
        a: { t: "mul", a: astDerivative(a.a, v), b: a.b },
        b: { t: "mul", a: a.a, b: astDerivative(a.b, v) }
      };
    case "div":
      return {
        t: "div",
        a: {
          t: "sub",
          a: { t: "mul", a: astDerivative(a.a, v), b: a.b },
          b: { t: "mul", a: a.a, b: astDerivative(a.b, v) }
        },
        b: { t: "pow", a: a.b, b: num(2) }
      };
    case "pow": {
      const e = a.b.t === "num" ? a.b.v : null;
      if (e !== null)
        return {
          t: "mul",
          a: { t: "mul", a: { t: "num", v: e }, b: { t: "pow", a: a.a, b: { t: "num", v: e.sub(R1) } } },
          b: astDerivative(a.a, v)
        };
      return { t: "mul", a, b: {
        t: "add",
        a: { t: "mul", a: astDerivative(a.b, v), b: { t: "call", name: "ln", a: a.a } },
        b: { t: "div", a: { t: "mul", a: a.b, b: astDerivative(a.a, v) }, b: a.a }
      } };
    }
    case "call": {
      const d = astDerivative(a.a, v);
      const chain = (f) => ({ t: "mul", a: f, b: d });
      switch (a.name) {
        case "sin":
          return chain({ t: "call", name: "cos", a: a.a });
        case "cos":
          return chain({ t: "neg", a: { t: "call", name: "sin", a: a.a } });
        case "exp":
          return chain(a);
        case "ln":
        case "log":
          return { t: "div", a: d, b: a.name === "ln" ? a.a : { t: "mul", a: a.a, b: { t: "call", name: "ln", a: num(10) } } };
        case "sqrt":
          return { t: "div", a: d, b: { t: "mul", a: num(2), b: a } };
        case "tan":
          return { t: "div", a: d, b: { t: "pow", a: { t: "call", name: "cos", a: a.a }, b: num(2) } };
        default:
          throw new CasError(`derivative of ${a.name} not implemented`);
      }
    }
    case "fact":
      throw new CasError("derivative of factorial not implemented");
  }
}
function simplifyAst(a) {
  const isNum = (x, n) => x.t === "num" && x.v.n === BigInt(n) && x.v.d === 1n;
  switch (a.t) {
    case "num":
    case "var":
      return a;
    case "neg": {
      const x = simplifyAst(a.a);
      return x.t === "num" ? { t: "num", v: x.v.neg() } : x.t === "neg" ? x.a : { t: "neg", a: x };
    }
    case "fact":
      return { t: "fact", a: simplifyAst(a.a) };
    case "call": {
      const x = simplifyAst(a.a);
      if (a.name === "ln" && x.t === "var" && x.name === "e")
        return { t: "num", v: R1 };
      return { ...a, a: x, args: a.args?.map(simplifyAst) };
    }
    default: {
      const x = simplifyAst(a.a), y = simplifyAst(a.b);
      if (x.t === "num" && y.t === "num") {
        try {
          const v = a.t === "add" ? x.v.add(y.v) : a.t === "sub" ? x.v.sub(y.v) : a.t === "mul" ? x.v.mul(y.v) : a.t === "div" ? x.v.div(y.v) : null;
          if (v)
            return { t: "num", v };
        } catch {}
      }
      if (a.t === "add")
        return isNum(x, 0) ? y : isNum(y, 0) ? x : { t: "add", a: x, b: y };
      if (a.t === "sub")
        return isNum(y, 0) ? x : { t: "sub", a: x, b: y };
      if (a.t === "mul") {
        if (isNum(x, 0) || isNum(y, 0))
          return { t: "num", v: R0 };
        if (isNum(x, 1))
          return y;
        if (isNum(y, 1))
          return x;
        return { t: "mul", a: x, b: y };
      }
      if (a.t === "div")
        return isNum(x, 0) ? x : isNum(y, 1) ? x : { t: "div", a: x, b: y };
      if (isNum(y, 0))
        return { t: "num", v: R1 };
      if (isNum(y, 1))
        return x;
      return { t: "pow", a: x, b: y };
    }
  }
}

// packages/m/dist/solve.js
function coeffIn(p, v, e) {
  const out = new Poly;
  for (const [k, c] of p.terms) {
    const m = parseKey(k);
    if ((m.get(v) ?? 0) !== e)
      continue;
    m.delete(v);
    out.terms.set(monoKey(m), c);
  }
  return out;
}
function degreeIn(p, v) {
  let d = 0;
  for (const k of p.terms.keys())
    d = Math.max(d, parseKey(k).get(v) ?? 0);
  return d;
}
var factorTex2 = (p) => p.terms.size > 1 ? `\\left(${p.tex()}\\right)` : p.tex();
var factorText = (p) => p.terms.size > 1 ? `(${p.toString()})` : p.toString();
function ratioTex(num, den) {
  if (num.isZero())
    return "0";
  const dc = den.constantValue();
  if (dc !== null) {
    if (dc.isOne())
      return num.tex();
    if (dc.n === -1n && dc.d === 1n)
      return num.neg().tex();
    return dc.sign() < 0 ? `\\frac{${num.neg().tex()}}{${dc.neg().tex()}}` : `\\frac{${num.tex()}}{${dc.tex()}}`;
  }
  return `\\frac{${num.tex()}}{${den.tex()}}`;
}
function ratioText(num, den) {
  if (num.isZero())
    return "0";
  const dc = den.constantValue();
  if (dc !== null) {
    if (dc.isOne())
      return num.toString();
    if (dc.n === -1n && dc.d === 1n)
      return num.neg().toString();
    return dc.sign() < 0 ? `${factorText(num.neg())}/${dc.neg().toString()}` : `${factorText(num)}/${dc.toString()}`;
  }
  return `${factorText(num)}/${factorText(den)}`;
}
function cardanoSymbolic(v, a, b, c, d, vars) {
  const name = (base) => vars.includes(base) ? { tex: `${base}_{1}`, text: `${base}_1` } : { tex: base, text: base };
  const p = name("p"), q = name("q"), u = name("u"), w = name("v");
  const note = a.constantValue() !== null ? { tex: "", text: "" } : {
    tex: ` \\quad \\left(${a.tex()} \\ne 0\\right)`,
    text: ` (assuming ${a.toString()} != 0)`
  };
  const tex = [
    `\\alpha = ${ratioTex(b, a)},\\quad \\beta = ${ratioTex(c, a)},\\quad \\gamma = ${ratioTex(d, a)}${note.tex}`,
    `${p.tex} = \\beta - \\frac{\\alpha^{2}}{3},\\quad ${q.tex} = \\frac{2\\alpha^{3}}{27} - \\frac{\\alpha\\beta}{3} + \\gamma,\\quad \\Delta = \\left(\\frac{${q.tex}}{2}\\right)^{2} + \\left(\\frac{${p.tex}}{3}\\right)^{3}`,
    `${u.tex} = \\sqrt[3]{-\\frac{${q.tex}}{2} + \\sqrt{\\Delta}},\\quad ${w.tex} = \\sqrt[3]{-\\frac{${q.tex}}{2} - \\sqrt{\\Delta}} \\quad \\left(${u.tex}${w.tex} = -\\frac{${p.tex}}{3}\\right)`,
    `${v} = ${u.tex} + ${w.tex} - \\frac{\\alpha}{3},\\quad ${v} = \\omega ${u.tex} + \\omega^{2} ${w.tex} - \\frac{\\alpha}{3},\\quad ${v} = \\omega^{2} ${u.tex} + \\omega ${w.tex} - \\frac{\\alpha}{3}`,
    `\\omega = e^{2\\pi i/3} = \\frac{-1 + \\sqrt{-3}}{2}`
  ].join(" \\\\ ");
  const text = [
    `alpha = ${ratioText(b, a)}, beta = ${ratioText(c, a)}, gamma = ${ratioText(d, a)}${note.text}`,
    `${p.text} = beta - alpha^2/3, ${q.text} = 2alpha^3/27 - alpha*beta/3 + gamma, Delta = (${q.text}/2)^2 + (${p.text}/3)^3`,
    `${u.text} = cubert(-${q.text}/2 + sqrt(Delta)), ${w.text} = cubert(-${q.text}/2 - sqrt(Delta)) (${u.text}*${w.text} = -${p.text}/3)`,
    `${v} = ${u.text} + ${w.text} - alpha/3, ${v} = omega*${u.text} + omega^2*${w.text} - alpha/3, ${v} = omega^2*${u.text} + omega*${w.text} - alpha/3`,
    `omega = e^(2pi i/3) = (-1 + sqrt(-3))/2`
  ].join("; ");
  return { tex: `\\begin{aligned}${tex}\\end{aligned}`, text };
}
function cardanoNumeric(v, coeffs) {
  const [d, c, b, a] = coeffs;
  const A = b.div(a), B = c.div(a), C = d.div(a);
  const p = B.sub(A.mul(A).div(Rat.of(3)));
  const q = A.pow(3).mul(Rat.of(2)).div(Rat.of(27)).sub(A.mul(B).div(Rat.of(3))).add(C);
  const delta = q.div(Rat.of(2)).pow(2).add(p.div(Rat.of(3)).pow(3));
  const shift = A.div(Rat.of(3)).neg();
  const shiftTex = shift.isZero() ? "" : shift.sign() > 0 ? ` + ${shift.tex()}` : ` - ${shift.neg().tex()}`;
  const shiftText = shift.isZero() ? "" : shift.sign() > 0 ? ` + ${shift}` : ` - ${shift.neg()}`;
  const omegaTex = `\\omega = e^{2\\pi i/3} = \\frac{-1 + \\sqrt{-3}}{2}`;
  const omegaText = `omega = e^(2pi i/3) = (-1 + sqrt(-3))/2`;
  if (p.isZero()) {
    const rootTex = `\\sqrt[3]{${q.neg().tex()}}`;
    const rootText = `cubert(${q.neg()})`;
    return {
      tex: `\\begin{aligned}${v} = ${rootTex}${shiftTex},\\quad ${v} = \\omega ${rootTex}${shiftTex},\\quad ${v} = \\omega^{2} ${rootTex}${shiftTex} \\\\ ${omegaTex}\\end{aligned}`,
      text: `${v} = ${rootText}${shiftText}, ${v} = omega*${rootText}${shiftText}, ${v} = omega^2*${rootText}${shiftText}; ${omegaText}`
    };
  }
  const halfQ = q.div(Rat.of(2));
  if (delta.isZero()) {
    const uTex = `\\sqrt[3]{${halfQ.neg().tex()}}`;
    const uText = `cubert(${halfQ.neg()})`;
    return {
      tex: `\\begin{aligned}u = ${uTex} \\\\ ${v} = 2u${shiftTex},\\quad ${v} = -u${shiftTex} \\text{ (double root)}\\end{aligned}`,
      text: `u = ${uText}; ${v} = 2u${shiftText}, ${v} = -u${shiftText} (double root)`
    };
  }
  const tex = [
    `p = ${p.tex()},\\quad q = ${q.tex()},\\quad \\Delta = ${delta.tex()}`,
    `u = \\sqrt[3]{${halfQ.neg().tex()} + \\sqrt{${delta.tex()}}},\\quad v = \\sqrt[3]{${halfQ.neg().tex()} - \\sqrt{${delta.tex()}}} \\quad \\left(uv = -\\frac{p}{3}\\right)`,
    `${v} = u + v${shiftTex},\\quad ${v} = \\omega u + \\omega^{2} v${shiftTex},\\quad ${v} = \\omega^{2} u + \\omega v${shiftTex}`,
    omegaTex
  ].join(" \\\\ ");
  const text = [
    `p = ${p}, q = ${q}, Delta = ${delta}`,
    `u = cubert(${halfQ.neg()} + sqrt(${delta})), v = cubert(${halfQ.neg()} - sqrt(${delta})) (u*v = -p/3)`,
    `${v} = u + v${shiftText}, ${v} = omega*u + omega^2*v${shiftText}, ${v} = omega^2*u + omega*v${shiftText}`,
    omegaText
  ].join("; ");
  return { tex: `\\begin{aligned}${tex}\\end{aligned}`, text };
}
function numericRoots(coeffsIn, v) {
  let coeffs = [...coeffsIn];
  while (coeffs.length > 1 && coeffs[coeffs.length - 1].isZero())
    coeffs.pop();
  const rational = [];
  while (coeffs.length > 1) {
    const root = findRationalRoot(coeffs);
    if (root === null)
      break;
    const deg = coeffs.length - 1;
    const next = Array.from({ length: deg }, () => R0);
    let carry = R0;
    for (let i = deg;i >= 1; i--) {
      carry = coeffs[i].add(carry.mul(root));
      next[i - 1] = carry;
    }
    coeffs = next;
    const ex = rational.find((f) => f.root.n === root.n && f.root.d === root.d);
    if (ex)
      ex.mult++;
    else
      rational.push({ root, mult: 1 });
  }
  const parts = rational.map(({ root, mult }) => ({
    tex: `${v} = ${root.tex()}${mult > 1 ? ` \\text{ (${mult === 2 ? "double" : mult === 3 ? "triple" : `${mult}-fold`} root)}` : ""}`,
    text: `${v} = ${root}${mult > 1 ? ` (${mult === 2 ? "double" : mult === 3 ? "triple" : `${mult}-fold`} root)` : ""}`
  }));
  const remDeg = coeffs.length - 1;
  if (remDeg === 1) {
    const root = coeffs[0].neg().div(coeffs[1]);
    parts.push({ tex: `${v} = ${root.tex()}`, text: `${v} = ${root}` });
  } else if (remDeg === 2) {
    const rem = new Poly;
    coeffs.forEach((c, e) => {
      if (!c.isZero())
        rem.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c);
    });
    const roots = quadraticRoots(rem, v);
    if (roots)
      parts.push({ tex: roots, text: roots });
  } else if (remDeg === 3) {
    const cardano = cardanoNumeric(v, coeffs);
    if (!parts.length)
      return { ...cardano, complete: true };
    return {
      tex: `${parts.map((s) => s.tex).join(",\\quad ")},\\quad ${cardano.tex}`,
      text: `${parts.map((s) => s.text).join(", ")}; ${cardano.text}`,
      complete: true
    };
  } else if (remDeg >= 4) {
    const note = remDeg === 4 ? "remaining quartic factor: solvable by radicals (Ferrari's method), formula not implemented" : `remaining factor of degree ${remDeg}: no general solution by radicals (Abel-Ruffini)`;
    parts.push({ tex: `\\text{${note}}`, text: note });
    return {
      tex: parts.map((s) => s.tex).join(",\\quad "),
      text: parts.map((s) => s.text).join("; "),
      complete: false
    };
  }
  return {
    tex: parts.map((s) => s.tex).join(",\\quad "),
    text: parts.map((s) => s.text).join(", "),
    complete: true
  };
}
function symbolicSolve(diff) {
  const vars = diff.variables().filter((v) => /^[a-zA-Z]$/.test(v));
  if (!vars.length || diff.variables().length !== vars.length)
    return null;
  let unknown = vars.includes("x") ? "x" : null;
  if (unknown === null) {
    const degrees = vars.map((v) => degreeIn(diff, v));
    const max = Math.max(...degrees);
    if (max >= 1 && degrees.filter((d) => d === max).length === 1)
      unknown = vars[degrees.indexOf(max)];
  }
  if (unknown === null)
    return null;
  const deg = degreeIn(diff, unknown);
  const assume = (a) => a.constantValue() !== null ? { tex: "", text: "" } : { tex: ` \\quad \\left(${a.tex()} \\ne 0\\right)`, text: ` (assuming ${a.toString()} != 0)` };
  if (deg === 1) {
    const a = coeffIn(diff, unknown, 1), b = coeffIn(diff, unknown, 0);
    const negB = b.neg();
    const ac = a.constantValue(), bc = negB.constantValue();
    const exact = ac !== null && bc !== null && !ac.isZero() ? bc.div(ac) : null;
    const rhsTex = exact !== null ? exact.tex() : a.tex() === "1" ? negB.tex() : `\\frac{${negB.tex()}}{${a.tex()}}`;
    const rhsText = exact !== null ? exact.toString() : a.toString() === "1" ? negB.toString() : `(${negB.toString()})/(${a.toString()})`;
    const note = assume(a);
    return { tex: `${unknown} = ${rhsTex}${note.tex}`, text: `${unknown} = ${rhsText}${note.text}` };
  }
  if (deg === 2) {
    const a = coeffIn(diff, unknown, 2), b = coeffIn(diff, unknown, 1), c = coeffIn(diff, unknown, 0);
    if (vars.length === 1) {
      const roots = quadraticRoots(diff, unknown);
      return roots ? { tex: roots, text: roots } : null;
    }
    const disc = b.mul(b).sub(a.mul(c).scale(Rat.of(4)));
    const negB = b.neg();
    const negBTex = negB.terms.size > 1 ? `\\left(${negB.tex()}\\right)` : negB.tex();
    const denom = a.scale(Rat.of(2)).tex();
    const note = assume(a);
    if (disc.isZero()) {
      return {
        tex: `${unknown} = \\frac{${negBTex}}{${denom}}${note.tex}`,
        text: `${unknown} = (${negB.toString()})/(${a.scale(Rat.of(2)).toString()})${note.text}`
      };
    }
    const bSqTex = b.isZero() ? "" : b.tex() === "1" ? "1" : `${factorTex2(b)}^{2}`;
    const acTex = a.tex() === "1" && c.tex() === "1" ? "4" : a.tex() === "1" ? `4${factorTex2(c)}` : c.tex() === "1" ? `4${factorTex2(a)}` : `4${factorTex2(a)}${factorTex2(c)}`;
    const discTex = bSqTex ? `${bSqTex} - ${acTex}` : `-${acTex}`;
    const discText = b.isZero() ? `-4${factorText(a)}${factorText(c)}` : `${factorText(b)}^2 - 4${a.toString() === "1" ? "" : factorText(a)}${c.toString() === "1" ? "" : factorText(c)}`;
    return {
      tex: `${unknown} = \\frac{${negBTex} \\pm \\sqrt{${discTex}}}{${denom}}${note.tex}`,
      text: `${unknown} = (${negB.toString()} +/- sqrt(${discText}))/(${a.scale(Rat.of(2)).toString()})${note.text}`
    };
  }
  if (deg === 3) {
    const a = coeffIn(diff, unknown, 3), b = coeffIn(diff, unknown, 2), c = coeffIn(diff, unknown, 1), d = coeffIn(diff, unknown, 0);
    const numeric = [a, b, c, d].map((p) => p.constantValue());
    if (numeric.every((x) => x !== null)) {
      const [na, nb, nc, nd] = numeric;
      return numericRoots([nd, nc, nb, na], unknown);
    }
    return cardanoSymbolic(unknown, a, b, c, d, vars);
  }
  if (deg >= 4) {
    const coeffs = [];
    let numeric = true;
    for (let e = 0;e <= deg; e++) {
      const cv = coeffIn(diff, unknown, e).constantValue();
      if (cv === null) {
        numeric = false;
        break;
      }
      coeffs.push(cv);
    }
    if (numeric)
      return numericRoots(coeffs, unknown);
    const note = deg === 4 ? "quartic equation: solvable by radicals (Ferrari's method), formula not implemented" : `degree ${deg} equation: no general solution by radicals (Abel-Ruffini)`;
    return { tex: `\\text{${note}}`, text: note };
  }
  return null;
}

// packages/m/dist/evaluate.js
function evaluate(input) {
  resetBudget();
  try {
    const solveM = /^solve\((.+)\)$/i.exec(input.trim());
    if (solveM) {
      const parts = [];
      let depth = 0, cur = "";
      for (const ch of solveM[1]) {
        if (ch === "(")
          depth++;
        if (ch === ")")
          depth--;
        if (ch === "," && depth === 0) {
          parts.push(cur);
          cur = "";
        } else
          cur += ch;
      }
      parts.push(cur);
      const eqs = parts.map((part) => {
        const i = part.indexOf("=");
        if (i < 0)
          throw new CasError("solve expects equations");
        return toPoly(parse(part.slice(0, i))).sub(toPoly(parse(part.slice(i + 1))));
      });
      const vars = [...new Set(eqs.flatMap((e) => e.variables()))].filter((v) => /^[a-zA-Z]$/.test(v)).sort();
      if (vars.length !== eqs.length || vars.length > 4)
        throw new CasError("solve needs as many equations as variables (max 4)");
      const rows = eqs.map((e) => {
        if (e.degree() > 1)
          throw new CasError("solve handles linear systems");
        return [...vars.map((v) => {
          let c = R0;
          for (const [k, coeff] of e.terms)
            if (parseKey(k).get(v) === 1)
              c = coeff;
          return c;
        }), (e.terms.get("") ?? R0).neg()];
      });
      const n = vars.length;
      for (let col = 0, row = 0;col < n && row < n; col++, row++) {
        let piv = row;
        while (piv < n && rows[piv][col].isZero())
          piv++;
        if (piv === n)
          throw new CasError("system is singular");
        [rows[row], rows[piv]] = [rows[piv], rows[row]];
        const pv = rows[row][col];
        rows[row] = rows[row].map((x) => x.div(pv));
        for (let r = 0;r < n; r++) {
          if (r === row || rows[r][col].isZero())
            continue;
          const f = rows[r][col];
          rows[r] = rows[r].map((x, j) => x.sub(f.mul(rows[row][j])));
        }
      }
      const sol = vars.map((v, i) => `${v} = ${rows[i][n].tex()}`).join(",\\quad ");
      return { ok: true, pods: [
        { title: "Input interpretation", tex: eqs.map((e) => `${e.tex()} = 0`).join(",\\quad "), text: input.trim() },
        { title: "Results", tex: sol, text: sol }
      ] };
    }
    const mat = /^\[\[(.+)\]\]$/.exec(input.trim());
    if (mat) {
      const rows = mat[1].split(/\]\s*,\s*\[/).map((r) => r.split(",").map((e) => toPoly(parse(e.trim()))));
      const n = rows.length;
      if (rows.some((r) => r.length !== n) || n > 4)
        throw new CasError("matrix must be square, at most 4x4");
      const texMat = (m) => `\\begin{pmatrix}${m.map((r) => r.map((e) => e.tex()).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
      const pods = [{ title: "Input interpretation", tex: texMat(rows), text: input.trim() }];
      const det = (m) => {
        if (m.length === 1)
          return m[0][0];
        let acc = Poly.zero();
        for (let j = 0;j < m.length; j++) {
          tick();
          const minor = m.slice(1).map((r) => r.filter((_, k) => k !== j));
          const term = m[0][j].mul(det(minor));
          acc = j % 2 ? acc.sub(term) : acc.add(term);
        }
        return acc;
      };
      const d = det(rows);
      pods.push({ title: "Determinant", tex: d.tex(), text: d.toString() });
      if (n === 2) {
        const [[a, b], [c, e]] = rows;
        const dc = d.constantValue();
        if (dc !== null && !dc.isZero()) {
          const inv = [[e, b.neg()], [c.neg(), a]].map((r) => r.map((x) => x.scale(R1.div(dc))));
          pods.push({ title: "Inverse", tex: texMat(inv), text: "inverse matrix" });
        }
        const trace = a.add(e);
        pods.push({ title: "Trace", tex: trace.tex(), text: trace.toString() });
      }
      return { ok: true, pods };
    }
    const body = input.trim();
    const eq = body.indexOf("=");
    if (eq > 0) {
      const lhs = parse(body.slice(0, eq)), rhs = parse(body.slice(eq + 1));
      const diff = toPoly(lhs).sub(toPoly(rhs));
      const pods = [
        { title: "Input interpretation", tex: `${astTex(lhs)} = ${astTex(rhs)}`, text: body },
        { title: "Expanded form", tex: `${diff.tex()} = 0`, text: `${diff.toString()} = 0` }
      ];
      const f = factorTex(diff);
      if (f)
        pods.push({ title: "Factored form", tex: `${f} = 0`, text: f });
      const roots = symbolicSolve(diff);
      if (roots)
        pods.push({ title: "Results", tex: roots.tex, text: roots.text });
      return { ok: true, pods };
    }
    const ast = parse(body);
    if (ast.t === "call" && ["factor", "expand", "differentiate", "integrate"].includes(ast.name)) {
      const poly = toPoly(ast.a);
      const calcVar = mainVariable(freeVariables(ast.a)) ?? "x";
      const resultTex = ast.name === "factor" ? factorTex(poly) ?? poly.tex() : ast.name === "differentiate" ? poly.variables().every((v) => /^[a-zA-Z]$/.test(v)) ? poly.derivative(calcVar).tex() : astTex(simplifyAst(astDerivative(ast.a, calcVar))) : ast.name === "integrate" ? poly.integral(calcVar).tex() : poly.tex();
      const pods = ast.name === "integrate" ? [integralPod(calcVar, astTex(ast.a), body.slice(body.indexOf("(") + 1, -1), resultTex, poly.integral(calcVar).toString())] : ast.name === "differentiate" ? [
        { title: "Input interpretation", tex: `\\mathrm{${ast.name}}\\left(${astTex(ast.a)}\\right)`, text: input.trim() },
        derivativePod(calcVar, astTex(ast.a), body.slice(body.indexOf("(") + 1, -1), resultTex, poly.variables().every((v) => /^[a-zA-Z]$/.test(v)) ? poly.derivative(calcVar).toString() : resultTex)
      ] : [
        { title: "Input interpretation", tex: `\\mathrm{${ast.name}}\\left(${astTex(ast.a)}\\right)`, text: input.trim() },
        { title: "Result", tex: resultTex, text: resultTex }
      ];
      const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v));
      if (vars.length === 1 && poly.variables().length === 1 && poly.degree() >= 1) {
        const points = [];
        for (let i = 0;i <= 100; i++) {
          const x = -5 + i / 10;
          let y = 0;
          for (const [k, c] of poly.terms)
            y += c.toNumber() * x ** (parseKey(k).get(vars[0]) ?? 0);
          if (Number.isFinite(y) && Math.abs(y) < 1e6)
            points.push({ x, y });
        }
        pods.push({ title: "Plots", tex: `y = ${poly.tex()}`, text: `plot of y = ${poly.toString()}`, plot: points });
      }
      return { ok: true, pods };
    }
    const pods = [{ title: "Input interpretation", tex: astTex(ast), text: input.trim() }];
    if (ast.t === "fact") {
      const n = intValue(ast.a);
      if (n !== null && n > 5000n) {
        const info = factorialInfo(n);
        const lastDigits = lastNonZeroDigitsOfFactorial(n, 6);
        const fd = factorialDigits(n);
        const mantissa = `${fd.firstDigits[0]}.${fd.firstDigits.slice(1)}`;
        const exponent = fd.numberLength - 1n;
        return { ok: true, pods: [
          { title: "Input", tex: astTex(ast), text: input.trim() },
          {
            title: "Power of 10 representation",
            tex: `10^{10^{${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)}}}`,
            text: `10^(10^${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)})`
          },
          { title: "First few digits", tex: `${fd.firstDigits}\\ldots`, text: `${fd.firstDigits}...` },
          {
            title: "Number length",
            tex: `${fd.numberLength.toString()[0]}.${fd.numberLength.toString().slice(1, 6)} \\times 10^{${fd.numberLength.toString().length - 1}} \\text{ decimal digits}`,
            text: `${fd.numberLength} digits`
          },
          { title: "Number of trailing zeroes", tex: `${info.trailingZeros}`, text: `${info.trailingZeros}` },
          { title: "Last non-zero digits", tex: `\\ldots ${lastDigits}`, text: `...${lastDigits}` }
        ] };
      }
    }
    if (ast.t === "call" && ast.name === "limit" && ast.args?.length === 3) {
      const [body, varAst, atAst] = ast.args;
      if (varAst.t === "var") {
        const at = approxValue(atAst);
        if (at !== null) {
          const vals = [];
          for (const h of [0.0001, 0.000001, 0.00000001]) {
            for (const sgn of [1, -1]) {
              const v = approxValue(substitute(body, varAst.name, { t: "num", v: decimalToRat(String(at + sgn * h)) }));
              if (v !== null)
                vals.push(v);
            }
          }
          if (vals.length) {
            const est = vals[vals.length - 1];
            pods.push({ title: "Limit (approx.)", tex: `${est.toPrecision(10)}`, text: `${est}` });
          }
        }
      }
      return { ok: true, pods };
    }
    if (ast.t === "div") {
      try {
        const num = toPoly(ast.a), den = toPoly(ast.b);
        const vars = [...new Set([...num.variables(), ...den.variables()])];
        if (vars.length === 1 && num.degree() < den.degree()) {
          const v = vars[0];
          const roots = [];
          let rest = den;
          for (;; ) {
            const r = findRationalRoot((() => {
              const arr = Array.from({ length: rest.degree() + 1 }, () => R0);
              for (const [k, c] of rest.terms)
                arr[parseKey(k).get(v) ?? 0] = c;
              return arr;
            })());
            if (r === null)
              break;
            roots.push(r);
            const lin = new Poly;
            lin.terms.set(monoKey(new Map([[v, 1]])), R1);
            if (!r.isZero())
              lin.terms.set("", r.neg());
            const q = polyDivide(rest, lin);
            if (!q)
              break;
            rest = q;
            if (rest.degree() === 0)
              break;
          }
          if (rest.degree() === 0 && roots.length === den.degree() && new Set(roots.map((r) => r.toString())).size === roots.length) {
            const evalPoly = (p, x) => {
              let acc = R0;
              for (const [k, c] of p.terms)
                acc = acc.add(c.mul(x.pow(parseKey(k).get(v) ?? 0)));
              return acc;
            };
            const parts = roots.map((r) => {
              const coeff = evalPoly(num, r).div(evalPoly(den.derivative(v), r));
              const denom = r.isZero() ? v : r.sign() > 0 ? `${v} - ${r.tex()}` : `${v} + ${r.neg().tex()}`;
              return `\\frac{${coeff.tex()}}{${denom}}`;
            });
            pods.push({
              title: "Partial fraction decomposition",
              tex: parts.join(" + ").replaceAll("+ -", "- "),
              text: parts.join(" + ")
            });
          }
        }
      } catch {}
    }
    if (ast.t === "pow" && ast.a.t === "var" && ast.b.t === "var" && ast.a.name === ast.b.name) {
      const v = ast.a.name;
      const points = [];
      for (let i = 1;i <= 200; i++) {
        const x = i / 50;
        points.push({ x, y: x ** x });
      }
      return { ok: true, pods: [
        { title: "Input", tex: astTex(ast), text: input.trim() },
        { title: "Plots", tex: `y = ${astTex(ast)}`, text: `plot of y = ${v}^${v}`, plot: points },
        { title: "Roots", tex: `\\text{no real roots}`, text: "no real roots" },
        {
          title: "Properties as a real function",
          tex: `\\text{Domain: } ${v} > 0,\\quad \\text{Range: } y \\ge e^{-1/e} \\approx 0.6922,\\quad \\text{minimum at } ${v} = 1/e`,
          text: `Domain: ${v} > 0; Range: y >= e^(-1/e) approx 0.6922; minimum at ${v} = 1/e`
        },
        {
          title: "Series expansion at x = 0",
          tex: `1 + ${v}\\log(${v}) + \\frac{1}{2}${v}^{2}\\log^{2}(${v}) + \\cdots`,
          text: `1 + ${v} log(${v}) + ...`
        },
        derivativePod(v, astTex(ast), `${v}^${v}`, `${astTex(ast)}\\left(\\log(${v}) + 1\\right)`, `${v}^${v}(log(${v})+1)`),
        { title: "Global minimum", tex: `e^{-1/e} \\text{ at } ${v} = 1/e`, text: "e^(-1/e) at x = 1/e" },
        { title: "Limit", tex: `\\lim_{${v} \\to 0^{+}} ${astTex(ast)} = 1`, text: "limit as x -> 0+ is 1" }
      ] };
    }
    if (ast.t === "var" && ast.name === "pi") {
      return { ok: true, pods: [
        { title: "Input", tex: "\\pi", text: "pi" },
        { title: "Decimal approximation", tex: "3.14159265358979323846\\ldots", text: "3.14159265358979323846..." },
        { title: "Symbol", tex: "\\pi", text: "pi" },
        { title: "Definition", tex: "\\text{ratio of a circle's circumference to its diameter}", text: "ratio of circumference to diameter" },
        { title: "Continued fraction", tex: "[3; 7, 15, 1, 292, 1, 1, 1, 2, 1, 3, 1, \\ldots]", text: "[3; 7, 15, 1, 292, ...]" }
      ] };
    }
    const exactInt = (() => {
      try {
        return intValue(ast);
      } catch {
        return null;
      }
    })();
    let poly = null;
    try {
      poly = toPoly(ast);
    } catch (e) {
      if (!(e instanceof CasError))
        throw e;
      pods.push({ title: "Note", tex: `\\text{${e.message}}`, text: e.message });
    }
    if (poly !== null) {
      const expanded = poly.tex();
      const singleAtom = poly.terms.size === 1 && [...poly.terms.values()][0].isOne();
      if (expanded !== astTex(ast) && !singleAtom)
        pods.push({ title: "Expanded form", tex: expanded, text: poly.toString() });
      const factored = factorTex(poly);
      if (factored !== null && factored !== expanded && !singleAtom)
        pods.push({ title: "Alternate form", tex: factored, text: factored });
      const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v));
      const algebraic = vars.length === poly.variables().length;
      if (algebraic && vars.length >= 1 && poly.degree() >= 1) {
        const v = mainVariable(vars);
        const d = poly.derivative(v);
        pods.push(derivativePod(v, astTex(ast), input.trim(), d.tex(), d.toString()));
        const integ = poly.integral(v);
        pods.push(integralPod(v, astTex(ast), input.trim(), integ.tex(), integ.toString()));
      }
      if (algebraic && vars.length === 1 && poly.degree() >= 1) {
        let exactRational = false;
        if (poly.degree() === 2 || poly.degree() === 3) {
          const coeffs = Array.from({ length: poly.degree() + 1 }, () => R0);
          for (const [k, c] of poly.terms)
            coeffs[parseKey(k).get(vars[0]) ?? 0] = c;
          const roots = numericRoots(coeffs, vars[0]);
          pods.push({ title: "Roots", tex: roots.tex, text: roots.text });
          exactRational = !roots.tex.includes("\\sqrt") && !roots.tex.includes("\\omega");
        }
        if (poly.degree() >= 3 && !exactRational) {
          const evalAt = (x) => {
            let y = 0;
            for (const [k, c] of poly.terms)
              y += c.toNumber() * x ** (parseKey(k).get(vars[0]) ?? 0);
            return y;
          };
          const found = [];
          let px = -10, py = evalAt(px);
          for (let i = 1;i <= 400; i++) {
            tick();
            const x = -10 + i / 20, y = evalAt(x);
            if (py === 0)
              found.push(px);
            else if (y !== 0 && Math.sign(y) !== Math.sign(py)) {
              let lo = px, hi = x;
              for (let it = 0;it < 60; it++) {
                const mid = (lo + hi) / 2;
                if (Math.sign(evalAt(mid)) === Math.sign(py))
                  lo = mid;
                else
                  hi = mid;
              }
              found.push((lo + hi) / 2);
            }
            px = x;
            py = y;
          }
          if (found.length)
            pods.push({
              title: "Real roots (approx., in [-10, 10])",
              tex: found.map((r) => `${vars[0]} \\approx ${r.toPrecision(10)}`).join(",\\quad "),
              text: found.join(", ")
            });
        }
      }
      const c = poly.constantValue();
      if (c !== null && pods.length === 1 && exactInt === null)
        pods.push({ title: "Result", tex: c.tex(), text: c.toString() });
    }
    if (poly !== null) {
      for (const k of [...poly.terms.keys()]) {
        const m = parseKey(k);
        for (const [v, e] of m) {
          if (e === 2 && v.startsWith("sin(")) {
            const cosName = `cos(${v.slice(4, -1)})`;
            const cosKey = monoKey(new Map([[cosName, 2]]));
            const c1 = poly.terms.get(k), c2 = poly.terms.get(cosKey);
            if (c1 && c2 && c1.n === c2.n && c1.d === c2.d && m.size === 1) {
              poly.terms.delete(k);
              poly.terms.delete(cosKey);
              const old = poly.terms.get("") ?? R0;
              poly.terms.set("", old.add(c1));
              pods.push({ title: "Simplified form", tex: poly.tex(), text: poly.toString() });
            }
          }
        }
      }
    }
    if (ast.t === "call" && ast.name === "sqrt") {
      try {
        const v = toPoly(ast.a).constantValue();
        if (v !== null && v.sign() < 0) {
          const mag = toPoly({ t: "call", name: "sqrt", a: { t: "num", v: v.neg() } });
          const magTex = mag.tex(), magText = mag.toString();
          pods.push({
            title: "Result",
            tex: magTex === "1" ? "i" : `${magTex}i`,
            text: magText === "1" ? "i" : `${magText}i`
          });
        }
      } catch {}
    }
    if (ast.t === "call" || poly !== null && poly.variables().some((v) => v.includes("("))) {
      const v = mainVariable(freeVariables(ast));
      if (v !== null) {
        try {
          const d = simplifyAst(astDerivative(ast, v));
          const dp = (() => {
            try {
              return toPoly(d).tex();
            } catch {
              return astTex(d);
            }
          })();
          pods.push(derivativePod(v, astTex(ast), input.trim(), dp, dp));
        } catch {}
      }
    }
    if (ast.t === "call" && ["sin", "cos", "tan", "exp"].includes(ast.name) && freeVariables(ast.a).size >= 1) {
      const t = astTex(ast.a);
      const plain = ast.a.t === "var" ? ast.a.name : input.trim();
      const series = ast.name === "sin" ? `${t} - \\frac{${t}^{3}}{6} + \\frac{${t}^{5}}{120} - \\cdots` : ast.name === "cos" ? `1 - \\frac{${t}^{2}}{2} + \\frac{${t}^{4}}{24} - \\cdots` : ast.name === "tan" ? `${t} + \\frac{${t}^{3}}{3} + \\frac{2${t}^{5}}{15} + \\cdots` : `1 + ${t} + \\frac{${t}^{2}}{2} + \\frac{${t}^{3}}{6} + \\cdots`;
      const seriesText = ast.name === "sin" ? `${plain} - ${plain}^3/6 + ${plain}^5/120 - ...` : ast.name === "cos" ? `1 - ${plain}^2/2 + ${plain}^4/24 - ...` : ast.name === "tan" ? `${plain} + ${plain}^3/3 + 2${plain}^5/15 + ...` : `1 + ${plain} + ${plain}^2/2 + ${plain}^3/6 + ...`;
      pods.push({
        title: "Taylor series",
        tex: `${astTex(ast)} = ${series}`,
        text: `${input.trim()} = ${seriesText}`
      });
    }
    if (poly !== null) {
      const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v));
      if (vars.length === 1 && poly.variables().length === 1 && poly.degree() >= 1) {
        const points = [];
        for (let i = 0;i <= 100; i++) {
          const x = -5 + i / 10;
          let y = 0;
          for (const [k, c] of poly.terms)
            y += c.toNumber() * x ** (parseKey(k).get(vars[0]) ?? 0);
          if (Number.isFinite(y) && Math.abs(y) < 1e6)
            points.push({ x, y });
        }
        if (points.length > 2)
          pods.push({ title: "Plots", tex: `y = ${poly.tex()}`, text: `plot of y = ${poly.toString()}`, plot: points });
      }
    }
    {
      const iv = exactInt;
      if (iv !== null && iv > 1n && iv.toString().length <= 100) {
        let rest = iv;
        const fac = [];
        for (let d = 2n;d * d <= rest && d <= 1000000n; d += d === 2n ? 1n : 2n) {
          tick();
          let c = 0;
          while (rest % d === 0n) {
            rest /= d;
            c++;
          }
          if (c)
            fac.push([d, c]);
        }
        if (rest > 1n)
          fac.push([rest, 1]);
        if (fac.length > 1 || fac[0][1] > 1) {
          const tex = fac.map(([q, c]) => c === 1 ? `${q}` : `${q}^{${c}}`).join(" \\times ");
          pods.push({ title: "Prime factorization", tex, text: tex });
        }
        if (iv <= 1000000n) {
          const roman = (n) => {
            const table = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
            let r = "", x = n;
            for (const [v, sym] of table)
              while (x >= v) {
                r += sym;
                x -= v;
              }
            return r;
          };
          const divs = [];
          for (let d = 1n;d * d <= iv; d++)
            if (iv % d === 0n) {
              divs.push(d);
              if (d * d !== iv)
                divs.push(iv / d);
            }
          divs.sort((a, b) => a < b ? -1 : 1);
          pods.push({ title: "Roman numerals", tex: `\\mathrm{${roman(Number(iv))}}`, text: roman(Number(iv)) }, { title: "Binary form", tex: `${iv.toString(2)}_{2}`, text: iv.toString(2) }, { title: "Divisors", tex: divs.join(", "), text: divs.join(", ") });
        }
        if (fac.length === 1 && fac[0][1] === 1 && iv <= 1000000000000n) {
          pods.push({ title: "Prime factorization", tex: `${iv} \\text{ is prime}`, text: `${iv} is prime` });
        }
      }
    }
    const approx = exactInt === null ? approxValue(ast) : null;
    if (approx !== null)
      pods.push({ title: "Decimal approximation", tex: `${approx}`, text: `${approx}` });
    if (pods.length === 1 && exactInt === null)
      pods.push({ title: "Result", tex: astTex(ast), text: input.trim() });
    if (pods[0]?.title === "Input interpretation")
      pods[0].title = "Input";
    if (poly !== null && poly.degree() === 2 && poly.variables().length === 1 && /^[a-zA-Z]$/.test(poly.variables()[0])) {
      const v = poly.variables()[0];
      const coeff = (e) => {
        for (const [k, c] of poly.terms)
          if ((parseKey(k).get(v) ?? 0) === e)
            return c;
        return R0;
      };
      const a = coeff(2), b = coeff(1);
      const vertex = b.neg().div(a.mul(Rat.of(2)));
      pods.push({
        title: "Geometric figure",
        tex: `\\text{parabola, vertex at } ${v} = ${vertex.tex()}`,
        text: `parabola, vertex at ${v} = ${vertex}`
      });
    }
    const rank = (title) => {
      if (title === "Input")
        return 0;
      if (title === "Result")
        return 1;
      if (title === "Plots")
        return 2;
      if (title === "Geometric figure")
        return 3;
      if (title === "Alternate form")
        return 4;
      if (title === "Expanded form")
        return 5;
      if (title === "Roots" || title.startsWith("Real roots"))
        return 6;
      if (title.startsWith("Derivative") || title.startsWith("Indefinite integral"))
        return 7;
      if (title === "Taylor series")
        return 8;
      if (title === "Prime factorization")
        return 9;
      if (title === "Divisors")
        return 10;
      if (title === "Roman numerals")
        return 11;
      if (title === "Binary form")
        return 12;
      if (title === "Decimal approximation")
        return 13;
      return 99;
    };
    pods.sort((x, y) => rank(x.title) - rank(y.title));
    return { ok: true, pods };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, pods: [{ title: "Error", tex: `\\text{${message.replaceAll("_", "\\_")}}`, text: message }], error: message };
  }
}

// packages/m/dist/m.js
class m {
  static evaluate(input) {
    return evaluate(input);
  }
  static expand(input) {
    resetBudget();
    return toPoly(parse(input)).toString();
  }
  static factor(input) {
    resetBudget();
    return factorTex(toPoly(parse(input)));
  }
  static differentiate(input, variable = "x") {
    resetBudget();
    const derivative = simplifyAst(astDerivative(parse(input), variable));
    try {
      return toPoly(derivative).toString();
    } catch {
      return astTex(derivative);
    }
  }
  static integrate(input, variable = "x") {
    resetBudget();
    return `${toPoly(parse(input)).integral(variable).toString()} + C`;
  }
  static parse(input) {
    return parse(input);
  }
  evaluate = m.evaluate;
  expand = m.expand;
  factor = m.factor;
  differentiate = m.differentiate;
  integrate = m.integrate;
  parse = m.parse;
}
// src/worker.ts
self.onmessage = (e) => {
  self.postMessage(m.evaluate(e.data));
};
