// Complex numbers in the M language. The imaginary unit is `i`
// (i^2 = -1); it is a constant, never a variable, so `i` cannot be
// used as an unknown or a calculus variable. Exact complex values
// with rational parts (Gaussian rationals) are represented in
// polynomials as constant + coefficient*i (see poly.ts, which
// reduces i^2 to -1), and extracted with gaussianValue(). Numeric
// values of arbitrary expressions (sin(i), exp(i*pi), i!, ...)
// come from complexValue(); the factorial extends to the complex
// plane as z! = Gamma(z + 1), with poles at the negative integers.
import type { Ast } from "../language/ast.ts";
import { tick } from "../core/budget.ts";
import { monoKey, parseKey, Poly } from "../algebra/poly.ts";
import { R0, Rat } from "../algebra/rat.ts";
import { isqrt } from "./values.ts";
import { zetaComplex } from "./zeta.ts";

export interface Complex {
  re: number;
  im: number;
}
export interface Gaussian {
  re: Rat;
  im: Rat;
}

// Normalize -0 to 0: atan2(-0, -1) = -pi would put ln(-1) on the
// wrong side of the branch cut.
const cx = (re: number, im = 0): Complex => ({
  re: re === 0 ? 0 : re,
  im: im === 0 ? 0 : im,
});
const cxAdd = (x: Complex, y: Complex): Complex => cx(x.re + y.re, x.im + y.im);
const cxSub = (x: Complex, y: Complex): Complex => cx(x.re - y.re, x.im - y.im);
const cxMul = (x: Complex, y: Complex): Complex =>
  cx(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re);
const cxDiv = (x: Complex, y: Complex): Complex => {
  const d = y.re * y.re + y.im * y.im;
  return cx((x.re * y.re + x.im * y.im) / d, (x.im * y.re - x.re * y.im) / d);
};
const cxExp = (z: Complex): Complex =>
  cx(Math.exp(z.re) * Math.cos(z.im), Math.exp(z.re) * Math.sin(z.im));
