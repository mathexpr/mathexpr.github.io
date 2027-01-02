// packages/m/dist/core/budget.js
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

// packages/m/dist/algebra/rat.js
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

// packages/m/dist/language/parser.js
var FUNCTIONS = new Set([
  "sqrt",
  "sin",
  "cos",
  "tan",
  "csc",
  "sec",
  "cot",
  "sinh",
  "cosh",
  "tanh",
  "csch",
  "sech",
  "coth",
  "arctan",
  "arccos",
  "arccsc",
  "arcsec",
  "arccot",
  "asin",
  "acos",
  "atan",
  "acsc",
  "asec",
  "acot",
  "arcsin",
  "exp",
  "log",
  "ln",
  "abs",
  "gamma",
  "zeta",
  "gcd",
  "lcm",
  "min",
  "max",
  "binom",
  "sum",
  "product",
  "limit",
  "factor",
  "expand",
  "differentiate",
  "integrate"
]);
function parse(input) {
  if (input.length > MAX_INPUT)
    throw new CasError("input too long");
  if ([...input].some((ch) => ch.codePointAt(0) > 127))
    throw new CasError("non-ASCII input is not part of the M language");
  const s = input.replaceAll("{", "(").replaceAll("}", ")");
  let pos = 0;
  let absDepth = 0;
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
      } else if (c === "(" || c === "|" && absDepth === 0 || /[0-9a-zA-Z]/.test(c))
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
    if (c === "|") {
      pos++;
      absDepth++;
      const a = expr(depth + 1);
      absDepth--;
      skip();
      if (peek() !== "|")
        throw new CasError("missing closing |");
      pos++;
      return { t: "call", name: "abs", a };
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
      const aliases = {
        asin: "arcsin",
        acos: "arccos",
        atan: "arctan",
        acsc: "arccsc",
        asec: "arcsec",
        acot: "arccot"
      };
      const fname = name === "Gamma" ? "gamma" : aliases[name] ?? name;
      if (name === "pi" || name === "tau" || name === "phi" || FUNCTIONS.has(fname)) {
        pos += name.length;
        if (FUNCTIONS.has(fname)) {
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
            return { t: "call", name: fname, a: args[0], args };
          }
          return { t: "call", name: fname, a: postfix(depth + 1) };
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

// packages/m/dist/language/tex.js
function texAtom(v) {
  if (v === "pi")
    return "\\pi";
  if (v === "tau")
    return "\\tau";
  if (v === "phi")
    return "\\phi";
  if (v === "lambda")
    return "\\lambda";
  if (/^[a-zA-Z]$/.test(v))
    return v;
  const subscript = v.match(/^([a-zA-Z])_(\d+)$/);
  if (subscript)
    return `${subscript[1]}_{${subscript[2]}}`;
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
      return `${wrapMul(a.a)}${wrapMul(a.b)}`;
    case "div":
      return `\\frac{${astTex(a.a)}}{${astTex(a.b)}}`;
    case "pow":
      return `${wrap(a.a)}^{${astTex(a.b)}}`;
    case "call":
      if (a.name === "binom" && a.args?.length === 2)
        return `\\binom{${astTex(a.args[0])}}{${astTex(a.args[1])}}`;
      if (a.name === "abs")
        return `\\left|${astTex(a.a)}\\right|`;
      if (a.name === "sqrt")
        return `\\sqrt{${astTex(a.a)}}`;
      const fnTex = ["arccsc", "arcsec", "arccot"].includes(a.name) ? `\\operatorname{${a.name}}` : `\\${a.name === "gamma" ? "Gamma" : a.name}`;
      return `${fnTex}\\left(${(a.args ?? [a.a]).map(astTex).join(", ")}\\right)`;
  }
}
function astText(a) {
  switch (a.t) {
    case "num":
      return a.v.d === 1n ? `${a.v.n}` : `(${a.v})`;
    case "var":
      return a.name;
    case "neg":
      return `-${wrapText(a.a)}`;
    case "fact":
      return `${wrapText(a.a)}!`;
    case "add":
      return `${astText(a.a)} + ${astText(a.b)}`;
    case "sub":
      return `${astText(a.a)} - ${wrapText(a.b)}`;
    case "mul":
      return `${wrapText(a.a)}*${wrapText(a.b)}`;
    case "div":
      return `${wrapText(a.a)}/${wrapText(a.b)}`;
    case "pow":
      return `${wrapText(a.a)}^${wrapText(a.b)}`;
    case "call": {
      const name = a.name === "gamma" ? "Gamma" : a.name;
      return `${name}(${(a.args ?? [a.a]).map(astText).join(", ")})`;
    }
  }
}
function wrapText(a) {
  return a.t === "add" || a.t === "sub" || a.t === "neg" || a.t === "mul" || a.t === "div" || a.t === "pow" ? `(${astText(a)})` : astText(a);
}
function wrapMul(a) {
  return a.t === "add" || a.t === "sub" || a.t === "neg" ? `\\left(${astTex(a)}\\right)` : astTex(a);
}
function wrap(a) {
  return a.t === "add" || a.t === "sub" || a.t === "neg" || a.t === "pow" || a.t === "fact" ? `\\left(${astTex(a)}\\right)` : astTex(a);
}

// packages/m/dist/algebra/poly.js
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
  for (const [v, e] of m)
    if (v !== "i")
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
    const mono = parseKey(key);
    const ie = mono.get("i") ?? 0;
    if (ie >= 2) {
      if (Math.floor(ie / 2) % 2 === 1)
        c = c.neg();
      if (ie % 2 === 0)
        mono.delete("i");
      else
        mono.set("i", 1);
      key = monoKey(mono);
    }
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
    let result = Poly.constant(R1);
    let base = this;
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
      const ia = ma.get("i") ?? 0, ib = mb.get("i") ?? 0;
      if (ia !== ib)
        return ia - ib;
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
      const vars = [...parseKey(k).entries()].map(([v, e]) => e === 1 ? v : `${v}^${e}`).reduce((acc, f) => acc && f.includes("(") && !acc.endsWith(")") ? `${acc}*${f}` : acc + f, "");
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

// packages/m/dist/numeric/zeta.js
var BERNOULLI = (() => {
  const max = 40;
  const a = Array.from({ length: max + 1 }, () => R0);
  const out = [];
  for (let m = 0;m <= max; m++) {
    a[m] = new Rat(1n, BigInt(m + 1));
    for (let j = m;j >= 1; j--)
      a[j - 1] = a[j - 1].sub(a[j]).mul(Rat.of(j));
    out.push(m === 1 ? new Rat(-1n, 2n) : a[0]);
  }
  return out;
})();
function bernoulli(n) {
  if (!Number.isInteger(n) || n < 0 || n >= BERNOULLI.length)
    throw new RangeError(`Bernoulli number B_${n} not tabulated`);
  return BERNOULLI[n];
}
function zetaExact(arg) {
  if (arg.d !== 1n)
    return null;
  const n = arg.n;
  if (n === 1n)
    return "pole";
  if (n === 0n) {
    const coeff = new Rat(-1n, 2n);
    return { tex: coeff.tex(), text: coeff.toString(), coeff, power: 0 };
  }
  if (n < 0n) {
    const m = Number(-n);
    if (m + 1 >= BERNOULLI.length)
      return null;
    const coeff = bernoulli(m + 1).neg().div(Rat.of(m + 1));
    return { tex: coeff.tex(), text: coeff.toString(), coeff, power: 0 };
  }
  if (n % 2n !== 0n || n > 40n)
    return null;
  const k = Number(n) / 2;
  let factorial = 1n;
  for (let i = 2n;i <= n; i++)
    factorial *= i;
  let coeff = bernoulli(2 * k).mul(new Rat(2n ** BigInt(2 * k - 1), factorial)).mul(Rat.of(k % 2 === 1 ? 1 : -1));
  if (coeff.sign() < 0)
    coeff = coeff.neg();
  const power = 2 * k;
  const piTex = power === 2 ? "\\pi^{2}" : `\\pi^{${power}}`;
  const piText = `pi^${power}`;
  if (coeff.isOne())
    return { tex: piTex, text: piText, coeff, power };
  if (coeff.d === 1n)
    return { tex: `${coeff.n}${piTex}`, text: `${coeff.n}*${piText}`, coeff, power };
  return {
    tex: `\\frac{${coeff.n === 1n ? "" : coeff.n}${piTex}}{${coeff.d}}`,
    text: `${coeff.n === 1n ? "" : `${coeff.n}*`}${piText}/${coeff.d}`,
    coeff,
    power
  };
}
var cx = (re, im = 0) => ({ re: re === 0 ? 0 : re, im: im === 0 ? 0 : im });
var cxAdd = (x, y) => cx(x.re + y.re, x.im + y.im);
var cxMul = (x, y) => cx(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re);
var cxDiv = (x, y) => {
  const d = y.re * y.re + y.im * y.im;
  return cx((x.re * y.re + x.im * y.im) / d, (x.im * y.re - x.re * y.im) / d);
};
var powNeg = (base, s) => {
  const log = Math.log(base);
  const r = Math.exp(-s.re * log);
  return cx(r * Math.cos(-s.im * log), r * Math.sin(-s.im * log));
};
function zetaEulerMaclaurin(s) {
  const N = Math.min(1e5, Math.max(50, Math.ceil(Math.abs(s.im) * 1.2) + 50));
  let total = cx(0);
  for (let n = 1;n < N; n++) {
    tick();
    total = cxAdd(total, powNeg(n, s));
  }
  const nPow = powNeg(N, s);
  total = cxAdd(total, cxAdd(cxDiv(cxMul(nPow, cx(N)), cx(s.re - 1, s.im)), cxMul(cx(0.5), nPow)));
  let rising = cx(1);
  let factorial = 1;
  for (let k = 1;k <= 15; k++) {
    tick();
    if (k === 1) {
      rising = cx(s.re, s.im);
    } else {
      rising = cxMul(rising, cx(s.re + 2 * k - 3, s.im));
      rising = cxMul(rising, cx(s.re + 2 * k - 2, s.im));
    }
    factorial *= (2 * k - 1) * (2 * k);
    const coeff = bernoulli(2 * k).toNumber() / factorial;
    const term = cxMul(cx(coeff), cxMul(rising, powNeg(N, cx(s.re + 2 * k - 1, s.im))));
    total = cxAdd(total, term);
    if (Math.hypot(term.re, term.im) < 0.00000000000000001 * Math.max(1, Math.hypot(total.re, total.im)))
      break;
  }
  return total;
}
function zetaComplex(s) {
  tick();
  if (!Number.isFinite(s.re) || !Number.isFinite(s.im))
    return null;
  if (s.im === 0 && s.re === 1)
    return null;
  if (s.im === 0 && Number.isInteger(s.re) && s.re <= 0) {
    if (s.re === 0)
      return cx(-0.5);
    if (s.re % 2 === 0)
      return cx(0);
    const exact = zetaExact(Rat.of(s.re));
    if (exact !== null && exact !== "pole")
      return cx(exact.coeff.toNumber());
  }
  let result;
  if (s.re < 0) {
    const reflected = zetaEulerMaclaurin(cx(1 - s.re, -s.im));
    const gamma = gammaComplex(cx(1 - s.re, -s.im));
    if (gamma === null)
      return null;
    const logFactor = cx(s.re * Math.LN2 + (s.re - 1) * Math.log(Math.PI), s.im * (Math.LN2 + Math.log(Math.PI)));
    const factor = cx(Math.exp(logFactor.re) * Math.cos(logFactor.im), Math.exp(logFactor.re) * Math.sin(logFactor.im));
    const sinHalf = cx(Math.sin(Math.PI * s.re / 2) * Math.cosh(Math.PI * s.im / 2), Math.cos(Math.PI * s.re / 2) * Math.sinh(Math.PI * s.im / 2));
    result = cxMul(factor, cxMul(sinHalf, cxMul(gamma, reflected)));
  } else {
    result = zetaEulerMaclaurin(s);
  }
  return Number.isFinite(result.re) && Number.isFinite(result.im) ? result : null;
}

// packages/m/dist/numeric/values.js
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
function approxValue(a, env) {
  tick();
  switch (a.t) {
    case "num":
      return a.v.toNumber();
    case "var":
      return a.name === "pi" ? Math.PI : a.name === "tau" ? 2 * Math.PI : a.name === "phi" ? (1 + Math.sqrt(5)) / 2 : a.name === "e" ? Math.E : env?.get(a.name) ?? null;
    case "neg": {
      const v = approxValue(a.a, env);
      return v === null ? null : -v;
    }
    case "fact": {
      const v = approxValue(a.a, env);
      if (v === null || v < 0 || v > 170 || !Number.isInteger(v))
        return null;
      let r = 1;
      for (let i = 2;i <= v; i++)
        r *= i;
      return r;
    }
    case "call": {
      const v = approxValue(a.a, env);
      if (v === null)
        return null;
      if (a.name === "zeta") {
        const z = zetaComplex({ re: v, im: 0 });
        return z !== null && z.im === 0 && Number.isFinite(z.re) ? z.re : null;
      }
      const f = {
        sqrt: Math.sqrt,
        sin: Math.sin,
        cos: Math.cos,
        tan: Math.tan,
        arctan: Math.atan,
        arcsin: Math.asin,
        arccos: Math.acos,
        arccsc: (x) => Math.asin(1 / x),
        arcsec: (x) => Math.acos(1 / x),
        arccot: (x) => Math.atan2(1, x),
        csc: (x) => 1 / Math.sin(x),
        sec: (x) => 1 / Math.cos(x),
        cot: (x) => 1 / Math.tan(x),
        sinh: Math.sinh,
        cosh: Math.cosh,
        tanh: Math.tanh,
        csch: (x) => 1 / Math.sinh(x),
        sech: (x) => 1 / Math.cosh(x),
        coth: (x) => 1 / Math.tanh(x),
        exp: Math.exp,
        log: Math.log,
        ln: Math.log,
        abs: Math.abs
      }[a.name];
      const r = f ? f(v) : null;
      return r !== null && Number.isFinite(r) ? r : null;
    }
    default: {
      const x = approxValue(a.a, env), y = approxValue(a.b, env);
      if (x === null || y === null)
        return null;
      const r = a.t === "add" ? x + y : a.t === "sub" ? x - y : a.t === "mul" ? x * y : a.t === "div" ? x / y : x ** y;
      return Number.isFinite(r) ? r : null;
    }
  }
}

// packages/m/dist/numeric/complex.js
var cx2 = (re, im = 0) => ({
  re: re === 0 ? 0 : re,
  im: im === 0 ? 0 : im
});
var cxAdd2 = (x, y) => cx2(x.re + y.re, x.im + y.im);
var cxSub = (x, y) => cx2(x.re - y.re, x.im - y.im);
var cxMul2 = (x, y) => cx2(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re);
var cxDiv2 = (x, y) => {
  const d = y.re * y.re + y.im * y.im;
  return cx2((x.re * y.re + x.im * y.im) / d, (x.im * y.re - x.re * y.im) / d);
};
var cxExp = (z) => cx2(Math.exp(z.re) * Math.cos(z.im), Math.exp(z.re) * Math.sin(z.im));
var cxLog = (z) => cx2(Math.log(Math.hypot(z.re, z.im)), Math.atan2(z.im, z.re));
function cxSqrt(z) {
  const r = Math.hypot(z.re, z.im);
  const u = Math.sqrt((r + z.re) / 2);
  const v = Math.sqrt(Math.max(0, (r - z.re) / 2));
  return cx2(u, z.im < 0 ? -v : v);
}
var cxSin = (z) => cx2(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
var cxCos = (z) => cx2(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
var cxArcsin = (z) => {
  const l = cxLog(cxAdd2(cx2(-z.im, z.re), cxSqrt(cxSub(cx2(1), cxMul2(z, z)))));
  return cx2(l.im, -l.re);
};
var cxArccos = (z) => {
  const w = cxArcsin(z);
  return cx2(Math.PI / 2 - w.re, -w.im);
};
var cxArctan = (z) => {
  const a = cxLog(cxAdd2(cx2(1), cx2(-z.im, z.re)));
  const b = cxLog(cxSub(cx2(1), cx2(-z.im, z.re)));
  return cx2((a.im - b.im) / 2, -(a.re - b.re) / 2);
};
var LANCZOS = [
  0.9999999999998099,
  676.5203681218851,
  -1259.1392167224028,
  771.3234287776531,
  -176.6150291621406,
  12.507343278686905,
  -0.1385710952657201,
  0.000009984369578019572,
  0.00000015056327351493116
];
function gammaComplex(z) {
  tick();
  if (z.im === 0 && Number.isInteger(z.re) && z.re <= 0)
    return null;
  if (z.re < 0.5) {
    const reflected = gammaComplex(cx2(1 - z.re, -z.im));
    if (reflected === null)
      return null;
    const s = cxSin(cx2(Math.PI * z.re, Math.PI * z.im));
    const r = cxDiv2(cx2(Math.PI), cxMul2(s, reflected));
    return Number.isFinite(r.re) && Number.isFinite(r.im) ? r : null;
  }
  const w = cx2(z.re - 1, z.im);
  let x = cx2(LANCZOS[0]);
  for (let i = 1;i < LANCZOS.length; i++)
    x = cxAdd2(x, cxDiv2(cx2(LANCZOS[i]), cx2(w.re + i, w.im)));
  const t = cx2(w.re + 7.5, w.im);
  const r = cxMul2(cx2(Math.sqrt(2 * Math.PI)), cxMul2(cxExp(cxMul2(cx2(w.re + 0.5, w.im), cxLog(t))), cxMul2(cxExp(cx2(-t.re, -t.im)), x)));
  return Number.isFinite(r.re) && Number.isFinite(r.im) ? r : null;
}
function factorialComplex(z) {
  return gammaComplex(cx2(z.re + 1, z.im));
}
function complexValue(a, env) {
  tick();
  const done = (z) => z !== null && Number.isFinite(z.re) && Number.isFinite(z.im) ? z : null;
  switch (a.t) {
    case "num":
      return cx2(a.v.toNumber());
    case "var":
      return a.name === "pi" ? cx2(Math.PI) : a.name === "tau" ? cx2(2 * Math.PI) : a.name === "phi" ? cx2((1 + Math.sqrt(5)) / 2) : a.name === "e" ? cx2(Math.E) : a.name === "i" ? cx2(0, 1) : env?.has(a.name) ? cx2(env.get(a.name)) : null;
    case "neg": {
      const v = complexValue(a.a, env);
      return v === null ? null : cx2(-v.re, -v.im);
    }
    case "fact": {
      const v = complexValue(a.a, env);
      return v === null ? null : done(factorialComplex(v));
    }
    case "call": {
      const v = complexValue(a.a, env);
      if (v === null)
        return null;
      switch (a.name) {
        case "sqrt":
          return done(cxSqrt(v));
        case "sin":
          return done(cxSin(v));
        case "cos":
          return done(cxCos(v));
        case "tan":
          return done(cxDiv2(cxSin(v), cxCos(v)));
        case "csc":
          return done(cxDiv2(cx2(1), cxSin(v)));
        case "sec":
          return done(cxDiv2(cx2(1), cxCos(v)));
        case "cot":
          return done(cxDiv2(cxCos(v), cxSin(v)));
        case "sinh":
          return done(cxDiv2(cxSub(cxExp(v), cxExp(cx2(-v.re, -v.im))), cx2(2)));
        case "cosh":
          return done(cxDiv2(cxAdd2(cxExp(v), cxExp(cx2(-v.re, -v.im))), cx2(2)));
        case "tanh": {
          const e2 = cxExp(cx2(2 * v.re, 2 * v.im));
          return done(cxDiv2(cxSub(e2, cx2(1)), cxAdd2(e2, cx2(1))));
        }
        case "csch":
          return done(cxDiv2(cx2(2), cxSub(cxExp(v), cxExp(cx2(-v.re, -v.im)))));
        case "sech":
          return done(cxDiv2(cx2(2), cxAdd2(cxExp(v), cxExp(cx2(-v.re, -v.im)))));
        case "coth": {
          const e2 = cxExp(cx2(2 * v.re, 2 * v.im));
          return done(cxDiv2(cxAdd2(e2, cx2(1)), cxSub(e2, cx2(1))));
        }
        case "arcsin":
          return done(cxArcsin(v));
        case "arccos":
          return done(cxArccos(v));
        case "arctan":
          return done(cxArctan(v));
        case "arccsc":
          return v.re === 0 && v.im === 0 ? null : done(cxArcsin(cxDiv2(cx2(1), v)));
        case "arcsec":
          return v.re === 0 && v.im === 0 ? null : done(cxArccos(cxDiv2(cx2(1), v)));
        case "arccot":
          return v.re === 0 && v.im === 0 ? null : done(cxArctan(cxDiv2(cx2(1), v)));
        case "exp":
          return done(cxExp(v));
        case "ln":
          return v.re === 0 && v.im === 0 ? null : done(cxLog(v));
        case "log":
          return v.re === 0 && v.im === 0 ? null : done(cxLog(v));
        case "abs":
          return cx2(Math.hypot(v.re, v.im));
        case "gamma":
          return done(gammaComplex(v));
        case "zeta":
          return done(zetaComplex(v));
        default:
          return null;
      }
    }
    default: {
      const x = complexValue(a.a, env), y = complexValue(a.b, env);
      if (x === null || y === null)
        return null;
      switch (a.t) {
        case "add":
          return done(cxAdd2(x, y));
        case "sub":
          return done(cxSub(x, y));
        case "mul":
          return done(cxMul2(x, y));
        case "div":
          return y.re === 0 && y.im === 0 ? null : done(cxDiv2(x, y));
        case "pow": {
          if (x.re === 0 && x.im === 0)
            return y.re === 0 && y.im === 0 ? cx2(1) : null;
          if (y.im === 0 && Number.isInteger(y.re) && Math.abs(y.re) <= 1000) {
            let r = cx2(1);
            const base = y.re < 0 ? cxDiv2(cx2(1), x) : x;
            for (let i = 0;i < Math.abs(y.re); i++)
              r = cxMul2(r, base);
            return done(r);
          }
          return done(cxExp(cxMul2(y, cxLog(x))));
        }
      }
    }
  }
}
function gaussianValue(p) {
  let re = R0, im = R0;
  for (const [k, c] of p.terms) {
    const m = parseKey(k);
    if (m.size === 0)
      re = c;
    else if (m.size === 1 && m.get("i") === 1)
      im = c;
    else
      return null;
  }
  return { re, im };
}
function gaussianPoly(g) {
  const p = Poly.constant(g.re);
  if (!g.im.isZero())
    p.terms.set(monoKey(new Map([["i", 1]])), g.im);
  return p;
}
function gaussianDiv(x, y) {
  const norm = y.re.mul(y.re).add(y.im.mul(y.im));
  return {
    re: x.re.mul(y.re).add(x.im.mul(y.im)).div(norm),
    im: x.im.mul(y.re).sub(x.re.mul(y.im)).div(norm)
  };
}
var imagCoeffText = (im) => im.isOne() ? "i" : im.d === 1n ? `${im}i` : `(${im})i`;
var imagCoeffTex = (im) => im.isOne() ? "i" : `${im.tex()}i`;
function formatGaussian(g) {
  const { re, im } = g;
  if (im.isZero())
    return { tex: re.tex(), text: re.toString() };
  const imAbs = im.sign() < 0 ? im.neg() : im;
  if (re.isZero())
    return im.sign() < 0 ? { tex: `-${imagCoeffTex(imAbs)}`, text: `-${imagCoeffText(imAbs)}` } : { tex: imagCoeffTex(im), text: imagCoeffText(im) };
  const sign = im.sign() < 0 ? "-" : "+";
  return {
    tex: `${re.tex()} ${sign} ${imagCoeffTex(imAbs)}`,
    text: `${re} ${sign} ${imagCoeffText(imAbs)}`
  };
}
function formatComplex(z) {
  const trim = (x) => {
    if (Object.is(x, -0))
      x = 0;
    return Number(x.toPrecision(12)).toString();
  };
  const re = Math.abs(z.re) < 0.0000000000005 ? 0 : z.re;
  const im = Math.abs(z.im) < 0.0000000000005 ? 0 : z.im;
  if (im === 0)
    return trim(re);
  const imText = Math.abs(im) === 1 ? "i" : `${trim(Math.abs(im))}i`;
  if (re === 0)
    return im < 0 ? `-${imText}` : imText;
  return `${trim(re)} ${im < 0 ? "-" : "+"} ${imText}`;
}
function sqrtRatExact(r) {
  if (r.sign() < 0)
    return null;
  const rn = isqrt(r.n), rd = isqrt(r.d);
  return rn * rn === r.n && rd * rd === r.d ? new Rat(rn, rd) : null;
}
function sqrtGaussianValue(g) {
  const r = sqrtRatExact(g.re.mul(g.re).add(g.im.mul(g.im)));
  if (r === null)
    return null;
  const u = sqrtRatExact(r.add(g.re).div(Rat.of(2)));
  const v = sqrtRatExact(r.sub(g.re).div(Rat.of(2)));
  if (u === null || v === null)
    return null;
  return { re: u, im: g.im.sign() < 0 ? v.neg() : v };
}
function sqrtRatParts(r) {
  let rest = r.n * r.d, extracted = 1n;
  for (let i = 2n;i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
    tick();
    while (rest % (i * i) === 0n) {
      rest /= i * i;
      extracted *= i;
    }
  }
  return { coeff: new Rat(extracted, r.d), radicand: rest };
}
function sqrtGaussianExact(g) {
  const { re: a, im: b } = g;
  const exact = sqrtGaussianValue(g);
  if (exact !== null)
    return formatGaussian(exact);
  if (b.isZero()) {
    const { coeff, radicand } = sqrtRatParts(a.sign() < 0 ? a.neg() : a);
    const bodyTex = `${coeff.isOne() ? "" : coeff.tex()}\\sqrt{${radicand}}`;
    const bodyText = `${coeff.isOne() ? "" : `${coeff}*`}sqrt(${radicand})`;
    return a.sign() < 0 ? { tex: `i${bodyTex}`, text: `i*${bodyText}` } : { tex: bodyTex, text: bodyText };
  }
  if (a.isZero() && !b.isZero()) {
    const half = (b.sign() < 0 ? b.neg() : b).div(Rat.of(2));
    const s = b.sign() < 0 ? "-" : "+";
    if (half.mul(Rat.of(2)).isOne())
      return { tex: `\\frac{1 ${s} i}{\\sqrt{2}}`, text: `(1 ${s} i)/sqrt(2)` };
    return {
      tex: `\\sqrt{${half.tex()}}\\left(1 ${s} i\\right)`,
      text: `sqrt(${half})*(1 ${s} i)`
    };
  }
  const r2 = a.mul(a).add(b.mul(b));
  const s = b.sign() < 0 ? "-" : "+";
  return {
    tex: `\\sqrt{\\frac{\\sqrt{${r2.tex()}} + ${a.tex()}}{2}} ${s} ` + `i\\sqrt{\\frac{\\sqrt{${r2.tex()}} - ${a.tex()}}{2}}`,
    text: `sqrt((sqrt(${r2}) + ${a})/2) ${s} ` + `i*sqrt((sqrt(${r2}) - ${a})/2)`
  };
}

// packages/m/dist/language/ast.js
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
      return {
        ...a,
        a: substitute(a.a, v, value),
        args: a.args?.map((x) => substitute(x, v, value))
      };
    default:
      return { t: a.t, a: substitute(a.a, v, value), b: substitute(a.b, v, value) };
  }
}

// packages/m/dist/algebra/polyops.js
var g0 = () => ({ re: R0, im: R0 });
var gSub = (x, y) => ({
  re: x.re.sub(y.re),
  im: x.im.sub(y.im)
});
var gMul = (x, y) => ({
  re: x.re.mul(y.re).sub(x.im.mul(y.im)),
  im: x.re.mul(y.im).add(x.im.mul(y.re))
});
var gIsZero = (x) => x.re.isZero() && x.im.isZero();
function univariateVar(num, den) {
  const vars = [...new Set([...num.variables(), ...den.variables()])].filter((v) => v !== "i");
  return vars.length === 1 ? vars[0] : null;
}
function coeffs(p, v) {
  const a = Array.from({ length: p.degree() + 1 }, g0);
  for (const [k, c] of p.terms) {
    const m = parseKey(k);
    const e = m.get(v) ?? 0;
    if (m.get("i") === 1)
      a[e] = { re: a[e].re, im: c };
    else
      a[e] = { re: c, im: a[e].im };
  }
  return a;
}
function fromCoeffs(arr, v) {
  const p = new Poly;
  arr.forEach((c, e) => {
    if (!c.re.isZero())
      p.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c.re);
    if (!c.im.isZero())
      p.terms.set(monoKey(new Map(e ? [
        [v, e],
        ["i", 1]
      ] : [["i", 1]])), c.im);
  });
  return p;
}
function remainder(x, y) {
  const r = [...x];
  while (r.length >= y.length && r.some((c) => !gIsZero(c))) {
    tick();
    const c = gaussianDiv(r[r.length - 1], y[y.length - 1]);
    const shift = r.length - y.length;
    for (let j = 0;j < y.length; j++)
      r[shift + j] = gSub(r[shift + j], gMul(c, y[j]));
    while (r.length && gIsZero(r[r.length - 1]))
      r.pop();
  }
  return r;
}
function polyDivide(num, den) {
  const v = univariateVar(num, den);
  if (v === null)
    return null;
  const rem = coeffs(num, v);
  const d = coeffs(den, v);
  if (d.length > rem.length || d.every(gIsZero))
    return null;
  const quot = Array.from({ length: rem.length - d.length + 1 }, g0);
  const r = [...rem];
  for (let i = rem.length - d.length;i >= 0; i--) {
    tick();
    const c = gaussianDiv(r[i + d.length - 1], d[d.length - 1]);
    quot[i] = c;
    for (let j = 0;j < d.length; j++)
      r[i + j] = gSub(r[i + j], gMul(c, d[j]));
  }
  if (r.some((c) => !gIsZero(c)))
    return null;
  return fromCoeffs(quot, v);
}
function polyGcd(a, b) {
  const v = univariateVar(a, b);
  if (v === null)
    return null;
  let x = coeffs(a, v), y = coeffs(b, v);
  while (y.length && y.some((c) => !gIsZero(c))) {
    const r = remainder(x, y);
    x = y;
    y = r;
  }
  if (!x.length)
    return null;
  const lead = x[x.length - 1];
  return fromCoeffs(x.map((c) => gaussianDiv(c, lead)), v);
}

