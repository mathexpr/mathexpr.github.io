// The Riemann zeta function zeta(s), recognized in the M language
// as zeta(...). Exact values: zeta(0) = -1/2, zeta(-n) =
// -B_{n+1}/(n+1) at negative integers (trivial zeros at negative
// even integers), and zeta(2k) = (-1)^{k+1} B_{2k} (2 pi)^{2k} /
// (2 (2k)!) at positive even integers, with Bernoulli numbers B_n
// computed exactly as rationals. zeta(1) is a pole. Everywhere
// else the value is numeric, by Euler-Maclaurin summation with
// analytic continuation; for Re(s) < 0 the functional equation
// reflects to 1 - s first. In double precision this gives about
// 12 significant digits for moderate |s| (checked against
// zeta(2), zeta(1/2), zeta(3), and the first nontrivial zero);
// Riemann-Siegel would only matter for |Im(s)| in the hundreds
// and beyond, where the Euler-Maclaurin sum length grows.
import { tick } from "../core/budget.ts";
import { gammaComplex, type Complex } from "./complex.ts";
import { R0, Rat } from "../algebra/rat.ts";

// Bernoulli numbers B_0..B_40 as exact rationals
// (Akiyama-Tanigawa). B_1 = -1/2 in this convention.
const BERNOULLI: Rat[] = (() => {
  const max = 40;
  const a: Rat[] = Array.from({ length: max + 1 }, () => R0);
  const out: Rat[] = [];
  for (let m = 0; m <= max; m++) {
    a[m] = new Rat(1n, BigInt(m + 1));
    for (let j = m; j >= 1; j--) a[j - 1] = a[j - 1]!.sub(a[j]!).mul(Rat.of(j));
    out.push(m === 1 ? new Rat(-1n, 2n) : a[0]!);
  }
  return out;
})();

export function bernoulli(n: number): Rat {
  if (!Number.isInteger(n) || n < 0 || n >= BERNOULLI.length)
    throw new RangeError(`Bernoulli number B_${n} not tabulated`);
  return BERNOULLI[n]!;
}

export interface ZetaExact {
  tex: string;
  text: string;
  // Rational coefficient of pi^power; power 0 is a plain rational.
  coeff: Rat;
  power: number;
}

// Exact zeta value at a rational argument, when there is one:
// zeta(0), zeta at negative integers, zeta at positive even
// integers (up to 40, the tabulated Bernoulli range). Returns
// "pole" at s = 1 and null elsewhere (zeta(3), zeta(1/2), ...).
export function zetaExact(arg: Rat): ZetaExact | "pole" | null {
  if (arg.d !== 1n) return null;
  const n = arg.n;
  if (n === 1n) return "pole";
  if (n === 0n) {
    const coeff = new Rat(-1n, 2n);
    return { tex: coeff.tex(), text: coeff.toString(), coeff, power: 0 };
  }
  if (n < 0n) {
    const m = Number(-n);
    if (m + 1 >= BERNOULLI.length) return null;
    // zeta(-m) = -B_{m+1} / (m+1); zero for even m >= 2.
    const coeff = bernoulli(m + 1)
      .neg()
      .div(Rat.of(m + 1));
    return { tex: coeff.tex(), text: coeff.toString(), coeff, power: 0 };
  }
  if (n % 2n !== 0n || n > 40n) return null;
  const k = Number(n) / 2;
  // zeta(2k) = (-1)^{k+1} B_{2k} (2 pi)^{2k} / (2 (2k)!)
  let factorial = 1n;
  for (let i = 2n; i <= n; i++) factorial *= i;
  let coeff = bernoulli(2 * k)
    .mul(new Rat(2n ** BigInt(2 * k - 1), factorial))
    .mul(Rat.of(k % 2 === 1 ? 1 : -1));
  if (coeff.sign() < 0) coeff = coeff.neg();
  const power = 2 * k;
  const piTex = power === 2 ? "\\pi^{2}" : `\\pi^{${power}}`;
  const piText = `pi^${power}`;
  if (coeff.isOne()) return { tex: piTex, text: piText, coeff, power };
  if (coeff.d === 1n)
    return { tex: `${coeff.n}${piTex}`, text: `${coeff.n}*${piText}`, coeff, power };
  return {
    tex: `\\frac{${coeff.n === 1n ? "" : coeff.n}${piTex}}{${coeff.d}}`,
    text: `${coeff.n === 1n ? "" : `${coeff.n}*`}${piText}/${coeff.d}`,
    coeff,
    power,
  };
}

