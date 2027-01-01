// Univariate polynomial division and GCD over the rationals.
import { tick } from "./budget.js";
import { monoKey, parseKey, Poly } from "./poly.js";
import { R0 } from "./rat.js";
// exact univariate polynomial division; null if not divisible / not univariate
export function polyDivide(num, den) {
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
    for (let i = rem.length - d.length; i >= 0; i--) {
        tick();
        const c = rem[i + d.length - 1].div(d[d.length - 1]);
        quot[i] = c;
        for (let j = 0; j < d.length; j++)
            rem[i + j] = rem[i + j].sub(c.mul(d[j]));
    }
    if (rem.some((c) => !c.isZero()))
        return null;
    const p = new Poly();
    quot.forEach((c, e) => {
        if (!c.isZero())
            p.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c);
    });
    return p;
}
// univariate polynomial GCD over the rationals (monic)
export function polyGcd(a, b) {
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
        const p = new Poly();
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
            for (let j = 0; j < y.length; j++)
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