// packages/m/dist/algebra/convert.js
function toPoly(a) {
  tick();
  switch (a.t) {
    case "num":
      return Poly.constant(a.v);
    case "var":
      return a.name === "tau" ? Poly.variable("pi").scale(Rat.of(2)) : Poly.variable(a.name);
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
      const dg = gaussianValue(den);
      if (dg !== null && (!dg.re.isZero() || !dg.im.isZero())) {
        const norm = dg.re.mul(dg.re).add(dg.im.mul(dg.im));
        return num.mul(gaussianPoly({ re: dg.re, im: dg.im.neg() })).scale(R1.div(norm));
      }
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
      return toPoly({
        t: "div",
        a: { t: "num", v: R1 },
        b: { t: "pow", a: a.a, b: { t: "num", v: Rat.of(-k) } }
      });
    }
    case "fact": {
      const v = intValue(a.a);
      if (v !== null) {
        if (v < 0n)
          throw new CasError(`(${v})! is undefined: the gamma function has a pole at ${v + 1n}`);
        if (v <= 5000n)
          return Poly.constant(new Rat(factorialBig(v)));
        throw new CasError("factorial too large for exact expansion");
      }
      const half = exactGammaPoly(toPoly(a.a).add(Poly.constant(R1)));
      if (half !== null)
        return half;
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
        const argPoly = toPoly(a.a);
        const gv = gaussianValue(argPoly);
        if (gv !== null) {
          const root = sqrtGaussianValue(gv);
          if (root !== null)
            return gaussianPoly(root);
          if (gv.im.isZero() && gv.re.sign() < 0)
            return Poly.variable("i").mul(toPoly({ t: "call", name: "sqrt", a: { t: "num", v: gv.re.neg() } }));
        }
        const v = argPoly.constantValue();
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
      if (a.name === "gamma") {
        const exact = exactGammaPoly(toPoly(a.a));
        if (exact !== null)
          return exact;
      }
      if (a.name === "zeta") {
        const arg = toPoly(a.a).constantValue();
        if (arg !== null) {
          const exact = zetaExact(arg);
          if (exact === "pole")
            throw new CasError("zeta(1) is undefined: the Riemann zeta function has a pole at s = 1");
          if (exact !== null)
            return exact.power === 0 ? Poly.constant(exact.coeff) : Poly.variable("pi").pow(exact.power).scale(exact.coeff);
        }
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
function exactGammaPoly(arg) {
  const r = arg.constantValue();
  if (r === null)
    return null;
  if (r.d === 1n) {
    if (r.n <= 0n)
      throw new CasError(`gamma(${r}) is undefined: gamma has a pole there`);
    if (r.n > 5001n)
      throw new CasError("gamma argument too large for exact expansion");
    return Poly.constant(new Rat(factorialBig(r.n - 1n)));
  }
  if (r.d !== 2n)
    return null;
  if (r.n > 10001n || r.n < -10001n)
    throw new CasError("gamma argument too large for exact expansion");
  let coeff = R1;
  let z = r;
  const half = new Rat(1n, 2n);
  while (z.sub(half).sign() > 0) {
    z = z.sub(R1);
    coeff = coeff.mul(z);
  }
  while (z.sub(half).sign() < 0) {
    coeff = coeff.div(z);
    z = z.add(R1);
  }
  return Poly.variable("sqrt(pi)").scale(coeff);
}

// packages/m/dist/algebra/factor.js
function factorTex(p) {
  if (p.isZero() || gaussianValue(p) !== null)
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

// packages/m/dist/numeric/factorial.js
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
  return {
    n,
    lastDigit: n >= 5n ? 0 : Number(factorialBig(n) % 10n),
    trailingZeros: zeros,
    lastNonZeroDigit,
    approxDigits
  };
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
  const mFixed = BigInt(digits.slice(0, 80).padEnd(80, "0")) * SCALE / 10n ** 79n;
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
  const firstDigits = mantissa.toString().padStart(161, "0").slice(0, 30);
  return { firstDigits, numberLength: intPart + 1n };
}

// packages/m/dist/calculus/symbolic.js
function quadraticRoots(p, v) {
  if (p.degree() !== 2 || p.variables().some((x) => x !== v))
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
  const pair = (plusTex, minusTex, plusText, minusText) => ({
    texLines: [`${v} = ${plusTex}`, `${v} = ${minusTex}`],
    textLines: [`${v} = ${plusText}`, `${v} = ${minusText}`]
  });
  if (disc.sign() < 0) {
    const { coeff: k0, radicand } = sqrtRat(disc.neg());
    if (radicand === 1n) {
      const imag = k0.div(two);
      const imagAbs = imag.sign() < 0 ? imag.neg() : imag;
      const imagTex = imagAbs.isOne() ? "i" : `${imagAbs.tex()}i`;
      const imagText = imagAbs.isOne() ? "i" : `${imagAbs}i`;
      if (b.isZero())
        return pair(imagTex, `-${imagTex}`, imagText, `-${imagText}`);
      const real = b.neg().div(two);
      return pair(`${real.tex()} + ${imagTex}`, `${real.tex()} - ${imagTex}`, `${real} + ${imagText}`, `${real} - ${imagText}`);
    }
    const sTex = k0.isOne() ? `\\sqrt{${radicand}}` : `${k0.tex()}\\sqrt{${radicand}}`;
    const sText = k0.isOne() ? `sqrt(${radicand})` : `${k0}*sqrt(${radicand})`;
    if (b.isZero()) {
      const k = k0.div(two);
      const kAbs = k.sign() < 0 ? k.neg() : k;
      const bodyTex = `${kAbs.isOne() ? "" : kAbs.tex()}i\\sqrt{${radicand}}`;
      const bodyText = `${kAbs.isOne() ? "" : `${kAbs}*`}i*sqrt(${radicand})`;
      return pair(bodyTex, `-${bodyTex}`, bodyText, `-${bodyText}`);
    }
    return pair(`\\frac{${b.neg().tex()} + i${sTex}}{${two.tex()}}`, `\\frac{${b.neg().tex()} - i${sTex}}{${two.tex()}}`, `(${b.neg()} + i*${sText})/(${two})`, `(${b.neg()} - i*${sText})/(${two})`);
  }
  const rn = isqrt(disc.n), rd = isqrt(disc.d);
  if (rn * rn === disc.n && rd * rd === disc.d) {
    const s = new Rat(rn, rd);
    const r1 = b.neg().add(s).div(two), r2 = b.neg().sub(s).div(two);
    return r1.n === r2.n && r1.d === r2.d ? { texLines: [`${v} = ${r1.tex()}`], textLines: [`${v} = ${r1}`] } : pair(r1.tex(), r2.tex(), `${r1}`, `${r2}`);
  }
  const { coeff: k0, radicand } = sqrtRat(disc);
  const sTex = k0.isOne() ? `\\sqrt{${radicand}}` : `${k0.tex()}\\sqrt{${radicand}}`;
  const sText = k0.isOne() ? `sqrt(${radicand})` : `${k0}*sqrt(${radicand})`;
  if (b.isZero()) {
    const k = k0.div(two);
    const kAbs = k.sign() < 0 ? k.neg() : k;
    const bodyTex = `${kAbs.isOne() ? "" : kAbs.tex()}\\sqrt{${radicand}}`;
    const bodyText = `${kAbs.isOne() ? "" : `${kAbs}*`}sqrt(${radicand})`;
    return pair(bodyTex, `-${bodyTex}`, bodyText, `-${bodyText}`);
  }
  return pair(`\\frac{${b.neg().tex()} + ${sTex}}{${two.tex()}}`, `\\frac{${b.neg().tex()} - ${sTex}}{${two.tex()}}`, `(${b.neg()} + ${sText})/(${two})`, `(${b.neg()} - ${sText})/(${two})`);
}
function mainVariable(vars) {
  const present = [...vars].filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i");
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
      return num(a.name === v ? 1 : a.name === "pi" || a.name === "tau" || a.name === "phi" || a.name === "e" ? 0 : 0);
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
          a: {
            t: "mul",
            a: { t: "num", v: e },
            b: { t: "pow", a: a.a, b: { t: "num", v: e.sub(R1) } }
          },
          b: astDerivative(a.a, v)
        };
      return {
        t: "mul",
        a,
        b: {
          t: "add",
          a: { t: "mul", a: astDerivative(a.b, v), b: { t: "call", name: "ln", a: a.a } },
          b: { t: "div", a: { t: "mul", a: a.b, b: astDerivative(a.a, v) }, b: a.a }
        }
      };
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
          return { t: "div", a: d, b: a.a };
        case "sqrt":
          return { t: "div", a: d, b: { t: "mul", a: num(2), b: a } };
        case "tan":
          return {
            t: "div",
            a: d,
            b: { t: "pow", a: { t: "call", name: "cos", a: a.a }, b: num(2) }
          };
        case "csc":
          return chain({
            t: "neg",
            a: {
              t: "mul",
              a: { t: "call", name: "csc", a: a.a },
              b: { t: "call", name: "cot", a: a.a }
            }
          });
        case "sec":
          return chain({
            t: "mul",
            a: { t: "call", name: "sec", a: a.a },
            b: { t: "call", name: "tan", a: a.a }
          });
        case "cot":
          return chain({
            t: "neg",
            a: { t: "pow", a: { t: "call", name: "csc", a: a.a }, b: num(2) }
          });
        case "sinh":
          return chain({ t: "call", name: "cosh", a: a.a });
        case "cosh":
          return chain({ t: "call", name: "sinh", a: a.a });
        case "tanh":
          return {
            t: "div",
            a: d,
            b: { t: "pow", a: { t: "call", name: "cosh", a: a.a }, b: num(2) }
          };
        case "csch":
          return chain({
            t: "neg",
            a: {
              t: "mul",
              a: { t: "call", name: "csch", a: a.a },
              b: { t: "call", name: "coth", a: a.a }
            }
          });
        case "sech":
          return chain({
            t: "neg",
            a: {
              t: "mul",
              a: { t: "call", name: "sech", a: a.a },
              b: { t: "call", name: "tanh", a: a.a }
            }
          });
        case "coth":
          return chain({
            t: "neg",
            a: { t: "pow", a: { t: "call", name: "csch", a: a.a }, b: num(2) }
          });
        case "arccos":
          return {
            t: "neg",
            a: {
              t: "div",
              a: d,
              b: {
                t: "call",
                name: "sqrt",
                a: { t: "sub", a: num(1), b: { t: "pow", a: a.a, b: num(2) } }
              }
            }
          };
        case "arctan":
          return {
            t: "div",
            a: d,
            b: { t: "add", a: num(1), b: { t: "pow", a: a.a, b: num(2) } }
          };
        case "arcsin":
          return {
            t: "div",
            a: d,
            b: {
              t: "call",
              name: "sqrt",
              a: { t: "sub", a: num(1), b: { t: "pow", a: a.a, b: num(2) } }
            }
          };
        case "arccsc":
        case "arcsec": {
          const denom = {
            t: "mul",
            a: { t: "call", name: "abs", a: a.a },
            b: {
              t: "call",
              name: "sqrt",
              a: { t: "sub", a: { t: "pow", a: a.a, b: num(2) }, b: num(1) }
            }
          };
          const q = { t: "div", a: d, b: denom };
          return a.name === "arccsc" ? { t: "neg", a: q } : q;
        }
        case "arccot":
          return {
            t: "neg",
            a: {
              t: "div",
              a: d,
              b: { t: "add", a: num(1), b: { t: "pow", a: a.a, b: num(2) } }
            }
          };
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
  const astKey = (x) => {
    switch (x.t) {
      case "num":
        return `#${x.v.n}/${x.v.d}`;
      case "var":
        return `$${x.name}`;
      case "call":
        return `${x.name}(${astKey(x.a)})`;
      case "neg":
      case "fact":
        return `${x.t}(${astKey(x.a)})`;
      default:
        return `${x.t}(${astKey(x.a)},${astKey(x.b)})`;
    }
  };
  const sameAst = (x, y) => astKey(x) === astKey(y);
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
      if ((a.name === "ln" || a.name === "log") && x.t === "var" && x.name === "e")
        return { t: "num", v: R1 };
      if (a.name === "abs" && x.t === "num")
        return { t: "num", v: x.v.sign() < 0 ? x.v.neg() : x.v };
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
      if (a.t === "add") {
        if (isNum(x, 0))
          return y;
        if (sameAst(x, y))
          return simplifyAst({ t: "mul", a: { t: "num", v: Rat.of(2) }, b: x });
        if (isNum(y, 0))
          return x;
        if (y.t === "neg")
          return simplifyAst({ t: "sub", a: x, b: y.a });
        if (y.t === "num" && y.v.sign() < 0)
          return simplifyAst({ t: "sub", a: x, b: { t: "num", v: y.v.neg() } });
        if (x.t === "div" && y.t === "div" && !sameAst(x.b, y.b))
          return simplifyAst({
            t: "div",
            a: {
              t: "add",
              a: { t: "mul", a: x.a, b: y.b },
              b: { t: "mul", a: y.a, b: x.b }
            },
            b: { t: "mul", a: x.b, b: y.b }
          });
        if (y.t === "mul" && y.a.t === "num" && y.a.v.sign() < 0)
          return simplifyAst({
            t: "sub",
            a: x,
            b: { t: "mul", a: { t: "num", v: y.a.v.neg() }, b: y.b }
          });
        return { t: "add", a: x, b: y };
      }
      if (a.t === "sub") {
        if (isNum(y, 0))
          return x;
        if (isNum(x, 0))
          return simplifyAst({ t: "neg", a: y });
        if (y.t === "neg")
          return simplifyAst({ t: "add", a: x, b: y.a });
        if (y.t === "num" && y.v.sign() < 0)
          return simplifyAst({ t: "add", a: x, b: { t: "num", v: y.v.neg() } });
        return { t: "sub", a: x, b: y };
      }
      if (a.t === "mul") {
        if (isNum(x, 0) || isNum(y, 0))
          return { t: "num", v: R0 };
        if (isNum(x, 1))
          return y;
        if (isNum(y, 1))
          return x;
        if (isNum(x, -1))
          return simplifyAst({ t: "neg", a: y });
        if (isNum(y, -1))
          return simplifyAst({ t: "neg", a: x });
        if (x.t === "neg")
          return simplifyAst({ t: "neg", a: { t: "mul", a: x.a, b: y } });
        if (y.t === "neg")
          return simplifyAst({ t: "neg", a: { t: "mul", a: x, b: y.a } });
        if (x.t === "num" && y.t === "mul" && y.a.t === "num")
          return simplifyAst({ t: "mul", a: { t: "num", v: x.v.mul(y.a.v) }, b: y.b });
        if (y.t === "num" && x.t === "mul" && x.a.t === "num")
          return simplifyAst({ t: "mul", a: { t: "num", v: y.v.mul(x.a.v) }, b: x.b });
        if (x.t === "num" && y.t === "div")
          return simplifyAst({ t: "div", a: { t: "mul", a: x, b: y.a }, b: y.b });
        if (x.t === "pow" && y.t === "pow" && sameAst(x.a, y.a))
          return simplifyAst({ t: "pow", a: x.a, b: { t: "add", a: x.b, b: y.b } });
        if (y.t === "pow" && sameAst(x, y.a))
          return simplifyAst({ t: "pow", a: x, b: { t: "add", a: y.b, b: { t: "num", v: R1 } } });
        if (x.t === "pow" && sameAst(y, x.a))
          return simplifyAst({ t: "pow", a: y, b: { t: "add", a: x.b, b: { t: "num", v: R1 } } });
        if (x.t === "call" && x.name === "exp" && y.t === "call" && y.name === "exp")
          return simplifyAst({ t: "call", name: "exp", a: { t: "add", a: x.a, b: y.a } });
        if (x.t === "call" && x.name === "sqrt" && sameAst(x, y))
          return x.a;
        if (sameAst(x, y))
          return simplifyAst({ t: "pow", a: x, b: { t: "num", v: Rat.of(2) } });
        return { t: "mul", a: x, b: y };
      }
      if (a.t === "div") {
        if (isNum(x, 0))
          return x;
        if (isNum(y, 1))
          return x;
        if (x.t === "neg")
          return simplifyAst({ t: "neg", a: { t: "div", a: x.a, b: y } });
        if (y.t === "neg")
          return simplifyAst({ t: "neg", a: { t: "div", a: x, b: y.a } });
        if (x.t === "div")
          return simplifyAst({ t: "div", a: x.a, b: { t: "mul", a: x.b, b: y } });
        if (y.t === "div")
          return simplifyAst({ t: "div", a: { t: "mul", a: x, b: y.b }, b: y.a });
        if (sameAst(x, y))
          return { t: "num", v: R1 };
        if (x.t === "pow" && y.t === "pow" && sameAst(x.a, y.a))
          return simplifyAst({ t: "pow", a: x.a, b: { t: "sub", a: x.b, b: y.b } });
        if (x.t === "pow" && sameAst(y, x.a))
          return simplifyAst({ t: "pow", a: y, b: { t: "sub", a: x.b, b: { t: "num", v: R1 } } });
        return { t: "div", a: x, b: y };
      }
      if (isNum(y, 0))
        return { t: "num", v: R1 };
      if (isNum(y, 1))
        return x;
      if (x.t === "var" && x.name === "i" && y.t === "num" && y.v.d === 1n) {
        const k = Number((y.v.n % 4n + 4n) % 4n);
        if (k === 0)
          return { t: "num", v: R1 };
        if (k === 1)
          return x;
        if (k === 2)
          return { t: "num", v: R1.neg() };
        return { t: "neg", a: x };
      }
      if (x.t === "call" && x.name === "sqrt" && isNum(y, 2))
        return x.a;
      if (x.t === "pow" && y.t === "num" && y.v.d === 1n)
        return simplifyAst({ t: "pow", a: x.a, b: { t: "mul", a: x.b, b: y } });
      if (x.t === "call" && x.name === "exp" && y.t === "num")
        return simplifyAst({ t: "call", name: "exp", a: { t: "mul", a: y, b: x.a } });
      return { t: "pow", a: x, b: y };
    }
  }
}
var numAst = (r) => ({ t: "num", v: r });
var varAst = (v) => ({ t: "var", name: v });
var callAst = (name, a) => ({ t: "call", name, a });
var mulAst = (a, b) => simplifyAst({ t: "mul", a, b });
var divAst = (a, b) => simplifyAst({ t: "div", a, b });
var negAst = (a) => simplifyAst({ t: "neg", a });
var addAst = (a, b) => simplifyAst({ t: "add", a, b });
var subAst = (a, b) => simplifyAst({ t: "sub", a, b });
function containsVar(a, v) {
  switch (a.t) {
    case "num":
      return false;
    case "var":
      return a.name === v;
    case "neg":
    case "fact":
      return containsVar(a.a, v);
    case "call":
      return containsVar(a.a, v) || (a.args?.some((x) => containsVar(x, v)) ?? false);
    default:
      return containsVar(a.a, v) || containsVar(a.b, v);
  }
}
function constRat(a) {
  try {
    return toPoly(a).constantValue();
  } catch {
    return null;
  }
}
function linearCoeffs(a, v) {
  try {
    const p = toPoly(a);
    if (p.variables().some((x) => x !== v))
      return null;
    let k = R0, b = R0;
    for (const [key, c] of p.terms) {
      const e = parseKey(key).get(v) ?? 0;
      if (e === 0)
        b = c;
      else if (e === 1)
        k = c;
      else
        return null;
    }
    return k.isZero() ? null : { k, b };
  } catch {
    return null;
  }
}
function polyInVar(a, v) {
  try {
    const p = toPoly(a);
    return p.variables().every((x) => x === v) ? p : null;
  } catch {
    return null;
  }
}
function polyAst(p, v) {
  let acc = numAst(R0);
  for (const [key, c] of p.sortedTerms()) {
    const e = parseKey(key).get(v) ?? 0;
    const abs = c.sign() < 0 ? c.neg() : c;
    const term = e === 0 ? numAst(abs) : mulAst(numAst(abs), e === 1 ? varAst(v) : { t: "pow", a: varAst(v), b: numAst(Rat.of(e)) });
    acc = c.sign() < 0 ? subAst(acc, term) : addAst(acc, term);
  }
  return acc;
}
function polyTermsAst(p) {
  let acc = numAst(R0);
  for (const [key, c] of p.sortedTerms()) {
    const abs = c.sign() < 0 ? c.neg() : c;
    let term = numAst(abs);
    for (const [name, e] of parseKey(key))
      term = mulAst(term, e === 1 ? varAst(name) : { t: "pow", a: varAst(name), b: numAst(Rat.of(e)) });
    acc = c.sign() < 0 ? subAst(acc, term) : addAst(acc, term);
  }
  return acc;
}
function astIntegral(a, v) {
  try {
    try {
      const poly = toPoly(a);
      if (poly.variables().every((name) => /^[a-zA-Z]$/.test(name)))
        return polyTermsAst(poly.integral(v));
    } catch {}
    const r = integ(a, v, 0);
    return r === null ? null : simplifyAst(r);
  } catch {
    return null;
  }
}
function integ(a, v, depth) {
  tick();
  if (depth > 60)
    return null;
  if (!containsVar(a, v))
    return mulAst(a, varAst(v));
  switch (a.t) {
    case "var":
      return divAst({ t: "pow", a: varAst(v), b: numAst(Rat.of(2)) }, numAst(Rat.of(2)));
    case "neg": {
      const r = integ(a.a, v, depth + 1);
      return r === null ? null : negAst(r);
    }
    case "add":
    case "sub": {
      const x = integ(a.a, v, depth + 1), y = integ(a.b, v, depth + 1);
      if (x === null || y === null)
        return null;
      return a.t === "add" ? addAst(x, y) : subAst(x, y);
    }
    case "mul":
      return integMul(a, v, depth);
    case "div":
      return integDiv(a, v, depth);
    case "pow":
      return integPow(a, v, depth);
    case "call":
      return integCall(a, v, depth);
    default:
      return null;
  }
}
function integCall(a, v, depth) {
  const lin = linearCoeffs(a.a, v);
  if (lin === null)
    return null;
  const { k } = lin;
  const over = (x) => divAst(x, numAst(k));
  switch (a.name) {
    case "sin":
      return over(negAst(callAst("cos", a.a)));
    case "cos":
      return over(callAst("sin", a.a));
    case "tan":
      return over(negAst(callAst("ln", callAst("abs", callAst("cos", a.a)))));
    case "exp":
      return over(callAst("exp", a.a));
    case "sinh":
      return over(callAst("cosh", a.a));
    case "cosh":
      return over(callAst("sinh", a.a));
    case "tanh":
      return over(callAst("ln", callAst("cosh", a.a)));
    case "ln":
      return over(subAst(mulAst(a.a, callAst("ln", a.a)), a.a));
    case "log":
      return over(subAst(mulAst(a.a, callAst("log", a.a)), a.a));
    case "sqrt":
      return mulAst(divAst(numAst(Rat.of(2)), numAst(k.mul(Rat.of(3)))), {
        t: "pow",
        a: a.a,
        b: numAst(new Rat(3n, 2n))
      });
    case "arctan":
      if (k.isOne() && lin.b.isZero())
        return subAst(mulAst(varAst(v), a), divAst(callAst("ln", addAst(numAst(R1), { t: "pow", a: varAst(v), b: numAst(Rat.of(2)) })), numAst(Rat.of(2))));
      return null;
    case "arcsin":
      if (k.isOne() && lin.b.isZero())
        return addAst(mulAst(varAst(v), a), callAst("sqrt", subAst(numAst(R1), { t: "pow", a: varAst(v), b: numAst(Rat.of(2)) })));
      return null;
    case "arccos":
      if (k.isOne() && lin.b.isZero())
        return subAst(mulAst(varAst(v), a), callAst("sqrt", subAst(numAst(R1), { t: "pow", a: varAst(v), b: numAst(Rat.of(2)) })));
      return null;
    case "arccot":
      if (k.isOne() && lin.b.isZero())
        return addAst(mulAst(varAst(v), a), divAst(callAst("ln", addAst(numAst(R1), { t: "pow", a: varAst(v), b: numAst(Rat.of(2)) })), numAst(Rat.of(2))));
      return null;
    case "arcsec":
    case "arccsc":
      if (k.isOne() && lin.b.isZero()) {
        const logTerm = callAst("ln", callAst("abs", addAst(varAst(v), callAst("sqrt", subAst({ t: "pow", a: varAst(v), b: numAst(Rat.of(2)) }, numAst(R1))))));
        return a.name === "arcsec" ? subAst(mulAst(varAst(v), a), logTerm) : addAst(mulAst(varAst(v), a), logTerm);
      }
      return null;
    default:
      return null;
  }
}
function integPow(a, v, depth) {
  if (a.t !== "pow")
    return null;
  const exp = constRat(a.b);
  if (exp !== null) {
    const lin = linearCoeffs(a.a, v);
    if (lin !== null) {
      if (exp.add(R1).isZero())
        return divAst(callAst("ln", callAst("abs", a.a)), numAst(lin.k));
      const e1 = exp.add(R1);
      return divAst({ t: "pow", a: a.a, b: numAst(e1) }, numAst(lin.k.mul(e1)));
    }
    if (exp.n === 2n && exp.d === 1n && a.a.t === "call") {
      const inner = linearCoeffs(a.a.a, v);
      if (inner !== null) {
        const twoU = mulAst(numAst(Rat.of(2)), a.a.a);
        const half = divAst(varAst(v), numAst(Rat.of(2)));
        if (a.a.name === "sin")
          return subAst(half, divAst(callAst("sin", twoU), numAst(inner.k.mul(Rat.of(4)))));
        if (a.a.name === "cos")
          return addAst(half, divAst(callAst("sin", twoU), numAst(inner.k.mul(Rat.of(4)))));
        if (a.a.name === "tan")
          return subAst(divAst(callAst("tan", a.a.a), numAst(inner.k)), varAst(v));
      }
    }
    return null;
  }
  if (!containsVar(a.a, v)) {
    const lin = linearCoeffs(a.b, v);
    if (lin === null)
      return null;
    if (a.a.t === "var" && a.a.name === "e")
      return divAst(a, numAst(lin.k));
    return divAst(a, mulAst(numAst(lin.k), callAst("ln", a.a)));
  }
  return null;
}
function integMul(a, v, depth) {
  const factors = [];
  const flatten = (x) => {
    if (x.t === "mul") {
      flatten(x.a);
      flatten(x.b);
    } else
      factors.push(x);
  };
  flatten(a);
  const consts = factors.filter((f) => !containsVar(f, v));
  const rest = factors.filter((f) => containsVar(f, v));
  const coeff = consts.reduce((acc, f) => mulAst(acc, f), numAst(R1));
  const scale = (x) => x === null ? null : mulAst(coeff, x);
  if (rest.length === 1)
    return scale(integ(rest[0], v, depth + 1));
  if (rest.length !== 2)
    return null;
  const [f, g] = rest;
  const sinF = f.t === "call" && f.name === "sin" ? f : g.t === "call" && g.name === "sin" ? g : null;
  const cosF = f.t === "call" && f.name === "cos" ? f : g.t === "call" && g.name === "cos" ? g : null;
  if (sinF && cosF && JSON.stringify(sinF.a) === JSON.stringify(cosF.a)) {
    const lin = linearCoeffs(sinF.a, v);
    if (lin !== null)
      return scale(divAst({ t: "pow", a: sinF, b: numAst(Rat.of(2)) }, numAst(lin.k.mul(Rat.of(2)))));
  }
  if (f.t === "call" && g.t === "call" && f.name === g.name && (f.name === "sin" || f.name === "cos") && JSON.stringify(f.a) === JSON.stringify(g.a))
    return scale(integ({ t: "pow", a: f, b: numAst(Rat.of(2)) }, v, depth + 1));
  const expArg = (x) => x.t === "call" && x.name === "exp" ? x.a : x.t === "pow" && x.a.t === "var" && x.a.name === "e" ? x.b : null;
  const ea = expArg(f), eb = expArg(g);
  if (ea !== null && eb !== null) {
    const sum = addAst(ea, eb);
    const lin = linearCoeffs(sum, v);
    if (lin !== null)
      return scale(divAst({ t: "call", name: "exp", a: sum }, numAst(lin.k)));
    if (constRat(sum) !== null)
      return scale(mulAst({ t: "call", name: "exp", a: sum }, varAst(v)));
  }
  const expF = f.t === "call" && f.name === "exp" ? f : g.t === "call" && g.name === "exp" ? g : f.t === "pow" && f.a.t === "var" && f.a.name === "e" ? { t: "call", name: "exp", a: f.b } : g.t === "pow" && g.a.t === "var" && g.a.name === "e" ? { t: "call", name: "exp", a: g.b } : null;
  const trigF = sinF ?? cosF;
  if (expF && trigF) {
    const la = linearCoeffs(expF.a, v);
    const lb = linearCoeffs(trigF.a, v);
    if (la !== null && lb !== null && la.b.isZero() && lb.b.isZero()) {
      const a = la.k, b = lb.k;
      const denom = a.mul(a).add(b.mul(b));
      const sinT = { t: "call", name: "sin", a: trigF.a };
      const cosT = { t: "call", name: "cos", a: trigF.a };
      const combo = trigF.name === "sin" ? subAst(mulAst(numAst(a), sinT), mulAst(numAst(b), cosT)) : addAst(mulAst(numAst(a), cosT), mulAst(numAst(b), sinT));
      return scale(divAst(mulAst(expF, combo), numAst(denom)));
    }
  }
  for (const [pAst, eAst] of [
    [f, g],
    [g, f]
  ]) {
    const p = polyInVar(pAst, v);
    if (p === null || p.degree() < 1)
      continue;
    if (eAst.t === "call" && eAst.name === "ln" && eAst.a.t === "var" && eAst.a.name === v) {
      const q = p.integral(v);
      const qOverX = new Poly;
      for (const [key, c] of q.terms) {
        const e = parseKey(key).get(v) ?? 0;
        if (e === 0)
          continue;
        qOverX.terms.set(monoKeyOf(v, e - 1), c);
      }
      return scale(subAst(mulAst(polyAst(q, v), eAst), polyAst(qOverX.integral(v), v)));
    }
    const isCyclic = eAst.t === "call" && ["sin", "cos", "exp"].includes(eAst.name) || eAst.t === "pow" && !containsVar(eAst.a, v);
    if (!isCyclic)
      continue;
    const bigF = integ(eAst, v, depth + 1);
    if (bigF === null)
      continue;
    const rest2 = integ(mulAst(polyAst(p.derivative(v), v), bigF), v, depth + 1);
    if (rest2 === null)
      continue;
    return scale(subAst(mulAst(pAst, bigF), rest2));
  }
  return null;
}
function monoKeyOf(v, e) {
  return e === 0 ? "" : `${v}\x02${e}`;
}
function integDiv(a, v, depth) {
  if (a.t !== "div")
    return null;
  const denConst = constRat(a.b);
  if (denConst !== null && !denConst.isZero()) {
    const r = integ(a.a, v, depth + 1);
    return r === null ? null : divAst(r, numAst(denConst));
  }
  if (a.b.t === "call" && a.b.name === "sqrt" && !containsVar(a.a, v)) {
    const arg = polyInVar(a.b.a, v);
    if (arg !== null && arg.degree() === 2) {
      const coeff = (e) => {
        for (const [key, c] of arg.terms)
          if ((parseKey(key).get(v) ?? 0) === e)
            return c;
        return R0;
      };
      if (coeff(2).n === -1n && coeff(2).d === 1n && coeff(1).isZero() && coeff(0).isOne())
        return mulAst(a.a, callAst("arcsin", varAst(v)));
    }
  }
  const num = polyInVar(a.a, v);
  const den = polyInVar(a.b, v);
  if (num === null || den === null || den.isZero())
    return null;
  const coeffsOf = (p) => {
    const arr = Array.from({ length: p.degree() + 1 }, () => R0);
    for (const [key, c] of p.terms)
      arr[parseKey(key).get(v) ?? 0] = c;
    return arr;
  };
  const fromCoeffs = (arr) => {
    const p = new Poly;
    arr.forEach((c, e) => {
      if (!c.isZero())
        p.terms.set(monoKeyOf(v, e), c);
    });
    return p;
  };
  const nArr = coeffsOf(num);
  const dArr = coeffsOf(den);
  const quot = Array.from({ length: Math.max(0, nArr.length - dArr.length + 1) }, () => R0);
  const rem = [...nArr];
  for (let i = nArr.length - dArr.length;i >= 0; i--) {
    const c = rem[i + dArr.length - 1].div(dArr[dArr.length - 1]);
    quot[i] = c;
    for (let j = 0;j < dArr.length; j++)
      rem[i + j] = rem[i + j].sub(c.mul(dArr[j]));
  }
  let acc = polyAst(fromCoeffs(quot).integral(v), v);
  const remPoly = fromCoeffs(rem.slice(0, dArr.length - 1));
  if (remPoly.isZero())
    return acc;
  const evalAt = (arr, x) => arr.reduceRight((s, c) => s.mul(x).add(c), R0);
  const roots = [];
  {
    let rest = [...dArr];
    while (rest.length > 1) {
      const root = rationalRoot(rest);
      if (root === null)
        break;
      roots.push(root);
      const next = Array.from({ length: rest.length - 1 }, () => R0);
      let carry = R0;
      for (let i = rest.length - 1;i >= 1; i--) {
        carry = rest[i].add(carry.mul(root));
        next[i - 1] = carry;
      }
      rest = next;
    }
    if (rest.length !== 1 || new Set(roots.map(String)).size !== roots.length)
      roots.length = 0;
  }
  if (roots.length === den.degree() && roots.length > 0) {
    const denDeriv = coeffsOf(den.derivative(v));
    for (const r of roots) {
      const residue = evalAt(coeffsOf(remPoly), r).div(evalAt(denDeriv, r));
      const factor = r.isZero() ? varAst(v) : subAst(varAst(v), numAst(r));
      acc = addAst(acc, mulAst(numAst(residue), callAst("ln", callAst("abs", factor))));
    }
    return acc;
  }
  if (den.degree() === 2 && dArr[2].isOne() && dArr[1].isZero() && dArr[0].isOne()) {
    const p = rem[1] ?? R0, q = rem[0] ?? R0;
    const quad = addAst(numAst(R1), { t: "pow", a: varAst(v), b: numAst(Rat.of(2)) });
    if (!p.isZero())
      acc = addAst(acc, mulAst(numAst(p.div(Rat.of(2))), callAst("ln", quad)));
    if (!q.isZero())
      acc = addAst(acc, mulAst(numAst(q), callAst("arctan", varAst(v))));
    return acc;
  }
  return null;
}
function rationalRoot(arr) {
  const lead = arr[arr.length - 1];
  const constant = arr[0];
  if (constant.isZero())
    return R0;
  const divisors = (n) => {
    const out = [];
    const m = n < 0n ? -n : n;
    for (let d = 1n;d * d <= m && d < 100000n; d++)
      if (m % d === 0n)
        out.push(d, m / d);
    return [...new Set(out)];
  };
  let lcm = 1n;
  for (const c of arr)
    lcm = lcm / gcdBig(lcm, c.d) * c.d;
  const ints = arr.map((c) => c.n * (lcm / c.d));
  for (const p of divisors(ints[0]))
    for (const q of divisors(ints[ints.length - 1]))
      for (const sgn of [1n, -1n]) {
        const r = new Rat(sgn * p, q);
        const val = arr.reduceRight((s, c) => s.mul(r).add(c), R0);
        if (val.isZero())
          return r;
      }
  return null;
}
function gcdBig(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b)
    [a, b] = [b, a % b];
  return a;
}

// packages/m/dist/calculus/solve.js
function breakLongTex(line) {
  const LIMIT = 100;
  if (line.length <= LIMIT)
    return line;
  const candidates = [];
  let depth = 0;
  for (let i = 0;i < line.length; i++) {
    if (line.startsWith("\\left", i))
      depth++;
    else if (line.startsWith("\\right", i))
      depth--;
    else if (line[i] === "{")
      depth++;
    else if (line[i] === "}")
      depth--;
    else if ((line[i] === "+" || line[i] === "-") && depth === 0 && i > 0 && !"^{_".includes(line[i - 1]))
      candidates.push(i);
  }
  const rows = [];
  let start = 0;
  while (line.length - start > LIMIT) {
    const usable = candidates.filter((i) => i > start && i - start <= LIMIT);
    const at = usable.length ? usable[usable.length - 1] : candidates.find((i) => i > start);
    if (at === undefined)
      break;
    rows.push(line.slice(start, at).trimEnd());
    start = at;
  }
  rows.push(line.slice(start).trim());
  if (rows.length === 1)
    return line;
  const first = rows[0].replace(" = ", " &= ");
  const rest = rows.slice(1).map((r) => `&\\quad ${r}`);
  return `\\begin{aligned}${[first, ...rest].join(" \\\\ ")}\\end{aligned}`;
}
function solutionFromLines(texLines, textLines) {
  return {
    tex: texLines.map(breakLongTex).join("\\] \\["),
    text: textLines.join(`
`)
  };
}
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
  const ng = gaussianValue(num), dg = gaussianValue(den);
  if (ng !== null && dg !== null && (!dg.re.isZero() || !dg.im.isZero()))
    return formatGaussian(gaussianDiv(ng, dg)).tex;
  const nc = num.constantValue(), dc = den.constantValue();
  if (nc !== null && dc !== null)
    return nc.div(dc).tex();
  if (dc !== null) {
    if (dc.isOne())
      return num.tex();
    if (dc.n === -1n && dc.d === 1n)
      return num.neg().tex();
    return dc.sign() < 0 ? `\\frac{${num.neg().tex()}}{${dc.neg().tex()}}` : `\\frac{${num.tex()}}{${dc.tex()}}`;
  }
  if (den.tex() === "1")
    return num.tex();
  return `\\frac{${num.tex()}}{${den.tex()}}`;
}
function ratioText(num, den) {
  if (num.isZero())
    return "0";
  const ng = gaussianValue(num), dg = gaussianValue(den);
  if (ng !== null && dg !== null && (!dg.re.isZero() || !dg.im.isZero()))
    return formatGaussian(gaussianDiv(ng, dg)).text;
  const nc = num.constantValue(), dc = den.constantValue();
  if (nc !== null && dc !== null)
    return nc.div(dc).toString();
  if (dc !== null) {
    if (dc.isOne())
      return num.toString();
    if (dc.n === -1n && dc.d === 1n)
      return num.neg().toString();
    return dc.sign() < 0 ? `(${num.neg().toString()})/(${dc.neg().toString()})` : `(${num.toString()})/(${dc.toString()})`;
  }
  if (den.toString() === "1")
    return num.toString();
  return `(${num.toString()})/(${den.toString()})`;
}
function cubicRootExpressions(a, b, c, d) {
  const P = a.mul(c).scale(Rat.of(3)).sub(b.mul(b));
  const Q = b.pow(3).scale(Rat.of(2)).sub(a.mul(b).mul(c).scale(Rat.of(9))).add(a.pow(2).mul(d).scale(Rat.of(27)));
  const shiftTex = b.isZero() ? "" : `${ratioTex(b.neg(), a.scale(Rat.of(3)))} + `;
  const shiftText = b.isZero() ? "" : `${ratioText(b.neg(), a.scale(Rat.of(3)))} + `;
  const omegaTex = `\\frac{-1 + \\sqrt{-3}}{2}`;
  const omega2Tex = `\\frac{-1 - \\sqrt{-3}}{2}`;
  const omegaText = `((-1 + sqrt(-3))/2)`;
  const omega2Text = `((-1 - sqrt(-3))/2)`;
  const finish = (rootsTex, rootsText) => rootsTex.map((tex, i) => ({ tex, text: rootsText[i], multiplicity: 1 }));
  if (P.isZero() && Q.isZero()) {
    const rootTex = b.isZero() ? "0" : ratioTex(b.neg(), a.scale(Rat.of(3)));
    const rootText = b.isZero() ? "0" : ratioText(b.neg(), a.scale(Rat.of(3)));
    return [{ tex: rootTex, text: rootText, multiplicity: 3 }];
  }
  if (P.isZero()) {
    const baseTex = `\\sqrt[3]{${ratioTex(Q.neg(), a.pow(3).scale(Rat.of(27)))}}`;
    const baseText = `cubert(${ratioText(Q.neg(), a.pow(3).scale(Rat.of(27)))})`;
    return finish([
      `${shiftTex}${baseTex}`,
      `${shiftTex}${omegaTex}\\left(${baseTex}\\right)`,
      `${shiftTex}${omega2Tex}\\left(${baseTex}\\right)`
    ], [
      `${shiftText}${baseText}`,
      `${shiftText}${omegaText}*(${baseText})`,
      `${shiftText}${omega2Text}*(${baseText})`
    ]);
  }
  const halfTex = ratioTex(Q.neg(), a.pow(3).scale(Rat.of(54)));
  const halfText = ratioText(Q.neg(), a.pow(3).scale(Rat.of(54)));
  const discNum = Q.mul(Q).add(P.pow(3).scale(Rat.of(4)));
  if (discNum.isZero()) {
    const uTex = `\\sqrt[3]{${halfTex}}`;
    const uText = `cubert(${halfText})`;
    return [
      { tex: `${shiftTex}2${uTex}`, text: `${shiftText}2*(${uText})`, multiplicity: 1 },
      { tex: `${shiftTex}-${uTex}`, text: `${shiftText}-(${uText})`, multiplicity: 2 }
    ];
  }
  const pTex = ratioTex(P, a.pow(2).scale(Rat.of(9)));
  const pText = ratioText(P, a.pow(2).scale(Rat.of(9)));
  const discTex = `\\left(${halfTex}\\right)^{2} + \\left(${pTex}\\right)^{3}`;
  const discText = `(${halfText})^2 + (${pText})^3`;
  const uTex = `\\sqrt[3]{${halfTex} + \\sqrt{${discTex}}}`;
  const wTex = `\\sqrt[3]{${halfTex} - \\sqrt{${discTex}}}`;
  const uText = `cubert(${halfText} + sqrt(${discText}))`;
  const wText = `cubert(${halfText} - sqrt(${discText}))`;
  return finish([
    `${shiftTex}${uTex} + ${wTex}`,
    `${shiftTex}${omegaTex}\\left(${uTex}\\right) + ${omega2Tex}\\left(${wTex}\\right)`,
    `${shiftTex}${omega2Tex}\\left(${uTex}\\right) + ${omegaTex}\\left(${wTex}\\right)`
  ], [
    `${shiftText}${uText} + ${wText}`,
    `${shiftText}${omegaText}*(${uText}) + ${omega2Text}*(${wText})`,
    `${shiftText}${omega2Text}*(${uText}) + ${omegaText}*(${wText})`
  ]);
}
function quarticRootExpressions(a, b, c, d, e) {
  const P = a.mul(c).scale(Rat.of(8)).sub(b.mul(b).scale(Rat.of(3)));
  const Q = b.pow(3).sub(a.mul(b).mul(c).scale(Rat.of(4))).add(a.pow(2).mul(d).scale(Rat.of(8)));
  const R = b.pow(4).scale(Rat.of(-3)).add(a.mul(b.pow(2)).mul(c).scale(Rat.of(16))).sub(a.pow(2).mul(b).mul(d).scale(Rat.of(64))).add(a.pow(3).mul(e).scale(Rat.of(256)));
  const shiftTex = b.isZero() ? "" : `${ratioTex(b.neg(), a.scale(Rat.of(4)))} + `;
  const shiftText = b.isZero() ? "" : `${ratioText(b.neg(), a.scale(Rat.of(4)))} + `;
  if (Q.isZero()) {
    const pTex = ratioTex(P, a.pow(2).scale(Rat.of(8)));
    const pText = ratioText(P, a.pow(2).scale(Rat.of(8)));
    const discTex = `\\left(${pTex}\\right)^{2} - 4\\left(${ratioTex(R, a.pow(4).scale(Rat.of(256)))}\\right)`;
    const discText = `(${pText})^2 - 4*(${ratioText(R, a.pow(4).scale(Rat.of(256)))})`;
    const roots = [];
    for (const sign of ["+", "-"]) {
      const innerTex = `\\frac{-\\left(${pTex}\\right) ${sign} \\sqrt{${discTex}}}{2}`;
      const innerText = `(-(${pText}) ${sign} sqrt(${discText}))/2`;
      roots.push({
        tex: `${shiftTex}\\sqrt{${innerTex}}`,
        text: `${shiftText}sqrt(${innerText})`,
        multiplicity: 1
      }, {
        tex: `${shiftTex}-\\sqrt{${innerTex}}`,
        text: `${shiftText}-sqrt(${innerText})`,
        multiplicity: 1
      });
    }
    return roots;
  }
  const S = cubicRootExpressions(Poly.constant(Rat.of(1)), P.scale(Rat.of(2)), P.mul(P).sub(R), Q.mul(Q).scale(Rat.of(-8)))[0];
  const aSqTex = a.tex() === "1" ? "" : `${factorTex2(a)}^{2}`;
  const aSqText = a.toString() === "1" ? "" : `(${a.toString()})^2`;
  const sTex = `\\sqrt{\\frac{${S.tex}}{8${aSqTex}}}`;
  const sText = `sqrt((${S.text})/(8${aSqText ? `*${aSqText}` : ""}))`;
  const mTex = `\\frac{${S.tex} + ${P.tex()}}{16${aSqTex}}`;
  const mText = `((${S.text}) + (${P.toString()}))/(16${aSqText ? `*${aSqText}` : ""})`;
  const aCubeTex = a.tex() === "1" ? "" : `${factorTex2(a)}^{3}`;
  const aCubeText = a.toString() === "1" ? "" : `(${a.toString()})^3`;
  const tTex = `\\frac{${Q.tex()}}{16${aCubeTex}\\left(${sTex}\\right)}`;
  const tText = `(${Q.toString()})/(16${aCubeText ? `*${aCubeText}` : ""}*(${sText}))`;
  const roots = [];
  for (const sgn of [1, -1]) {
    const discTex = `\\left(${sTex}\\right)^{2} - 4\\left(${mTex} ${sgn === 1 ? "-" : "+"} ${tTex}\\right)`;
    const discText = `(${sText})^2 - 4*((${mText}) ${sgn === 1 ? "-" : "+"} (${tText}))`;
    for (const pm of ["+", "-"]) {
      roots.push({
        tex: `${shiftTex}\\frac{${sgn === 1 ? "-" : ""}${sTex} ${pm} \\sqrt{${discTex}}}{2}`,
        text: `${shiftText}(${sgn === 1 ? "-" : ""}(${sText}) ${pm} sqrt(${discText}))/2`,
        multiplicity: 1
      });
    }
  }
  return roots;
}
function ferrariExpanded(v, a, b, c, d, e) {
  const ag = gaussianValue(a);
  const note = ag !== null && (!ag.re.isZero() || !ag.im.isZero()) ? { tex: "", text: "" } : {
    tex: ` \\quad \\left(${a.tex()} \\ne 0\\right)`,
    text: ` (assuming ${a.toString()} != 0)`
  };
  const roots = quarticRootExpressions(a, b, c, d, e);
  const texLines = roots.map((r) => `${v} = ${r.tex}`);
  const textLines = roots.map((r) => `${v} = ${r.text}`);
  texLines[texLines.length - 1] += note.tex;
  textLines[textLines.length - 1] += note.text;
  return solutionFromLines(texLines, textLines);
}
function cardanoExpanded(v, a, b, c, d) {
  const ag = gaussianValue(a);
  const note = ag !== null && (!ag.re.isZero() || !ag.im.isZero()) ? { tex: "", text: "" } : {
    tex: ` \\quad \\left(${a.tex()} \\ne 0\\right)`,
    text: ` (assuming ${a.toString()} != 0)`
  };
  const roots = cubicRootExpressions(a, b, c, d);
  const multTex = (m) => m === 2 ? " \\text{ (double root)}" : m === 3 ? " \\text{ (triple root)}" : "";
  const multText = (m) => m === 2 ? " (double root)" : m === 3 ? " (triple root)" : "";
  const texLines = roots.map((r) => `${v} = ${r.tex}${multTex(r.multiplicity)}`);
  const textLines = roots.map((r) => `${v} = ${r.text}${multText(r.multiplicity)}`);
  texLines[texLines.length - 1] += note.tex;
  textLines[textLines.length - 1] += note.text;
  return solutionFromLines(texLines, textLines);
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
  const texLines = [];
  const textLines = [];
  for (const { root, mult } of rational) {
    const label = mult === 2 ? "double" : mult === 3 ? "triple" : `${mult}-fold`;
    texLines.push(`${v} = ${root.tex()}${mult > 1 ? ` \\text{ (${label} root)}` : ""}`);
    textLines.push(`${v} = ${root}${mult > 1 ? ` (${label} root)` : ""}`);
  }
  const remDeg = coeffs.length - 1;
  if (remDeg === 1) {
    const root = coeffs[0].neg().div(coeffs[1]);
    texLines.push(`${v} = ${root.tex()}`);
    textLines.push(`${v} = ${root}`);
  } else if (remDeg === 2) {
    const rem = new Poly;
    coeffs.forEach((c, e) => {
      if (!c.isZero())
        rem.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c);
    });
    const roots = quadraticRoots(rem, v);
    if (roots) {
      texLines.push(...roots.texLines);
      textLines.push(...roots.textLines);
    }
  } else if (remDeg === 3) {
    const [nd, nc, nb, na] = coeffs;
    const cardano = cardanoExpanded(v, Poly.constant(na), Poly.constant(nb), Poly.constant(nc), Poly.constant(nd));
    if (!texLines.length)
      return { ...cardano, complete: true };
    const cardanoTexLines = cardano.tex.split("\\] \\[");
    texLines.push(...cardanoTexLines);
    textLines.push(...cardano.text.split(`
`));
    return { ...solutionFromLines(texLines, textLines), complete: true };
  } else if (remDeg === 4) {
    const [ne, nd, nc, nb, na] = coeffs;
    const ferrari = ferrariExpanded(v, Poly.constant(na), Poly.constant(nb), Poly.constant(nc), Poly.constant(nd), Poly.constant(ne));
    if (!texLines.length)
      return { ...ferrari, complete: true };
    const ferrariTexLines = ferrari.tex.split("\\] \\[");
    texLines.push(...ferrariTexLines);
    textLines.push(...ferrari.text.split(`
`));
    return { ...solutionFromLines(texLines, textLines), complete: true };
  } else if (remDeg >= 5) {
    const note = `remaining factor of degree ${remDeg}: no general solution by radicals (Abel-Ruffini)`;
    texLines.push(`\\text{${note}}`);
    textLines.push(note);
    return { ...solutionFromLines(texLines, textLines), complete: false };
  }
  return { ...solutionFromLines(texLines, textLines), complete: true };
}
function symbolicSolve(diff) {
  const vars = diff.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i");
  if (!vars.length || diff.variables().some((v) => v !== "i" && !vars.includes(v)))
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
  const assume = (a) => {
    const ag = gaussianValue(a);
    return ag !== null && (!ag.re.isZero() || !ag.im.isZero()) ? { tex: "", text: "" } : {
      tex: ` \\quad \\left(${a.tex()} \\ne 0\\right)`,
      text: ` (assuming ${a.toString()} != 0)`
    };
  };
  if (deg === 1) {
    const a = coeffIn(diff, unknown, 1), b = coeffIn(diff, unknown, 0);
    const note = assume(a);
    return {
      tex: `${unknown} = ${ratioTex(b.neg(), a)}${note.tex}`,
      text: `${unknown} = ${ratioText(b.neg(), a)}${note.text}`
    };
  }
  if (deg === 2) {
    const a = coeffIn(diff, unknown, 2), b = coeffIn(diff, unknown, 1), c = coeffIn(diff, unknown, 0);
    if (vars.length === 1 && !diff.variables().includes("i")) {
      const roots = quadraticRoots(diff, unknown);
      return roots ? solutionFromLines(roots.texLines, roots.textLines) : null;
    }
    const disc = b.mul(b).sub(a.mul(c).scale(Rat.of(4)));
    const negB = b.neg();
    const negBTex = negB.terms.size > 1 ? `\\left(${negB.tex()}\\right)` : negB.tex();
    const denom = a.scale(Rat.of(2)).tex();
    const note = assume(a);
    if (disc.isZero()) {
      return {
        tex: `${unknown} = ${ratioTex(negB, a.scale(Rat.of(2)))}${note.tex}`,
        text: `${unknown} = ${ratioText(negB, a.scale(Rat.of(2)))}${note.text}`
      };
    }
    const bSqTex = b.isZero() ? "" : b.tex() === "1" ? "1" : `${factorTex2(b)}^{2}`;
    const acTex = a.tex() === "1" && c.tex() === "1" ? "4" : a.tex() === "1" ? `4${factorTex2(c)}` : c.tex() === "1" ? `4${factorTex2(a)}` : `4${factorTex2(a)}${factorTex2(c)}`;
    const discTex = bSqTex ? `${bSqTex} - ${acTex}` : `-${acTex}`;
    const discText = b.isZero() ? `-4${a.toString() === "1" ? "" : factorText(a)}${c.toString() === "1" ? "" : factorText(c)}` : `${factorText(b)}^2 - 4${a.toString() === "1" ? "" : factorText(a)}${c.toString() === "1" ? "" : factorText(c)}`;
    if (b.isZero())
      return solutionFromLines([
        `${unknown} = \\frac{\\sqrt{${discTex}}}{${denom}}`,
        `${unknown} = -\\frac{\\sqrt{${discTex}}}{${denom}}${note.tex}`
      ], [
        `${unknown} = sqrt(${discText})/(${a.scale(Rat.of(2)).toString()})`,
        `${unknown} = -sqrt(${discText})/(${a.scale(Rat.of(2)).toString()})${note.text}`
      ]);
    return solutionFromLines([
      `${unknown} = \\frac{${negBTex} + \\sqrt{${discTex}}}{${denom}}`,
      `${unknown} = \\frac{${negBTex} - \\sqrt{${discTex}}}{${denom}}${note.tex}`
    ], [
      `${unknown} = (${negB.toString()} + sqrt(${discText}))/(${a.scale(Rat.of(2)).toString()})`,
      `${unknown} = (${negB.toString()} - sqrt(${discText}))/(${a.scale(Rat.of(2)).toString()})${note.text}`
    ]);
  }
  if (deg === 3) {
    const a = coeffIn(diff, unknown, 3), b = coeffIn(diff, unknown, 2), c = coeffIn(diff, unknown, 1), d = coeffIn(diff, unknown, 0);
    const numeric = [a, b, c, d].map((p) => p.constantValue());
    if (numeric.every((x) => x !== null)) {
      const [na, nb, nc, nd] = numeric;
      return numericRoots([nd, nc, nb, na], unknown);
    }
    return cardanoExpanded(unknown, a, b, c, d);
  }
  if (deg === 4) {
    const a = coeffIn(diff, unknown, 4), b = coeffIn(diff, unknown, 3), c = coeffIn(diff, unknown, 2), d = coeffIn(diff, unknown, 1), e = coeffIn(diff, unknown, 0);
    const numeric = [a, b, c, d, e].map((p) => p.constantValue());
    if (numeric.every((x) => x !== null)) {
      const [na, nb, nc, nd, ne] = numeric;
      return numericRoots([ne, nd, nc, nb, na], unknown);
    }
    return ferrariExpanded(unknown, a, b, c, d, e);
  }
  if (deg >= 5) {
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
    const note = `degree ${deg} equation: no general solution by radicals (Abel-Ruffini)`;
    return { tex: `\\text{${note}}`, text: note };
  }
  return null;
}