const cx = (re: number, im = 0): Complex => ({ re: re === 0 ? 0 : re, im: im === 0 ? 0 : im });
const cxAdd = (x: Complex, y: Complex): Complex => cx(x.re + y.re, x.im + y.im);
const cxMul = (x: Complex, y: Complex): Complex =>
  cx(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re);
const cxDiv = (x: Complex, y: Complex): Complex => {
  const d = y.re * y.re + y.im * y.im;
  return cx((x.re * y.re + x.im * y.im) / d, (x.im * y.re - x.re * y.im) / d);
};
// base^(-s) for a positive real base.
const powNeg = (base: number, s: Complex): Complex => {
  const log = Math.log(base);
  const r = Math.exp(-s.re * log);
  return cx(r * Math.cos(-s.im * log), r * Math.sin(-s.im * log));
};

// Euler-Maclaurin: zeta(s) = sum_{n<N} n^-s + N^(1-s)/(s-1)
//   + (1/2) N^-s + sum_k B_{2k}/(2k)! (s)_{2k-1} N^(-s-2k+1).
// N grows with |Im(s)|; 15 Bernoulli correction terms.
function zetaEulerMaclaurin(s: Complex): Complex {
  const N = Math.min(100000, Math.max(50, Math.ceil(Math.abs(s.im) * 1.2) + 50));
  let total = cx(0);
  for (let n = 1; n < N; n++) {
    tick();
    total = cxAdd(total, powNeg(n, s));
  }
  // N^(1-s)/(s-1) + (1/2) N^-s
  const nPow = powNeg(N, s);
  total = cxAdd(total, cxAdd(cxDiv(cxMul(nPow, cx(N)), cx(s.re - 1, s.im)), cxMul(cx(0.5), nPow)));
  let rising = cx(1); // (s)_{2k-1}, built up two factors at a time
  let factorial = 1; // (2k)!
  for (let k = 1; k <= 15; k++) {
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
    if (Math.hypot(term.re, term.im) < 1e-17 * Math.max(1, Math.hypot(total.re, total.im))) break;
  }
  return total;
}

// Numeric zeta(s) on the whole complex plane; null at the pole
// s = 1 and on overflow. For Re(s) < 0 the functional equation
// zeta(s) = 2^s pi^(s-1) sin(pi s/2) Gamma(1-s) zeta(1-s)
// reflects to the right half-plane first (this also gives the
// trivial zeros at negative even integers, via sin(pi s/2) = 0).
export function zetaComplex(s: Complex): Complex | null {
  tick();
  if (!Number.isFinite(s.re) || !Number.isFinite(s.im)) return null;
  if (s.im === 0 && s.re === 1) return null;
  if (s.im === 0 && Number.isInteger(s.re) && s.re <= 0) {
    if (s.re === 0) return cx(-0.5);
    if (s.re % 2 === 0) return cx(0);
    const exact = zetaExact(Rat.of(s.re));
    if (exact !== null && exact !== "pole") return cx(exact.coeff.toNumber());
  }
  let result: Complex;
  if (s.re < 0) {
    const reflected = zetaEulerMaclaurin(cx(1 - s.re, -s.im));
    const gamma = gammaComplex(cx(1 - s.re, -s.im));
    if (gamma === null) return null;
    // 2^s pi^(s-1) = exp(s ln 2 + (s-1) ln pi)
    const logFactor = cx(
      s.re * Math.LN2 + (s.re - 1) * Math.log(Math.PI),
      s.im * (Math.LN2 + Math.log(Math.PI)),
    );
    const factor = cx(
      Math.exp(logFactor.re) * Math.cos(logFactor.im),
      Math.exp(logFactor.re) * Math.sin(logFactor.im),
    );
    const sinHalf = cx(
      Math.sin((Math.PI * s.re) / 2) * Math.cosh((Math.PI * s.im) / 2),
      Math.cos((Math.PI * s.re) / 2) * Math.sinh((Math.PI * s.im) / 2),
    );
    result = cxMul(factor, cxMul(sinHalf, cxMul(gamma, reflected)));
  } else {
    result = zetaEulerMaclaurin(s);
  }
  return Number.isFinite(result.re) && Number.isFinite(result.im) ? result : null;
}
