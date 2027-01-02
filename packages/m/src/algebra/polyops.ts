// Univariate polynomial division and GCD over the Gaussian
// rationals (coefficients may involve the imaginary unit i, so
// (x^2 + 1)/(x + i) = x - i). With no i present this is ordinary
// rational arithmetic.
import { tick } from "../core/budget.ts";
import { gaussianDiv, type Gaussian } from "../numeric/complex.ts";
import { monoKey, parseKey, Poly } from "./poly.ts";
import { R0 } from "./rat.ts";

const g0 = (): Gaussian => ({ re: R0, im: R0 });
const gSub = (x: Gaussian, y: Gaussian): Gaussian => ({
  re: x.re.sub(y.re),
  im: x.im.sub(y.im),
});
const gMul = (x: Gaussian, y: Gaussian): Gaussian => ({
  re: x.re.mul(y.re).sub(x.im.mul(y.im)),
  im: x.re.mul(y.im).add(x.im.mul(y.re)),
});
const gIsZero = (x: Gaussian): boolean => x.re.isZero() && x.im.isZero();

// The one non-i variable, or null when not univariate in that sense.
function univariateVar(num: Poly, den: Poly): string | null {
  const vars = [...new Set([...num.variables(), ...den.variables()])].filter((v) => v !== "i");
  return vars.length === 1 ? vars[0]! : null;
}
function coeffs(p: Poly, v: string): Gaussian[] {
  const a: Gaussian[] = Array.from({ length: p.degree() + 1 }, g0);
  for (const [k, c] of p.terms) {
    const m = parseKey(k);
    const e = m.get(v) ?? 0;
    if (m.get("i") === 1) a[e] = { re: a[e]!.re, im: c };
    else a[e] = { re: c, im: a[e]!.im };
  }
  return a;
}
function fromCoeffs(arr: Gaussian[], v: string): Poly {
  const p = new Poly();
  arr.forEach((c, e) => {
    if (!c.re.isZero()) p.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c.re);
    if (!c.im.isZero())
      p.terms.set(
        monoKey(
          new Map(
            e
              ? [
                  [v, e],
                  ["i", 1],
                ]
              : [["i", 1]],
          ),
        ),
        c.im,
      );
  });
  return p;
}
function remainder(x: Gaussian[], y: Gaussian[]): Gaussian[] {
  const r = [...x];
  while (r.length >= y.length && r.some((c) => !gIsZero(c))) {
    tick();
    const c = gaussianDiv(r[r.length - 1]!, y[y.length - 1]!);
    const shift = r.length - y.length;
    for (let j = 0; j < y.length; j++) r[shift + j] = gSub(r[shift + j]!, gMul(c, y[j]!));
    while (r.length && gIsZero(r[r.length - 1]!)) r.pop();
  }
  return r;
}

// exact univariate polynomial division; null if not divisible / not univariate
export function polyDivide(num: Poly, den: Poly): Poly | null {
  const v = univariateVar(num, den);
  if (v === null) return null;
  const rem = coeffs(num, v);
  const d = coeffs(den, v);
  if (d.length > rem.length || d.every(gIsZero)) return null;
  const quot: Gaussian[] = Array.from({ length: rem.length - d.length + 1 }, g0);
  const r = [...rem];
  for (let i = rem.length - d.length; i >= 0; i--) {
    tick();
    const c = gaussianDiv(r[i + d.length - 1]!, d[d.length - 1]!);
    quot[i] = c;
    for (let j = 0; j < d.length; j++) r[i + j] = gSub(r[i + j]!, gMul(c, d[j]!));
  }
  if (r.some((c) => !gIsZero(c))) return null;
  return fromCoeffs(quot, v);
}

// univariate polynomial GCD over the Gaussian rationals (monic)
export function polyGcd(a: Poly, b: Poly): Poly | null {
  const v = univariateVar(a, b);
  if (v === null) return null;
  let x = coeffs(a, v),
    y = coeffs(b, v);
  while (y.length && y.some((c) => !gIsZero(c))) {
    const r = remainder(x, y);
    x = y;
    y = r;
  }
  if (!x.length) return null;
  const lead = x[x.length - 1]!;
  return fromCoeffs(
    x.map((c) => gaussianDiv(c, lead)),
    v,
  );
}