// packages/m/dist/matrix/matrix.js
var cx3 = (re, im = 0) => ({ re, im });
var cxAdd3 = (x, y) => cx3(x.re + y.re, x.im + y.im);
var cxMul3 = (x, y) => cx3(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re);
var cxScale = (x, k) => cx3(x.re * k, x.im * k);
var cxSub2 = (x, y) => cx3(x.re - y.re, x.im - y.im);
var cxDiv3 = (x, y) => {
  const d = y.re * y.re + y.im * y.im;
  return cx3((x.re * y.re + x.im * y.im) / d, (x.im * y.re - x.re * y.im) / d);
};
function cxSqrt2(x) {
  const r = Math.hypot(x.re, x.im);
  const u = Math.sqrt((r + x.re) / 2);
  const v = Math.sqrt(Math.max(0, (r - x.re) / 2));
  return cx3(u, x.im < 0 ? -v : v);
}
function cxCubert(x) {
  if (x.im === 0)
    return cx3(Math.cbrt(x.re));
  const r = Math.hypot(x.re, x.im) ** (1 / 3);
  const t = Math.atan2(x.im, x.re) / 3;
  return cx3(r * Math.cos(t), r * Math.sin(t));
}
function splitTop(s) {
  const parts = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(" || ch === "[")
      depth++;
    if (ch === ")" || ch === "]")
      depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else
      cur += ch;
  }
  parts.push(cur);
  return parts;
}
function parseMatrix(input) {
  const body = input.trim();
  if (!body.startsWith("[[") || !body.endsWith("]]"))
    throw new CasError("matrix input looks like [[1,2],[3,4]]");
  const rows = splitTop(body.slice(1, -1)).map((row) => {
    const r = row.trim();
    if (!r.startsWith("[") || !r.endsWith("]"))
      throw new CasError("matrix input looks like [[1,2],[3,4]]");
    return splitTop(r.slice(1, -1)).map((e) => toPoly(parse(e.trim())));
  });
  const n = rows.length;
  if (rows.some((r) => r.length !== n) || n > 4)
    throw new CasError("matrix must be square, at most 4x4");
  return rows;
}
function matrixDeterminant(m) {
  if (m.length === 1)
    return m[0][0];
  let acc = Poly.zero();
  for (let j = 0;j < m.length; j++) {
    tick();
    const minor = m.slice(1).map((r) => r.filter((_, k) => k !== j));
    const term = m[0][j].mul(matrixDeterminant(minor));
    acc = j % 2 ? acc.sub(term) : acc.add(term);
  }
  return acc;
}
function characteristicPolynomial(rows) {
  const lambda = Poly.variable("lambda");
  return matrixDeterminant(rows.map((row, i) => row.map((e, j) => i === j ? lambda.sub(e) : e.neg())));
}
function polyTex(p) {
  return p.tex();
}
function texMatrix(rows) {
  return `\\begin{pmatrix}${rows.map((r) => r.map((e) => e.tex).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
}
function nullspaceBasis(mat) {
  const rows = mat.map((r) => [...r]);
  const n = rows[0]?.length ?? 0;
  const pivotCols = [];
  let r = 0;
  for (let col = 0;col < n && r < rows.length; col++) {
    let piv = r;
    while (piv < rows.length && rows[piv][col].isZero())
      piv++;
    if (piv === rows.length)
      continue;
    [rows[r], rows[piv]] = [rows[piv], rows[r]];
    const pv = rows[r][col];
    rows[r] = rows[r].map((x) => x.div(pv));
    for (let i = 0;i < rows.length; i++) {
      if (i === r || rows[i][col].isZero())
        continue;
      const f = rows[i][col];
      rows[i] = rows[i].map((x, j) => x.sub(f.mul(rows[r][j])));
    }
    pivotCols.push(col);
    r++;
  }
  const free = [...Array(n).keys()].filter((c) => !pivotCols.includes(c));
  return free.map((f) => {
    const v = Array.from({ length: n }, () => R0);
    v[f] = R1;
    pivotCols.forEach((pc, i) => {
      v[pc] = rows[i][f].neg();
    });
    return v;
  });
}
function sqrtRatParts2(r) {
  let rest = r.n * r.d, extracted = 1n;
  for (let i = 2n;i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
    tick();
    while (rest % (i * i) === 0n) {
      rest /= i * i;
      extracted *= i;
    }
  }
  return { coeff: new Rat(extracted, r.d), radicand: rest };
}
function numericEigenvalues(coeffsIn) {
  let coeffs = [...coeffsIn];
  const out = [];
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
    const ex = out.find((e) => e.rational?.n === root.n && e.rational?.d === root.d);
    if (ex)
      ex.multiplicity++;
    else
      out.push({
        tex: root.tex(),
        text: root.toString(),
        multiplicity: 1,
        value: cx3(root.toNumber()),
        rational: root
      });
  }
  const remDeg = coeffs.length - 1;
  if (remDeg === 1) {
    const root = coeffs[0].neg().div(coeffs[1]);
    out.push({
      tex: root.tex(),
      text: root.toString(),
      multiplicity: 1,
      value: cx3(root.toNumber()),
      rational: root
    });
  } else if (remDeg === 2) {
    const [c, b, a] = coeffs;
    const disc = b.mul(b).sub(a.mul(c).mul(Rat.of(4)));
    const twoA = a.mul(Rat.of(2));
    const negB = b.neg();
    if (disc.isZero()) {
      const root = negB.div(twoA);
      out.push({
        tex: root.tex(),
        text: root.toString(),
        multiplicity: 2,
        value: cx3(root.toNumber()),
        rational: root
      });
    } else {
      const { coeff: k, radicand } = sqrtRatParts2(disc.sign() < 0 ? disc.neg() : disc);
      const imag = disc.sign() < 0;
      const sqrtTex = radicand === 1n ? "" : `\\sqrt{${radicand}}`;
      const termTex = `${k.isOne() && (sqrtTex || imag) ? "" : k.tex()}${imag ? "i" : ""}${sqrtTex}`;
      const termText = `${k.isOne() && (radicand !== 1n || imag) ? "" : k.toString()}${imag ? "i" : ""}${radicand === 1n ? "" : `${k.isOne() && !imag ? "" : "*"}sqrt(${radicand})`}`;
      const s = cxSqrt2(cx3(disc.toNumber()));
      for (const sign of [1, -1]) {
        if (negB.isZero()) {
          const coeff = k.div(twoA);
          const coeffAbs = coeff.sign() < 0 ? coeff.neg() : coeff;
          const bodyTex = `${coeffAbs.isOne() && (sqrtTex || imag) ? "" : coeffAbs.tex()}${imag ? "i" : ""}${sqrtTex}`;
          const bodyText = `${coeffAbs.isOne() && (radicand !== 1n || imag) ? "" : coeffAbs.toString()}${imag ? "i" : ""}${radicand === 1n ? "" : `${coeffAbs.isOne() && !imag ? "" : "*"}sqrt(${radicand})`}`;
          const signed = sign * coeff.sign() < 0;
          out.push({
            tex: signed ? `-${bodyTex}` : bodyTex,
            text: signed ? `-${bodyText}` : bodyText,
            multiplicity: 1,
            value: cxScale(cxAdd3(cx3(negB.toNumber()), cxScale(s, sign)), 1 / twoA.toNumber()),
            rational: null
          });
          continue;
        }
        const numTex = `${negB.tex()} ${sign > 0 ? "+" : "-"} ${termTex}`;
        const numText = `${negB} ${sign > 0 ? "+" : "-"} ${termText}`;
        out.push({
          tex: twoA.isOne() ? numTex : `\\frac{${numTex}}{${twoA.tex()}}`,
          text: twoA.isOne() ? numText : `(${numText})/(${twoA})`,
          multiplicity: 1,
          value: cxScale(cxAdd3(cx3(negB.toNumber()), cxScale(s, sign)), 1 / twoA.toNumber()),
          rational: null
        });
      }
    }
  } else if (remDeg === 3) {
    const [d, c, b, a] = coeffs;
    const exprs = cubicRootExpressions(Poly.constant(a), Poly.constant(b), Poly.constant(c), Poly.constant(d));
    const A = b.div(a).toNumber(), B = c.div(a).toNumber(), C = d.div(a).toNumber();
    const p = B - A * A / 3;
    const q = 2 * A ** 3 / 27 - A * B / 3 + C;
    const delta = (q / 2) ** 2 + (p / 3) ** 3;
    const shift = -A / 3;
    let values;
    if (p === 0) {
      const base = cxCubert(cx3(-q));
      const omega = cx3(-1 / 2, Math.sqrt(3) / 2);
      values = [base, cxMul3(omega, base), cxMul3(cxMul3(omega, omega), base)].map((y) => cxAdd3(cx3(shift), y));
    } else if (delta === 0) {
      const u = Math.cbrt(-q / 2);
      values = [cx3(shift + 2 * u), cx3(shift - u)];
    } else {
      const sq = cxSqrt2(cx3(delta));
      const u = cxCubert(cxAdd3(cx3(-q / 2), sq));
      const w = cxCubert(cxAdd3(cx3(-q / 2), cxScale(sq, -1)));
      const omega = cx3(-1 / 2, Math.sqrt(3) / 2);
      const omega2 = cxMul3(omega, omega);
      values = [
        cxAdd3(u, w),
        cxAdd3(cxMul3(omega, u), cxMul3(omega2, w)),
        cxAdd3(cxMul3(omega2, u), cxMul3(omega, w))
      ].map((y) => cxAdd3(cx3(shift), y));
    }
    exprs.forEach((e, i) => {
      out.push({ ...e, value: values[i], rational: null });
    });
  }
  return out;
}
function substituteLambda(p, ev) {
  const terms = p.sortedTerms();
  if (!terms.length)
    return { tex: "0", text: "0" };
  const partsTex = [];
  const partsText = [];
  for (const [k, coeff] of terms) {
    const e = parseKey(k).get("lambda") ?? 0;
    const neg = coeff.sign() < 0;
    const abs = neg ? coeff.neg() : coeff;
    const rest = parseKey(k);
    rest.delete("lambda");
    const restPoly = new Poly;
    restPoly.terms.set(monoKey(rest), abs);
    const restTex = rest.size ? restPoly.tex() : "";
    const restText = rest.size ? restPoly.toString() : "";
    let bodyTex, bodyText;
    if (e === 0) {
      bodyTex = rest.size ? restTex : abs.tex();
      bodyText = rest.size ? restText : abs.toString();
    } else {
      const powTex = e === 1 ? `\\left(${ev.tex}\\right)` : `\\left(${ev.tex}\\right)^{${e}}`;
      const powText = e === 1 ? `(${ev.text})` : `(${ev.text})^${e}`;
      bodyTex = rest.size ? `${restTex}${powTex}` : abs.isOne() ? powTex : `${abs.tex()}${powTex}`;
      bodyText = rest.size ? `${restText}*${powText}` : abs.isOne() ? powText : `${abs}*${powText}`;
    }
    partsTex.push(partsTex.length === 0 ? neg ? `-${bodyTex}` : bodyTex : neg ? `- ${bodyTex}` : `+ ${bodyTex}`);
    partsText.push(partsText.length === 0 ? neg ? `-${bodyText}` : bodyText : neg ? `- ${bodyText}` : `+ ${bodyText}`);
  }
  return { tex: partsTex.join(" "), text: partsText.join(" ") };
}
function evalLambdaPoly(p, value) {
  let acc = cx3(0);
  for (const [k, coeff] of p.terms) {
    const m = parseKey(k);
    const e = m.get("lambda") ?? 0;
    let term = cx3(coeff.toNumber());
    if (m.get("i") === 1)
      term = cxMul3(term, cx3(0, 1));
    for (let i = 0;i < e; i++)
      term = cxMul3(term, value);
    acc = cxAdd3(acc, term);
  }
  return acc;
}
function adjugate(rows) {
  const lambda = Poly.variable("lambda");
  const m = rows.map((row, i) => row.map((e, j) => i === j ? e.sub(lambda) : e));
  return m.map((_, i) => m.map((__, j) => {
    const minor = m.filter((_, r) => r !== j).map((row) => row.filter((_, c) => c !== i));
    const det = minor.length ? matrixDeterminant(minor) : Poly.constant(R1);
    return (i + j) % 2 ? det.neg() : det;
  }));
}
function numericEigen(rows) {
  const n = rows.length;
  const charPoly = characteristicPolynomial(rows);
  const coeffs = Array.from({ length: n + 1 }, () => R0);
  for (const [k, c] of charPoly.terms)
    coeffs[parseKey(k).get("lambda") ?? 0] = c;
  const values = numericEigenvalues(coeffs);
  const numeric = rows.map((row) => row.map((e) => e.constantValue()));
  const adj = adjugate(rows);
  const pairs = [];
  for (const ev of values) {
    const eigenvalue = {
      tex: ev.tex,
      text: ev.text,
      multiplicity: ev.multiplicity,
      approx: ev.value
    };
    if (ev.rational !== null) {
      const shifted = numeric.map((row, i) => row.map((e, j) => i === j ? e.sub(ev.rational) : e));
      const basis = nullspaceBasis(shifted);
      for (const v of basis) {
        pairs.push({
          eigenvalue,
          eigenvector: {
            tex: texMatrix(v.map((x) => [{ tex: x.tex() }])),
            text: `[${v.map((x) => x.toString()).join(", ")}]`,
            approx: v.map((x) => ({ re: x.toNumber(), im: 0 }))
          },
          note: "free variable set to 1"
        });
      }
      if (basis.length < ev.multiplicity && pairs.length)
        pairs[pairs.length - 1].note = `free variable set to 1; geometric multiplicity ${basis.length} < algebraic ` + `multiplicity ${ev.multiplicity} (defective, not diagonalizable)`;
    } else {
      let best = 0, bestNorm = -1;
      for (let col = 0;col < n; col++) {
        let norm = 0;
        for (let i = 0;i < n; i++) {
          const z = evalLambdaPoly(adj[i][col], ev.value);
          norm += z.re * z.re + z.im * z.im;
        }
        if (norm > bestNorm) {
          bestNorm = norm;
          best = col;
        }
      }
      const vector = adj.map((row) => substituteLambda(row[best], eigenvalue));
      pairs.push({
        eigenvalue,
        eigenvector: {
          tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
          text: `[${vector.map((x) => x.text).join(", ")}]`,
          approx: adj.map((row) => evalLambdaPoly(row[best], ev.value))
        },
        note: "adjugate column, not normalized"
      });
    }
  }
  return {
    characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
    eigenvalues: values.map(({ tex, text, multiplicity, value }) => ({
      tex,
      text,
      multiplicity,
      approx: value
    })),
    pairs
  };
}
function complexEigen(rows) {
  const n = rows.length;
  const charPoly = characteristicPolynomial(rows);
  const entries = rows.map((row) => row.map((e) => gaussianValue(e)));
  const gAdd = (x, y) => ({
    re: x.re.add(y.re),
    im: x.im.add(y.im)
  });
  const gSub = (x, y) => ({
    re: x.re.sub(y.re),
    im: x.im.sub(y.im)
  });
  const gMul = (x, y) => ({
    re: x.re.mul(y.re).sub(x.im.mul(y.im)),
    im: x.re.mul(y.im).add(x.im.mul(y.re))
  });
  const gNum = (x) => cx3(x.re.toNumber(), x.im.toNumber());
  const eigenvalues = [];
  if (n === 1) {
    const e = entries[0][0];
    const f = formatGaussian(e);
    eigenvalues.push({ tex: f.tex, text: f.text, multiplicity: 1, value: gNum(e) });
  } else if (n === 2) {
    const [[a, b], [c, d]] = entries;
    const trace = gAdd(a, d);
    const disc = gAdd(gMul(gSub(a, d), gSub(a, d)), gMul(gMul(b, c), { re: Rat.of(4), im: R0 }));
    const two = { re: Rat.of(2), im: R0 };
    if (disc.re.isZero() && disc.im.isZero()) {
      const root = gaussianDiv(trace, two);
      const f = formatGaussian(root);
      eigenvalues.push({ tex: f.tex, text: f.text, multiplicity: 2, value: gNum(root) });
    } else {
      const root = sqrtGaussianValue(disc);
      const discNum = gNum(disc);
      const sqrtNum = cxSqrt2(discNum);
      for (const sign of [1, -1]) {
        const value = cxScale(cxAdd3(gNum(trace), cxScale(sqrtNum, sign)), 0.5);
        if (root !== null) {
          const ev = gaussianDiv(sign > 0 ? gAdd(trace, root) : gSub(trace, root), two);
          const f = formatGaussian(ev);
          eigenvalues.push({ tex: f.tex, text: f.text, multiplicity: 1, value });
        } else {
          const sqrtDisc = sqrtGaussianExact(disc);
          const traceF = formatGaussian(trace);
          eigenvalues.push({
            tex: `\\frac{${traceF.tex} ${sign > 0 ? "+" : "-"} \\left(${sqrtDisc.tex}\\right)}{2}`,
            text: `((${traceF.text}) ${sign > 0 ? "+" : "-"} (${sqrtDisc.text}))/2`,
            multiplicity: 1,
            value
          });
        }
      }
    }
  } else {
    const coeff = (e) => {
      const out = { re: R0, im: R0 };
      for (const [k, coeff] of charPoly.terms) {
        const m = parseKey(k);
        if ((m.get("lambda") ?? 0) !== e)
          continue;
        if (m.get("i") === 1)
          out.im = coeff;
        else
          out.re = coeff;
      }
      return out;
    };
    const [c0, c1, c2, c3] = [coeff(0), coeff(1), coeff(2), coeff(3)];
    const exprs = cubicRootExpressions(gaussianPoly(c3), gaussianPoly(c2), gaussianPoly(c1), gaussianPoly(c0));
    const A = cxDiv3(gNum(c2), gNum(c3)), B = cxDiv3(gNum(c1), gNum(c3)), C = cxDiv3(gNum(c0), gNum(c3));
    const p = cxSub2(B, cxScale(cxMul3(A, A), 1 / 3));
    const q = cxAdd3(cxSub2(cxScale(cxMul3(cxMul3(A, A), A), 2 / 27), cxScale(cxMul3(A, B), 1 / 3)), C);
    const shift = cxScale(A, -1 / 3);
    const omega = cx3(-0.5, Math.sqrt(3) / 2);
    const omega2 = cxMul3(omega, omega);
    let values;
    if (p.re === 0 && p.im === 0) {
      const base = cxCubert(cxScale(q, -1));
      values = [base, cxMul3(omega, base), cxMul3(omega2, base)].map((y) => cxAdd3(shift, y));
    } else {
      const delta = cxAdd3(cxMul3(cxScale(q, 0.5), cxScale(q, 0.5)), cxMul3(cxMul3(cxScale(p, 1 / 3), cxScale(p, 1 / 3)), cxScale(p, 1 / 3)));
      if (delta.re === 0 && delta.im === 0) {
        const u = cxCubert(cxScale(q, -0.5));
        values = [cxAdd3(shift, cxScale(u, 2)), cxSub2(shift, u)];
      } else {
        const u = cxCubert(cxAdd3(cxScale(q, -0.5), cxSqrt2(delta)));
        const v = cxDiv3(cxScale(p, -1 / 3), u);
        values = [
          cxAdd3(u, v),
          cxAdd3(cxMul3(omega, u), cxMul3(omega2, v)),
          cxAdd3(cxMul3(omega2, u), cxMul3(omega, v))
        ].map((y) => cxAdd3(shift, y));
      }
    }
    exprs.forEach((e, i) => {
      eigenvalues.push({ ...e, value: values[i] });
    });
  }
  const adj = adjugate(rows);
  const pairs = eigenvalues.map((ev) => {
    const eigenvalue = {
      tex: ev.tex,
      text: ev.text,
      multiplicity: ev.multiplicity,
      approx: ev.value
    };
    let best = 0, bestNorm = -1;
    for (let col = 0;col < n; col++) {
      let norm = 0;
      for (let i = 0;i < n; i++) {
        const z = evalLambdaPoly(adj[i][col], ev.value);
        norm += z.re * z.re + z.im * z.im;
      }
      if (norm > bestNorm) {
        bestNorm = norm;
        best = col;
      }
    }
    const vector = adj.map((row) => substituteLambda(row[best], eigenvalue));
    return {
      eigenvalue,
      eigenvector: {
        tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
        text: `[${vector.map((x) => x.text).join(", ")}]`,
        approx: adj.map((row) => evalLambdaPoly(row[best], ev.value))
      },
      note: "adjugate column, not normalized"
    };
  });
  return {
    characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
    eigenvalues: eigenvalues.map(({ tex, text, multiplicity, value }) => ({
      tex,
      text,
      multiplicity,
      approx: value
    })),
    pairs
  };
}
function symbolicEigen(rows) {
  const n = rows.length;
  const charPoly = characteristicPolynomial(rows);
  const result = {
    characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
    eigenvalues: [],
    pairs: []
  };
  if (n === 1) {
    const e = rows[0][0];
    const eigenvalue = { tex: e.tex(), text: e.toString(), multiplicity: 1 };
    result.eigenvalues = [eigenvalue];
    result.pairs = [{ eigenvalue, eigenvector: { tex: texMatrix([[{ tex: "1" }]]), text: "[1]" } }];
    return result;
  }
  if (n === 2) {
    const [[a, b], [c, d]] = rows;
    const trace = a.add(d);
    const disc = a.sub(d).pow(2).add(b.mul(c).scale(Rat.of(4)));
    const adj = adjugate(rows);
    if (disc.isZero()) {
      const eigenvalue = {
        tex: `\\frac{${trace.tex()}}{2}`,
        text: `(${trace.toString()})/2`,
        multiplicity: 2
      };
      const vector = adj.map((row) => substituteLambda(row[0], eigenvalue));
      result.eigenvalues = [eigenvalue];
      result.pairs = [
        {
          eigenvalue,
          eigenvector: {
            tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
            text: `[${vector.map((x) => x.text).join(", ")}]`
          },
          note: "adjugate column, not normalized; if it is the zero vector the matrix is a " + "scalar multiple of the identity or defective (geometric multiplicity 1)"
        }
      ];
      return result;
    }
    for (const sign of [1, -1]) {
      const eigenvalue = {
        tex: `\\frac{${trace.tex()} ${sign > 0 ? "+" : "-"} \\sqrt{${disc.tex()}}}{2}`,
        text: `((${trace.toString()}) ${sign > 0 ? "+" : "-"} sqrt(${disc.toString()}))/2`,
        multiplicity: 1
      };
      const vector = adj.map((row) => substituteLambda(row[0], eigenvalue));
      result.eigenvalues.push(eigenvalue);
      result.pairs.push({
        eigenvalue,
        eigenvector: {
          tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
          text: `[${vector.map((x) => x.text).join(", ")}]`
        },
        note: "adjugate column, not normalized; if it is the zero vector, use the other " + "adjugate column instead"
      });
    }
    return result;
  }
  if (n === 3) {
    const coeff = (e) => {
      const out = new Poly;
      for (const [k, coeff] of charPoly.terms) {
        const m = parseKey(k);
        if ((m.get("lambda") ?? 0) !== e)
          continue;
        m.delete("lambda");
        out.terms.set(monoKey(m), coeff);
      }
      return out;
    };
    const exprs = cubicRootExpressions(coeff(3), coeff(2), coeff(1), coeff(0));
    result.eigenvalues = exprs.map((e) => ({
      tex: e.tex,
      text: e.text,
      multiplicity: e.multiplicity
    }));
    result.pairs = result.eigenvalues.map((eigenvalue) => ({
      eigenvalue,
      eigenvector: null,
      note: "eigenvector not written out for a symbolic 3x3 matrix"
    }));
    return result;
  }
  result.note = "eigenvalues and eigenvectors are not implemented for 4x4 matrices";
  return result;
}
function eigen(rows) {
  const n = rows.length;
  if (n > 4 || rows.some((r) => r.length !== n))
    throw new CasError("matrix must be square, at most 4x4");
  const numeric = rows.every((row) => row.every((e) => e.constantValue() !== null));
  if (numeric && n <= 3)
    return numericEigen(rows);
  const gaussian = rows.every((row) => row.every((e) => gaussianValue(e) !== null));
  if (gaussian && n <= 3)
    return complexEigen(rows);
  if (numeric) {
    const charPoly = characteristicPolynomial(rows);
    return {
      characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
      eigenvalues: [],
      pairs: [],
      note: "eigenvalues and eigenvectors are not implemented for 4x4 matrices"
    };
  }
  return symbolicEigen(rows);
}
function matrixTex(rows) {
  return `\\begin{pmatrix}${rows.map((r) => r.map((e) => e.tex()).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
}
function matrixText(rows) {
  return `[[${rows.map((r) => r.map((e) => e.toString()).join(",")).join("],[")}]]`;
}
function parseMatrixLiteral(s) {
  const rows = splitTop(s.slice(1, -1)).map((row) => {
    const r = row.trim();
    if (!r.startsWith("[") || !r.endsWith("]"))
      throw new CasError("matrix input looks like [[1,2],[3,4]]");
    return splitTop(r.slice(1, -1)).map((e) => toPoly(parse(e.trim())));
  });
  const cols = rows[0]?.length ?? 0;
  if (rows.length > 4 || cols > 4 || rows.some((r) => r.length !== cols))
    throw new CasError("matrix must be at most 4x4 with equal row lengths");
  return rows;
}
function matInverse(rows) {
  const n = rows.length;
  if (rows.some((r) => r.length !== n))
    throw new CasError("inverse needs a square matrix");
  const det = matrixDeterminant(rows).constantValue();
  if (det === null || det.isZero())
    throw new CasError("matrix is not invertible (determinant is zero or symbolic)");
  return rows.map((_, i) => rows.map((__, j) => {
    const minor = rows.filter((_, r) => r !== j).map((row) => row.filter((_, c) => c !== i));
    const cof = minor.length ? matrixDeterminant(minor) : Poly.constant(R1);
    const signed = (i + j) % 2 ? cof.neg() : cof;
    return signed.scale(R1.div(det));
  }));
}
function matMul(a, b) {
  if ((a[0]?.length ?? 0) !== b.length)
    throw new CasError("matrix dimensions do not match for multiplication");
  return a.map((row) => b[0].map((_, j) => row.reduce((acc, e, k) => acc.add(e.mul(b[k][j])), Poly.zero())));
}
function evalMatrixExpression(input) {
  if (!input.includes("[["))
    return null;
  let pos = 0;
  const skip = () => {
    while (input[pos] === " ")
      pos++;
  };
  const peek = () => {
    skip();
    return input[pos] ?? "";
  };
  const shape = (rows) => `${rows.length}x${rows[0]?.length ?? 0}`;
  const addSub = (x, y, sign) => {
    if (x.kind === "scalar" && y.kind === "scalar")
      return { kind: "scalar", v: sign > 0 ? x.v.add(y.v) : x.v.sub(y.v) };
    if (x.kind !== "matrix" || y.kind !== "matrix" || shape(x.rows) !== shape(y.rows))
      throw new CasError("matrix dimensions do not match for addition/subtraction");
    return {
      kind: "matrix",
      rows: x.rows.map((row, i) => row.map((e, j) => sign > 0 ? e.add(y.rows[i][j]) : e.sub(y.rows[i][j])))
    };
  };
  const mul = (x, y) => {
    if (x.kind === "scalar" && y.kind === "scalar")
      return { kind: "scalar", v: x.v.mul(y.v) };
    if (x.kind === "scalar" && y.kind === "matrix")
      return { kind: "matrix", rows: y.rows.map((r) => r.map((e) => e.mul(x.v))) };
    if (x.kind === "matrix" && y.kind === "scalar")
      return { kind: "matrix", rows: x.rows.map((r) => r.map((e) => e.mul(y.v))) };
    if (x.kind === "matrix" && y.kind === "matrix")
      return { kind: "matrix", rows: matMul(x.rows, y.rows) };
    throw new CasError("invalid matrix multiplication");
  };
  function expr() {
    let v = term();
    for (;; ) {
      const c = peek();
      if (c === "+" || c === "-") {
        pos++;
        v = addSub(v, term(), c === "+" ? 1 : -1);
      } else
        return v;
    }
  }
  function term() {
    let v = factor();
    for (;; ) {
      const c = peek();
      if (c === "*") {
        pos++;
        v = mul(v, factor());
      } else if (c === "/") {
        pos++;
        const d = factor();
        if (d.kind !== "scalar")
          throw new CasError("cannot divide by a matrix");
        const dc = d.v.constantValue();
        if (dc === null || dc.isZero())
          throw new CasError("division by a zero/symbolic scalar");
        v = mul(v, { kind: "scalar", v: Poly.constant(R1.div(dc)) });
      } else if (c === "[" || c === "(" || /[0-9a-zA-Z]/.test(c)) {
        v = mul(v, factor());
      } else
        return v;
    }
  }
  function factor() {
    const c = peek();
    if (c === "-") {
      pos++;
      return mul({ kind: "scalar", v: Poly.constant(R1.neg()) }, factor());
    }
    if (c === "+") {
      pos++;
      return factor();
    }
    let v = atom();
    if (peek() === "^") {
      pos++;
      const e = factor();
      if (e.kind !== "scalar")
        throw new CasError("matrix exponent must be a scalar");
      const ec = e.v.constantValue();
      if (ec === null || ec.d !== 1n || ec.n > 10n || ec.n < -10n)
        throw new CasError("matrix exponent must be an integer between -10 and 10");
      const n = Number(ec.n);
      if (v.kind === "scalar") {
        let acc = Poly.constant(R1);
        for (let i = 0;i < Math.abs(n); i++)
          acc = acc.mul(v.v);
        if (n < 0) {
          const cst = acc.constantValue();
          if (cst === null || cst.isZero())
            throw new CasError("negative scalar power");
          acc = Poly.constant(R1.div(cst));
        }
        return { kind: "scalar", v: acc };
      }
      const rows = v.rows;
      if (rows.some((r) => r.length !== rows.length))
        throw new CasError("matrix power needs a square matrix");
      let base = n < 0 ? matInverse(rows) : rows;
      let acc = rows.map((row, i) => row.map((_, j) => Poly.constant(i === j ? R1 : R0)));
      for (let i = 0;i < Math.abs(n); i++)
        acc = matMul(acc, base);
      v = { kind: "matrix", rows: acc };
    }
    return v;
  }
  function atom() {
    const c = peek();
    if (c === "[") {
      let depth = 0;
      const start = pos;
      while (pos < input.length) {
        if (input[pos] === "[")
          depth++;
        else if (input[pos] === "]" && --depth === 0) {
          pos++;
          break;
        }
        pos++;
      }
      return { kind: "matrix", rows: parseMatrixLiteral(input.slice(start, pos)) };
    }
    if (c === "(") {
      pos++;
      const v = expr();
      if (peek() !== ")")
        throw new CasError("missing closing parenthesis");
      pos++;
      return v;
    }
    const match = /^[0-9]+(?:\.[0-9]+)?|^[a-zA-Z]/.exec(input.slice(pos));
    if (!match)
      throw new CasError(`unexpected character in matrix expression: ${c}`);
    pos += match[0].length;
    return { kind: "scalar", v: toPoly(parse(match[0])) };
  }
  const v = expr();
  if (peek() !== "")
    throw new CasError("unexpected trailing input in matrix expression");
  if (v.kind !== "matrix")
    return null;
  return { rows: v.rows, tex: matrixTex(v.rows), text: matrixText(v.rows) };
}

// packages/m/dist/numeric/plot.js
var PLOT_X_MIN = -5;
var PLOT_X_MAX = 5;
var PLOT_Y_LIMIT = 10;
var TRIG = new Set(["sin", "cos", "tan"]);
function containsTrigFunction(a) {
  switch (a.t) {
    case "num":
    case "var":
      return false;
    case "neg":
    case "fact":
      return containsTrigFunction(a.a);
    case "call":
      return TRIG.has(a.name) || containsTrigFunction(a.a) || (a.args?.some((x) => containsTrigFunction(x)) ?? false);
    default:
      return containsTrigFunction(a.a) || containsTrigFunction(a.b);
  }
}
function samplePlot(a, v) {
  const steps = 400;
  const points = [];
  for (let i = 0;i <= steps; i++) {
    const x = PLOT_X_MIN + (PLOT_X_MAX - PLOT_X_MIN) * i / steps;
    const y = approxValue(a, new Map([[v, x]]));
    if (y === null || !Number.isFinite(y) || Math.abs(y) > PLOT_Y_LIMIT) {
      if (points.length && points[points.length - 1] !== null)
        points.push(null);
    } else {
      points.push({ x, y });
    }
  }
  while (points.length && points[points.length - 1] === null)
    points.pop();
  return points;
}

// packages/m/dist/pods/pods.js
function derivativePod(v, exprTex, exprText, resultTex, resultText) {
  return {
    title: "Derivative",
    tex: `\\frac{d}{d${v}}\\left(${exprTex}\\right) = ${resultTex}`,
    text: `d/d${v} (${exprText}) = ${resultText}`
  };
}
function integralPod(v, exprTex, exprText, resultTex, resultText) {
  return {
    title: "Indefinite integral",
    tex: `\\int \\left(${exprTex}\\right) \\, d${v} = ${resultTex} + C`,
    text: `integral (${exprText}) d${v} = ${resultText} + C`
  };
}
function freeVariables(a, out = new Set) {
  if (a.t === "var") {
    if (a.name !== "pi" && a.name !== "tau" && a.name !== "phi" && a.name !== "e" && a.name !== "i")
      out.add(a.name);
  } else if (a.t === "call") {
    if ((a.name === "sum" || a.name === "product" || a.name === "limit") && a.args?.length) {
      const bound = a.args[1]?.t === "var" ? a.args[1].name : null;
      const inner = freeVariables(a.args[0]);
      for (const name of inner)
        if (name !== bound)
          out.add(name);
      a.args.slice(2).forEach((x) => freeVariables(x, out));
    } else {
      freeVariables(a.a, out);
      a.args?.forEach((x) => freeVariables(x, out));
    }
  } else if (a.t !== "num") {
    freeVariables(a.a, out);
    if ("b" in a)
      freeVariables(a.b, out);
  }
  return out;
}

// packages/m/dist/numeric/prime.js
var TWO_POW_64 = 1n << 64n;
var SMALL_PRIME_LIMIT = 1e7;
var WHEEL = 210;
var WHEEL_RESIDUES = [];
for (let r = 1;r < WHEEL; r++) {
  let a = r;
  let b = WHEEL;
  while (b !== 0)
    [a, b] = [b, a % b];
  if (a === 1)
    WHEEL_RESIDUES.push(r);
}
var WHEEL_PHI = WHEEL_RESIDUES.length;
var WHEEL_POS = new Int16Array(WHEEL).fill(-1);
WHEEL_RESIDUES.forEach((r, i) => {
  WHEEL_POS[r] = i;
});
var WHEEL_GAPS = WHEEL_RESIDUES.map((r, i) => WHEEL_RESIDUES[(i + 1) % WHEEL_PHI] + (i + 1 === WHEEL_PHI ? WHEEL : 0) - r);
var primeBitmap = null;
function bitmap() {
  if (primeBitmap !== null)
    return primeBitmap;
  const blocks = Math.floor(SMALL_PRIME_LIMIT / WHEEL) + 1;
  const bits = new Uint8Array(Math.ceil(blocks * WHEEL_PHI / 8));
  const indexOf = (n) => Math.floor(n / WHEEL) * WHEEL_PHI + WHEEL_POS[n % WHEEL];
  const isMarked = (n) => {
    const i = indexOf(n);
    return (bits[i >> 3] >> (i & 7) & 1) === 1;
  };
  for (let p = 11;p * p <= SMALL_PRIME_LIMIT; p += 2) {
    if (WHEEL_POS[p % WHEEL] < 0 || isMarked(p))
      continue;
    let q = p;
    let qi = WHEEL_POS[p % WHEEL];
    while (p * q <= SMALL_PRIME_LIMIT) {
      const i = indexOf(p * q);
      bits[i >> 3] |= 1 << (i & 7);
      q += WHEEL_GAPS[qi];
      qi = (qi + 1) % WHEEL_PHI;
    }
  }
  primeBitmap = bits;
  return bits;
}
function isSmallPrime(n) {
  if (n < 2)
    return false;
  if (n <= 7)
    return n === 2 || n === 3 || n === 5 || n === 7;
  const pos = WHEEL_POS[n % WHEEL];
  if (pos < 0)
    return false;
  const bits = bitmap();
  const i = Math.floor(n / WHEEL) * WHEEL_PHI + pos;
  return (bits[i >> 3] >> (i & 7) & 1) === 0;
}
function primePi(x) {
  const limit = Math.min(Math.floor(x), SMALL_PRIME_LIMIT);
  if (limit < 2)
    return 0;
  const bits = bitmap();
  let count = 0;
  for (const p of [2, 3, 5, 7])
    if (p <= limit)
      count++;
  let n = 11;
  let qi = WHEEL_POS[11];
  let i = Math.floor(n / WHEEL) * WHEEL_PHI + qi;
  while (n <= limit) {
    if ((bits[i >> 3] >> (i & 7) & 1) === 0)
      count++;
    n += WHEEL_GAPS[qi];
    qi = (qi + 1) % WHEEL_PHI;
    i++;
  }
  return count;
}
function smallPrimesUpTo(limit) {
  const cap = Math.min(Math.floor(limit), SMALL_PRIME_LIMIT);
  const primes = [];
  for (const p of [2, 3, 5, 7])
    if (p <= cap)
      primes.push(p);
  if (cap < 11)
    return primes;
  const bits = bitmap();
  let n = 11;
  let qi = WHEEL_POS[11];
  let i = Math.floor(n / WHEEL) * WHEEL_PHI + qi;
  while (n <= cap) {
    if ((bits[i >> 3] >> (i & 7) & 1) === 0)
      primes.push(n);
    n += WHEEL_GAPS[qi];
    qi = (qi + 1) % WHEEL_PHI;
    i++;
  }
  return primes;
}
var trialPrimes = null;
function smallTrialPrimes() {
  trialPrimes ??= smallPrimesUpTo(1000).map(BigInt);
  return trialPrimes;
}
function modNorm(a, n) {
  const r = a % n;
  return r < 0n ? r + n : r;
}
function modPow(base, exp, n) {
  let result = 1n;
  let b = modNorm(base, n);
  let e = exp;
  while (e > 0n) {
    if (e & 1n)
      result = result * b % n;
    b = b * b % n;
    e >>= 1n;
  }
  return result;
}
function gcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n)
    [x, y] = [y, x % y];
  return x;
}
function strongProbablePrime(n, base) {
  const a = modNorm(base, n);
  if (a === 0n)
    return true;
  let d = n - 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  let x = modPow(a, d, n);
  if (x === 1n || x === n - 1n)
    return true;
  for (let r = 1;r < s; r++) {
    x = x * x % n;
    if (x === n - 1n)
      return true;
  }
  return false;
}
function jacobi(a0, n) {
  let a = modNorm(a0, n);
  let m = n;
  let result = 1;
  while (a !== 0n) {
    while ((a & 1n) === 0n) {
      a >>= 1n;
      const m8 = m % 8n;
      if (m8 === 3n || m8 === 5n)
        result = -result;
    }
    [a, m] = [m, a];
    if (a % 4n === 3n && m % 4n === 3n)
      result = -result;
    a %= m;
  }
  return m === 1n ? result : 0;
}
function halfMod(x, n) {
  const r = modNorm(x, n);
  return (r & 1n) === 0n ? r / 2n : (r + n) / 2n;
}
function strongLucasProbablePrime(n) {
  let dParam = 5n;
  for (;; ) {
    const j = jacobi(dParam, n);
    if (j === -1)
      break;
    if (j === 0)
      return false;
    dParam = dParam > 0n ? -(dParam + 2n) : -(dParam - 2n);
  }
  const p = 1n;
  const q = (1n - dParam) / 4n;
  let d = n + 1n;
  let s = 0;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  let u = 1n;
  let v = p;
  let qk = modNorm(q, n);
  const bits = d.toString(2);
  for (let i = 1;i < bits.length; i++) {
    u = u * v % n;
    v = modNorm(v * v - 2n * qk, n);
    qk = qk * qk % n;
    if (bits[i] === "1") {
      const uNext = halfMod(p * u + v, n);
      const vNext = halfMod(dParam * u + p * v, n);
      u = uNext;
      v = vNext;
      qk = qk * q % n;
      qk = modNorm(qk, n);
    }
  }
  if (u === 0n || v === 0n)
    return true;
  for (let r = 1;r < s; r++) {
    v = modNorm(v * v - 2n * qk, n);
    qk = qk * qk % n;
    if (v === 0n)
      return true;
  }
  return false;
}
var BASES_64 = [2n, 325n, 9375n, 28178n, 450775n, 9780504n, 1795265022n];
function primality(n0) {
  const n = n0 < 0n ? -n0 : n0;
  if (n < 2n)
    return "composite";
  if (n <= BigInt(SMALL_PRIME_LIMIT))
    return isSmallPrime(Number(n)) ? "prime" : "composite";
  for (const p of smallTrialPrimes()) {
    if (n % p === 0n)
      return "composite";
  }
  if (n < TWO_POW_64) {
    return BASES_64.every((a) => strongProbablePrime(n, a)) ? "prime" : "composite";
  }
  const root = isqrt(n);
  if (root * root === n)
    return "composite";
  if (!strongProbablePrime(n, 2n))
    return "composite";
  if (!strongLucasProbablePrime(n))
    return "composite";
  for (const a of [3n, 5n, 7n, 11n, 13n])
    if (!strongProbablePrime(n, a))
      return "composite";
  return "probable-prime";
}
var filterPrimes = null;
function adjacentPrimeSegmented(start, dir, maxSpan) {
  filterPrimes ??= smallPrimesUpTo(1e5).filter((p) => p > 2);
  const blockSpan = 1e4;
  let searched = 0;
  let edge = start;
  while (searched < maxSpan) {
    const span = Math.min(blockSpan, maxSpan - searched);
    let lo;
    let hi;
    if (dir === 1) {
      lo = edge + 1n;
      if ((lo & 1n) === 0n)
        lo += 1n;
      hi = edge + BigInt(span);
      if ((hi & 1n) === 0n)
        hi -= 1n;
    } else {
      hi = edge - 1n;
      if ((hi & 1n) === 0n)
        hi -= 1n;
      lo = edge - BigInt(span);
      if ((lo & 1n) === 0n)
        lo += 1n;
    }
    if (lo <= hi && hi >= 3n) {
      if (lo < 3n)
        lo = 3n;
      const count = Number((hi - lo) / 2n) + 1;
      const composite = new Uint8Array(count);
      for (const p of filterPrimes) {
        const pBig = BigInt(p);
        const r = lo % pBig;
        let m = r === 0n ? lo : lo + (pBig - r);
        if ((m & 1n) === 0n)
          m += pBig;
        if (m === pBig)
          m += 2n * pBig;
        for (let k = Number((m - lo) / 2n);k < count; k += p)
          composite[k] = 1;
      }
      for (let k = 0;k < count; k++) {
        const idx = dir === 1 ? k : count - 1 - k;
        if (composite[idx] === 1)
          continue;
        const candidate = lo + 2n * BigInt(idx);
        if (!strongProbablePrime(candidate, 2n))
          continue;
        const kind = primality(candidate);
        if (kind !== "composite")
          return { prime: candidate, proven: kind === "prime", complete: true };
      }
    }
    searched += span;
    edge += BigInt(dir * span);
    if (dir === -1 && edge <= 2n)
      break;
  }
  return { prime: null, proven: true, complete: false };
}
function previousPrime(n, maxSpan = 1e6) {
  if (n <= 2n)
    return { prime: null, proven: true, complete: true };
  if (n - 1n <= BigInt(SMALL_PRIME_LIMIT)) {
    for (let c = Number(n) - 1;c >= 2; c--)
      if (isSmallPrime(c))
        return { prime: BigInt(c), proven: true, complete: true };
    return { prime: null, proven: true, complete: true };
  }
  return adjacentPrimeSegmented(n, -1, maxSpan);
}
function nextPrime(n, maxSpan = 1e6) {
  if (n < 2n)
    return { prime: 2n, proven: true, complete: true };
  if (n + 1n <= BigInt(SMALL_PRIME_LIMIT)) {
    for (let c = Number(n) + 1;c <= SMALL_PRIME_LIMIT; c++)
      if (isSmallPrime(c))
        return { prime: BigInt(c), proven: true, complete: true };
    return adjacentPrimeSegmented(BigInt(SMALL_PRIME_LIMIT), 1, maxSpan);
  }
  return adjacentPrimeSegmented(n, 1, maxSpan);
}
function makeRandom(seed) {
  let state = seed & (1n << 64n) - 1n;
  return () => {
    state = state + 0x9e3779b97f4a7c15n & (1n << 64n) - 1n;
    let z = state;
    z = (z ^ z >> 30n) * 0xbf58476d1ce4e5b9n & (1n << 64n) - 1n;
    z = (z ^ z >> 27n) * 0x94d049bb133111ebn & (1n << 64n) - 1n;
    return z ^ z >> 31n;
  };
}
function pollardBrent(n, budget, attempt) {
  if (n % 2n === 0n)
    return 2n;
  const random = makeRandom(n + BigInt(attempt) * 0x2545f4914f6cdd1dn);
  const y0 = 1n + random() % (n - 1n);
  const c = 1n + random() % (n - 1n);
  const f = (x) => (x * x + c) % n;
  const batch = 128;
  let y = y0;
  let r = 1;
  let g = 1n;
  let x = 0n;
  let ys = 0n;
  while (g === 1n) {
    x = y;
    for (let i = 0;i < r; i++) {
      if (budget[0]-- <= 0)
        return null;
      y = f(y);
    }
    let k = 0;
    while (k < r && g === 1n) {
      ys = y;
      let prod = 1n;
      const take = Math.min(batch, r - k);
      for (let i = 0;i < take; i++) {
        if (budget[0]-- <= 0)
          return null;
        y = f(y);
        prod = prod * (x > y ? x - y : y - x) % n;
      }
      g = gcd(prod, n);
      k += batch;
    }
    r *= 2;
  }
  if (g === n) {
    do {
      if (budget[0]-- <= 0)
        return null;
      ys = f(ys);
      g = gcd(x > ys ? x - ys : ys - x, n);
    } while (g === 1n);
  }
  return g === n ? null : g;
}
function factorInteger(n0, maxIterations = 4000000) {
  let rest = n0 < 0n ? -n0 : n0;
  const counts = new Map;
  const add = (p) => {
    counts.set(p, (counts.get(p) ?? 0) + 1);
  };
  if (rest < 2n)
    return { factors: [], complete: true, proven: true, unfactored: null };
  for (const p of smallTrialPrimes()) {
    if (p * p > rest)
      break;
    while (rest % p === 0n) {
      add(p);
      rest /= p;
    }
  }
  const budget = [maxIterations];
  let proven = true;
  let unfactored = null;
  const stack = rest > 1n ? [rest] : [];
  while (stack.length > 0) {
    const m = stack.pop();
    if (m === 1n)
      continue;
    const kind = primality(m);
    if (kind !== "composite") {
      if (kind === "probable-prime")
        proven = false;
      add(m);
      continue;
    }
    let divisor = null;
    for (let attempt = 0;divisor === null && budget[0] > 0 && attempt < 16; attempt++)
      divisor = pollardBrent(m, budget, attempt);
    if (divisor === null) {
      unfactored = unfactored === null ? m : unfactored * m;
      continue;
    }
    stack.push(divisor, m / divisor);
  }
  const factors = [...counts.entries()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  return { factors, complete: unfactored === null, proven, unfactored };
}

// packages/m/dist/calculus/ode.js
var R02 = Rat.of(0);
var R12 = Rat.of(1);
var num = (v) => ({ t: "num", v: typeof v === "number" ? Rat.of(v) : v });
var vr = (name) => ({ t: "var", name });
var add = (a, b) => simplifyAst({ t: "add", a, b });
var sub = (a, b) => simplifyAst({ t: "sub", a, b });
var mul = (a, b) => simplifyAst({ t: "mul", a, b });
var div = (a, b) => simplifyAst({ t: "div", a, b });
var pow = (a, b) => simplifyAst({ t: "pow", a, b });
var call = (name, a) => ({ t: "call", name, a });
var neg = (a) => simplifyAst({ t: "neg", a });
var isZeroAst = (a) => a.t === "num" && a.v.isZero();
function addTerm(p, key, c) {
  const next = (p.terms.get(key) ?? R02).add(c);
  if (next.isZero())
    p.terms.delete(key);
  else
    p.terms.set(key, next);
}
function polyAst2(p) {
  let acc = num(R02);
  for (const [key, c] of p.sortedTerms()) {
    const abs = c.sign() < 0 ? c.neg() : c;
    let term = num(abs);
    for (const [name, e] of parseKey(key)) {
      const atom = /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name) ? vr(name) : parse(name);
      term = mul(term, e === 1 ? atom : pow(atom, num(e)));
    }
    acc = c.sign() < 0 ? sub(acc, term) : add(acc, term);
  }
  return acc;
}
function constRat2(a) {
  const s = simplifyAst(a);
  return s.t === "num" ? s.v : null;
}
function polyConst(p) {
  return p.constantValue();
}
function sqrtRat(r) {
  if (r.sign() < 0)
    return mul(sqrtRat(r.neg()), vr("i"));
  let { n, d } = r, coeffN = 1n, coeffD = 1n;
  for (let p = 2n;p * p <= n; p++)
    while (n % (p * p) === 0n) {
      n /= p * p;
      coeffN *= p;
    }
  for (let p = 2n;p * p <= d; p++)
    while (d % (p * p) === 0n) {
      d /= p * p;
      coeffD *= p;
    }
  const coeff = new Rat(coeffN, coeffD);
  const radicand = n * d;
  const total = coeff.div(Rat.of(Number(d)));
  return mul(num(total), radicand === 1n ? num(R12) : call("sqrt", num(Rat.of(Number(radicand)))));
}
function ratSolve(matrix, rhs) {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0, row = 0;col < n && row < n; col++, row++) {
    let pivot = -1;
    for (let i = row;i < n; i++)
      if (!a[i][col].isZero()) {
        pivot = i;
        break;
      }
    if (pivot < 0)
      return null;
    [a[row], a[pivot]] = [a[pivot], a[row]];
    const pv = a[row][col];
    for (let j = col;j <= n; j++)
      a[row][j] = a[row][j].div(pv);
    for (let i = 0;i < n; i++) {
      if (i === row || a[i][col].isZero())
        continue;
      const f = a[i][col];
      for (let j = col;j <= n; j++)
        a[i][j] = a[i][j].sub(f.mul(a[row][j]));
    }
  }
  return a.map((row) => row[n]);
}
function splitTopLevel(s) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0;i < s.length; i++) {
    const ch = s[i];
    if (ch === "(" || ch === "[")
      depth++;
    else if (ch === ")" || ch === "]")
      depth--;
    else if (ch === "," && depth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(s.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}
function placeholder(s, v) {
  return s.replaceAll(`d^2y/d${v}^2`, "V").replaceAll(`dy/d${v}`, "U").replace(/y'''/g, "W").replace(/y''/g, "V").replace(/y'/g, "U").replace(new RegExp(`y\\(\\s*${v}\\s*\\)`, "g"), "y");
}
function diffOde(a, v) {
  switch (a.t) {
    case "num":
      return num(R02);
    case "var":
      if (a.name === v)
        return num(R12);
      if (a.name === "y")
        return vr("U");
      if (a.name === "U")
        return vr("V");
      if (a.name === "V")
        return vr("W");
      return num(R02);
    case "neg":
      return neg(diffOde(a.a, v));
    case "add":
    case "sub":
      return simplifyAst({ t: a.t, a: diffOde(a.a, v), b: diffOde(a.b, v) });
    case "mul":
      return add(mul(diffOde(a.a, v), a.b), mul(a.a, diffOde(a.b, v)));
    case "div":
      return div(sub(mul(diffOde(a.a, v), a.b), mul(a.a, diffOde(a.b, v))), pow(a.b, num(2)));
    case "pow": {
      const e = constRat2(a.b);
      if (e !== null)
        return mul(mul(num(e), pow(a.a, num(e.sub(R12)))), diffOde(a.a, v));
      return astDerivative(a, v);
    }
    case "call":
      return mul(astDerivative(call(a.name, vr(v)), v), diffOde(a.a, v));
    default:
      return num(R02);
  }
}
function rationalAst(a) {
  switch (a.t) {
    case "div": {
      const x = rationalAst(a.a), y = rationalAst(a.b);
      return { num: mul(x.num, y.den), den: mul(x.den, y.num) };
    }
    case "mul": {
      const x = rationalAst(a.a), y = rationalAst(a.b);
      return { num: mul(x.num, y.num), den: mul(x.den, y.den) };
    }
    case "add":
    case "sub": {
      const x = rationalAst(a.a), y = rationalAst(a.b);
      const numPart = a.t === "add" ? add(mul(x.num, y.den), mul(y.num, x.den)) : sub(mul(x.num, y.den), mul(y.num, x.den));
      return { num: numPart, den: mul(x.den, y.den) };
    }
    case "neg": {
      const x = rationalAst(a.a);
      return { num: neg(x.num), den: x.den };
    }
    case "pow": {
      const e = constRat2(a.b);
      if (e !== null && e.d === 1n) {
        const x = rationalAst(a.a);
        const n = Number(e.n);
        return n >= 0 ? { num: pow(x.num, num(n)), den: pow(x.den, num(n)) } : { num: pow(x.den, num(-n)), den: pow(x.num, num(-n)) };
      }
      return { num: a, den: num(R12) };
    }
    default:
      return { num: a, den: num(R12) };
  }
}
function linearOde(equation, v) {
  const eq = equation.indexOf("=");
  if (eq < 0)
    return null;
  let lhsText = equation.slice(0, eq).trim();
  const rhsText = equation.slice(eq + 1).trim();
  const outer = lhsText.match(/^\((.*)\)'\s*(?:\/\s*(.+))?$/s);
  let lhs;
  if (outer && /y'/.test(outer[1])) {
    lhs = diffOde(parse(placeholder(outer[1], v)), v);
    if (outer[2])
      lhs = div(lhs, parse(placeholder(outer[2], v)));
  } else
    lhs = parse(placeholder(lhsText, v));
  const rhs = parse(placeholder(rhsText, v));
  const diff = sub(lhs, rhs);
  let poly;
  try {
    poly = toPoly(rationalAst(diff).num);
  } catch {
    return null;
  }
  const names = ["y", "U", "V", "W"];
  const coeffs = [new Poly, new Poly, new Poly, new Poly];
  const rest = new Poly;
  for (const [key, c] of poly.terms) {
    const mono = parseKey(key);
    const yFactors = names.filter((name) => (mono.get(name) ?? 0) > 0);
    const yDegree = names.reduce((sum, name) => sum + (mono.get(name) ?? 0), 0);
    if (yDegree > 1)
      return null;
    const target = yFactors.length === 1 ? coeffs[names.indexOf(yFactors[0])] : rest;
    const reduced = new Map(mono);
    if (yFactors.length === 1)
      reduced.delete(yFactors[0]);
    const reducedKey = [...reduced.entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([name, e]) => `${name}\x02${e}`).join("\x01");
    addTerm(target, reducedKey, c);
  }
  let order = 3;
  while (order > 0 && coeffs[order].isZero())
    order--;
  if (order === 0)
    return null;
  const rhsPoly = new Poly;
  for (const [key, c] of rest.terms)
    addTerm(rhsPoly, key, c.neg());
  return { order, coeffs: coeffs.slice(0, order + 1), rhs: rhsPoly, v };
}
function equationTex(coeffs, variable) {
  const terms = [];
  for (let e = coeffs.length - 1;e >= 0; e--) {
    const c = coeffs[e];
    if (c.isZero())
      continue;
    const abs = c.sign() < 0 ? c.neg() : c;
    const factor = e === 0 ? "" : e === 1 ? variable : `${variable}^{${e}}`;
    const coeff = factor && abs.isOne() ? "" : texOf(num(abs));
    terms.push(`${terms.length === 0 ? c.sign() < 0 ? "-" : "" : c.sign() < 0 ? " - " : " + "}${coeff}${factor}`);
  }
  return terms.length ? terms.join("") : "0";
}
function simplifyExp(a) {
  const factors = [];
  const flatten = (x, sign) => {
    if (x.t === "mul") {
      flatten(x.a, sign);
      flatten(x.b, sign);
    } else if (x.t === "div") {
      flatten(x.a, sign);
      flatten(x.b, sign === 1 ? -1 : 1);
    } else
      factors.push({ ast: x, sign });
  };
  if (a.t === "mul" || a.t === "div") {
    flatten(a, 1);
    let exponent = num(R02);
    const rest = [];
    let denominator = num(R12);
    for (const { ast, sign } of factors) {
      const expArg = ast.t === "call" && ast.name === "exp" ? ast.a : ast.t === "pow" && ast.a.t === "var" && ast.a.name === "e" ? ast.b : null;
      if (expArg !== null)
        exponent = sign === 1 ? add(exponent, expArg) : sub(exponent, expArg);
      else if (sign === 1)
        rest.push(simplifyExp(ast));
      else
        denominator = mul(denominator, simplifyExp(ast));
    }
    try {
      exponent = polyAst2(toPoly(exponent));
    } catch {}
    let out = isZeroAst(exponent) ? num(R12) : pow(vr("e"), exponent);
    for (const factor of rest)
      out = mul(out, factor);
    return isZeroAst(sub(denominator, num(R12))) ? out : div(out, denominator);
  }
  switch (a.t) {
    case "call":
      return a.name === "exp" ? pow(vr("e"), simplifyExp(a.a)) : { ...a, a: simplifyExp(a.a) };
    case "add":
    case "sub":
    case "pow":
      return simplifyAst({ t: a.t, a: simplifyExp(a.a), b: simplifyExp(a.b) });
    case "neg":
      return neg(simplifyExp(a.a));
    default:
      return a;
  }
}
function simplifyPoly(a) {
  try {
    return polyAst2(toPoly(a));
  } catch {
    return a;
  }
}
function texOf(a) {
  return astTex(a);
}
function solutionTex(basis, particular, constants) {
  const terms = [];
  basis.forEach((b, i) => {
    const c = constants[i];
    if (c !== null && c !== undefined) {
      if (!c.isZero())
        terms.push(mul(num(c), b));
    } else
      terms.push(mul(vr(`C_${i + 1}`), b));
  });
  if (!isZeroAst(particular))
    terms.push(particular);
  if (terms.length === 0)
    return "0";
  return texOf(terms.reduce((acc, t) => add(acc, t)));
}
function solutionText(basis, particular, constants) {
  const terms = [];
  basis.forEach((b, i) => {
    const c = constants[i];
    if (c !== null && c !== undefined) {
      if (!c.isZero())
        terms.push(mul(num(c), b));
    } else
      terms.push(mul(vr(`C_${i + 1}`), b));
  });
  if (!isZeroAst(particular))
    terms.push(particular);
  if (terms.length === 0)
    return "0";
  return astText(terms.reduce((acc, t) => add(acc, t)));
}
function polynomialParticular(coeffs, rhs, v) {
  if (rhs.variables().some((name) => name !== v))
    return null;
  const degree = Math.max(0, rhs.degree());
  let mult = 0;
  while (mult < coeffs.length && coeffs[mult].isZero())
    mult++;
  const exponents = Array.from({ length: degree + 1 }, (_, i) => mult + i);
  const apply = (e) => {
    const out = new Poly;
    coeffs.forEach((c, order) => {
      if (c.isZero() || e < order)
        return;
      let falling = R12;
      for (let i = 0;i < order; i++)
        falling = falling.mul(Rat.of(e - i));
      const key = e - order === 0 ? "" : `${v}\x02${e - order}`;
      addTerm(out, key, c.mul(falling));
    });
    return out;
  };
  const rows = [];
  const target = [];
  for (let e = 0;e <= degree; e++) {
    rows.push(exponents.map((exp) => {
      const p = apply(exp);
      const key = e === 0 ? "" : `${v}\x02${e}`;
      return p.terms.get(key) ?? R02;
    }));
    target.push(rhs.terms.get(e === 0 ? "" : `${v}\x02${e}`) ?? R02);
  }
  const solved = ratSolve(rows, target);
  if (solved === null)
    return null;
  let particular = num(R02);
  exponents.forEach((e, i) => {
    if (!solved[i].isZero())
      particular = add(particular, mul(num(solved[i]), pow(vr(v), num(e))));
  });
  return {
    particular,
    steps: [
      `\\text{Particular solution by undetermined coefficients: } y_p = ${texOf(particular)}`
    ]
  };
}
function variationParticular(basis, rhs, lead, v) {
  if (basis.length !== 2)
    return null;
  const [y1, y2] = basis;
  let wronskian = sub(mul(y1, astDerivative(y2, v)), mul(astDerivative(y1, v), y2));
  const samples = [0.3, 0.7, 1.1].map((x) => approxValue(wronskian, new Map([[v, x]])));
  if (samples.every((w) => w !== null && Math.abs(w - samples[0]) < 0.000000001)) {
    const w = samples[0];
    for (let d = 1;d <= 1000; d++) {
      const n = Math.round(w * d);
      if (Math.abs(n / d - w) < 0.000000001) {
        wronskian = num(new Rat(BigInt(n), BigInt(d)));
        break;
      }
    }
  }
  const w = approxValue(wronskian, new Map([[v, 0.7]]));
  if (w === null || w === 0)
    return null;
  const f = div(rhs, num(lead));
  const i1 = astIntegral(div(mul(y2, f), wronskian), v);
  const i2 = astIntegral(div(mul(y1, f), wronskian), v);
  if (i1 === null || i2 === null)
    return null;
  const particular = simplifyPoly(simplifyExp(sub(mul(y2, i2), mul(y1, i1))));
  return {
    particular,
    steps: [
      `\\text{Particular solution by variation of parameters, Wronskian } W = ${texOf(simplifyAst(wronskian))}`,
      `y_p = -y_1 \\int \\frac{y_2 f}{W}\\,d${v} + y_2 \\int \\frac{y_1 f}{W}\\,d${v} = ${texOf(particular)}`
    ]
  };
}
function solveSeparable(equation, v) {
  const eq = equation.indexOf("=");
  if (eq < 0)
    return null;
  let lhs, rhs;
  try {
    lhs = parse(placeholder(equation.slice(0, eq).trim(), v));
    rhs = parse(placeholder(equation.slice(eq + 1).trim(), v));
  } catch {
    return null;
  }
  if (!(lhs.t === "var" && lhs.name === "U"))
    return null;
  const contains = (a, name) => {
    switch (a.t) {
      case "var":
        return a.name === name;
      case "num":
        return false;
      case "neg":
      case "fact":
      case "call":
        return contains(a.a, name);
      default:
        return contains(a.a, name) || contains(a.b, name);
    }
  };
  if (contains(rhs, "U") || contains(rhs, "V"))
    return null;
  const factors = [];
  const flatten = (a, sign) => {
    if (a.t === "mul") {
      flatten(a.a, sign);
      flatten(a.b, sign);
    } else if (a.t === "div") {
      flatten(a.a, sign);
      flatten(a.b, sign === 1 ? -1 : 1);
    } else
      factors.push({ ast: a, sign });
  };
  flatten(rhs, 1);
  let f = num(R12), g = num(R12);
  for (const { ast, sign } of factors) {
    const hasY = contains(ast, "y");
    const hasV = contains(ast, v);
    if (hasY && hasV)
      return null;
    const target = hasY ? "g" : "f";
    const factor = sign === 1 ? ast : div(num(R12), ast);
    if (target === "g")
      g = mul(g, factor);
    else
      f = mul(f, factor);
  }
  if (isZeroAst(sub(g, num(R12))))
    return null;
  const F = astIntegral(f, v);
  if (F === null)
    return null;
  const steps = [
    `\\text{Separable equation: } \\frac{dy}{d${v}} = ${texOf(rhs)}`,
    `\\text{Separate the variables: } \\frac{dy}{${texOf(g)}} = ${isZeroAst(sub(f, num(R12))) ? "" : texOf(f)}\\,d${v}`,
    `\\text{Integrate both sides: } \\int \\frac{dy}{${texOf(g)}} = \\int ${isZeroAst(sub(f, num(R12))) ? "" : texOf(f)}\\,d${v}`
  ];
  const classification = "first-order separable";
  let gPoly = null;
  try {
    gPoly = toPoly(g);
  } catch {
    gPoly = null;
  }
  if (gPoly !== null && gPoly.variables().every((name) => name === "y") && gPoly.degree() <= 1) {
    const a = gPoly.terms.get(`y\x021`) ?? R02;
    const b = gPoly.terms.get("") ?? R02;
    if (!a.isZero()) {
      steps.push(`${a.isOne() ? "" : `\\frac{1}{${texOf(num(a))}}`}\\ln\\left|${texOf(g)}\\right| = ${texOf(F)} + C`, `\\ln\\left|${texOf(g)}\\right| = ${texOf(simplifyPoly(mul(num(a), F)))} + C_1`, `\\text{Exponentiate and rename the constant: } ${texOf(g)} = C_1 e^{${texOf(simplifyPoly(mul(num(a), F)))}}`);
      const basis = [pow(vr("e"), simplifyPoly(mul(num(a), F)))];
      const particular = b.isZero() ? num(R02) : num(b.div(a).neg());
      if (!b.isZero())
        steps.push(`y = C_1 e^{${texOf(simplifyPoly(mul(num(a), F)))}} ${particular.t === "num" && particular.v.sign() < 0 ? "-" : "+"} ${texOf(num(b.div(a).sign() < 0 ? b.div(a).neg() : b.div(a)))}`);
      return {
        classification: "first-order linear ordinary differential equation",
        basis,
        particular,
        steps
      };
    }
  }
  if (gPoly !== null && gPoly.terms.size === 1 && gPoly.degree() === 2) {
    const k = [...gPoly.terms.values()][0];
    steps.push(`-\\frac{1}{${texOf(num(k))}y} = ${texOf(F)} + C`, `y = -\\frac{1}{${texOf(num(k))}\\left(${texOf(F)} + C_1\\right)}`);
    const particular = div(num(R12.neg()), mul(num(k), add(F, vr("C_1"))));
    return { classification, basis: [], particular, steps };
  }
  if (g.t === "div" && isZeroAst(sub(g.a, num(R12))) && g.b.t === "var" && g.b.name === "y") {
    steps.push(`\\int y\\,dy = \\int ${texOf(f)}\\,d${v}`, `\\frac{y^2}{2} = ${texOf(F)} + C`, `y = \\pm\\sqrt{${texOf(simplifyPoly(mul(num(2), F)))} + C_1}`);
    const particular = call("sqrt", add(simplifyPoly(mul(num(2), F)), vr("C_1")));
    return {
      classification,
      basis: [],
      particular,
      steps,
      customTex: `\\pm\\sqrt{${texOf(simplifyPoly(mul(num(2), F)))} + C_1}`,
      customText: `+-sqrt(${astText(simplifyPoly(mul(num(2), F)))} + C_1)`
    };
  }
  return null;
}
function solveLinear(ode) {
  const { order, coeffs, rhs, v } = ode;
  const rhsAst = polyAst2(rhs);
  const homogeneous = rhs.isZero();
  const constantCoeffs = coeffs.map(polyConst);
  const steps = [];
  const classParts = [
    `${["", "first", "second", "third"][order]}-order`,
    "linear",
    homogeneous ? "homogeneous" : "nonhomogeneous"
  ];
  if (constantCoeffs.every((c) => c !== null))
    classParts.push("constant coefficients");
  const classification = classParts.join(" ");
  if (order === 2 && constantCoeffs[2] !== null && !constantCoeffs[2].isZero() && constantCoeffs[1]?.isZero() && constantCoeffs[0]?.isZero() && !homogeneous) {
    const f = div(rhsAst, num(constantCoeffs[2]));
    const once = astIntegral(f, v);
    const twice = once === null ? null : astIntegral(once, v);
    if (once !== null && twice !== null) {
      steps.push(`\\text{Integrate both sides: } y' = ${texOf(once)} + C_2`, `\\text{Integrate again: } y = ${texOf(twice)} + C_2 ${v} + C_1`);
      return { classification, basis: [num(R12), vr(v)], particular: twice, steps };
    }
  }
  if (order === 1 && constantCoeffs.every((c) => c !== null)) {
    const [a0, a1] = constantCoeffs;
    const rate = a0.div(a1).neg();
    const basis = [
      rate.isZero() ? num(R12) : rate.isOne() ? pow(vr("e"), vr(v)) : pow(vr("e"), mul(num(rate), vr(v)))
    ];
    steps.push(`\\text{Standard form: } y' ${a0.div(a1).sign() < 0 ? "-" : "+"} ${texOf(num(a0.div(a1).sign() < 0 ? a0.div(a1).neg() : a0.div(a1)))}y = ${texOf(div(rhsAst, num(a1)))}`, `\\text{Integrating factor } \\mu = e^{\\int ${texOf(num(a0.div(a1)))}\\,d${v}} = ${texOf(call("exp", mul(num(a0.div(a1)), vr(v))))}`, `\\text{Multiply through: } \\left(\\mu y\\right)' = \\mu\\left(${texOf(div(rhsAst, num(a1)))}\\right)`, `\\text{Integrate both sides and divide by } \\mu`);
    let particular = num(R02);
    if (!homogeneous) {
      const inner = astIntegral(mul(call("exp", mul(num(a0.div(a1)), vr(v))), div(rhsAst, num(a1))), v);
      if (inner === null)
        return null;
      particular = simplifyPoly(simplifyExp(mul(basis[0], inner)));
      steps.push(`y_p = ${texOf(particular)}`);
    }
    return { classification, basis, particular, steps };
  }
  if (order === 2 && constantCoeffs.every((c) => c !== null)) {
    const [a0, a1, a2] = constantCoeffs;
    const disc = a1.mul(a1).sub(Rat.of(4).mul(a2).mul(a0));
    steps.push(`\\text{Try } y = e^{r${v}}\\text{: then } y' = re^{r${v}},\\ y'' = r^2e^{r${v}}`, `\\text{Substitute: } \\left(${equationTex([a0, a1, a2], "r")}\\right)e^{r${v}} = 0`, `\\text{Characteristic equation: } ${equationTex([a0, a1, a2], "r")} = 0`);
    let basis;
    if (disc.sign() > 0) {
      const root = sqrtRat(disc);
      const r1 = simplifyPoly(div(add(num(a1.neg()), root), num(Rat.of(2).mul(a2))));
      const r2 = simplifyPoly(div(sub(num(a1.neg()), root), num(Rat.of(2).mul(a2))));
      steps.push(`r = ${texOf(r1)},\\quad r = ${texOf(r2)}`);
      basis = [
        pow(vr("e"), simplifyPoly(mul(r1, vr(v)))),
        pow(vr("e"), simplifyPoly(mul(r2, vr(v))))
      ];
      basis = basis.map((b, i) => {
        const r = i === 0 ? r1 : r2;
        const rc = constRat2(r);
        if (rc?.isZero())
          return num(R12);
        if (rc?.isOne())
          return pow(vr("e"), vr(v));
        if (rc !== null)
          return pow(vr("e"), mul(num(rc), vr(v)));
        return b;
      });
    } else if (disc.isZero()) {
      const r = a1.neg().div(Rat.of(2).mul(a2));
      steps.push(`r = ${texOf(num(r))} \\text{ (double root)}`);
      const expTerm = r.isZero() ? num(R12) : pow(vr("e"), mul(num(r), vr(v)));
      basis = [expTerm, mul(vr(v), expTerm)];
    } else {
      const alpha = a1.neg().div(Rat.of(2).mul(a2));
      const betaAst = div(sqrtRat(disc.neg()), num(Rat.of(2).mul(a2)));
      const beta = constRat2(betaAst);
      steps.push(`r = ${alpha.isZero() ? "" : `${texOf(num(alpha))} `}\\pm ${beta?.isOne() ? "" : texOf(betaAst)}i`);
      const envelope = alpha.isZero() ? num(R12) : pow(vr("e"), mul(num(alpha), vr(v)));
      const arg = beta !== null ? mul(num(beta), vr(v)) : mul(betaAst, vr(v));
      basis = [mul(envelope, call("cos", arg)), mul(envelope, call("sin", arg))];
    }
    steps.push(`\\text{Homogeneous solution: } y_h = C_1 ${texOf(basis[0])} + C_2 ${texOf(basis[1])}`);
    let particular = num(R02);
    if (!homogeneous) {
      const found = polynomialParticular(constantCoeffs, rhs, v) ?? variationParticular(basis, rhsAst, a2, v);
      if (found === null)
        return null;
      particular = found.particular;
      steps.push(...found.steps);
    }
    return { classification, basis, particular, steps };
  }
  if (order === 3 && constantCoeffs.every((c) => c !== null)) {
    const [a0, a1, a2, a3] = constantCoeffs;
    const roots = [];
    let coeffsLeft = [a0, a1, a2, a3];
    for (let attempt = 0;attempt < 3; attempt++) {
      const degree = coeffsLeft.length - 1;
      let found = null;
      for (let p = -24;p <= 24 && found === null; p++)
        for (let q = 1;q <= 12; q++) {
          const r = new Rat(BigInt(p), BigInt(q));
          let value = R02;
          coeffsLeft.forEach((c, i) => {
            value = value.add(c.mul(r.pow(i)));
          });
          if (value.isZero()) {
            found = r;
            break;
          }
        }
      if (found === null)
        break;
      roots.push(found);
      const next = Array.from({ length: degree }, () => R02);
      let carry = R02;
      for (let i = degree;i >= 1; i--) {
        carry = coeffsLeft[i].add(carry.mul(found));
        next[i - 1] = carry;
      }
      coeffsLeft = next;
    }
    if (roots.length === 3) {
      steps.push(`\\text{Characteristic roots: } ${roots.map((r) => `r = ${texOf(num(r))}`).join(",\\quad ")}`);
      const seen = new Map;
      const basis = roots.map((r) => {
        const key = r.toString();
        const multiplicity = seen.get(key) ?? 0;
        seen.set(key, multiplicity + 1);
        const expTerm = r.isZero() ? num(R12) : pow(vr("e"), mul(num(r), vr(v)));
        return multiplicity === 0 ? expTerm : mul(pow(vr(v), num(multiplicity)), expTerm);
      });
      let particular = num(R02);
      if (!homogeneous) {
        const found = polynomialParticular(constantCoeffs, rhs, v);
        if (found === null)
          return null;
        particular = found.particular;
        steps.push(...found.steps);
      }
      return { classification, basis, particular, steps };
    }
    return null;
  }
  if (order === 2 && coeffs[0].isZero()) {
    const a2 = coeffs[2];
    const a1 = coeffs[1];
    const a2Terms = [...a2.terms.entries()];
    const a1Terms = [...a1.terms.entries()];
    if (a2Terms.length === 1 && a1Terms.length <= 1 && rhs.variables().every((name) => name === v)) {
      const [key, lead] = a2Terms[0];
      const exponent = parseKey(key).get(v) ?? 0;
      const a1Coeff = a1Terms.length === 0 ? R02 : a1Terms[0][1];
      const a1Exponent = a1Terms.length === 0 ? exponent - 1 : parseKey(a1Terms[0][0]).get(v) ?? 0;
      if (exponent >= 1 && a1Exponent === exponent - 1 && !lead.isZero()) {
        const k = a1Coeff.div(lead);
        const shifted = (shift) => {
          const out = new Poly;
          for (const [key, c] of rhs.terms) {
            const e = (parseKey(key).get(v) ?? 0) + shift;
            addTerm(out, e === 0 ? "" : `${v}\x02${e}`, c.div(lead));
          }
          return polyAst2(out);
        };
        const standardRhs = shifted(-exponent);
        steps.push(`\\text{Standard form: } y'' + \\frac{${texOf(num(k))}}{${v}}y' = ${texOf(standardRhs)}`, `\\text{Integrating factor } ${v}^{${texOf(num(k))}}\\text{: } \\left(${v}^{${texOf(num(k))}}y'\\right)' = ${texOf(k.d === 1n ? shifted(Number(k.n) - exponent) : mul(pow(vr(v), num(k)), standardRhs))}`);
        const outputs = [...rhs.terms.keys()].map((key) => parseKey(key).get(v) ?? 0).sort((a, b) => a - b);
        const exponents = outputs.map((e) => e + 2 - exponent);
        const operatorCoeff = (exp) => lead.mul(Rat.of(exp * (exp - 1))).add(a1Coeff.mul(Rat.of(exp)));
        if (exponents.some((exp) => operatorCoeff(exp).isZero()))
          return null;
        const rows = outputs.map((e) => exponents.map((exp) => exp + exponent - 2 === e ? operatorCoeff(exp) : R02));
        const target = outputs.map((e) => rhs.terms.get(e === 0 ? "" : `${v}\x02${e}`) ?? R02);
        const solved = outputs.length === 0 ? [] : ratSolve(rows, target);
        if (solved === null)
          return null;
        let particular = num(R02);
        exponents.forEach((e, i) => {
          if (!solved[i].isZero())
            particular = add(particular, mul(num(solved[i]), pow(vr(v), num(e))));
        });
        const second = k.isOne() ? call("ln", call("abs", vr(v))) : pow(vr(v), num(R12.sub(k)));
        steps.push(`\\text{Integrate twice; homogeneous solutions } 1 \\text{ and } ${texOf(second)}`, `\\text{Particular solution: } y_p = ${texOf(particular)}`);
        return { classification, basis: [num(R12), second], particular, steps };
      }
    }
  }
  if (order === 2 && homogeneous) {
    const term = (p, e) => {
      const entries = [...p.terms.entries()];
      if (entries.length === 0)
        return R02;
      if (entries.length !== 1)
        return null;
      const [key, c] = entries[0];
      return (parseKey(key).get(v) ?? 0) === e && p.variables().every((name) => name === v) ? c : null;
    };
    const a2 = term(coeffs[2], 2);
    const a1 = term(coeffs[1], 1);
    const a0 = term(coeffs[0], 0);
    if (a2 !== null && a1 !== null && a0 !== null && !a2.isZero()) {
      const b = a1.sub(a2);
      const disc = b.mul(b).sub(Rat.of(4).mul(a2).mul(a0));
      steps.push(`\\text{Euler equation: try } y = ${v}^m\\text{, indicial equation } ${equationTex([a0, b, a2], "m")} = 0`);
      if (disc.sign() >= 0) {
        const root = sqrtRat(disc);
        const m1 = simplifyPoly(div(add(num(b.neg()), root), num(Rat.of(2).mul(a2))));
        const m2 = simplifyPoly(div(sub(num(b.neg()), root), num(Rat.of(2).mul(a2))));
        steps.push(`m = ${texOf(m1)},\\quad m = ${texOf(m2)}`);
        const basis = disc.isZero() ? [pow(vr(v), m1), mul(call("ln", call("abs", vr(v))), pow(vr(v), m1))] : [pow(vr(v), m1), pow(vr(v), m2)];
        return { classification, basis, particular: num(R02), steps };
      }
      const alpha = b.neg().div(Rat.of(2).mul(a2));
      const beta = div(sqrtRat(disc.neg()), num(Rat.of(2).mul(a2)));
      steps.push(`m = ${texOf(num(alpha))} \\pm ${texOf(beta)}i`);
      const envelope = pow(vr(v), num(alpha));
      const arg = mul(beta, call("ln", call("abs", vr(v))));
      return {
        classification,
        basis: [mul(envelope, call("cos", arg)), mul(envelope, call("sin", arg))],
        particular: num(R02),
        steps
      };
    }
  }
  return null;
}
function limitRat(a, v, at) {
  const exact = constRat2(substitute(a, v, num(at)));
  if (exact !== null)
    return exact;
  const center = at.toNumber();
  const atCenter = approxValue(a, new Map([[v, center]]));
  if (atCenter !== null && Number.isFinite(atCenter)) {
    for (let d = 1;d <= 1e4; d++) {
      const n = Math.round(atCenter * d);
      if (Math.abs(n / d - atCenter) < 0.000000001)
        return new Rat(BigInt(n), BigInt(d));
    }
  }
  const values = [];
  for (const eps of [0.0001, 0.000001, 0.00000001]) {
    for (const sgn of [1, -1]) {
      const value = approxValue(a, new Map([[v, center + sgn * eps]]));
      if (value !== null && Number.isFinite(value))
        values.push(value);
    }
  }
  if (values.length === 0)
    return null;
  const last = values[values.length - 1];
  if (Math.abs(last) > 1e6)
    return "singular";
  if (Math.abs(last) < 0.000001)
    return R02;
  for (let d = 1;d <= 1e4; d++) {
    const n = Math.round(last * d);
    if (Math.abs(n / d - last) < 0.000000001)
      return new Rat(BigInt(n), BigInt(d));
  }
  return null;
}
function applyInitialConditions(solution, ics, v) {
  const n = solution.basis.length;
  const constants = Array.from({ length: n }, () => null);
  if (ics.length === 0)
    return { constants, steps: [] };
  const rows = [];
  const rhs = [];
  const steps = [];
  const derivative = (a, order) => {
    let out = a;
    for (let i = 0;i < order; i++)
      out = simplifyAst(astDerivative(out, v));
    return out;
  };
  for (const ic of ics) {
    const row = Array.from({ length: n }, () => R02);
    let particularValue = limitRat(derivative(solution.particular, ic.order), v, ic.at);
    if (particularValue === "singular" || particularValue === null)
      return null;
    let singular = false;
    for (let i = 0;i < n; i++) {
      const value = limitRat(derivative(solution.basis[i], ic.order), v, ic.at);
      if (value === "singular") {
        const constraint = Array.from({ length: n }, () => R02);
        constraint[i] = R12;
        rows.push(constraint);
        rhs.push(R02);
        steps.push(`\\text{The term } C_${i + 1} ${texOf(solution.basis[i])}\\text{ is singular at } ${v} = ${texOf(num(ic.at))}\\text{, so finiteness gives } C_${i + 1} = 0`);
        singular = true;
      } else if (value === null)
        return null;
      else
        row[i] = value;
    }
    rows.push(row);
    rhs.push(ic.value.sub(particularValue));
    if (!singular)
      steps.push(`${ic.text.replaceAll("'", "'")}\\text{: } ${row.map((c, i) => c.isZero() ? null : c.isOne() ? `C_${i + 1}` : `${texOf(num(c))}C_${i + 1}`).filter(Boolean).join(" + ")} = ${texOf(num(ic.value.sub(particularValue)))}`);
  }
  const solved = solveRows(rows, rhs, n);
  if (solved === null)
    return null;
  solved.forEach((value, i) => {
    constants[i] = value;
  });
  steps.push(constants.map((c, i) => c === null ? null : `C_${i + 1} = ${texOf(num(c))}`).filter(Boolean).join(",\\quad "));
  return { constants, steps };
}
function solveRows(rows, rhs, n) {
  const a = rows.map((row, i) => [...row, rhs[i]]);
  const pivotColOfRow = [];
  let row = 0;
  for (let col = 0;col < n && row < a.length; col++) {
    let pivot = -1;
    for (let i = row;i < a.length; i++)
      if (!a[i][col].isZero()) {
        pivot = i;
        break;
      }
    if (pivot < 0)
      continue;
    [a[row], a[pivot]] = [a[pivot], a[row]];
    const pv = a[row][col];
    for (let j = col;j <= n; j++)
      a[row][j] = a[row][j].div(pv);
    for (let i = 0;i < a.length; i++) {
      if (i === row || a[i][col].isZero())
        continue;
      const f = a[i][col];
      for (let j = col;j <= n; j++)
        a[i][j] = a[i][j].sub(f.mul(a[row][j]));
    }
    pivotColOfRow.push(col);
    row++;
  }
  for (const r of a)
    if (r.slice(0, n).every((c) => c.isZero()) && !r[n].isZero())
      return null;
  const out = Array.from({ length: n }, () => null);
  pivotColOfRow.forEach((col, i) => {
    out[col] = a[i][n];
  });
  return out;
}
function inputTex(input) {
  return input.replace(/\^(\d+)/g, "^{$1}").replaceAll("(", "\\left(").replaceAll(")", "\\right)").replaceAll(",", ",\\ ");
}
function odePods(input) {
  if (!/y'''|y''|y'|dy\/d|d\^2y\/d/.test(input))
    return null;
  const v = /\bt\b/.test(input) && !/\bx\b/.test(input) ? "t" : "x";
  const parts = splitTopLevel(input);
  const ics = [];
  const equationParts = [];
  for (const part of parts) {
    const ic = part.match(/^y('{0,3})\(\s*([^)]+)\)\s*=\s*(.+)$/);
    if (ic) {
      const at = constRat2(parse(ic[2]));
      const value = constRat2(parse(ic[3]));
      if (at === null || value === null)
        return null;
      ics.push({ order: ic[1].length, at, value, text: part });
    } else
      equationParts.push(part);
  }
  if (equationParts.length !== 1)
    return null;
  const separable = solveSeparable(equationParts[0], v);
  let ode = null;
  if (separable === null) {
    try {
      ode = linearOde(equationParts[0], v);
    } catch {
      return null;
    }
  }
  const pods = [{ title: "Input", tex: inputTex(input.trim()), text: input.trim() }];
  if (ode === null && separable === null) {
    pods.push({
      title: "ODE classification",
      tex: "\\text{nonlinear or not identified}",
      text: "nonlinear or not identified"
    });
    return pods;
  }
  const solution = separable ?? solveLinear(ode);
  if (solution === null) {
    pods.push({
      title: "ODE classification",
      tex: `\\text{${ode.order === 2 ? "second" : ode.order === 1 ? "first" : "third"}-order linear}`,
      text: "linear ODE; no closed-form solution identified"
    });
    return pods;
  }
  const applied = applyInitialConditions(solution, ics, v);
  const constants = applied?.constants ?? solution.basis.map(() => null);
  const steps = [...new Set([...solution.steps, ...applied?.steps ?? []])];
  steps.push(`y = ${solution.customTex ?? solutionTex(solution.basis, solution.particular, constants)}`);
  pods.push({
    title: "ODE classification",
    tex: `\\text{${solution.classification}}`,
    text: solution.classification
  });
  pods.push({
    title: "Solution",
    tex: `y = ${solution.customTex ?? solutionTex(solution.basis, solution.particular, constants)}`,
    text: `y = ${solution.customText ?? solutionText(solution.basis, solution.particular, constants)}`,
    details: steps
  });
  if (constants.every((c) => c !== null)) {
    let expr = solution.particular;
    solution.basis.forEach((b, i) => {
      expr = add(expr, mul(num(constants[i]), b));
    });
    const points = [];
    for (let i = 0;i <= 200; i++) {
      const x = -5 + i / 20;
      const y = approxValue(expr, new Map([[v, x]]));
      points.push(y !== null && Number.isFinite(y) && Math.abs(y) < 1e6 ? { x, y } : null);
    }
    if (points.some((p) => p !== null))
      pods.push({
        title: "Plots",
        tex: `y = ${solutionTex(solution.basis, solution.particular, constants)}`,
        text: `plot of y = ${solutionText(solution.basis, solution.particular, constants)}`,
        plot: points
      });
  }
  return pods;
}

// packages/m/dist/pods/sequence.js
function parseSequence(input) {
  const body = input.trim();
  if (body.startsWith("[[") || /^solve\(/i.test(body))
    return null;
  const parts = [];
  let depth = 0, cur = "";
  for (const ch of body) {
    if (ch === "(" || ch === "[")
      depth++;
    if (ch === ")" || ch === "]")
      depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else
      cur += ch;
  }
  parts.push(cur);
  if (parts.length < 3)
    return null;
  let ellipsis = false;
  if (parts.at(-1).trim() === "...") {
    ellipsis = true;
    parts.pop();
  }
  if (parts.length < 3 || !ellipsis && parts.length < 4)
    return null;
  const terms = [];
  for (const part of parts) {
    if (!part.trim())
      return null;
    try {
      const value = toPoly(parse(part.trim())).constantValue();
      if (value === null)
        return null;
      terms.push(value);
    } catch {
      return null;
    }
  }
  return terms;
}
var ratTex = (r) => r.tex();
var ratText = (r) => r.d === 1n ? `${r.n}` : `(${r})`;
function joinTerms(terms) {
  const kept = terms.filter(([, tex]) => tex !== "");
  if (!kept.length)
    return { tex: "0", text: "0" };
  let tex = "", text = "";
  kept.forEach(([neg, t, x], i) => {
    if (i === 0) {
      tex = neg ? `-${t}` : t;
      text = neg ? `-${x}` : x;
    } else {
      tex += neg ? ` - ${t}` : ` + ${t}`;
      text += neg ? ` - ${x}` : ` + ${x}`;
    }
  });
  return { tex, text };
}
function coeffTerm(coeff, factorTex, factorText) {
  if (coeff.isZero())
    return [false, "", ""];
  const abs = coeff.sign() < 0 ? coeff.neg() : coeff;
  if (!factorTex)
    return [coeff.sign() < 0, ratTex(abs), ratText(abs)];
  if (abs.isOne())
    return [coeff.sign() < 0, factorTex, factorText];
  return [
    coeff.sign() < 0,
    /^[0-9]/.test(factorTex) ? `${ratTex(abs)}\\cdot ${factorTex}` : `${ratTex(abs)}${factorTex}`,
    `${ratText(abs)}*${factorText}`
  ];
}
var aTex = (sub) => `a_{${sub}}`;
var initialTex = (terms, count) => terms.slice(0, count).map((t, i) => `${aTex(`${i}`)} = ${ratTex(t)}`).join(",\\quad ");
var initialText = (terms, count) => terms.slice(0, count).map((t, i) => `a_${i} = ${ratText(t)}`).join(", ");
function solveLinear2(matrix, rhs) {
  const n = rhs.length;
  const rows = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0;col < n; col++) {
    tick();
    let piv = col;
    while (piv < n && rows[piv][col].isZero())
      piv++;
    if (piv === n)
      return null;
    [rows[col], rows[piv]] = [rows[piv], rows[col]];
    const pv = rows[col][col];
    rows[col] = rows[col].map((x) => x.div(pv));
    for (let r = 0;r < n; r++) {
      if (r === col || rows[r][col].isZero())
        continue;
      const f = rows[r][col];
      rows[r] = rows[r].map((x, j) => x.sub(f.mul(rows[col][j])));
    }
  }
  return rows.map((row) => row[n]);
}
var binomSmall = (n, k) => {
  let r = 1n;
  for (let i = 1;i <= k; i++)
    r = r * BigInt(n - k + i) / BigInt(i);
  return new Rat(r);
};
function sqrtParts(r) {
  let rest = (r.n < 0n ? -r.n : r.n) * r.d;
  let extracted = 1n;
  for (let i = 2n;i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
    tick();
    while (rest % (i * i) === 0n) {
      rest /= i * i;
      extracted *= i;
    }
  }
  return { coeff: new Rat(extracted, r.d), radicand: rest };
}
function identifySequence(terms) {
  return polynomialSequence(terms) ?? geometricSequence(terms) ?? factorialSequence(terms) ?? catalanSequence(terms) ?? derangementSequence(terms) ?? linearRecurrenceSequence(terms);
}
function sequencePods(input, terms) {
  const inputPod = {
    title: "Input",
    tex: `${terms.map(ratTex).join(", ")}, \\ldots`,
    text: input.trim()
  };
  const id = identifySequence(terms);
  if (id === null)
    return [
      inputPod,
      {
        title: "Sequence identification",
        tex: "\\text{no closed form or linear recurrence identified from these terms}",
        text: "no closed form or linear recurrence identified from these terms",
        note: `a_0 is the first given term; ${terms.length} terms given`
      }
    ];
  const pods = [inputPod];
  if (id.name)
    pods.push({
      title: "Sequence identification",
      tex: `\\text{${id.name}}`,
      text: id.name
    });
  pods.push({ title: "Closed form", tex: id.closedTex, text: id.closedText }, {
    title: "Continuation",
    tex: `${id.next.map(ratTex).join(", ")}, \\ldots`,
    text: `${id.next.map((t) => `${t}`).join(", ")}, ...`
  }, { title: "Recurrence relation", tex: id.recurrenceTex, text: id.recurrenceText });
  return pods;
}
function polynomialSequence(terms) {
  let diffs = [...terms];
  for (let degree = 0;degree <= 6; degree++) {
    if (diffs.every((d) => d.n === diffs[0].n && d.d === diffs[0].d)) {
      if (terms.length < degree + 3 && degree > 0)
        return null;
      const coeffs = solveLinear2(Array.from({ length: degree + 1 }, (_, n) => Array.from({ length: degree + 1 }, (_, e) => Rat.of(n).pow(e))), terms.slice(0, degree + 1));
      if (coeffs === null)
        return null;
      const valueAt = (n) => coeffs.reduce((s, c, e) => s.add(c.mul(Rat.of(n).pow(e))), R0);
      if (!terms.every((t, n) => valueAt(n).sub(t).isZero()))
        return null;
      const closed = joinTerms(coeffs.map((c, e) => coeffTerm(c, e === 0 ? "" : e === 1 ? "n" : `n^{${e}}`, e === 0 ? "" : e === 1 ? "n" : `n^${e}`)).reverse());
      let recurrenceTex, recurrenceText;
      if (degree === 0) {
        recurrenceTex = `${aTex("n")} = ${aTex("n-1")},\\quad ${initialTex(terms, 1)}`;
        recurrenceText = `a_n = a_{n-1}, ${initialText(terms, 1)}`;
      } else if (degree === 1) {
        const d = terms[1].sub(terms[0]);
        const rhs = joinTerms([[false, aTex("n-1"), "a_{n-1}"], coeffTerm(d, "", "")]);
        recurrenceTex = `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, 1)}`;
        recurrenceText = `a_n = ${rhs.text}, ${initialText(terms, 1)}`;
      } else {
        const rhs = joinTerms(Array.from({ length: degree + 1 }, (_, i) => {
          const k = i + 1;
          const c = binomSmall(degree + 1, k);
          return coeffTerm(k % 2 ? c : c.neg(), aTex(`n-${k}`), `a_{n-${k}}`);
        }));
        recurrenceTex = `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, degree + 1)}`;
        recurrenceText = `a_n = ${rhs.text}, ${initialText(terms, degree + 1)}`;
      }
      return {
        closedTex: `${aTex("n")} = ${closed.tex}`,
        closedText: `a_n = ${closed.text}`,
        recurrenceTex,
        recurrenceText,
        next: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => valueAt(terms.length + i))
      };
    }
    if (diffs.length < 3)
      return null;
    diffs = diffs.slice(1).map((d, i) => d.sub(diffs[i]));
  }
  return null;
}
function geometricSequence(terms) {
  if (terms[0].isZero())
    return null;
  const r = terms[1].div(terms[0]);
  if (!terms.every((t, n) => t.sub(terms[0].mul(r.pow(n))).isZero()))
    return null;
  const baseTex = r.sign() < 0 || r.d !== 1n ? `\\left(${ratTex(r)}\\right)` : ratTex(r);
  const baseText = r.sign() < 0 || r.d !== 1n ? `(${r})` : `${r}`;
  const closed = coeffTerm(terms[0], `${baseTex}^{n}`, `${baseText}^n`);
  const closedJoined = joinTerms([closed]);
  const rhs = joinTerms([coeffTerm(r, aTex("n-1"), "a_{n-1}")]);
  return {
    closedTex: `${aTex("n")} = ${closedJoined.tex}`,
    closedText: `a_n = ${closedJoined.text}`,
    recurrenceTex: `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, 1)}`,
    recurrenceText: `a_n = ${rhs.text}, ${initialText(terms, 1)}`,
    next: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => terms[0].mul(r.pow(terms.length + i)))
  };
}
function factorialSequence(terms) {
  if (terms.some((t) => t.isZero()))
    return null;
  const bRat = terms[1].div(terms[0]).sub(R1);
  if (bRat.d !== 1n || bRat.sign() < 0 || bRat.n > 1000n)
    return null;
  const b = Number(bRat.n);
  for (let n = 1;n < terms.length; n++)
    if (!terms[n].sub(terms[n - 1].mul(Rat.of(n + b))).isZero())
      return null;
  let factB = 1n;
  for (let i = 2;i <= b; i++)
    factB *= BigInt(i);
  const coeff = terms[0].div(new Rat(factB));
  const factTex = b === 0 ? "n!" : `\\left(n + ${b}\\right)!`;
  const factText = b === 0 ? "n!" : `(n + ${b})!`;
  const closed = joinTerms([coeffTerm(coeff, factTex, factText)]);
  const next = [];
  let last = terms.at(-1);
  for (let i = 0;i < 8; i++) {
    last = last.mul(Rat.of(terms.length + i + b));
    next.push(last);
  }
  return {
    closedTex: `${aTex("n")} = ${closed.tex}`,
    closedText: `a_n = ${closed.text}`,
    recurrenceTex: `${aTex("n")} = ${b === 0 ? "n" : `\\left(n + ${b}\\right)`}${aTex("n-1")},\\quad ${initialTex(terms, 1)}`,
    recurrenceText: `a_n = ${b === 0 ? "n" : `(n + ${b})`}*a_{n-1}, ${initialText(terms, 1)}`,
    next
  };
}
function catalanSequence(terms) {
  const catalan = (n) => {
    let r = 1n;
    for (let i = 1;i <= n; i++)
      r = r * BigInt(n + i) / BigInt(i);
    return new Rat(r, BigInt(n + 1));
  };
  if (terms[0].isZero())
    return null;
  const scale = terms[0];
  if (!terms.every((t, n) => t.sub(scale.mul(catalan(n))).isZero()))
    return null;
  const bodyTex = "\\frac{\\binom{2n}{n}}{n + 1}";
  const bodyText = "binom(2n, n)/(n + 1)";
  const closed = joinTerms([coeffTerm(scale, bodyTex, bodyText)]);
  return {
    name: scale.isOne() ? "Catalan numbers" : undefined,
    closedTex: `${aTex("n")} = ${closed.tex}`,
    closedText: `a_n = ${closed.text}`,
    recurrenceTex: `${aTex("n")} = \\sum_{k=0}^{n-1} ${aTex("k")}${aTex("n-1-k")},\\quad ${initialTex(terms, 1)}`,
    recurrenceText: `a_n = sum_{k=0}^{n-1} a_k*a_{n-1-k}, ${initialText(terms, 1)}`,
    next: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => scale.mul(catalan(terms.length + i)))
  };
}
function derangementSequence(terms) {
  const subfactorial = (n) => {
    let value = 1n;
    for (let k = 1;k <= n; k++)
      value = BigInt(k) * value + (k % 2 ? -1n : 1n);
    return new Rat(value);
  };
  for (let b = 0;b <= 3; b++) {
    const firstNonZero = terms.findIndex((t) => !t.isZero());
    if (firstNonZero < 0)
      return null;
    const base = subfactorial(firstNonZero + b);
    if (base.isZero())
      continue;
    const scale = terms[firstNonZero].div(base);
    if (!terms.every((t, n) => t.sub(scale.mul(subfactorial(n + b))).isZero()))
      continue;
    const shiftedTex = b === 0 ? "n" : `\\left(n + ${b}\\right)`;
    const shiftedText = b === 0 ? "n" : `(n + ${b})`;
    const sumTex = `\\sum_{k=0}^{${b === 0 ? "n" : `n + ${b}`}} \\frac{\\left(-1\\right)^{k}}{k!}`;
    const sumText = `sum_{k=0}^{${b === 0 ? "n" : `n + ${b}`}} (-1)^k/k!`;
    const bodyTex = `${shiftedTex}!\\left(${sumTex}\\right)`;
    const bodyText = `${shiftedText}!*(${sumText})`;
    const closed = joinTerms([coeffTerm(scale, bodyTex, bodyText)]);
    const signTex = b % 2 ? "-\\left(-1\\right)^{n}" : "\\left(-1\\right)^{n}";
    const signText = b % 2 ? "-(-1)^n" : "(-1)^n";
    const recurrence = joinTerms([
      [false, `${shiftedTex}${aTex("n-1")}`, `${shiftedText}*a_{n-1}`],
      coeffTerm(scale, signTex, signText)
    ]);
    return {
      name: scale.isOne() && b === 0 ? "Derangements (subfactorial numbers)" : undefined,
      closedTex: `${aTex("n")} = ${closed.tex}`,
      closedText: `a_n = ${closed.text}`,
      recurrenceTex: `${aTex("n")} = ${recurrence.tex},\\quad ${initialTex(terms, 1)}`,
      recurrenceText: `a_n = ${recurrence.text}, ${initialText(terms, 1)}`,
      next: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => scale.mul(subfactorial(terms.length + i + b)))
    };
  }
  return null;
}
function linearRecurrenceSequence(terms) {
  for (let order = 2;order <= 4; order++) {
    if (terms.length < 2 * order + 1)
      continue;
    const coeffs = solveLinear2(Array.from({ length: order }, (_, i) => {
      const n = order + i;
      return Array.from({ length: order }, (_, k) => terms[n - 1 - k]);
    }), terms.slice(order, 2 * order));
    if (coeffs === null)
      continue;
    const valueAt = (seq, n) => coeffs.reduce((s, c, k) => s.add(c.mul(seq[n - 1 - k])), R0);
    if (!terms.every((t, n) => n < order || valueAt(terms, n).sub(t).isZero()))
      continue;
    const seq = [...terms];
    const next = [];
    for (let i = 0;i < 8; i++) {
      const value = valueAt(seq, seq.length);
      seq.push(value);
      next.push(value);
    }
    const rhs = joinTerms(coeffs.map((c, k) => coeffTerm(c, aTex(`n-${k + 1}`), `a_{n-${k + 1}}`)));
    const closed = order === 2 ? closedFormOrder2(terms, coeffs[0], coeffs[1]) : generatingFunctionForm(terms, coeffs);
    return {
      name: sequenceName(terms, coeffs),
      closedTex: closed.tex,
      closedText: closed.text,
      recurrenceTex: `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, order)}`,
      recurrenceText: `a_n = ${rhs.text}, ${initialText(terms, order)}`,
      next
    };
  }
  return null;
}
function sequenceName(terms, coeffs) {
  const eq = (r, n) => r.n === BigInt(n) && r.d === 1n;
  if (coeffs.length !== 2)
    return;
  const [u, v] = coeffs;
  if (eq(u, 1) && eq(v, 1)) {
    if (eq(terms[0], 1) && eq(terms[1], 1))
      return "Fibonacci numbers";
    if (eq(terms[0], 0) && eq(terms[1], 1))
      return "Fibonacci numbers";
    if (eq(terms[0], 2) && eq(terms[1], 1))
      return "Lucas numbers";
  }
  if (eq(u, 2) && eq(v, 1) && eq(terms[0], 0) && eq(terms[1], 1))
    return "Pell numbers";
  return;
}
function generatingFunctionForm(terms, coeffs) {
  const order = coeffs.length;
  const p = [];
  for (let n = 0;n < order; n++) {
    let value = terms[n];
    for (let k = 1;k <= n; k++)
      value = value.sub(coeffs[k - 1].mul(terms[n - k]));
    p.push(value);
  }
  const poly = (cs, sign) => joinTerms(cs.map((c, e) => coeffTerm(sign(c), e === 0 ? "" : e === 1 ? "x" : `x^{${e}}`, e === 0 ? "" : e === 1 ? "x" : `x^${e}`)));
  const numerator = poly(p, (c) => c);
  const denominator = poly([R1, ...coeffs], (c) => c);
  const den = joinTerms([
    [false, "1", "1"],
    ...coeffs.map((c, k) => coeffTerm(c.neg(), k === 0 ? "x" : `x^{${k + 1}}`, k === 0 ? "x" : `x^${k + 1}`))
  ]);
  return {
    tex: `${aTex("n")} = \\left[x^{n}\\right] \\frac{${numerator.tex}}{${den.tex}}`,
    text: `a_n = [x^n] (${numerator.text})/(${den.text})`
  };
}
function closedFormOrder2(terms, u, v) {
  const [a0, a1] = terms;
  const disc = u.mul(u).add(v.mul(Rat.of(4)));
  const { coeff: sqrtCoeff, radicand } = sqrtParts(disc);
  if (radicand === 1n) {
    if (disc.sign() >= 0) {
      const s = sqrtCoeff;
      const r1 = u.add(s).div(Rat.of(2));
      const r2 = u.sub(s).div(Rat.of(2));
      if (r1.sub(r2).isZero()) {
        if (r1.isZero())
          return {
            tex: `${aTex("n")} = \\begin{cases}${ratTex(a0)} & n = 0\\\\${ratTex(a1)} & n = 1\\\\0 & n \\ge 2\\end{cases}`,
            text: `a_n = ${a0} (n = 0), ${a1} (n = 1), 0 (n >= 2)`
          };
        const bCoeff = a1.div(r1).sub(a0);
        const inner = joinTerms([coeffTerm(a0, "", ""), coeffTerm(bCoeff, "n", "n")]);
        const baseTex = r1.sign() < 0 || r1.d !== 1n ? `\\left(${ratTex(r1)}\\right)` : ratTex(r1);
        const baseText = r1.sign() < 0 || r1.d !== 1n ? `(${r1})` : `${r1}`;
        return {
          tex: `${aTex("n")} = \\left(${inner.tex}\\right)${baseTex}^{n}`,
          text: `a_n = (${inner.text})*${baseText}^n`
        };
      }
      const bigA = a1.sub(a0.mul(r2)).div(r1.sub(r2));
      const bigB = a0.sub(bigA);
      const term = (c, r) => {
        const baseTex = r.sign() < 0 || r.d !== 1n ? `\\left(${ratTex(r)}\\right)` : ratTex(r);
        const baseText = r.sign() < 0 || r.d !== 1n ? `(${r})` : `${r}`;
        return coeffTerm(c, `${baseTex}^{n}`, `${baseText}^n`);
      };
      const joined = joinTerms([term(bigA, r1), term(bigB, r2)]);
      return { tex: `${aTex("n")} = ${joined.tex}`, text: `a_n = ${joined.text}` };
    }
  }
  const imag = disc.sign() < 0;
  const sqrtTex = imag ? radicand === 1n ? "i" : `i\\sqrt{${radicand}}` : radicand === 1n ? "" : `\\sqrt{${radicand}}`;
  const sqrtText = imag ? radicand === 1n ? "i" : `i*sqrt(${radicand})` : radicand === 1n ? "" : `sqrt(${radicand})`;
  const root = (plus) => {
    let uRoot = u, sRoot = sqrtCoeff, denRoot = 2n;
    if (u.d === 1n && sqrtCoeff.d === 1n) {
      const g = [u.n < 0n ? -u.n : u.n, sqrtCoeff.n, 2n].reduce((x, y) => {
        let a = x, b = y;
        while (b)
          [a, b] = [b, a % b];
        return a;
      });
      if (g > 1n) {
        uRoot = new Rat(u.n / g);
        sRoot = new Rat(sqrtCoeff.n / g);
        denRoot = 2n / g;
      }
    }
    const sTerm = coeffTerm(sRoot, sqrtTex, sqrtText);
    const inner = joinTerms([
      coeffTerm(uRoot, "", ""),
      plus ? sTerm : [!sTerm[0], sTerm[1], sTerm[2]]
    ]);
    if (denRoot === 1n)
      return { tex: `\\left(${inner.tex}\\right)`, text: `(${inner.text})` };
    if (u.isZero()) {
      const half = coeffTerm(sqrtCoeff.div(Rat.of(2)), sqrtTex, sqrtText);
      const joined = joinTerms([plus ? half : [!half[0], half[1], half[2]]]);
      return { tex: `\\left(${joined.tex}\\right)`, text: `(${joined.text})` };
    }
    return {
      tex: `\\left(\\frac{${inner.tex}}{2}\\right)`,
      text: `((${inner.text})/2)`
    };
  };
  const r1 = root(true), r2 = root(false);
  const alpha = a0.div(Rat.of(2));
  const beta = a1.sub(a0.mul(u).div(Rat.of(2))).div(disc);
  if (u.isOne() && v.isOne() && !beta.isZero()) {
    const binet = (shift) => {
      const exp = shift === 0 ? "n" : `n + ${shift}`;
      return {
        tex: `\\frac{${r1.tex}^{${exp}} - ${r2.tex}^{${exp}}}{\\sqrt{5}}`,
        text: `(${r1.text}^(${exp}) - ${r2.text}^(${exp}))/sqrt(5)`
      };
    };
    const joined = joinTerms([
      coeffTerm(a0, binet(1).tex, binet(1).text),
      coeffTerm(a1.sub(a0), binet(0).tex, binet(0).text)
    ]);
    return { tex: `${aTex("n")} = ${joined.tex}`, text: `a_n = ${joined.text}` };
  }
  const betaScaled = beta.mul(sqrtCoeff);
  const coeff = (plus) => {
    const sTerm = coeffTerm(betaScaled, sqrtTex, sqrtText);
    const terms = [
      coeffTerm(alpha, "", ""),
      plus ? sTerm : [!sTerm[0], sTerm[1], sTerm[2]]
    ];
    const kept = terms.filter(([, tex]) => tex !== "");
    if (kept.length === 1) {
      const [neg, tex, text] = kept[0];
      return tex === "1" ? { neg, tex: "", text: "" } : { neg, tex, text };
    }
    const joined = joinTerms(terms);
    return { neg: false, tex: `\\left(${joined.tex}\\right)`, text: `(${joined.text})` };
  };
  const bigA = coeff(true), bigB = coeff(false);
  const joined = joinTerms([
    [
      bigA.neg,
      `${bigA.tex}${r1.tex}^{n}`,
      bigA.text ? `${bigA.text}*${r1.text}^n` : `${r1.text}^n`
    ],
    [
      bigB.neg,
      `${bigB.tex}${r2.tex}^{n}`,
      bigB.text ? `${bigB.text}*${r2.text}^n` : `${r2.text}^n`
    ]
  ]);
  return { tex: `${aTex("n")} = ${joined.tex}`, text: `a_n = ${joined.text}` };
}

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function joinValues(array, separator = "|") {
  return array.map((val) => stringifyPrimitive(val)).join(separator);
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}

class Cached {
  constructor(getter) {
    this._getter = getter;
    this._value = undefined;
  }
  get value() {
    const getter = this._getter;
    if (getter !== undefined) {
      this._value = getter();
      this._getter = undefined;
    }
    return this._value;
  }
}
function cached(getter) {
  return new Cached(getter);
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function rawShape(def) {
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  return desc?.get ? desc.get.raw : desc?.value;
}
function sourceShape(schema) {
  return rawShape(schema._zod.def) ?? schema._zod.def.shape;
}
function deferProp(target, key, getter) {
  Object.defineProperty(target, key, {
    get() {
      const value = getter();
      assignProp(this, key, value);
      return value;
    },
    enumerable: true,
    configurable: true
  });
}
function putProp(target, key, value) {
  if (key in target)
    assignProp(target, key, value);
  else
    target[key] = value;
}
function mirrorShape(target, source, keys, wrap) {
  const raw = sourceShape(source);
  for (const key of keys) {
    const desc = Object.getOwnPropertyDescriptor(raw, key);
    if (!desc.enumerable)
      continue;
    if (desc.get) {
      deferProp(target, key, () => {
        const value = source._zod.def.shape[key];
        return wrap ? wrap(value, key) : value;
      });
    } else
      putProp(target, key, wrap ? wrap(desc.value, key) : desc.value);
  }
}
function mirrorProps(target, source) {
  for (const key of Reflect.ownKeys(source)) {
    const desc = Object.getOwnPropertyDescriptor(source, key);
    if (!desc.enumerable)
      continue;
    if (desc.get)
      deferProp(target, key, () => source[key]);
    else
      putProp(target, key, desc.value);
  }
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function stringifyPrimitive(value) {
  if (typeof value === "bigint")
    return value.toString() + "n";
  if (typeof value === "string")
    return `"${value}"`;
  return `${value}`;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin !== undefined && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = /* @__PURE__ */ (() => ({
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}))();
var BIGINT_FORMAT_RANGES = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const newShape = {};
  mirrorShape(newShape, schema, maskedKeys(schema, mask));
  return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
}
function maskedKeys(schema, mask) {
  const raw = sourceShape(schema);
  const keys = [];
  for (const key of Reflect.ownKeys(mask)) {
    if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) {
      throw new Error(`Unrecognized key: "${String(key)}"`);
    }
    if (mask[key])
      keys.push(key);
  }
  return keys;
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const omitted = new Set(maskedKeys(schema, mask));
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key)));
  return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = sourceShape(schema);
    for (const key of Reflect.ownKeys(shape)) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
}
function extended(schema, shape) {
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)));
  mirrorProps(newShape, shape);
  return newShape;
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
}
function merge(a, b) {
  if (!b?._zod?.def) {
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  }
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const newShape = {};
  mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a)));
  mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
  const def = mergeDefs(a._zod.def, {
    shape: newShape,
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask, name = "partial") {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
  }
  const selected = mask ? new Set(maskedKeys(schema, mask)) : undefined;
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class && ((value, key) => selected && !selected.has(key) ? value : new Class({ type: "optional", innerType: value })));
  return clone(schema, mergeDefs(schema._zod.def, { shape: newShape, checks: [] }));
}
function required(Class, schema, mask) {
  const selected = mask ? new Set(maskedKeys(schema, mask)) : undefined;
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => selected && !selected.has(key) ? value : new Class({ type: "nonoptional", innerType: value }));
  return clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function sizeCaps(defChecks) {
  const caps = [];
  for (const ch of defChecks ?? []) {
    const d = ch._zod.def;
    if (!/_(length|size)$|_equals$/.test(d.check))
      break;
    const max = d.maximum ?? d.length ?? d.size;
    if (max >= 0)
      caps.push([max, ch]);
  }
  return caps;
}
function attachSchema(issues, start, inst) {
  var _a;
  for (let i = start;i < issues.length; i++) {
    (_a = issues[i]).schema ?? (_a.schema = inst);
  }
}
function finalizeIssue(iss, ctx, config) {
  var _a;
  const traits = iss.inst?._zod?.traits;
  if (traits?.has("$ZodType")) {
    if (traits.has("$ZodCheck"))
      (_a = iss).schema ?? (_a.schema = iss.inst);
    else
      iss.schema = iss.inst;
  }
  const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : undefined;
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const full = {};
  for (const k of Object.keys(iss)) {
    if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__")
      continue;
    full[k] = iss[k];
  }
  full.path ?? (full.path = []);
  full.message = message;
  if (ctx?.reportInput) {
    full.input = iss.input;
  }
  return full;
}
var highSurrogate = /[\uD800-\uDBFF]/;
function codePointLength(str) {
  const units = str.length;
  if (!highSurrogate.test(str))
    return units;
  let count = units;
  for (let i = 0;i < units - 1; i++) {
    if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
      count--;
      i++;
    }
  }
  return count;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function parsedType(data) {
  const t = typeof data;
  switch (t) {
    case "number": {
      return Number.isNaN(data) ? "nan" : "number";
    }
    case "object": {
      if (data === null) {
        return "null";
      }
      if (Array.isArray(data)) {
        return "array";
      }
      const obj = data;
      if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) {
        return obj.constructor.name;
      }
    }
  }
  return t;
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}
function members(proto, table) {
  for (const key in table) {
    const desc = Object.getOwnPropertyDescriptor(table, key);
    if (desc.get)
      Object.defineProperty(proto, key, { ...desc, enumerable: false });
    else
      defineBound(proto, key, desc.value);
  }
}
function own(inst, key, value, enumerable = true) {
  Object.defineProperty(inst, key, { configurable: true, writable: true, enumerable, value });
  return value;
}
function hide(inst, key, value) {
  return own(inst, key, value, false);
}
function derived(computes, table) {
  for (const key in computes) {
    const compute = computes[key];
    Object.defineProperty(table, key, {
      configurable: true,
      enumerable: true,
      get() {
        return own(this, key, compute(this));
      },
      set(value) {
        own(this, key, value);
      }
    });
  }
  return table;
}
function defineBound(proto, key, fn) {
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      return this == null ? fn : own(this, key, fn.bind(this));
    },
    set(value) {
      own(this, key, value);
    }
  });
}
function claim(inst, sentinel) {
  const proto = Object.getPrototypeOf(inst);
  return sentinel in proto ? undefined : proto;
}
var installing;
var broke = false;
var breaker = {
  configurable: true,
  get() {
    broke = true;
    return;
  }
};
function defineLazyInternal(inst, key, compute) {
  const proto = Object.getPrototypeOf(inst._zod);
  if (key in proto && installing !== inst._zod) {
    installing = undefined;
    return;
  }
  installing = inst._zod;
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      Object.defineProperty(this, key, breaker);
      const outer = broke;
      broke = false;
      try {
        const value = compute(this);
        if (broke)
          delete this[key];
        else
          Object.defineProperty(this, key, { configurable: true, writable: true, value });
        broke = broke || outer;
        return value;
      } catch (err) {
        delete this[key];
        broke = broke || outer;
        throw err;
      }
    },
    set(value) {
      Object.defineProperty(this, key, { configurable: true, writable: true, value });
    }
  });
}
function installLazyProp(inst, key, make, enumerable) {
  const proto = claim(inst, key);
  if (!proto)
    return;
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      const desc = { configurable: true, writable: true, enumerable, value: undefined };
      Object.defineProperty(this, key, desc);
      desc.value = make(this);
      Object.defineProperty(this, key, desc);
      return desc.value;
    },
    set(value) {
      Object.defineProperty(this, key, { configurable: true, writable: true, enumerable, value });
    }
  });
}
var CONSTANT_CATCH = "~constantCatch";
function constantCatch(value) {
  const fn = () => value;
  fn[CONSTANT_CATCH] = true;
  return fn;
}

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/core.js
var _a;
var _zodDesc = { value: undefined, enumerable: false };
var _E = "captureStackTrace" in Error ? Error : null;
function newError(Definition) {
  const E = _E;
  if (E) {
    const saved = E.stackTraceLimit;
    if (typeof saved === "number") {
      try {
        E.stackTraceLimit = 0;
      } catch {
        _E = null;
        return new Definition;
      }
      try {
        return new Definition;
      } finally {
        E.stackTraceLimit = saved;
      }
    }
  }
  return new Definition;
}
function $constructor(name, initializer, proto, params) {
  const zodProto = {};
  function Internals(def) {
    this.def = def;
    this.constr = _;
    this.traits = new Set;
  }
  Internals.prototype = zodProto;
  const protoMembers = proto;
  const initialized = protoMembers && new WeakSet;
  function init(inst, def) {
    if (!inst._zod) {
      _zodDesc.value = new Internals(def);
      try {
        Object.defineProperty(inst, "_zod", _zodDesc);
      } finally {
        _zodDesc.value = undefined;
      }
    } else if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    if (initialized) {
      const own = Object.getPrototypeOf(inst);
      const ctorProto = inst._zod.constr.prototype;
      let up = own;
      while (up && up !== ctorProto)
        up = Object.getPrototypeOf(up);
      const target = up ?? own;
      if (!initialized.has(target)) {
        initialized.add(target);
        members(target, protoMembers);
      }
    }
    const proto = _.prototype;
    for (const k in proto) {
      if (!Object.prototype.hasOwnProperty.call(proto, k))
        continue;
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    const inst = params?.Parent ? newError(Definition) : this;
    init(inst, def);
    const deferred = inst._zod.deferred;
    if (deferred) {
      for (const fn of deferred) {
        fn();
      }
      inst._zod.deferred = undefined;
    }
    const pp = globalThis.__zod_globalConfig?.postProcessor;
    if (pp)
      pp(inst);
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/errors.js
function _getMessage() {
  const internals = this._zod;
  internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
  return internals.message;
}
function _setMessage(value) {
  this._zod.message = value;
}
var _messageDesc = {
  get: _getMessage,
  set: _setMessage,
  enumerable: true,
  configurable: true
};
var _issuesDesc = { value: undefined, enumerable: false };
var _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  _issuesDesc.value = def;
  Object.defineProperty(inst, "issues", _issuesDesc);
  _issuesDesc.value = undefined;
  Object.defineProperty(inst, "message", _messageDesc);
  const proto = Object.getPrototypeOf(inst);
  if (!_installedToString.has(proto)) {
    _installedToString.add(proto);
    Object.defineProperty(proto, "toString", {
      configurable: true,
      enumerable: false,
      get() {
        const value = () => this.message;
        Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
        return value;
      },
      set(value) {
        Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
      }
    });
  }
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, undefined, {
  Parent: Error
});
function node(obj, key, make) {
  if (!Object.prototype.hasOwnProperty.call(obj, key)) {
    if (key === "__proto__") {
      Object.defineProperty(obj, key, { value: make(), writable: true, enumerable: true, configurable: true });
    } else {
      obj[key] = make();
    }
  }
  return obj[key];
}
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      node(fieldErrors, sub.path[0], () => []).push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (el === "_errors") {
              if (terminal)
                curr._errors.push(mapper(issue));
              i++;
              continue;
            }
            if (!Object.prototype.hasOwnProperty.call(curr, el)) {
              Object.defineProperty(curr, el, {
                value: { _errors: [] },
                enumerable: true,
                writable: true,
                configurable: true
              });
            }
            const node = curr[el];
            if (terminal) {
              node._errors.push(mapper(issue));
            }
            curr = node;
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/parse.js
function finalizeParams(callee, params) {
  return { callee: params?.callee ?? callee, Err: params?.Err };
}
var _parse = (_Err) => {
  const fn = (schema, value, _ctx, _params) => {
    const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
    const result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise) {
      throw new $ZodAsyncError;
    }
    if (result.issues.length) {
      const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
      captureStackTrace(e, _params?.callee ?? fn);
      throw e;
    }
    return result.value;
  };
  return fn;
};
var _parseAsync = (_Err) => {
  const fn = async (schema, value, _ctx, params) => {
    const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
    let result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise)
      result = await result;
    if (result.issues.length) {
      const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
      captureStackTrace(e, params?.callee ?? fn);
      throw e;
    }
    return result.value;
  };
  return fn;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
};
function failure(Err, issues, ctx) {
  let error;
  return {
    success: false,
    get error() {
      if (!error) {
        error = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
        issues = undefined;
        ctx = undefined;
      }
      return error;
    },
    set error(e) {
      error = e;
      issues = undefined;
      ctx = undefined;
    }
  };
}
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
};
var COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
var COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
var validate = (schema, value, _ctx) => {
  const validator = schema._zod.bag.validator;
  if (validator !== undefined) {
    if (validator(value) !== COMPILE_INVALID)
      return true;
    if (validator.definite === true && _ctx === undefined)
      return false;
  }
  return validateFallback(schema, value, _ctx);
};
function validateFallback(schema, value, _ctx) {
  const ctx = _ctx ? { ..._ctx, async: false, abortEarly: true } : { async: false, abortEarly: true };
  const fallbackRun = schema._zod.bag.fallbackRun;
  let result;
  if (fallbackRun) {
    ctx[COMPILE_FALLBACK] = true;
    result = fallbackRun({ value, issues: [] }, ctx);
  } else {
    result = schema._zod.run({ value, issues: [] }, ctx);
  }
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length === 0;
}
var validateAsync = async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true, abortEarly: true } : { async: true, abortEarly: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length === 0;
};
var _encode = (_Err) => {
  const parse = _parse(_Err);
  const fn = (schema, value, _ctx, _params) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return parse(schema, value, ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _decode = (_Err) => {
  const parse = _parse(_Err);
  const fn = (schema, value, _ctx, _params) => {
    return parse(schema, value, _ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _encodeAsync = (_Err) => {
  const parseAsync = _parseAsync(_Err);
  const fn = async (schema, value, _ctx, _params) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return await parseAsync(schema, value, ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _decodeAsync = (_Err) => {
  const parseAsync = _parseAsync(_Err);
  const fn = async (schema, value, _ctx, _params) => {
    return await parseAsync(schema, value, _ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
function nanoidOfLength(length) {
  return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
}
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
function anchor(source) {
  return new RegExp(`^${source}$`);
}
var date = /* @__PURE__ */ anchor(dateSource);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const opts = ["Z"];
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const qualified = `${timeSource({ precision: args.precision, seconds: true })}(?:${opts.join("|")})`;
  const timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var anyString = /^[\s\S]{0,}$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var _whenHasLength = (payload) => {
  const val = payload.value;
  return !nullish(val) && val.length !== undefined;
};
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin: numericOriginMap[typeof payload.value] ?? origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin: numericOriginMap[typeof payload.value] ?? origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? def.value !== BigInt(0) && payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
  inst._zod.check = (payload) => {
    const input = payload.value;
    const units = input.length;
    const length = typeof input === "string" && units > def.maximum ? codePointLength(input) : units;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
  inst._zod.check = (payload) => {
    const input = payload.value;
    const units = input.length;
    const length = typeof input === "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input) : units;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
  inst._zod.check = (payload) => {
    const input = payload.value;
    const units = input.length;
    const length = typeof input === "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input) : units;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = [], closed = {}) {
    this.content = [];
    this.indent = 0;
    this.args = args;
    this.closed = closed;
  }
  indented(fn) {
    this.indent += 1;
    try {
      fn(this);
    } finally {
      this.indent -= 1;
    }
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const content = this?.content ?? [``];
    const factory = new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${content.join(`
`)}
};`);
    return factory(...Object.values(this.closed));
  }
}

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 6,
  patch: 7
};

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const defChecks = inst._zod.def.checks;
  const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      if (payload.memo)
        return payload;
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            attachSchema(payload.issues, currLen, inst);
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          attachSchema(payload.issues, currLen, inst);
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
}, {
  get "~standard"() {
    return hide(this, "~standard", standardProps(this));
  },
  set "~standard"(value) {
    own(this, "~standard", value);
  }
});
var toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
async function validateAsync2(inst, value) {
  const ctx = { async: true };
  return toStandardResult(await inst._zod.run({ value, issues: [] }, ctx), ctx);
}
function standardProps(inst) {
  return {
    validate: (value) => {
      const ctx = { async: false };
      try {
        const r = inst._zod.run({ value, issues: [] }, ctx);
        if (!(r instanceof Promise))
          return toStandardResult(r, ctx);
      } catch (_) {}
      return validateAsync2(inst, value);
    },
    vendor: "zod",
    version: 1
  };
}
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = def.pattern ?? anyString;
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var URL_BAD_FORMAT = 1;
var URL_UNPARSEABLE = 2;
function canParseURL(input) {
  try {
    if (typeof URL !== "undefined" && typeof URL.canParse === "function")
      return URL.canParse(input);
    new URL(input);
    return true;
  } catch {
    return false;
  }
}
function validateURL(trimmed, def) {
  if (!("normalize" in def) && !("hostname" in def) && !("protocol" in def)) {
    return canParseURL(trimmed) || URL_UNPARSEABLE;
  }
  return parseURLObject(trimmed, def);
}
function parseURLObject(trimmed, def) {
  if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) {
    return URL_BAD_FORMAT;
  }
  try {
    if (typeof URL !== "undefined") {
      const URLStatic = URL;
      if (typeof URLStatic.parse === "function")
        return URLStatic.parse(trimmed) ?? URL_UNPARSEABLE;
    }
    return new URL(trimmed);
  } catch {
    return URL_UNPARSEABLE;
  }
}
var asciiTabOrNewline = /[\t\n\r]/g;
function stripTabAndNewline(value) {
  return value.replace(asciiTabOrNewline, "");
}
function urlHostnameOk(url, hostname) {
  hostname.lastIndex = 0;
  return hostname.test(url.hostname);
}
function urlProtocolOk(url, protocol) {
  protocol.lastIndex = 0;
  return protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
}
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      const url = validateURL(trimmed, def);
      if (url === URL_BAD_FORMAT) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid URL format",
          input: payload.value,
          inst,
          continue: !def.abort
        });
        return;
      }
      if (url === URL_UNPARSEABLE) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          input: payload.value,
          inst,
          continue: !def.abort
        });
        return;
      }
      if (url === true) {
        payload.value = stripTabAndNewline(trimmed);
        return;
      }
      if (def.hostname && !urlHostnameOk(url, def.hostname)) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid hostname",
          pattern: def.hostname.source,
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
      if (def.protocol && !urlProtocolOk(url, def.protocol)) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid protocol",
          pattern: def.protocol.source,
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
      payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  if (def.length !== undefined && (!Number.isInteger(def.length) || def.length < 1))
    throw new Error(`Invalid nanoid length: ${def.length}`);
  def.pattern ?? (def.pattern = def.length === undefined ? nanoid : nanoidOfLength(def.length));
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
});
var ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
function isValidIPv6(value) {
  if (!ipv6Alphabet.test(value))
    return false;
  return canParseURL(`http://[${value}]`);
}
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (!isValidIPv6(payload.value)) {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
function isValidCIDRv6(value) {
  const parts = value.split("/");
  if (parts.length !== 2)
    return false;
  const [address, prefix] = parts;
  if (!prefix)
    return false;
  const prefixNum = Number(prefix);
  if (`${prefixNum}` !== prefix)
    return false;
  if (prefixNum < 0 || prefixNum > 128)
    return false;
  return isValidIPv6(address);
}
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (!isValidCIDRv6(payload.value)) {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64Charset);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var base64urlCharset = /^[A-Za-z0-9_-]*$/;
function isValidBase64URL(data) {
  if (!base64urlCharset.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64urlCharset);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? String(input) : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function capSize(inst, size) {
  const caps = sizeCaps(inst._zod.def.checks);
  if (!caps.length)
    return;
  const cap = Math.min(...caps.map((c) => c[0]));
  const parse = inst._zod.parse;
  inst._zod.parse = (payload, ctx) => {
    const n = size(payload.value);
    if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
      for (const [max, ch] of sizeCaps(inst._zod.def.checks)) {
        if (n > max && ch._zod.def.when(payload)) {
          const start = payload.issues.length;
          ch._zod.check(payload);
          payload.issues[start].continue = false;
          attachSchema(payload.issues, start, inst);
          return payload;
        }
      }
    }
    return parse(payload, ctx);
  };
}
var arraySize = (input) => Array.isArray(input) ? input.length : -1;
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = memo ? memo.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
    const proms = [];
    const abortEarly = ctx?.abortEarly;
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
        if (abortEarly && result.issues.length !== 0 && aborted(result))
          break;
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
  capSize(inst, arraySize);
});
function handlePropertyResult(result, final, key, input, optin, optout) {
  const isPresent = key in input;
  const isOptionalOut = optout === "optional";
  if (!isPresent && isOptionalOut && optin === "optional") {
    return;
  }
  if (result.issues.length) {
    if (optin !== undefined && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && optin === undefined) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent || optin === "defaulted" && !isOptionalOut) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
var NO_SYMBOL_KEYS = [];
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  const ownSymbols = Object.getOwnPropertySymbols(def.shape);
  const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
  const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
  for (const k of allKeys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    allKeys,
    symbolKeys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const optin = _catchall.optin;
  const optout = _catchall.optout;
  let seen = 0;
  for (const key in input) {
    if (abortEarly && payload.issues.length !== seen) {
      if (aborted(payload, seen))
        break;
      seen = payload.issues.length;
    }
    if (keySet.has(key))
      continue;
    if (key === "__proto__") {
      if (t === "never")
        unrecognized.push(key);
      continue;
    }
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
    } else {
      handlePropertyResult(r, payload, key, input, optin, optout);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst,
      continue: true
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  const sh = desc?.get ? desc.get.raw : def.shape ?? {};
  if (sh) {
    const get = () => {
      const newSh = { ...sh };
      Object.defineProperty(def, "shape", { value: newSh });
      get.raw = newSh;
      return newSh;
    };
    get.raw = sh;
    Object.defineProperty(def, "shape", { get });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazyInternal(inst, "propValues", (zod) => {
    const shape = zod.def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        if (!Object.prototype.hasOwnProperty.call(propValues, key)) {
          assignProp(propValues, key, new Set);
        }
        for (const v of field.values)
          propValues[key].add(v);
        if (field.optin !== undefined)
          propValues[key].add(undefined);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
    const proms = [];
    const shape = value.shape;
    const abortEarly = ctx?.abortEarly;
    let seen = payload.issues.length;
    for (const key of value.allKeys) {
      if (abortEarly && payload.issues.length !== seen) {
        if (aborted(payload, seen))
          break;
        seen = payload.issues.length;
      }
      if (key === "__proto__")
        continue;
      const el = shape[key];
      const optin = el._zod.optin;
      const optout = el._zod.optout;
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
      } else {
        handlePropertyResult(r, payload, key, input, optin, optout);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const memo = globalConfig.memoizer;
  const generateFastpass = (shape) => {
    const normalized = _normalized.value;
    const syms = normalized.symbolKeys;
    const doc = new Doc(["payload", "ctx"], { shape, inst, memo, syms });
    const parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    const prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.allKeys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(memo ? `const newResult = memo.alloc(inst, payload, {}, ctx);` : `const newResult = {};`);
    for (const key of normalized.allKeys) {
      if (key === "__proto__")
        continue;
      const id = ids[key];
      const k = typeof key === "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key);
      const isPresent = `${k} in input`;
      const schema = shape[key];
      const optin = schema?._zod?.optin;
      const isOptionalIn = optin !== undefined;
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(k)};`);
      if (isOptionalIn && isOptionalOut) {
        const assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
        doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `);
        if (optin === "defaulted") {
          doc.write(`newResult[${k}] = ${id}.value;`);
        } else {
          doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `);
        }
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    return doc.compile();
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst, ctx?.abortEarly === true);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== undefined) ? "optional" : undefined);
  defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazyInternal(inst, "values", (zod) => {
    if (zod.def.options.every((o) => o._zod.values)) {
      return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazyInternal(inst, "pattern", (zod) => {
    if (zod.def.options.every((o) => o._zod.pattern)) {
      const patterns = zod.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    if (Object.prototype.hasOwnProperty.call(newObj, "__proto__"))
      delete newObj.__proto__;
    for (const key of sharedKeys) {
      if (key === "__proto__")
        continue;
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  const keyIssues = new Map;
  const collect = (iss, side) => {
    let keys;
    if (iss.code === "unrecognized_keys" && !iss.path?.length) {
      unrecIssue ?? (unrecIssue = iss);
      keys = iss.keys;
    } else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
      const k = String(iss.path[0]);
      if (!keyIssues.has(k))
        keyIssues.set(k, iss);
      keys = [k];
    } else {
      return false;
    }
    for (const k of keys) {
      if (!unrecKeys.has(k))
        unrecKeys.set(k, {});
      unrecKeys.get(k)[side] = true;
    }
    return true;
  };
  for (const iss of left.issues) {
    if (!collect(iss, "l"))
      result.issues.push(iss);
  }
  for (const iss of right.issues) {
    if (!collect(iss, "r"))
      result.issues.push(iss);
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length) {
    const aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
    if (aggregated.length)
      result.issues.push({ ...unrecIssue, keys: aggregated });
    for (const k of bothKeys) {
      if (!aggregated.includes(k) && keyIssues.has(k))
        result.issues.push(keyIssues.get(k));
    }
  }
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    if (aborted(result))
      return result;
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  defineLazyInternal(inst, "pattern", (zod) => {
    const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
    return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
  });
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  globalConfig.memoizer?.guard(inst);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    return payload;
  };
});
function handleOptionalResult(payload, result) {
  payload.value = result.issues.length ? undefined : result.value;
  return payload;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
  inst._zod.optout = "optional";
  defineLazyInternal(inst, "values", (zod) => {
    const values = zod.def.innerType._zod.values;
    return values ? new Set([...values, undefined]) : undefined;
  });
  defineLazyInternal(inst, "pattern", (zod) => {
    const pattern = zod.def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === undefined) {
      if (def.innerType._zod.optin !== "defaulted")
        return payload;
      const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
      if (result instanceof Promise)
        return result.then((result) => handleOptionalResult(payload, result));
      return handleOptionalResult(payload, result);
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
  defineLazyInternal(inst, "pattern", (zod) => {
    const pattern = zod.def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazyInternal(inst, "values", (zod) => {
    return zod.def.innerType._zod.values ? new Set([...zod.def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "defaulted";
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "defaulted";
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "values", (zod) => {
    const v = zod.def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
function handleCatchResult(payload, result, def, ctx) {
  if (!result.issues.length) {
    payload.value = result.value;
    if (result.memo)
      payload.memo = true;
    return payload;
  }
  payload.value = def.catchValue({
    ...result,
    value: payload.value,
    error: {
      issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
    },
    input: payload.value
  });
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleCatchResult(payload, result, def, ctx));
    }
    return handleCatchResult(payload, result, def, ctx);
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
  defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
  defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues);
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  if (!payload.memo)
    payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/memoizer.js
class $ZodCyclicError extends Error {
  constructor() {
    super(`Cannot parse a reference cycle that closes through a transform`);
    this.name = "ZodCyclicError";
  }
}
var STATE = "~memo";
var NO_ISSUES = [];
function isRef(value) {
  return value !== null && typeof value === "object";
}
function cloneIssues(issues) {
  return issues.map((iss) => iss.path ? { ...iss, path: iss.path.slice() } : { ...iss });
}
var recursive = /* @__PURE__ */ new WeakMap;
var NONE = 0;
var ASSUMED = 1;
var PROVEN = 2;
function isRecursive(inst, stack, resolve) {
  const cached = recursive.get(inst);
  if (cached !== undefined)
    return cached ? PROVEN : NONE;
  if (stack.has(inst))
    return PROVEN;
  stack.add(inst);
  let result = NONE;
  const check = (child) => {
    if (result !== PROVEN && child?._zod) {
      const answer = isRecursive(child, stack, resolve);
      if (answer > result)
        result = answer;
    }
  };
  const shape = (sh, spread) => {
    let answer = NONE;
    for (const key of Reflect.ownKeys(sh)) {
      const desc = Object.getOwnPropertyDescriptor(sh, key);
      if (spread && !desc.enumerable)
        continue;
      const child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack, resolve) : NONE;
      if (child > answer)
        answer = child;
    }
    return answer;
  };
  const merge = (answer) => {
    if (answer > result)
      result = answer;
  };
  const def = inst._zod.def;
  const kind = def.type;
  switch (kind) {
    case "object": {
      const raw = rawShape(def);
      merge(raw ? shape(raw, true) : ASSUMED);
      check(def.catchall);
      break;
    }
    case "array":
      check(def.element);
      break;
    case "tuple":
      for (const el of def.items)
        check(el);
      check(def.rest);
      break;
    case "record":
    case "map":
      check(def.keyType);
      check(def.valueType);
      break;
    case "set":
      check(def.valueType);
      break;
    case "union":
      for (const el of def.options)
        check(el);
      break;
    case "intersection":
      check(def.left);
      check(def.right);
      break;
    case "optional":
    case "nullable":
    case "default":
    case "prefault":
    case "catch":
    case "readonly":
    case "nonoptional":
    case "promise":
    case "success":
      check(def.innerType);
      break;
    case "pipe":
      check(def.in);
      check(def.out);
      break;
    case "function":
      check(def.input);
      check(def.output);
      break;
    case "lazy": {
      const inner = def._cachedInner ?? (resolve ? inst._zod.innerType : undefined);
      merge(inner ? isRecursive(inner, stack, false) : ASSUMED);
      break;
    }
    case "template_literal":
    case "string":
    case "number":
    case "int":
    case "boolean":
    case "bigint":
    case "symbol":
    case "undefined":
    case "null":
    case "void":
    case "never":
    case "any":
    case "unknown":
    case "date":
    case "nan":
    case "enum":
    case "literal":
    case "file":
    case "transform":
    case "custom":
      break;
    default: {
      for (const key in def) {
        const desc = Object.getOwnPropertyDescriptor(def, key);
        if (!desc || desc.get)
          continue;
        const value = desc.value;
        if (!value || typeof value !== "object")
          continue;
        if (value._zod)
          check(value);
        else if (Array.isArray(value))
          for (const el of value)
            check(el);
      }
    }
  }
  stack.delete(inst);
  return settle(inst, result);
}
function settle(inst, answer) {
  if (answer !== ASSUMED)
    recursive.set(inst, answer === PROVEN);
  return answer;
}
function bucketFor(state, inst) {
  let bucket = state.buckets.get(inst);
  if (!bucket) {
    bucket = new WeakMap;
    state.buckets.set(inst, bucket);
  }
  return bucket;
}
var handoff;
var open = [];
var memo = {
  alloc(_inst, payload, empty) {
    const bucket = handoff;
    if (!bucket)
      return empty;
    handoff = undefined;
    const entry = { value: empty, issues: null };
    bucket.set(payload.value, entry);
    open.push(entry);
    return empty;
  },
  guard(inst) {
    var _a;
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred.push(() => {
      const base = inst._zod.parse;
      const wrapped = (payload, ctx) => {
        if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value))
          throw new $ZodCyclicError;
        return base(payload, ctx);
      };
      inst._zod.parse = wrapped;
      if (inst._zod.run === base)
        inst._zod.run = wrapped;
    });
  },
  attach(inst) {
    var _a;
    let isRecursiveInst;
    let rechecked = false;
    let lastCtx;
    let lastBucket;
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred.push(() => {
      const base = inst._zod.parse;
      const wrapped = (payload, ctx) => {
        if (isRecursiveInst === undefined) {
          const walked = isRecursive(inst, new Set, false);
          if (walked === NONE) {
            inst._zod.parse = base;
            if (inst._zod.run === wrapped)
              inst._zod.run = base;
            return base(payload, ctx);
          }
          if (walked === PROVEN || rechecked)
            isRecursiveInst = true;
          else
            rechecked = true;
        }
        const input = payload.value;
        if (!isRef(input))
          return base(payload, ctx);
        let state = ctx[STATE];
        if (!state) {
          state = { buckets: new WeakMap, backEdges: undefined };
          ctx[STATE] = state;
        }
        let bucket;
        if (lastCtx === ctx) {
          bucket = lastBucket;
        } else {
          bucket = bucketFor(state, inst);
          lastCtx = ctx;
          lastBucket = bucket;
        }
        const hit = bucket.get(input);
        if (hit) {
          payload.value = hit.value;
          if (hit.issues) {
            if (hit.issues.length)
              payload.issues.push(...cloneIssues(hit.issues));
          } else {
            payload.memo = true;
            state.backEdges ?? (state.backEdges = new WeakSet);
            state.backEdges.add(hit.value);
          }
          return payload;
        }
        handoff = bucket;
        const depth = open.length;
        const result = base(payload, ctx);
        handoff = undefined;
        const entry = open.length > depth ? open.pop() : undefined;
        if (result instanceof Promise) {
          return result.then((r) => {
            if (entry)
              entry.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES;
            return r;
          });
        }
        if (entry)
          entry.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES;
        return result;
      };
      inst._zod.parse = wrapped;
      if (inst._zod.run === base)
        inst._zod.run = wrapped;
    });
  }
};
function memoizer() {
  return memo;
}
function isBackEdge(ctx, value) {
  const backEdges = ctx[STATE]?.backEdges;
  return backEdges !== undefined && isRef(value) && backEdges.has(value);
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/locales/en.js
var error = () => {
  const Sizable = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "email address",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datetime",
    date: "ISO date",
    time: "ISO time",
    duration: "ISO duration",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    mac: "MAC address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded string",
    base64url: "base64url-encoded string",
    json_string: "JSON string",
    e164: "E.164 number",
    currency_code: "currency code",
    credit_card: "credit card number",
    iban: "IBAN",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  function getTypeName(type, input) {
    if (type === "number" && typeof input === "number" && !Number.isFinite(input)) {
      return String(input);
    }
    return TypeDictionary[type] ?? type;
  }
  return (issue) => {
    switch (issue.code) {
      case "invalid_type": {
        const expected = getTypeName(issue.expected);
        const receivedType = parsedType(issue.input);
        const received = getTypeName(receivedType, issue.input);
        return `Invalid input: expected ${expected}, received ${received}`;
      }
      case "invalid_value":
        if (issue.values.length === 1)
          return `Invalid input: expected ${stringifyPrimitive(issue.values[0])}`;
        return `Invalid option: expected one of ${joinValues(issue.values, "|")}`;
      case "too_big": {
        const adj = issue.exact ? "exactly " : issue.inclusive ? "<=" : "<";
        const sizing = getSizing(issue.origin);
        if (sizing)
          return `Too big: expected ${issue.origin ?? "value"} to have ${adj}${issue.maximum.toString()} ${sizing.unit ?? "elements"}`;
        return `Too big: expected ${issue.origin ?? "value"} to be ${adj}${issue.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue.exact ? "exactly " : issue.inclusive ? ">=" : ">";
        const sizing = getSizing(issue.origin);
        if (sizing) {
          return `Too small: expected ${issue.origin} to have ${adj}${issue.minimum.toString()} ${sizing.unit}`;
        }
        return `Too small: expected ${issue.origin} to be ${adj}${issue.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue;
        if (_issue.format === "starts_with") {
          return `Invalid string: must start with "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Invalid string: must end with "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Invalid string: must include "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Invalid string: must match pattern ${_issue.pattern}`;
        return `Invalid ${FormatDictionary[_issue.format] ?? issue.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${issue.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${issue.keys.length > 1 ? "s" : ""}: ${joinValues(issue.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${issue.origin}`;
      case "invalid_union":
        if (issue.options && Array.isArray(issue.options) && issue.options.length > 0) {
          const opts = issue.options.map((o) => `'${o}'`).join(" | ");
          return `Invalid discriminator value. Expected ${opts}`;
        }
        if (issue.inclusive === false) {
          return "Invalid input: more than one option matched";
        }
        return "Invalid input";
      case "invalid_element":
        return `Invalid value in ${issue.origin}`;
      default:
        return `Invalid input`;
    }
  };
};
function en_default() {
  return {
    localeError: error()
  };
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/registries.js
var _a2;
class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/api.js
function snapshotChecks(def) {
  if (def.checks)
    def.checks = [...def.checks];
  return def;
}
function _string(Class, params) {
  return new Class(snapshotChecks({ type: "string", ...normalizeParams(params) }));
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class(snapshotChecks({ type: "number", checks: [], ...normalizeParams(params) }));
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        if (!("input" in _issue))
          _issue.input = payload.value;
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/to-json-schema.js
function assignProps(target, ...sources) {
  for (const source of sources) {
    for (const key of Reflect.ownKeys(source)) {
      if (Object.prototype.propertyIsEnumerable.call(source, key)) {
        assignProp(target, key, source[key]);
      }
    }
  }
  return target;
}
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    sharedDefsExtractedFor: undefined,
    sharedEmitDoneFor: undefined,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    intersections: [],
    deferred: [],
    external: params?.external ?? undefined
  };
}
function handleUnrepresentable(schema, ctx, json, params, message) {
  const result = typeof ctx.unrepresentable === "function" ? ctx.unrepresentable({ zodSchema: schema, path: params.path, message }) : ctx.unrepresentable;
  if (result === "any")
    return false;
  if (result === undefined || result === "throw")
    throw new Error(message);
  Object.assign(json, result);
  return true;
}
function processSchema(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  ctx.sharedDefsExtractedFor = undefined;
  ctx.sharedEmitDoneFor = undefined;
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      processSchema(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    assignProps(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function encodeJSONPointerSegment(segment) {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external)
    return;
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}` };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    if (entry[1] === root && !entry[1].schema.id) {
      return { ref: uriPrefix };
    }
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + encodeJSONPointerSegment(defId) };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
      }
    }
  }
  if (ctx.external)
    ctx.sharedDefsExtractedFor = ctx.external;
}
function compactTypeUnion(schema) {
  const options = schema.anyOf;
  if (!Array.isArray(options) || options.length === 0 || schema.type !== undefined)
    return;
  const types = [];
  for (const option of options) {
    if (!option || typeof option !== "object")
      return;
    compactTypeUnion(option);
    const keys = Object.keys(option);
    if (keys.length !== 1 || keys[0] !== "type")
      return;
    const type = option.type;
    for (const member of Array.isArray(type) ? type : [type]) {
      if (typeof member !== "string")
        return;
      if (!types.includes(member))
        types.push(member);
    }
  }
  delete schema.anyOf;
  schema.type = types.length === 1 ? types[0] : types;
}
var FOLDABLE_KEYS = new Set(["type", "properties", "required", "additionalProperties"]);
var UNION_KEYS = ["oneOf", "anyOf"];
function undeclaredConstraint(member) {
  const extra = member.additionalProperties;
  if (extra === undefined || extra === false || typeof extra !== "object" || extra === null)
    return null;
  return Object.keys(extra).length ? extra : null;
}
function foldObjects(members) {
  const objects = [];
  for (const member of members) {
    if (typeof member !== "object" || member.type !== "object")
      return null;
    for (const key in member) {
      if (!FOLDABLE_KEYS.has(key))
        return null;
    }
    objects.push(member);
  }
  const properties = {};
  const required = new Set;
  for (const object of objects) {
    for (const key in object.properties) {
      if (Object.prototype.hasOwnProperty.call(properties, key))
        continue;
      const parts = [];
      for (const other of objects) {
        const part = other.properties?.[key] ?? undeclaredConstraint(other);
        if (part === null || part === undefined)
          continue;
        if (!parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part)))
          parts.push(part);
      }
      const merged = parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts };
      assignProp(properties, key, merged);
    }
    for (const key of object.required ?? [])
      required.add(key);
  }
  const folded = { type: "object", properties };
  if (required.size)
    folded.required = [...required];
  if (objects.every((object) => object.additionalProperties === false)) {
    folded.additionalProperties = false;
  } else {
    const constraints = [];
    for (const object of objects) {
      const constraint = undeclaredConstraint(object);
      if (constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint)))
        constraints.push(constraint);
    }
    if (constraints.length === 1)
      folded.additionalProperties = constraints[0];
    else if (constraints.length > 1)
      folded.additionalProperties = { allOf: constraints };
  }
  return folded;
}
function foldIntersection(json) {
  const allOf = json.allOf;
  if (!Array.isArray(allOf) || allOf.length < 2)
    return;
  for (const key of FOLDABLE_KEYS)
    if (key in json)
      return;
  const unions = allOf.filter((m) => UNION_KEYS.some((k) => Array.isArray(m[k])));
  let folded = null;
  if (!unions.length) {
    folded = foldObjects(allOf);
  } else {
    const union = unions[0];
    const keyword = UNION_KEYS.find((k) => Array.isArray(union[k]));
    if (Object.keys(union).length !== 1)
      return;
    const rest = allOf.filter((m) => m !== union);
    const branches = union[keyword].map((branch) => foldObjects([...rest, branch]));
    if (branches.some((b) => !b))
      return;
    folded = { [keyword]: branches };
  }
  if (!folded)
    return;
  delete json.allOf;
  assignProps(json, folded);
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        assignProps(schema, refSchema);
      }
      assignProps(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
    for (const entry of [...ctx.seen.entries()].reverse()) {
      flattenRef(entry[0]);
    }
    if (ctx.target !== "openapi-3.0") {
      for (const entry of ctx.seen.entries()) {
        compactTypeUnion(entry[1].def ?? entry[1].schema);
      }
    }
    for (const rewrite of ctx.deferred)
      rewrite();
    if (ctx.intersections.length) {
      const carriers = new Map;
      for (const seen of ctx.seen.values()) {
        for (const json of [seen.schema, seen.def]) {
          const allOf = json?.allOf;
          if (!Array.isArray(allOf))
            continue;
          const existing = carriers.get(allOf);
          if (existing)
            existing.push(json);
          else
            carriers.set(allOf, [json]);
        }
      }
      for (const allOf of ctx.intersections) {
        for (const json of carriers.get(allOf) ?? [])
          foldIntersection(json);
      }
    }
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  assignProps(result, root.defId ? root.schema : root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.def && seen.defId) {
        if (seen.def.id === seen.defId)
          delete seen.def.id;
        assignProp(defs, seen.defId, seen.def);
      }
    }
  }
  if (ctx.external)
    ctx.sharedEmitDoneFor = ctx.external;
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  processSchema(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  processSchema(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/json-schema-processors.js
var narrowMin = (agg, key, value) => {
  if (agg[key] === undefined || value > agg[key])
    agg[key] = value;
};
var narrowMax = (agg, key, value) => {
  if (agg[key] === undefined || value < agg[key])
    agg[key] = value;
};
var narrowBoth = (agg, value) => {
  narrowMin(agg, "minimum", value);
  narrowMax(agg, "maximum", value);
};
var addDivisor = (agg, value) => {
  agg.multipleOf ?? (agg.multipleOf = []);
  if (!agg.multipleOf.includes(value))
    agg.multipleOf.push(value);
};
var addPattern = (agg, pattern) => {
  agg.patterns ?? (agg.patterns = new Set);
  agg.patterns.add(pattern);
};
var intersectMime = (agg, mime) => {
  agg.mime = agg.mime ? agg.mime.filter((m) => mime.includes(m)) : [...mime];
};
var setFormat = (agg, format) => {
  agg.format = format;
  if (format.includes("int"))
    agg.isInt = true;
};
var minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
var maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
var formatContributor = (ranges) => (agg, def) => {
  setFormat(agg, def.format);
  const [minimum, maximum] = ranges[def.format];
  narrowMin(agg, "minimum", minimum);
  narrowMax(agg, "maximum", maximum);
};
var contributors = {
  greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value),
  less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value),
  multiple_of: (agg, def) => addDivisor(agg, def.value),
  number_format: formatContributor(NUMBER_FORMAT_RANGES),
  bigint_format: formatContributor(BIGINT_FORMAT_RANGES),
  min_length: minContributor,
  max_length: maxContributor,
  length_equals: (agg, def) => narrowBoth(agg, def.length),
  min_size: minContributor,
  max_size: maxContributor,
  size_equals: (agg, def) => narrowBoth(agg, def.size),
  string_format: (agg, def) => {
    setFormat(agg, def.format);
    if (def.pattern)
      addPattern(agg, def.pattern);
    if (def.format === "base64" || def.format === "base64url")
      agg.contentEncoding = def.format;
    if (def.local || def.precision === -1)
      agg.laxFormat = true;
  },
  mime_type: (agg, def) => intersectMime(agg, def.mime)
};
function aggregateChecks(schema) {
  const agg = {};
  const def = schema._zod.def;
  const list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
  for (const ch of list)
    contributors[ch._zod.def.check]?.(agg, ch._zod.def);
  const bag = schema._zod.bag;
  if (bag.minimum !== undefined)
    narrowMin(agg, "minimum", bag.minimum);
  if (bag.exclusiveMinimum !== undefined)
    narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum);
  if (bag.maximum !== undefined)
    narrowMax(agg, "maximum", bag.maximum);
  if (bag.exclusiveMaximum !== undefined)
    narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum);
  if (bag.multipleOf !== undefined)
    addDivisor(agg, bag.multipleOf);
  if (bag.format !== undefined) {
    agg.format ?? (agg.format = bag.format);
    if (bag.format.includes("int"))
      agg.isInt = true;
  }
  if (bag.mime)
    intersectMime(agg, bag.mime);
  for (const pattern of bag.patterns ?? [])
    addPattern(agg, pattern);
  return agg;
}
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var exactPatterns = new Map([
  [base64Charset, base64],
  [base64urlCharset, base64url]
]);
var exactPattern = (p) => exactPatterns.get(p) ?? p;
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time" || laxFormat) {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const patternList = [...patterns].map(exactPattern);
    if (patternList.length === 1)
      json.pattern = patternList[0].source;
    else if (patternList.length > 1) {
      json.allOf = [
        ...patternList.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
  json.type = isInt ? "integer" : "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (multipleOf) {
    const divisors = new Set;
    for (const divisor of multipleOf) {
      if (Number.isFinite(divisor) && divisor !== 0)
        divisors.add(Math.abs(divisor));
      else
        handleUnrepresentable(schema, ctx, json, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
    }
    const [first, ...rest] = divisors;
    if (first !== undefined)
      json.multipleOf = first;
    if (rest.length)
      json.allOf = [...json.allOf ?? [], ...rest.map((m) => ({ multipleOf: m }))];
  }
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.length === 0) {
    json.not = {};
    return;
  }
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var customProcessor = (schema, ctx, json, params) => {
  handleUnrepresentable(schema, ctx, json, params, "Custom types cannot be represented in JSON Schema");
};
var transformProcessor = (schema, ctx, json, params) => {
  handleUnrepresentable(schema, ctx, json, params, "Transforms cannot be represented in JSON Schema");
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = aggregateChecks(schema);
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = processSchema(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
function inputOptin(schema) {
  const def = schema._zod.def;
  if (def.type === "pipe" && def.in._zod.traits.has("$ZodTransform")) {
    return inputOptin(def.out);
  }
  if (def.type === "catch") {
    return inputOptin(def.innerType);
  }
  return schema._zod.optin;
}
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const shape = def.shape;
  const symbolKeys = Object.getOwnPropertySymbols(shape);
  if (symbolKeys.length && handleUnrepresentable(schema, ctx, json, params, "Symbol keys cannot be represented in JSON Schema")) {
    return;
  }
  json.type = "object";
  json.properties = {};
  for (const key in shape) {
    assignProp(json.properties, key, processSchema(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    }));
  }
  const requiredKeys = [];
  for (const key of Object.keys(shape)) {
    const field = def.shape[key];
    if (ctx.io === "input" ? inputOptin(field) === undefined : field._zod.optout === undefined) {
      requiredKeys.push(key);
    }
  }
  if (requiredKeys.length > 0) {
    json.required = requiredKeys;
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = processSchema(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => processSchema(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = processSchema(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = processSchema(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
  ctx.intersections.push(allOf);
};
var pendingRecords = new WeakMap;
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var UNREPRESENTABLE_DEFAULT = Symbol();
function serializeDefaultValue(value, schema, ctx, json, params) {
  let unrepresentable = false;
  const serialized = JSON.stringify(value, (_, val) => {
    if (typeof val !== "bigint")
      return val;
    unrepresentable = true;
    return null;
  });
  if (!unrepresentable)
    return JSON.parse(serialized);
  handleUnrepresentable(schema, ctx, json, params, "BigInt defaults cannot be represented in JSON Schema");
  return UNREPRESENTABLE_DEFAULT;
}
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
  if (value !== UNREPRESENTABLE_DEFAULT)
    json.default = value;
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io !== "input")
    return;
  const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
  if (value !== UNREPRESENTABLE_DEFAULT)
    json._prefault = value;
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    handleUnrepresentable(schema, ctx, json, params, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  processSchema(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/errors.js
var _installedErrorProtos = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function _lazyMethod(proto, key, make) {
  Object.defineProperty(proto, key, {
    configurable: true,
    enumerable: false,
    get() {
      const value = make(this);
      Object.defineProperty(this, key, { value, configurable: true, writable: true });
      return value;
    },
    set(value) {
      Object.defineProperty(this, key, { value, configurable: true, writable: true });
    }
  });
}
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  const proto = Object.getPrototypeOf(inst);
  if (_installedErrorProtos.has(proto))
    return;
  _installedErrorProtos.add(proto);
  _lazyMethod(proto, "format", (self2) => (mapper) => formatError(self2, mapper));
  _lazyMethod(proto, "flatten", (self2) => (mapper) => flattenError(self2, mapper));
  _lazyMethod(proto, "addIssue", (self2) => (issue) => {
    self2.issues.push(issue);
    self2.message = JSON.stringify(self2.issues, jsonStringifyReplacer, 2);
  });
  _lazyMethod(proto, "addIssues", (self2) => (issues) => {
    self2.issues.push(...issues);
    self2.message = JSON.stringify(self2.issues, jsonStringifyReplacer, 2);
  });
  Object.defineProperty(proto, "isEmpty", {
    configurable: true,
    enumerable: false,
    get() {
      return this.issues.length === 0;
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, undefined, {
  Parent: Error
});

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/schemas.js
function _ensureDefaultLocale() {
  if (!globalConfig.localeError)
    config(en_default());
}
function _ensureDefaultMemoizer() {
  if (!globalConfig.memoizer)
    config({ memoizer: memoizer() });
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  _ensureDefaultLocale();
  $ZodType.init(inst, def);
  inst.def = def;
  inst.type = def.type;
  return inst;
}, {
  check(...chks) {
    const def = this.def;
    return this.clone(mergeDefs(def, {
      checks: [
        ...def.checks ?? [],
        ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
      ]
    }), { parent: true });
  },
  with(...chks) {
    return this.check(...chks);
  },
  clone(def, params) {
    return clone(this, def, params);
  },
  brand() {
    return this;
  },
  register(reg, meta) {
    reg.add(this, meta);
    return this;
  },
  refine(check, params) {
    return this.check(refine(check, params));
  },
  superRefine(refinement, params) {
    return this.check(superRefine(refinement, params));
  },
  overwrite(fn) {
    return this.check(_overwrite(fn));
  },
  optional() {
    return optional(this);
  },
  exactOptional() {
    return exactOptional(this);
  },
  nullable() {
    return nullable(this);
  },
  nullish() {
    return optional(nullable(this));
  },
  nonoptional(params) {
    return nonoptional(this, params);
  },
  array() {
    return array(this);
  },
  or(arg) {
    return union([this, arg]);
  },
  and(arg) {
    return intersection(this, arg);
  },
  transform(tx) {
    return pipe(this, transform(tx));
  },
  default(d) {
    return _default(this, d);
  },
  prefault(d) {
    return prefault(this, d);
  },
  catch(params) {
    return _catch(this, params);
  },
  pipe(target) {
    return pipe(this, target);
  },
  readonly() {
    return readonly(this);
  },
  describe(description) {
    const cl = this.clone();
    globalRegistry.add(cl, { description });
    return cl;
  },
  meta(...args) {
    if (args.length === 0)
      return globalRegistry.get(this);
    const cl = this.clone();
    globalRegistry.add(cl, args[0]);
    return cl;
  },
  isOptional() {
    return this.safeParse(undefined).success;
  },
  isNullable() {
    return this.safeParse(null).success;
  },
  apply(fn, ...args) {
    return args.length === 0 ? fn(this) : fn(this, ...args);
  },
  get "~standard"() {
    return hide(this, "~standard", {
      ...standardProps(this),
      jsonSchema: {
        input: createStandardJSONSchemaMethod(this, "input"),
        output: createStandardJSONSchemaMethod(this, "output")
      }
    });
  },
  set "~standard"(value) {
    own(this, "~standard", value);
  },
  parse: function _parse(data, params) {
    return parse3(this, data, params, { callee: _parse });
  },
  parseAsync: async function _parseAsync(data, params) {
    return await parseAsync(this, data, params, { callee: _parseAsync });
  },
  safeParse(data, params) {
    return safeParse(this, data, params);
  },
  async safeParseAsync(data, params) {
    return safeParseAsync(this, data, params);
  },
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(value) {
    own(this, "spa", value);
  },
  validate(data, params) {
    return validate(this, data, params);
  },
  validateAsync(data, params) {
    return validateAsync(this, data, params);
  },
  encode: function _encode(data, params) {
    return encode(this, data, params, { callee: _encode });
  },
  decode: function _decode(data, params) {
    return decode(this, data, params, { callee: _decode });
  },
  encodeAsync: async function _encodeAsync(data, params) {
    return await encodeAsync(this, data, params, { callee: _encodeAsync });
  },
  decodeAsync: async function _decodeAsync(data, params) {
    return await decodeAsync(this, data, params, { callee: _decodeAsync });
  },
  safeEncode(data, params) {
    return safeEncode(this, data, params);
  },
  safeDecode(data, params) {
    return safeDecode(this, data, params);
  },
  async safeEncodeAsync(data, params) {
    return safeEncodeAsync(this, data, params);
  },
  async safeDecodeAsync(data, params) {
    return safeDecodeAsync(this, data, params);
  },
  toJSONSchema(params) {
    return createToJSONSchemaMethod(this, {})(params);
  },
  get description() {
    return globalRegistry.get(this)?.description;
  },
  get _def() {
    return this._zod.def;
  }
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
}, /* @__PURE__ */ derived({
  format: (inst) => aggregateChecks(inst).format ?? null,
  minLength: (inst) => aggregateChecks(inst).minimum ?? null,
  maxLength: (inst) => aggregateChecks(inst).maximum ?? null
}, {
  regex(...args) {
    return this.check(_regex(...args));
  },
  includes(...args) {
    return this.check(_includes(...args));
  },
  startsWith(...args) {
    return this.check(_startsWith(...args));
  },
  endsWith(...args) {
    return this.check(_endsWith(...args));
  },
  min(...args) {
    return this.check(_minLength(...args));
  },
  max(...args) {
    return this.check(_maxLength(...args));
  },
  length(...args) {
    return this.check(_length(...args));
  },
  nonempty(...args) {
    return this.check(_minLength(1, ...args));
  },
  lowercase(params) {
    return this.check(_lowercase(params));
  },
  uppercase(params) {
    return this.check(_uppercase(params));
  },
  trim() {
    return this.check(_trim());
  },
  normalize(...args) {
    return this.check(_normalize(...args));
  },
  toLowerCase() {
    return this.check(_toLowerCase());
  },
  toUpperCase() {
    return this.check(_toUpperCase());
  },
  slugify() {
    return this.check(_slugify());
  }
}));
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
}, {
  email(params) {
    return this.check(_email(ZodEmail, params));
  },
  url(params) {
    return this.check(_url(ZodURL, params));
  },
  jwt(params) {
    return this.check(_jwt(ZodJWT, params));
  },
  emoji(params) {
    return this.check(_emoji2(ZodEmoji, params));
  },
  guid(params) {
    return this.check(_guid(ZodGUID, params));
  },
  uuid(params) {
    return this.check(_uuid(ZodUUID, params));
  },
  uuidv4(params) {
    return this.check(_uuidv4(ZodUUID, params));
  },
  uuidv6(params) {
    return this.check(_uuidv6(ZodUUID, params));
  },
  uuidv7(params) {
    return this.check(_uuidv7(ZodUUID, params));
  },
  nanoid(params) {
    return this.check(_nanoid(ZodNanoID, params));
  },
  cuid(params) {
    return this.check(_cuid(ZodCUID, params));
  },
  cuid2(params) {
    return this.check(_cuid2(ZodCUID2, params));
  },
  ulid(params) {
    return this.check(_ulid(ZodULID, params));
  },
  base64(params) {
    return this.check(_base64(ZodBase64, params));
  },
  base64url(params) {
    return this.check(_base64url(ZodBase64URL, params));
  },
  xid(params) {
    return this.check(_xid(ZodXID, params));
  },
  ksuid(params) {
    return this.check(_ksuid(ZodKSUID, params));
  },
  ipv4(params) {
    return this.check(_ipv4(ZodIPv4, params));
  },
  ipv6(params) {
    return this.check(_ipv6(ZodIPv6, params));
  },
  cidrv4(params) {
    return this.check(_cidrv4(ZodCIDRv4, params));
  },
  cidrv6(params) {
    return this.check(_cidrv6(ZodCIDRv6, params));
  },
  e164(params) {
    return this.check(_e164(ZodE164, params));
  },
  datetime(params) {
    return this.check(_isoDateTime(ZodISODateTime, params));
  },
  date(params) {
    return this.check(_isoDate(ZodISODate, params));
  },
  time(params) {
    return this.check(_isoTime(ZodISOTime, params));
  },
  duration(params) {
    return this.check(_isoDuration(ZodISODuration, params));
  }
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  inst.isFinite = true;
}, /* @__PURE__ */ derived({
  minValue: (inst) => {
    const { minimum, exclusiveMinimum } = aggregateChecks(inst);
    return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
  },
  maxValue: (inst) => {
    const { maximum, exclusiveMaximum } = aggregateChecks(inst);
    return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
  },
  isInt: (inst) => {
    const { isInt, multipleOf } = aggregateChecks(inst);
    return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
  },
  format: (inst) => aggregateChecks(inst).format ?? null
}, {
  gt(value, params) {
    return this.check(_gt(value, params));
  },
  gte(value, params) {
    return this.check(_gte(value, params));
  },
  min(value, params) {
    return this.check(_gte(value, params));
  },
  lt(value, params) {
    return this.check(_lt(value, params));
  },
  lte(value, params) {
    return this.check(_lte(value, params));
  },
  max(value, params) {
    return this.check(_lte(value, params));
  },
  int(params) {
    return this.check(int(params));
  },
  safe(params) {
    return this.check(int(params));
  },
  positive(params) {
    return this.check(_gt(0, params));
  },
  nonnegative(params) {
    return this.check(_gte(0, params));
  },
  negative(params) {
    return this.check(_lt(0, params));
  },
  nonpositive(params) {
    return this.check(_lte(0, params));
  },
  multipleOf(value, params) {
    return this.check(_multipleOf(value, params));
  },
  step(value, params) {
    return this.check(_multipleOf(value, params));
  },
  finite() {
    return this;
  }
}));
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  _ensureDefaultMemoizer();
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
}, {
  min(n, params) {
    return this.check(_minLength(n, params));
  },
  nonempty(params) {
    return this.check(_minLength(1, params));
  },
  max(n, params) {
    return this.check(_maxLength(n, params));
  },
  length(n, params) {
    return this.check(_length(n, params));
  },
  unwrap() {
    return this.element;
  }
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  _ensureDefaultMemoizer();
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  installLazyProp(inst, "shape", (self2) => self2._zod.def.shape, false);
}, {
  keyof() {
    return _enum(Object.keys(this._zod.def.shape));
  },
  catchall(catchall) {
    return this.clone(mergeDefs(this._zod.def, { catchall }));
  },
  passthrough() {
    return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
  },
  loose() {
    return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
  },
  strict() {
    return this.clone(mergeDefs(this._zod.def, { catchall: never() }));
  },
  strip() {
    return this.clone(mergeDefs(this._zod.def, { catchall: undefined }));
  },
  extend(incoming) {
    return extend(this, incoming);
  },
  safeExtend(incoming) {
    return safeExtend(this, incoming);
  },
  merge(other) {
    return merge(this, other);
  },
  pick(mask) {
    return pick(this, mask);
  },
  omit(mask) {
    return omit(this, mask);
  },
  partial(...args) {
    return partial(ZodOptional, this, args[0]);
  },
  exactPartial(...args) {
    return partial(ZodExactOptional, this, args[0], "exactPartial");
  },
  required(...args) {
    return required(ZodNonOptional, this, args[0]);
  }
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = [...inst._zod.values];
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  _ensureDefaultMemoizer();
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        if (!("input" in _issue))
          _issue.input = payload.value;
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        return payload;
      });
    }
    payload.value = output;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
// packages/m/dist/pods/schema.js
var plotPointSchema = object({
  x: number2(),
  y: number2()
});
var podSchema = object({
  title: string2(),
  tex: string2(),
  text: string2(),
  plot: array(plotPointSchema.nullable()).optional(),
  note: string2().optional(),
  noteTex: array(string2()).optional(),
  details: array(string2()).optional()
});
var casResultSchema = object({
  ok: boolean2(),
  pods: array(podSchema),
  error: string2().optional()
});

// packages/m/dist/pods/evaluate.js
function trigPlotPod(ast, exprTex, exprText) {
  if (!containsTrigFunction(ast))
    return null;
  const vars = [...freeVariables(ast)];
  if (vars.length !== 1)
    return null;
  const points = samplePlot(ast, vars[0]);
  if (points.filter((p) => p !== null).length <= 2)
    return null;
  return { title: "Plots", tex: `y = ${exprTex}`, text: `plot of y = ${exprText}`, plot: points };
}
function containsImaginaryUnit(a) {
  switch (a.t) {
    case "var":
      return a.name === "i";
    case "num":
      return false;
    case "neg":
    case "fact":
      return containsImaginaryUnit(a.a);
    case "call":
      return containsImaginaryUnit(a.a) || (a.args?.some(containsImaginaryUnit) ?? false);
    default:
      return containsImaginaryUnit(a.a) || containsImaginaryUnit(a.b);
  }
}
function containsZeta(a) {
  switch (a.t) {
    case "var":
    case "num":
      return false;
    case "neg":
    case "fact":
      return containsZeta(a.a);
    case "call":
      return a.name === "zeta" || containsZeta(a.a) || (a.args?.some(containsZeta) ?? false);
    default:
      return containsZeta(a.a) || containsZeta(a.b);
  }
}
function exactComplexForm(ast) {
  if (ast.t === "fact" || ast.t === "call" && ast.name === "gamma") {
    try {
      const poly = toPoly(ast);
      if (poly.terms.size === 1) {
        const [[key, coeff]] = [...poly.terms.entries()];
        const mono = parseKey(key);
        if (mono.size === 1 && mono.get("sqrt(pi)") === 1)
          return {
            tex: `${coeff.isOne() ? "" : coeff.tex()}\\sqrt{\\pi}`,
            text: `${coeff.isOne() ? "" : `(${coeff})*`}sqrt(pi)`
          };
      }
    } catch {}
    if (ast.t === "call") {
      try {
        const c = toPoly(ast).constantValue();
        if (c !== null)
          return { tex: c.tex(), text: c.toString() };
      } catch {}
    }
    return null;
  }
  if (ast.t === "call" && ast.name === "zeta") {
    try {
      const c = toPoly(ast.a).constantValue();
      if (c !== null) {
        const exact = zetaExact(c);
        if (exact !== null && exact !== "pole")
          return { tex: exact.tex, text: exact.text };
      }
    } catch {}
    return null;
  }
  if (ast.t === "pow" && ast.a.t === "var" && ast.a.name === "e")
    return exactComplexForm({ t: "call", name: "exp", a: ast.b });
  if (ast.t !== "call")
    return null;
  let arg;
  try {
    arg = toPoly(ast.a);
  } catch {
    return null;
  }
  const g = gaussianValue(arg);
  if (ast.name === "sqrt" && g !== null && (!g.im.isZero() || g.re.sign() < 0))
    return sqrtGaussianExact(g);
  if (ast.name === "abs" && g !== null && !g.im.isZero()) {
    const r2 = g.re.mul(g.re).add(g.im.mul(g.im));
    if (r2.isZero())
      return { tex: "0", text: "0" };
    const { coeff, radicand } = sqrtRatParts(r2);
    if (radicand === 1n)
      return { tex: coeff.tex(), text: coeff.toString() };
    return {
      tex: `${coeff.isOne() ? "" : coeff.tex()}\\sqrt{${radicand}}`,
      text: `${coeff.isOne() ? "" : `${coeff}*`}sqrt(${radicand})`
    };
  }
  if (["sin", "cos", "tan"].includes(ast.name) && g !== null && g.re.isZero() && !g.im.isZero()) {
    const y = g.im;
    const yTex = y.d === 1n ? `${y}` : `\\left(${y.tex()}\\right)`;
    if (ast.name === "sin")
      return { tex: `i\\sinh${yTex}`, text: `i*sinh(${y})` };
    if (ast.name === "cos")
      return { tex: `\\cosh${yTex}`, text: `cosh(${y})` };
    return { tex: `i\\tanh${yTex}`, text: `i*tanh(${y})` };
  }
  if (ast.name === "exp") {
    for (const [k, c] of arg.terms) {
      const m = parseKey(k);
      if (arg.terms.size === 1 && m.get("i") === 1 && m.get("pi") === 1 && m.size === 2) {
        const r = (Number(c.n) / Number(c.d) % 2 + 2) % 2;
        if (r === 0)
          return { tex: "1", text: "1" };
        if (r === 0.5)
          return { tex: "i", text: "i" };
        if (r === 1)
          return { tex: "-1", text: "-1" };
        if (r === 1.5)
          return { tex: "-i", text: "-i" };
      }
    }
  }
  if (ast.name === "ln" && g !== null) {
    if (g.im.isZero() && g.re.sign() < 0) {
      const mag = g.re.neg();
      const real = mag.isOne() ? "" : `\\ln\\left(${mag.tex()}\\right) + `;
      const realText = mag.isOne() ? "" : `ln(${mag}) + `;
      return { tex: `${real}i\\pi`, text: `${realText}i*pi` };
    }
    if (g.re.isZero() && g.im.isOne())
      return { tex: "\\frac{i\\pi}{2}", text: "(i*pi)/2" };
  }
  return null;
}
function conversionPod(ast, input) {
  const isFact = ast.t === "fact";
  if (!isFact && !(ast.t === "call" && ast.name === "gamma"))
    return null;
  if (isFact) {
    try {
      const value = intValue(ast.a);
      if (value !== null && value >= 0n)
        return null;
    } catch {
      return null;
    }
  }
  let tex, text;
  try {
    const shifted = isFact ? toPoly(ast.a).add(Poly.constant(R1)) : toPoly(ast.a).sub(Poly.constant(R1));
    tex = shifted.tex();
    text = shifted.toString();
    if (text.length > 30) {
      tex = `${astTex(ast.a)} ${isFact ? "+" : "-"} 1`;
      const argText = isFact ? input.trim().replace(/!$/, "") : input.trim().replace(/^gamma\((.*)\)$/i, "$1");
      text = `${argText} ${isFact ? "+" : "-"} 1`;
    }
  } catch {
    tex = `${astTex(ast.a)} ${isFact ? "+" : "-"} 1`;
    text = tex;
  }
  if (isFact)
    return { title: "Gamma form", tex: `\\Gamma\\left(${tex}\\right)`, text: `Gamma(${text})` };
  const simple = /^[A-Za-z0-9]+$/.test(text);
  return {
    title: "Factorial form",
    tex: simple ? `${tex}!` : `\\left(${tex}\\right)!`,
    text: simple ? `${text}!` : `(${text})!`
  };
}
function isExpandedAst(a) {
  const terms = [];
  const flatten = (x) => {
    if (x.t === "add" || x.t === "sub") {
      flatten(x.a);
      flatten(x.b);
    } else
      terms.push(x);
  };
  flatten(a);
  const isAtom = (x) => x.t === "num" || x.t === "var" || x.t === "call" || x.t === "fact" || x.t === "pow" && isAtom(x.a) && x.b.t === "num" || x.t === "neg" && isAtom(x.a);
  const isMonomial = (x) => isAtom(x) || x.t === "mul" && isMonomial(x.a) && isMonomial(x.b) || x.t === "div" && isMonomial(x.a) && x.b.t === "num" || x.t === "neg" && isMonomial(x.a);
  if (!terms.every(isMonomial))
    return false;
  try {
    const keys = terms.map((term) => {
      const poly = toPoly(term);
      return poly.terms.size === 1 ? [...poly.terms.keys()][0] : null;
    });
    return keys.every((key) => key !== null) && new Set(keys).size === keys.length;
  } catch {
    return false;
  }
}
function ratFromNumber(x) {
  if (Math.abs(x) < 0.000000000000001)
    return R0;
  let [p0, p1, q0, q1] = [0n, 1n, 1n, 0n];
  let y = x;
  for (let i = 0;i < 30; i++) {
    const a = Math.floor(y);
    [p0, p1] = [p1, BigInt(a) * p1 + p0];
    [q0, q1] = [q1, BigInt(a) * q1 + q0];
    if (q1 > 1000000n)
      return null;
    if (Math.abs(x - Number(p1) / Number(q1)) < 0.000000000001)
      return new Rat(p1, q1);
    const frac = y - a;
    if (frac < 0.000000000000001)
      break;
    y = 1 / frac;
  }
  return null;
}
function evaluate(input) {
  const result = evaluateInner(input);
  const inputPod = result.pods.find((pod) => pod.title === "Input");
  if (inputPod) {
    result.pods = result.pods.filter((pod) => !(pod.title === "Result" && pod.tex === inputPod.tex && pod.text.replaceAll(" ", "") === input.trim().replaceAll(" ", "")));
  }
  const resultPod = result.pods.find((pod) => pod.title === "Result");
  if (resultPod && /^-?\d+(\.\d+)?$/.test(resultPod.text.trim())) {
    result.pods = result.pods.filter((pod) => !(pod.title === "Decimal approximation" && pod.text.trim() === resultPod.text.trim()));
  }
  return casResultSchema.parse(result);
}
function evaluateInner(input) {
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
      const vars = [...new Set(eqs.flatMap((e) => e.variables()))].filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i").sort();
      if (vars.length !== eqs.length || vars.length > 4)
        throw new CasError("solve needs as many equations as variables (max 4)");
      const g0 = () => ({ re: R0, im: R0 });
      const coeffOf = (e, v) => {
        const out = g0();
        for (const [k, coeff] of e.terms) {
          const m = parseKey(k);
          const rest = new Map(m);
          rest.delete("i");
          const isCoeff = v === null ? rest.size === 0 : rest.size === 1 && rest.get(v) === 1;
          if (!isCoeff)
            continue;
          if (m.get("i") === 1)
            out.im = coeff;
          else
            out.re = coeff;
        }
        return out;
      };
      const rows = eqs.map((e) => {
        if (e.degree() > 1)
          throw new CasError("solve handles linear systems");
        const constant = coeffOf(e, null);
        return [
          ...vars.map((v) => coeffOf(e, v)),
          { re: constant.re.neg(), im: constant.im.neg() }
        ];
      });
      const n = vars.length;
      const gMul = (x, y) => ({
        re: x.re.mul(y.re).sub(x.im.mul(y.im)),
        im: x.re.mul(y.im).add(x.im.mul(y.re))
      });
      const gSub = (x, y) => ({ re: x.re.sub(y.re), im: x.im.sub(y.im) });
      const gZero = (x) => x.re.isZero() && x.im.isZero();
      for (let col = 0, row = 0;col < n && row < n; col++, row++) {
        let piv = row;
        while (piv < n && gZero(rows[piv][col]))
          piv++;
        if (piv === n)
          throw new CasError("system is singular");
        [rows[row], rows[piv]] = [rows[piv], rows[row]];
        const pv = rows[row][col];
        rows[row] = rows[row].map((x) => gaussianDiv(x, pv));
        for (let r = 0;r < n; r++) {
          if (r === row || gZero(rows[r][col]))
            continue;
          const f = rows[r][col];
          rows[r] = rows[r].map((x, j) => gSub(x, gMul(f, rows[row][j])));
        }
      }
      const sol = solutionFromLines(vars.map((v, i) => `${v} = ${formatGaussian(rows[i][n]).tex}`), vars.map((v, i) => `${v} = ${formatGaussian(rows[i][n]).text}`));
      return {
        ok: true,
        pods: [
          {
            title: "Input",
            tex: eqs.map((e) => `${e.tex()} = 0`).join(",\\quad "),
            text: input.trim()
          },
          { title: "Solutions", tex: sol.tex, text: sol.text }
        ]
      };
    }
    const trimmedInput = input.trim();
    const singleMatrix = (() => {
      if (!trimmedInput.startsWith("[["))
        return false;
      let depth = 0;
      for (let i = 0;i < trimmedInput.length; i++) {
        if (trimmedInput[i] === "[")
          depth++;
        else if (trimmedInput[i] === "]" && --depth === 0)
          return i === trimmedInput.length - 1;
      }
      return false;
    })();
    if (trimmedInput.includes("[[") && !singleMatrix) {
      const value = evalMatrixExpression(trimmedInput);
      if (value !== null) {
        const pods = [
          { title: "Input", tex: `\\text{${trimmedInput}}`, text: trimmedInput },
          { title: "Result", tex: value.tex, text: value.text }
        ];
        if (value.rows.length === (value.rows[0]?.length ?? 0)) {
          const d = matrixDeterminant(value.rows);
          pods.push({ title: "Determinant", tex: d.tex(), text: d.toString() });
          const trace = value.rows.reduce((acc, row, i) => acc.add(row[i]), Poly.zero());
          pods.push({ title: "Trace", tex: trace.tex(), text: trace.toString() });
        }
        return { ok: true, pods };
      }
    }
    if (input.trim().startsWith("[[")) {
      const rows = parseMatrix(input);
      const n = rows.length;
      const texMat = (m) => `\\begin{pmatrix}${m.map((r) => r.map((e) => e.tex()).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
      const pods = [{ title: "Input", tex: texMat(rows), text: input.trim() }];
      const d = matrixDeterminant(rows);
      pods.push({ title: "Determinant", tex: d.tex(), text: d.toString() });
      if (n === 2) {
        const [[a, b], [c, e]] = rows;
        const dc = d.constantValue();
        if (dc !== null && !dc.isZero()) {
          const inv = [
            [e, b.neg()],
            [c.neg(), a]
          ].map((r) => r.map((x) => x.scale(R1.div(dc))));
          pods.push({ title: "Inverse", tex: texMat(inv), text: "inverse matrix" });
        }
      }
      const trace = rows.reduce((acc, row, i) => acc.add(row[i]), Poly.zero());
      pods.push({ title: "Trace", tex: trace.tex(), text: trace.toString() });
      const eig = eigen(rows);
      pods.push({
        title: "Characteristic polynomial",
        tex: eig.characteristicPolynomial.tex,
        text: eig.characteristicPolynomial.text
      });
      if (eig.eigenvalues.length) {
        pods.push({
          title: "Eigenvalues",
          tex: eig.eigenvalues.map((e, i) => `\\lambda_{${i + 1}} = ${e.tex}${e.multiplicity > 1 ? ` \\text{ (multiplicity ${e.multiplicity})}` : ""}`).join(",\\quad "),
          text: eig.eigenvalues.map((e, i) => `lambda${i + 1} = ${e.text}${e.multiplicity > 1 ? ` (multiplicity ${e.multiplicity})` : ""}`).join(", ")
        });
        pods.push({
          title: "Eigenvectors",
          tex: eig.pairs.map((pair) => `\\lambda = ${pair.eigenvalue.tex}:\\quad ${pair.eigenvector?.tex ?? "\\text{not written out}"}`).join(" \\\\ "),
          text: eig.pairs.map((pair) => `eigenvalue ${pair.eigenvalue.text}: ${pair.eigenvector?.text ?? "not written out"}` + (pair.note ? ` (${pair.note})` : "")).join("; ") + (eig.note ? `; ${eig.note}` : "")
        });
      } else if (eig.note) {
        pods.push({ title: "Eigenvalues", tex: `\\text{${eig.note}}`, text: eig.note });
      }
      return { ok: true, pods };
    }
    let body = input.trim();
    if (body.endsWith("=") && !/[=<>!]$/.test(body.slice(0, -1))) {
      const stripped = body.slice(0, -1).trimEnd();
      let depth = 0, topLevelEquals = false;
      for (const ch of stripped) {
        if (ch === "(" || ch === "[")
          depth++;
        else if (ch === ")" || ch === "]")
          depth--;
        else if (ch === "=" && depth === 0)
          topLevelEquals = true;
      }
      if (!topLevelEquals && stripped)
        body = stripped;
    }
    const ode = odePods(body);
    if (ode !== null)
      return { ok: true, pods: ode };
    const sequence = parseSequence(body);
    if (sequence !== null)
      return { ok: true, pods: sequencePods(body, sequence) };
    const eq = body.indexOf("=");
    if (eq > 0) {
      const lhs = parse(body.slice(0, eq)), rhs = parse(body.slice(eq + 1));
      const diff = toPoly(lhs).sub(toPoly(rhs));
      const pods = [{ title: "Input", tex: `${astTex(lhs)} = ${astTex(rhs)}`, text: body }];
      const constant = diff.constantValue();
      if (constant !== null) {
        const truth = constant.isZero() ? "true" : "false";
        pods.push({ title: "Result", tex: `\\text{${truth}}`, text: truth });
        return { ok: true, pods };
      }
      const rhsZero = toPoly(rhs).isZero();
      const lhsZero = toPoly(lhs).isZero();
      if (!(rhsZero && isExpandedAst(lhs) || lhsZero && isExpandedAst(rhs)))
        pods.push({
          title: "Expanded form",
          tex: `${diff.tex()} = 0`,
          text: `${diff.toString()} = 0`
        });
      const f = factorTex(diff);
      if (f)
        pods.push({ title: "Factored form", tex: `${f} = 0`, text: f });
      const roots = symbolicSolve(diff);
      if (roots)
        pods.push({ title: "Solutions", tex: roots.tex, text: roots.text });
      const plotSide = (dep, expr, indep) => {
        if (dep.t !== "var")
          return null;
        const vars = [...freeVariables(expr)];
        if (vars.some((v) => v !== indep))
          return null;
        const sampled = samplePlot(expr, indep);
        const points = dep.name === "y" ? sampled : sampled.map((pt) => pt === null ? null : { x: pt.y, y: pt.x });
        if (points.filter((pt) => pt !== null).length <= 2)
          return null;
        return {
          title: "Plots",
          tex: `${astTex(lhs)} = ${astTex(rhs)}`,
          text: `plot of ${body}`,
          plot: points
        };
      };
      const eqPlot = (lhs.t === "var" && lhs.name === "y" ? plotSide(lhs, rhs, "x") : null) ?? (rhs.t === "var" && rhs.name === "y" ? plotSide(rhs, lhs, "x") : null) ?? (lhs.t === "var" && lhs.name === "x" ? plotSide(lhs, rhs, "y") : null) ?? (rhs.t === "var" && rhs.name === "x" ? plotSide(rhs, lhs, "y") : null);
      if (eqPlot)
        pods.push(eqPlot);
      const rank = (title) => title === "Input" ? 0 : title === "Solutions" ? 1 : title === "Plots" ? 2 : title === "Expanded form" ? 3 : 4;
      pods.sort((x, y) => rank(x.title) - rank(y.title));
      return { ok: true, pods };
    }
    const ast = parse(body);
    if (ast.t === "call" && ["factor", "expand", "differentiate", "integrate"].includes(ast.name)) {
      const calcVar = mainVariable(freeVariables(ast.a)) ?? "x";
      const innerText = body.slice(body.indexOf("(") + 1, -1);
      const inputPod = {
        title: "Input",
        tex: `\\mathrm{${ast.name}}\\left(${astTex(ast.a)}\\right)`,
        text: input.trim()
      };
      let poly = null;
      try {
        poly = toPoly(ast.a);
      } catch {}
      const pods = [inputPod];
      if (ast.name === "integrate") {
        const integral = astIntegral(ast.a, calcVar);
        if (integral === null)
          pods.push({
            title: "Indefinite integral",
            tex: "\\text{not identified}",
            text: "not identified"
          });
        else {
          let resultTex = astTex(integral), resultText = astText(integral);
          try {
            const ip = toPoly(integral);
            if (ip.variables().every((v) => /^[a-zA-Z]$/.test(v))) {
              resultTex = ip.tex();
              resultText = ip.toString();
            }
          } catch {}
          pods.push(integralPod(calcVar, astTex(ast.a), innerText, resultTex, resultText));
        }
      } else if (ast.name === "differentiate") {
        const derivative = simplifyAst(astDerivative(ast.a, calcVar));
        let resultTex = astTex(derivative), resultText = astText(derivative);
        try {
          const dp = toPoly(derivative);
          if (dp.variables().every((v) => /^[a-zA-Z]$/.test(v))) {
            resultTex = dp.tex();
            resultText = dp.toString();
          }
        } catch {}
        pods.push(derivativePod(calcVar, astTex(ast.a), innerText, resultTex, resultText));
      } else {
        if (poly === null)
          throw new CasError(`${ast.name} expects a polynomial`);
        const resultTex = ast.name === "factor" ? factorTex(poly) ?? poly.tex() : poly.tex();
        pods.push({
          title: "Result",
          tex: resultTex,
          text: ast.name === "factor" ? resultTex : poly.toString()
        });
      }
      const vars = poly?.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i" && v !== "e") ?? [];
      if (poly !== null && vars.length === 1 && poly.variables().length === 1 && poly.degree() >= 1) {
        const points = [];
        for (let i = 0;i <= 100; i++) {
          const x = -5 + i / 10;
          let y = 0;
          for (const [k, c] of poly.terms)
            y += c.toNumber() * x ** (parseKey(k).get(vars[0]) ?? 0);
          if (Number.isFinite(y) && Math.abs(y) < 1e6)
            points.push({ x, y });
        }
        pods.push({
          title: "Plots",
          tex: `y = ${poly.tex()}`,
          text: `plot of y = ${poly.toString()}`,
          plot: points
        });
      } else {
        const plot = trigPlotPod(ast.a, astTex(ast.a), innerText);
        if (plot)
          pods.push(plot);
      }
      return { ok: true, pods };
    }
    const pods = [{ title: "Input", tex: astTex(ast), text: input.trim() }];
    if (ast.t === "fact") {
      const n = intValue(ast.a);
      if (n !== null && n > 5000n) {
        const info = factorialInfo(n);
        const lastDigits = lastNonZeroDigitsOfFactorial(n, 6);
        const fd = factorialDigits(n);
        const first = fd.firstDigits.slice(0, 27);
        const zeroRun = "0".repeat(3);
        const scientific = (value) => {
          const digits = value.toString();
          if (digits.length <= 6)
            return digits;
          return `${digits[0]}.${digits.slice(1, 6)}×10^${digits.length - 1}`;
        };
        const scientificTex = (value) => {
          const digits = value.toString();
          if (digits.length <= 6)
            return digits;
          return `${digits[0]}.${digits.slice(1, 6)}\\times 10^{${digits.length - 1}}`;
        };
        return {
          ok: true,
          pods: [
            { title: "Input", tex: astTex(ast), text: input.trim() },
            {
              title: "Result",
              tex: `${first}\\ldots${lastDigits}${zeroRun}\\ldots${zeroRun}`,
              text: `${first}...${lastDigits}${zeroRun}...${zeroRun}`,
              note: `(${scientific(fd.numberLength)} decimal digits)
(${scientific(info.trailingZeros)} trailing zeroes)`,
              noteTex: [
                `\\left(${scientificTex(fd.numberLength)}\\ \\text{decimal digits}\\right)`,
                `\\left(${scientificTex(info.trailingZeros)}\\ \\text{trailing zeroes}\\right)`
              ]
            },
            {
              title: "Power of 10 representation",
              tex: `10^{10^{${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)}}}`,
              text: `10^(10^${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)})`
            }
          ]
        };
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
            const decomposed = parts.join(" + ").replaceAll("+ -", "- ");
            if (decomposed !== astTex(ast))
              pods.push({
                title: "Partial fraction decomposition",
                tex: decomposed,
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
      return {
        ok: true,
        pods: [
          { title: "Input", tex: astTex(ast), text: input.trim() },
          {
            title: "Plots",
            tex: `y = ${astTex(ast)}`,
            text: `plot of y = ${v}^${v}`,
            plot: points
          },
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
          {
            title: "Global minimum",
            tex: `e^{-1/e} \\text{ at } ${v} = 1/e`,
            text: "e^(-1/e) at x = 1/e"
          },
          {
            title: "Limit",
            tex: `\\lim_{${v} \\to 0^{+}} ${astTex(ast)} = 1`,
            text: "limit as x -> 0+ is 1"
          }
        ]
      };
    }
    if (ast.t === "var" && ast.name === "pi") {
      return {
        ok: true,
        pods: [
          { title: "Input", tex: "\\pi", text: "pi" },
          {
            title: "Decimal approximation",
            tex: "3.14159265358979323846\\ldots",
            text: "3.14159265358979323846..."
          },
          { title: "Symbol", tex: "\\pi", text: "pi" },
          {
            title: "Definition",
            tex: "\\text{ratio of a circle's circumference to its diameter}",
            text: "ratio of circumference to diameter"
          },
          {
            title: "Continued fraction",
            tex: "[3; 7, 15, 1, 292, 1, 1, 1, 2, 1, 3, 1, \\ldots]",
            text: "[3; 7, 15, 1, 292, ...]"
          }
        ]
      };
    }
    if (ast.t === "var" && ast.name === "tau") {
      return {
        ok: true,
        pods: [
          { title: "Input", tex: "\\tau", text: "tau" },
          {
            title: "Decimal approximation",
            tex: "6.28318530717958647693\\ldots",
            text: "6.28318530717958647693..."
          },
          { title: "Symbol", tex: "\\tau", text: "tau" },
          {
            title: "Definition",
            tex: "\\tau = 2\\pi\\text{, ratio of a circle's circumference to its radius}",
            text: "tau = 2pi, ratio of circumference to radius"
          },
          {
            title: "Continued fraction",
            tex: "[6; 3, 1, 1, 7, 2, 146, 3, 6, 1, \\ldots]",
            text: "[6; 3, 1, 1, 7, 2, 146, ...]"
          }
        ]
      };
    }
    if (ast.t === "var" && ast.name === "phi") {
      return {
        ok: true,
        pods: [
          { title: "Input", tex: "\\phi", text: "phi" },
          {
            title: "Decimal approximation",
            tex: "1.61803398874989484820\\ldots",
            text: "1.61803398874989484820..."
          },
          { title: "Symbol", tex: "\\phi", text: "phi" },
          {
            title: "Definition",
            tex: "\\phi = \\frac{1 + \\sqrt{5}}{2}\\text{, the golden ratio}",
            text: "phi = (1 + sqrt(5))/2, the golden ratio"
          },
          {
            title: "Continued fraction",
            tex: "[1; 1, 1, 1, 1, 1, 1, 1, \\ldots]",
            text: "[1; 1, 1, 1, ...]"
          }
        ]
      };
    }
    const exactInt = (() => {
      try {
        return intValue(ast);
      } catch {
        return null;
      }
    })();
    const zetaPole = ast.t === "call" && ast.name === "zeta" && intValue(ast.a) === 1n;
    if (zetaPole) {
      const message = "zeta(1) is undefined: the Riemann zeta function has a pole at s = 1";
      return {
        ok: false,
        pods: [
          { title: "Input", tex: astTex(ast), text: input.trim() },
          { title: "Error", tex: `\\text{${message}}`, text: message }
        ],
        error: message
      };
    }
    const poleArg = ast.t === "fact" ? (() => {
      const v = intValue(ast.a);
      return v !== null && v < 0n ? `(${v})!` : null;
    })() : ast.t === "call" && ast.name === "gamma" ? (() => {
      const v = intValue(ast.a);
      return v !== null && v <= 0n ? `gamma(${v})` : null;
    })() : null;
    if (poleArg !== null) {
      const message = `${poleArg} is undefined: the gamma function has a pole there`;
      return {
        ok: false,
        pods: [
          { title: "Input", tex: astTex(ast), text: input.trim() },
          conversionPod(ast, input),
          { title: "Error", tex: `\\text{${message}}`, text: message }
        ],
        error: message
      };
    }
    let poly = null;
    try {
      poly = toPoly(ast);
    } catch (e) {
      if (!(e instanceof CasError))
        throw e;
      if (e.message === "division by zero") {
        return {
          ok: true,
          pods: [
            { title: "Input", tex: astTex(ast), text: input.trim() },
            { title: "Result", tex: "\\text{(undefined)}", text: "(undefined)" }
          ]
        };
      }
      if (!e.message.startsWith("not a polynomial"))
        pods.push({ title: "Note", tex: `\\text{${e.message}}`, text: e.message });
    }
    if (poly !== null) {
      const expanded = poly.tex();
      const singleAtom = poly.terms.size === 1 && [...poly.terms.values()][0].isOne();
      const gaussian = gaussianValue(poly);
      const exactZeta = ast.t === "call" && ast.name === "zeta" && (() => {
        const c = (() => {
          try {
            return toPoly(ast.a).constantValue();
          } catch {
            return null;
          }
        })();
        return c !== null && zetaExact(c) !== null && zetaExact(c) !== "pole";
      })();
      const exactGamma = (ast.t === "fact" || ast.t === "call" && ast.name === "gamma") && (poly.variables().length === 1 && poly.variables()[0] === "sqrt(pi)" || ast.t === "call" && poly.constantValue() !== null);
      if (freeVariables(ast).size > 0 && expanded !== astTex(ast) && !isExpandedAst(ast) && !singleAtom && (gaussian === null || gaussian.im.isZero() && !containsImaginaryUnit(ast)) && !exactGamma && !exactZeta)
        pods.push({ title: "Expanded form", tex: expanded, text: poly.toString() });
      const factored = freeVariables(ast).size > 0 && !exactZeta && (gaussian === null || gaussian.im.isZero()) ? factorTex(poly) : null;
      if (factored !== null && factored !== expanded && !singleAtom)
        pods.push({ title: "Alternate form", tex: factored, text: factored });
      const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i" && v !== "e");
      const algebraic = poly.variables().every((v) => /^[a-zA-Z]$/.test(v));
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
          if (poly.variables().includes("i")) {
            const roots = symbolicSolve(poly);
            if (roots)
              pods.push({ title: "Roots", tex: roots.tex, text: roots.text });
          } else {
            const coeffs = Array.from({ length: poly.degree() + 1 }, () => R0);
            for (const [k, c] of poly.terms)
              coeffs[parseKey(k).get(vars[0]) ?? 0] = c;
            const roots = numericRoots(coeffs, vars[0]);
            pods.push({ title: "Roots", tex: roots.tex, text: roots.text });
            exactRational = !roots.tex.includes("\\sqrt");
          }
        }
        if (poly.degree() >= 3 && !exactRational && !poly.variables().includes("i")) {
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
          if (found.length) {
            const lines = solutionFromLines(found.map((r) => `${vars[0]} \\approx ${r.toPrecision(10)}`), found.map((r) => `${vars[0]} ≈ ${r}`));
            pods.push({
              title: "Real roots (approx., in [-10, 10])",
              tex: lines.tex,
              text: lines.text
            });
          }
        }
      }
      const c = poly.constantValue();
      if (c !== null && ast.t !== "num" && freeVariables(ast).size === 0 && !pods.some((pod) => pod.title === "Result"))
        pods.push({ title: "Result", tex: c.tex(), text: c.toString() });
      else if (gaussian !== null && (!gaussian.im.isZero() || containsImaginaryUnit(ast)) && !pods.some((pod) => pod.title === "Result")) {
        const formatted = formatGaussian(gaussian);
        pods.push({ title: "Result", tex: formatted.tex, text: formatted.text });
        if (ast.t === "var" && ast.name === "i")
          pods.push({
            title: "Definition",
            tex: "i^{2} = -1",
            text: "i is the imaginary unit, i^2 = -1"
          });
      }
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
    if (!pods.some((pod) => pod.title === "Simplified form" || pod.title === "Result")) {
      const simplified = simplifyAst(ast);
      const simplifiedText = astText(simplified);
      if (simplifiedText !== astText(ast) && !pods.some((pod) => pod.text === simplifiedText)) {
        if (simplified.t === "num")
          pods.push({ title: "Result", tex: simplified.v.tex(), text: simplifiedText });
        else
          pods.push({ title: "Simplified form", tex: astTex(simplified), text: simplifiedText });
      }
    }
    let approxInResult = false;
    if (freeVariables(ast).size === 0 && !pods.some((pod) => pod.title === "Result")) {
      const exact = exactComplexForm(ast);
      if (exact !== null) {
        pods.push({ title: "Result", tex: exact.tex, text: exact.text });
      } else if (ast.t === "call" && ast.name === "zeta") {
        const value = complexValue(ast);
        if (value !== null) {
          const approx = formatComplex(value);
          pods.push({
            title: "Result",
            tex: `${astTex(ast)} \\approx ${approx}`,
            text: `${input.trim()} approx ${approx}`
          });
          approxInResult = true;
        }
      } else if ((ast.t === "fact" || ast.t === "call" && ast.name === "gamma") && exactInt === null && (poly === null || gaussianValue(poly) === null)) {
        const value = complexValue(ast);
        if (value !== null) {
          let argTex, argText;
          try {
            const argPoly = ast.t === "fact" ? toPoly(ast.a).add(Poly.constant(R1)) : toPoly(ast.a);
            const g = gaussianValue(argPoly);
            if (g !== null) {
              const formatted = formatGaussian(g);
              argTex = formatted.tex;
              argText = formatted.text;
            } else {
              argTex = astTex(ast.t === "fact" ? ast.a : ast.a);
              argText = input.trim();
            }
          } catch {
            argTex = astTex(ast.a);
            argText = input.trim();
          }
          const approx = formatComplex(value);
          pods.push({
            title: "Result",
            tex: `\\Gamma\\left(${argTex}\\right) \\approx ${approx.replaceAll("i", "i")}`,
            text: `Gamma(${argText}) approx ${approx}`
          });
          approxInResult = true;
        }
      } else if (poly !== null && ast.t !== "num") {
        pods.push({ title: "Result", tex: poly.tex(), text: poly.toString() });
      }
    }
    if (!pods.some((pod) => pod.title === "Derivative")) {
      const v = mainVariable(freeVariables(ast));
      if (v !== null) {
        const render = (x) => {
          try {
            const xp = toPoly(x);
            if (xp.variables().every((name) => /^[a-zA-Z]$/.test(name)))
              return { tex: xp.tex(), text: xp.toString() };
          } catch {}
          return { tex: astTex(x), text: astText(x) };
        };
        try {
          const d = render(simplifyAst(astDerivative(ast, v)));
          pods.push(derivativePod(v, astTex(ast), input.trim(), d.tex, d.text));
        } catch {}
        const integral = astIntegral(ast, v);
        if (integral !== null) {
          const r = render(integral);
          pods.push(integralPod(v, astTex(ast), input.trim(), r.tex, r.text));
        }
      }
    }
    {
      const vars = freeVariables(ast);
      const v = vars.size === 1 ? [...vars][0] : null;
      const polyOnly = poly !== null && poly.variables().every((name) => name === v);
      const taylorable = (a) => a.t === "call" ? [
        "sin",
        "cos",
        "tan",
        "csc",
        "sec",
        "cot",
        "sinh",
        "cosh",
        "tanh",
        "exp",
        "ln",
        "log",
        "sqrt"
      ].includes(a.name) && taylorable(a.a) : a.t === "num" || a.t === "var" ? true : a.t === "fact" ? false : taylorable(a.a) && (!("b" in a) || taylorable(a.b));
      if (v !== null && !polyOnly && taylorable(ast)) {
        try {
          const coeffs = [];
          let deriv = ast;
          let factorial = 1n;
          for (let n = 0;n <= 8; n++) {
            if (n > 0) {
              deriv = simplifyAst(astDerivative(deriv, v));
              factorial *= BigInt(n);
            }
            const at0 = simplifyAst(substitute(deriv, v, { t: "num", v: R0 }));
            let c = null;
            try {
              c = toPoly(at0).constantValue();
            } catch {
              c = null;
            }
            if (c === null) {
              const num = approxValue(at0);
              if (num === null || !Number.isFinite(num))
                throw new Error("not exact at 0");
              c = ratFromNumber(num);
              if (c === null)
                throw new Error("not rational at 0");
            }
            coeffs.push(c.div(new Rat(factorial)));
          }
          const terms = coeffs.map((c, n) => ({ c, n })).filter(({ c }) => !c.isZero());
          if (terms.length >= 2) {
            const termTex = ({ c, n }) => {
              const abs = c.n < 0n ? c.neg() : c;
              const coef = n === 0 ? abs.toString() : abs.isOne() ? "" : abs.d === 1n ? `${abs.n}` : `\\frac{${abs.n}}{${abs.d}}`;
              const power = n === 0 ? "" : n === 1 ? v : `${v}^{${n}}`;
              return coef + power;
            };
            const termText = ({ c, n }) => {
              const abs = c.n < 0n ? c.neg() : c;
              const coef = n === 0 ? abs.toString() : abs.isOne() ? "" : `${abs}*`;
              const power = n === 0 ? "" : n === 1 ? v : `${v}^${n}`;
              return coef + power;
            };
            const join = (render, dots) => terms.map((t, i) => i === 0 ? `${t.c.n < 0n ? "-" : ""}${render(t)}` : ` ${t.c.n < 0n ? "-" : "+"} ${render(t)}`).join("") + ` ${dots}`;
            pods.push({
              title: "Taylor series",
              tex: `${astTex(ast)} = ${join(termTex, "+ \\cdots")}`,
              text: `${input.trim()} = ${join(termText, "+ ...")}`
            });
          }
        } catch {}
      }
    }
    if (poly !== null) {
      const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i" && v !== "e");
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
          pods.push({
            title: "Plots",
            tex: `y = ${poly.tex()}`,
            text: `plot of y = ${poly.toString()}`,
            plot: points
          });
      }
    }
    if (ast.t === "call" && ast.name === "zeta" && freeVariables(ast.a).size >= 1) {
      const t = astTex(ast.a);
      const plain = ast.a.t === "var" ? ast.a.name : t;
      pods.push({
        title: "Series expansion",
        tex: `\\zeta\\left(${t}\\right) = 1 + \\frac{1}{2^{${t}}} + \\frac{1}{3^{${t}}} + \\cdots \\quad \\left(\\operatorname{Re} ${t} > 1\\right)`,
        text: `zeta(${plain}) = 1 + 1/2^${plain} + 1/3^${plain} + ... (for Re(${plain}) > 1; analytic continuation elsewhere)`
      });
    }
    if (!pods.some((p) => p.title === "Plots")) {
      const plot = trigPlotPod(ast, astTex(ast), input.trim());
      if (plot)
        pods.push(plot);
      else if (containsZeta(ast)) {
        const vars = [...freeVariables(ast)];
        if (vars.length === 1) {
          const points = samplePlot(ast, vars[0]);
          if (points.filter((pt) => pt !== null).length > 2)
            pods.push({
              title: "Plots",
              tex: `y = ${astTex(ast)}`,
              text: `plot of y = ${input.trim()}`,
              plot: points
            });
        }
      }
    }
    {
      const iv = exactInt;
      const digits = iv === null ? 0 : iv.toString().length;
      if (iv !== null && iv > 1n && digits <= 100) {
        const fac = factorInteger(iv);
        const facTex = fac.factors.map(([q, c]) => c === 1 ? `${q}` : `${q}^{${c}}`).join(" \\times ");
        if (fac.complete && fac.factors.length === 1 && fac.factors[0][1] === 1) {
          pods.push(fac.proven ? {
            title: "Prime factorization",
            tex: `${iv} \\text{ is prime}`,
            text: `${iv} is prime`
          } : {
            title: "Prime factorization",
            tex: `${iv} \\text{ is a probable prime (Baillie-PSW)}`,
            text: `${iv} is a probable prime (Baillie-PSW; no counterexample known)`
          });
        } else if (fac.complete) {
          const note = fac.proven ? "" : " (factors above 2^64 are probable primes)";
          pods.push({ title: "Prime factorization", tex: facTex, text: facTex + note });
        } else {
          const known = facTex === "" ? "" : `${facTex} \\times `;
          pods.push({
            title: "Prime factorization",
            tex: `${known}${fac.unfactored} \\text{ (composite; factorization incomplete within budget)}`,
            text: `${known}${fac.unfactored} (composite; factorization incomplete within budget)`
          });
        }
        if (iv <= 1000000n) {
          const roman = (n) => {
            const table = [
              [1000, "M"],
              [900, "CM"],
              [500, "D"],
              [400, "CD"],
              [100, "C"],
              [90, "XC"],
              [50, "L"],
              [40, "XL"],
              [10, "X"],
              [9, "IX"],
              [5, "V"],
              [4, "IV"],
              [1, "I"]
            ];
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
          if (iv <= 9999n)
            pods.push({
              title: "Roman numerals",
              tex: `\\mathrm{${roman(Number(iv))}}`,
              text: roman(Number(iv))
            });
          pods.push({
            title: "Base conversions",
            tex: `\\begin{array}{ll} \\text{binary} & ${iv.toString(2)}_{2} \\\\ \\text{octal} & ${iv.toString(8)}_{8} \\\\ \\text{hexadecimal} & \\mathrm{${iv.toString(16).toUpperCase()}}_{16} \\end{array}`,
            text: `binary ${iv.toString(2)}, octal ${iv.toString(8)}, hexadecimal ${iv.toString(16).toUpperCase()}`
          }, {
            title: "Divisors",
            tex: `${divs.join(", ")} \\text{ (${divs.length} divisor${divs.length === 1 ? "" : "s"})}`,
            text: `${divs.join(", ")} (${divs.length} divisor${divs.length === 1 ? "" : "s"})`
          });
        }
      }
      if (iv !== null && iv >= 1n && digits <= 300) {
        const adjacentPod = (title, result, direction) => {
          if (result.prime !== null) {
            const note = result.proven ? "" : " (probable prime, Baillie-PSW)";
            return {
              title,
              tex: result.proven ? `${result.prime}` : `${result.prime} \\text{ (probable prime, Baillie-PSW)}`,
              text: `${result.prime}${note}`
            };
          }
          if (result.complete)
            return null;
          const message = `none found within 1000000 ${direction} ${iv} (search incomplete)`;
          return { title, tex: `\\text{${message}}`, text: message };
        };
        for (const pod of [
          adjacentPod("Previous prime", previousPrime(iv), "below"),
          adjacentPod("Next prime", nextPrime(iv), "above")
        ])
          if (pod !== null)
            pods.push(pod);
      }
    }
    const approx = exactInt === null ? approxValue(ast) : null;
    if (approx !== null && !approxInResult)
      pods.push({ title: "Decimal approximation", tex: `${approx}`, text: `${approx}` });
    else if (exactInt === null && !approxInResult && freeVariables(ast).size === 0) {
      const value = complexValue(ast);
      const exactGaussianResult = poly !== null && gaussianValue(poly) !== null && pods.some((pod) => pod.title === "Result");
      if (value !== null && !exactGaussianResult) {
        const formatted = formatComplex(value);
        if (!pods.some((pod) => pod.title === "Result" && pod.text === formatted))
          pods.push({ title: "Decimal approximation", tex: formatted, text: formatted });
      }
    }
    if (pods.length === 1 && exactInt === null)
      pods.push({ title: "Result", tex: astTex(ast), text: input.trim() });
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
    const conversion = conversionPod(ast, input);
    if (conversion !== null && !(conversion.title === "Gamma form" && pods.some((pod) => pod.title === "Result" && pod.text.startsWith("Gamma("))))
      pods.push(conversion);
    const rank = (title) => {
      if (title === "Input")
        return 0;
      if (title === "Result" || title === "Solutions")
        return 1;
      if (title === "Gamma form" || title === "Factorial form")
        return 2;
      if (title === "Plots")
        return 3;
      if (title === "Geometric figure")
        return 4;
      if (title === "Alternate form")
        return 5;
      if (title === "Simplified form")
        return 6;
      if (title === "Expanded form")
        return 7;
      if (title === "Roots" || title.startsWith("Real roots"))
        return 8;
      if (title.startsWith("Derivative") || title.startsWith("Indefinite integral"))
        return 9;
      if (title === "Taylor series")
        return 10;
      if (title === "Prime factorization")
        return 11;
      if (title === "Divisors")
        return 12;
      if (title === "Previous prime")
        return 13;
      if (title === "Next prime")
        return 14;
      if (title === "Base conversions")
        return 15;
      if (title === "Roman numerals")
        return 98;
      if (title === "Decimal approximation")
        return 17;
      return 99;
    };
    pods.sort((x, y) => rank(x.title) - rank(y.title));
    return { ok: true, pods };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const pods = [];
    if (input.trim())
      pods.push({
        title: "Input",
        tex: `\\text{${input.trim().replaceAll("\\", "\\textbackslash{}").replaceAll("_", "\\_").replaceAll("^", "\\^{}").replaceAll("{", "\\{").replaceAll("}", "\\}").replaceAll("$", "\\$").replaceAll("#", "\\#").replaceAll("%", "\\%").replaceAll("&", "\\&")}}`,
        text: input.trim()
      });
    pods.push({
      title: "Error",
      tex: `\\text{${message.replaceAll("_", "\\_")}}`,
      text: message
    });
    return { ok: false, pods, error: message };
  }
}

// packages/m/dist/api/m.js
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
    const integral = astIntegral(parse(input), variable);
    if (integral === null)
      throw new CasError(`indefinite integral of ${input} not identified`);
    try {
      const poly = toPoly(integral);
      if (poly.variables().every((v) => /^[a-zA-Z]$/.test(v)))
        return `${poly.toString()} + C`;
    } catch {}
    return `${astText(integral)} + C`;
  }
  static eigen(input) {
    resetBudget();
    return eigen(parseMatrix(input));
  }
  static eigenvalues(input) {
    return m.eigen(input).eigenvalues;
  }
  static eigenvectors(input) {
    return m.eigen(input).pairs;
  }
  static gamma(input) {
    return m.gammaLike(`gamma(${input})`);
  }
  static zeta(input) {
    return m.gammaLike(`zeta(${input})`);
  }
  static factorial(input) {
    return m.gammaLike(`(${input})!`);
  }
  static gammaLike(expression) {
    resetBudget();
    const result = evaluate(expression);
    if (!result.ok)
      throw new CasError(result.error ?? "undefined");
    const pod = result.pods.find((p) => p.title === "Result") ?? result.pods.find((p) => p.title === "Expanded form");
    return {
      tex: pod?.tex ?? expression,
      text: pod?.text ?? expression,
      approx: complexValue(parse(expression))
    };
  }
  static primality(input) {
    return primality(typeof input === "bigint" ? input : BigInt(input.trim()));
  }
  static isPrime(input) {
    return m.primality(input) !== "composite";
  }
  static factorInteger(input) {
    return factorInteger(typeof input === "bigint" ? input : BigInt(input.trim()));
  }
  static previousPrime(input) {
    return previousPrime(typeof input === "bigint" ? input : BigInt(input.trim()));
  }
  static nextPrime(input) {
    return nextPrime(typeof input === "bigint" ? input : BigInt(input.trim()));
  }
  static primePi(x) {
    return primePi(x);
  }
  static parse(input) {
    return parse(input);
  }
  evaluate = m.evaluate;
  expand = m.expand;
  factor = m.factor;
  differentiate = m.differentiate;
  integrate = m.integrate;
  eigen = m.eigen;
  eigenvalues = m.eigenvalues;
  eigenvectors = m.eigenvectors;
  gamma = m.gamma;
  zeta = m.zeta;
  factorial = m.factorial;
  primality = m.primality;
  isPrime = m.isPrime;
  factorInteger = m.factorInteger;
  previousPrime = m.previousPrime;
  nextPrime = m.nextPrime;
  primePi = m.primePi;
  parse = m.parse;
}
// src/worker.ts
self.onmessage = (e) => {
  self.postMessage(m.evaluate(e.data));
};