const cxLog = (z: Complex): Complex => cx(Math.log(Math.hypot(z.re, z.im)), Math.atan2(z.im, z.re));
function cxSqrt(z: Complex): Complex {
  const r = Math.hypot(z.re, z.im);
  const u = Math.sqrt((r + z.re) / 2);
  const v = Math.sqrt(Math.max(0, (r - z.re) / 2));
  return cx(u, z.im < 0 ? -v : v);
}
const cxSin = (z: Complex): Complex =>
  cx(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
const cxCos = (z: Complex): Complex =>
  cx(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
// Inverse trigonometric functions, principal values.
const cxArcsin = (z: Complex): Complex => {
  const l = cxLog(cxAdd(cx(-z.im, z.re), cxSqrt(cxSub(cx(1), cxMul(z, z)))));
  return cx(l.im, -l.re);
};
const cxArccos = (z: Complex): Complex => {
  const w = cxArcsin(z);
  return cx(Math.PI / 2 - w.re, -w.im);
};
const cxArctan = (z: Complex): Complex => {
  const a = cxLog(cxAdd(cx(1), cx(-z.im, z.re)));
  const b = cxLog(cxSub(cx(1), cx(-z.im, z.re)));
  return cx((a.im - b.im) / 2, -(a.re - b.re) / 2);
};

// Lanczos approximation (g = 7), with reflection for Re(z) < 1/2.
// Null at the poles z = 0, -1, -2, ... and on overflow.
const LANCZOS = [
  0.9999999999998099, 676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406,
  12.507343278686905, -0.1385710952657201, 9.984369578019572e-6, 1.5056327351493116e-7,
];
export function gammaComplex(z: Complex): Complex | null {
  tick();
  if (z.im === 0 && Number.isInteger(z.re) && z.re <= 0) return null;
  if (z.re < 0.5) {
    const reflected = gammaComplex(cx(1 - z.re, -z.im));
    if (reflected === null) return null;
    const s = cxSin(cx(Math.PI * z.re, Math.PI * z.im));
    const r = cxDiv(cx(Math.PI), cxMul(s, reflected));
    return Number.isFinite(r.re) && Number.isFinite(r.im) ? r : null;
  }
  const w = cx(z.re - 1, z.im);
  let x = cx(LANCZOS[0]!);
  for (let i = 1; i < LANCZOS.length; i++) x = cxAdd(x, cxDiv(cx(LANCZOS[i]!), cx(w.re + i, w.im)));
  const t = cx(w.re + 7.5, w.im);
  const r = cxMul(
    cx(Math.sqrt(2 * Math.PI)),
    cxMul(cxExp(cxMul(cx(w.re + 0.5, w.im), cxLog(t))), cxMul(cxExp(cx(-t.re, -t.im)), x)),
  );
  return Number.isFinite(r.re) && Number.isFinite(r.im) ? r : null;
}
// z! = Gamma(z + 1); null at z = -1, -2, ... (the poles).
export function factorialComplex(z: Complex): Complex | null {
  return gammaComplex(cx(z.re + 1, z.im));
}

// Numeric complex value of an AST; null when variables remain (an
// optional environment binds them, as in approxValue) or the value
// is undefined/non-finite (a gamma pole, division by zero, ...).
export function complexValue(a: Ast, env?: ReadonlyMap<string, number>): Complex | null {
  tick();
  const done = (z: Complex | null): Complex | null =>
    z !== null && Number.isFinite(z.re) && Number.isFinite(z.im) ? z : null;
  switch (a.t) {
    case "num":
      return cx(a.v.toNumber());
    case "var":
      return a.name === "pi"
        ? cx(Math.PI)
        : a.name === "tau"
          ? cx(2 * Math.PI)
          : a.name === "phi"
            ? cx((1 + Math.sqrt(5)) / 2)
            : a.name === "e"
              ? cx(Math.E)
              : a.name === "i"
                ? cx(0, 1)
                : env?.has(a.name)
                  ? cx(env.get(a.name)!)
                  : null;
    case "neg": {
      const v = complexValue(a.a, env);
      return v === null ? null : cx(-v.re, -v.im);
    }
    case "fact": {
      const v = complexValue(a.a, env);
      return v === null ? null : done(factorialComplex(v));
    }
    case "call": {
      const v = complexValue(a.a, env);
      if (v === null) return null;
      switch (a.name) {
        case "sqrt":
          return done(cxSqrt(v));
        case "sin":
          return done(cxSin(v));
        case "cos":
          return done(cxCos(v));
        case "tan":
          return done(cxDiv(cxSin(v), cxCos(v)));
        case "csc":
          return done(cxDiv(cx(1), cxSin(v)));
        case "sec":
          return done(cxDiv(cx(1), cxCos(v)));
        case "cot":
          return done(cxDiv(cxCos(v), cxSin(v)));
        case "sinh":
          return done(cxDiv(cxSub(cxExp(v), cxExp(cx(-v.re, -v.im))), cx(2)));
        case "cosh":
          return done(cxDiv(cxAdd(cxExp(v), cxExp(cx(-v.re, -v.im))), cx(2)));
        case "tanh": {
          const e2 = cxExp(cx(2 * v.re, 2 * v.im));
          return done(cxDiv(cxSub(e2, cx(1)), cxAdd(e2, cx(1))));
        }
        case "csch":
          return done(cxDiv(cx(2), cxSub(cxExp(v), cxExp(cx(-v.re, -v.im)))));
        case "sech":
          return done(cxDiv(cx(2), cxAdd(cxExp(v), cxExp(cx(-v.re, -v.im)))));
        case "coth": {
          const e2 = cxExp(cx(2 * v.re, 2 * v.im));
          return done(cxDiv(cxAdd(e2, cx(1)), cxSub(e2, cx(1))));
        }
        case "arcsin":
          return done(cxArcsin(v));
        case "arccos":
          return done(cxArccos(v));
        case "arctan":
          return done(cxArctan(v));
        case "arccsc":
          return v.re === 0 && v.im === 0 ? null : done(cxArcsin(cxDiv(cx(1), v)));
        case "arcsec":
          return v.re === 0 && v.im === 0 ? null : done(cxArccos(cxDiv(cx(1), v)));
        case "arccot":
          return v.re === 0 && v.im === 0 ? null : done(cxArctan(cxDiv(cx(1), v)));
        case "exp":
          return done(cxExp(v));
        case "ln":
          return v.re === 0 && v.im === 0 ? null : done(cxLog(v));
        case "log":
          // log and ln are both the natural logarithm.
          return v.re === 0 && v.im === 0 ? null : done(cxLog(v));
        case "abs":
          return cx(Math.hypot(v.re, v.im));
        case "gamma":
          return done(gammaComplex(v));
        case "zeta":
          return done(zetaComplex(v));
        default:
          return null;
      }
    }
    default: {
      const x = complexValue(a.a, env),
        y = complexValue(a.b, env);
      if (x === null || y === null) return null;
      switch (a.t) {
        case "add":
          return done(cxAdd(x, y));
        case "sub":
          return done(cxSub(x, y));
        case "mul":
          return done(cxMul(x, y));
        case "div":
          return y.re === 0 && y.im === 0 ? null : done(cxDiv(x, y));
        case "pow": {
          if (x.re === 0 && x.im === 0) return y.re === 0 && y.im === 0 ? cx(1) : null;
          // Integer powers by repeated multiplication (exact sign
          // behaviour for negative bases); otherwise principal value.
          if (y.im === 0 && Number.isInteger(y.re) && Math.abs(y.re) <= 1000) {
            let r = cx(1);
            const base = y.re < 0 ? cxDiv(cx(1), x) : x;
            for (let i = 0; i < Math.abs(y.re); i++) r = cxMul(r, base);
            return done(r);
          }
          return done(cxExp(cxMul(y, cxLog(x))));
        }
      }
    }
  }
}

// Exact Gaussian-rational value of a polynomial: constant term plus
// i term, nothing else. Null when other variables/atoms occur.
export function gaussianValue(p: Poly): Gaussian | null {
  let re = R0,
    im = R0;
  for (const [k, c] of p.terms) {
    const m = parseKey(k);
    if (m.size === 0) re = c;
    else if (m.size === 1 && m.get("i") === 1) im = c;
    else return null;
  }
  return { re, im };
}
export function gaussianPoly(g: Gaussian): Poly {
  const p = Poly.constant(g.re);
  if (!g.im.isZero()) p.terms.set(monoKey(new Map([["i", 1]])), g.im);
  return p;
}
export function gaussianDiv(x: Gaussian, y: Gaussian): Gaussian {
  const norm = y.re.mul(y.re).add(y.im.mul(y.im));
  return {
    re: x.re.mul(y.re).add(x.im.mul(y.im)).div(norm),
    im: x.im.mul(y.re).sub(x.re.mul(y.im)).div(norm),
  };
}

const imagCoeffText = (im: Rat): string => (im.isOne() ? "i" : im.d === 1n ? `${im}i` : `(${im})i`);
const imagCoeffTex = (im: Rat): string => (im.isOne() ? "i" : `${im.tex()}i`);

// Exact display: 1 + i, 2i, -i, 1/2 + (1/3)i, -1.
export function formatGaussian(g: Gaussian): { tex: string; text: string } {
  const { re, im } = g;
  if (im.isZero()) return { tex: re.tex(), text: re.toString() };
  const imAbs = im.sign() < 0 ? im.neg() : im;
  if (re.isZero())
    return im.sign() < 0
      ? { tex: `-${imagCoeffTex(imAbs)}`, text: `-${imagCoeffText(imAbs)}` }
      : { tex: imagCoeffTex(im), text: imagCoeffText(im) };
  const sign = im.sign() < 0 ? "-" : "+";
  return {
    tex: `${re.tex()} ${sign} ${imagCoeffTex(imAbs)}`,
    text: `${re} ${sign} ${imagCoeffText(imAbs)}`,
  };
}

// Numeric display with insignificant trailing digits trimmed:
// 0.4980156681 - 0.1549498283i, -1, 1.1752011936i.
export function formatComplex(z: Complex): string {
  const trim = (x: number): string => {
    if (Object.is(x, -0)) x = 0;
    return Number(x.toPrecision(12)).toString();
  };
  const re = Math.abs(z.re) < 5e-13 ? 0 : z.re;
  const im = Math.abs(z.im) < 5e-13 ? 0 : z.im;
  if (im === 0) return trim(re);
  const imText = Math.abs(im) === 1 ? "i" : `${trim(Math.abs(im))}i`;
  if (re === 0) return im < 0 ? `-${imText}` : imText;
  return `${trim(re)} ${im < 0 ? "-" : "+"} ${imText}`;
}

function sqrtRatExact(r: Rat): Rat | null {
  if (r.sign() < 0) return null;
  const rn = isqrt(r.n),
    rd = isqrt(r.d);
  return rn * rn === r.n && rd * rd === r.d ? new Rat(rn, rd) : null;
}

// Exact principal square root when it is itself a Gaussian
// rational: sqrt(3 + 4i) = 2 + i, sqrt(-4) = 2i. Null otherwise.
export function sqrtGaussianValue(g: Gaussian): Gaussian | null {
  const r = sqrtRatExact(g.re.mul(g.re).add(g.im.mul(g.im)));
  if (r === null) return null;
  const u = sqrtRatExact(r.add(g.re).div(Rat.of(2)));
  const v = sqrtRatExact(r.sub(g.re).div(Rat.of(2)));
  if (u === null || v === null) return null;
  return { re: u, im: g.im.sign() < 0 ? v.neg() : v };
}

// sqrt(r) for rational r > 0 with square factors extracted:
// sqrt(8) = 2 sqrt(2) as { coeff: 2, radicand: 2 }.
export function sqrtRatParts(r: Rat): { coeff: Rat; radicand: bigint } {
  let rest = r.n * r.d,
    extracted = 1n;
  for (let i = 2n; i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
    tick();
    while (rest % (i * i) === 0n) {
      rest /= i * i;
      extracted *= i;
    }
  }
  return { coeff: new Rat(extracted, r.d), radicand: rest };
}

// Exact principal square root of a Gaussian rational, written out:
// sqrt(3 + 4i) = 2 + i, sqrt(i) = (1 + i)/sqrt(2), and in general
// sqrt(a + bi) = sqrt((r + a)/2) + sign(b) i sqrt((r - a)/2) with
// r = sqrt(a^2 + b^2) substituted, never named.
export function sqrtGaussianExact(g: Gaussian): { tex: string; text: string } {
  const { re: a, im: b } = g;
  const exact = sqrtGaussianValue(g);
  if (exact !== null) return formatGaussian(exact);
  if (b.isZero()) {
    // sqrt(-2) = i sqrt(2), sqrt(8) = 2 sqrt(2), square factors out.
    const { coeff, radicand } = sqrtRatParts(a.sign() < 0 ? a.neg() : a);
    const bodyTex = `${coeff.isOne() ? "" : coeff.tex()}\\sqrt{${radicand}}`;
    const bodyText = `${coeff.isOne() ? "" : `${coeff}*`}sqrt(${radicand})`;
    return a.sign() < 0
      ? { tex: `i${bodyTex}`, text: `i*${bodyText}` }
      : { tex: bodyTex, text: bodyText };
  }
  if (a.isZero() && !b.isZero()) {
    // sqrt(bi) = sqrt(|b|/2) (1 + sign(b) i)
    const half = (b.sign() < 0 ? b.neg() : b).div(Rat.of(2));
    const s = b.sign() < 0 ? "-" : "+";
    if (half.mul(Rat.of(2)).isOne())
      return { tex: `\\frac{1 ${s} i}{\\sqrt{2}}`, text: `(1 ${s} i)/sqrt(2)` };
    return {
      tex: `\\sqrt{${half.tex()}}\\left(1 ${s} i\\right)`,
      text: `sqrt(${half})*(1 ${s} i)`,
    };
  }
  const r2 = a.mul(a).add(b.mul(b));
  const s = b.sign() < 0 ? "-" : "+";
  return {
    tex:
      `\\sqrt{\\frac{\\sqrt{${r2.tex()}} + ${a.tex()}}{2}} ${s} ` +
      `i\\sqrt{\\frac{\\sqrt{${r2.tex()}} - ${a.tex()}}{2}}`,
    text: `sqrt((sqrt(${r2}) + ${a})/2) ${s} ` + `i*sqrt((sqrt(${r2}) - ${a})/2)`,
  };
}
