import { tick } from "../core/budget.js";
import { gaussianValue } from "../numeric/complex.js";
import { monoKey, parseKey, Poly } from "./poly.js";
import { bgcd, R0, R1, Rat } from "./rat.js";
import { isqrt } from "../numeric/values.js";
// ---------- factorization ----------
// returns TeX of the factored form, or null when no nontrivial factorization found
export function factorTex(p) {
    // A Gaussian-rational constant (1 + i, 2i) has no factorization.
    if (p.isZero() || gaussianValue(p) !== null)
        return null;
    const vars = p.variables();
    if (vars.length === 1)
        return factorUnivariate(p, vars[0]);
    // multivariate: extract common monomial + coefficient gcd, then difference of squares
    let g = R0;
    for (const c of p.terms.values())
        g = new Rat(bgcd(g.n * c.d, c.n * g.d || c.d), (g.d * c.d) / (bgcd(g.d, c.d) || 1n));
    const common = new Map();
    let first = true;
    for (const k of p.terms.keys()) {
        const m = parseKey(k);
        if (first) {
            for (const [v, e] of m)
                common.set(v, e);
            first = false;
        }
        else
            for (const [v, e] of common)
                common.set(v, Math.min(e, m.get(v) ?? 0));
    }
    const hasCommon = [...common.values()].some((e) => e > 0);
    if (hasCommon || ((g.n !== 1n || g.d !== 1n) && g.sign() > 0)) {
        const rest = new Poly();
        for (const [k, c] of p.terms) {
            const m = parseKey(k);
            for (const [v, e] of common)
                m.set(v, (m.get(v) ?? 0) - e);
            rest.terms.set(monoKey(m), g.isZero() ? c : c.div(g));
        }
        const mono = new Poly();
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
            const q = new Poly();
            q.terms.set(monoKey(new Map([...m].map(([v, e]) => [v, e / 2]))), new Rat(rn, rd));
            return q;
        };
        const terms = p.sortedTerms();
        for (let i = 0; i < 3; i++)
            for (let j = 0; j < 3; j++) {
                if (i === j)
                    continue;
                const A = sqRoot(terms[i][0], terms[i][1]);
                const B = sqRoot(terms[j][0], terms[j][1]);
                if (!A || !B)
                    continue;
                const cross = A.mul(B).scale(Rat.of(2));
                const mid = terms[3 - i - j];
                const midPoly = new Poly();
                midPoly.terms.set(mid[0], mid[1]);
                if (cross.sub(midPoly).isZero())
                    return `\\left(${A.add(B).tex()}\\right)^{2}`;
                if (cross.add(midPoly).isZero())
                    return `\\left(${A.sub(B).tex()}\\right)^{2}`;
            }
    }
    if (p.terms.size === 2) {
        // difference of squares A^2 - B^2 with monomials
        const [k1, c1] = p.sortedTerms()[0];
        const [k2, c2] = p.sortedTerms()[1];
        const sq = (k, c) => {
            const m = parseKey(k);
            for (const e of m.values())
                if (e % 2)
                    return null;
            const rn = isqrt(c.n < 0n ? -c.n : c.n), rd = isqrt(c.d);
            if (rn * rn !== (c.n < 0n ? -c.n : c.n) || rd * rd !== c.d)
                return null;
            const half = new Map([...m].map(([v, e]) => [v, e / 2]));
            const q = new Poly();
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
    // coefficients by degree
    let coeffs = Array.from({ length: deg + 1 }, () => R0);
    for (const [k, c] of p.terms) {
        const e = parseKey(k).get(v) ?? 0;
        coeffs[e] = coeffs[e].add(c);
    }
    const factors = [];
    let cur = coeffs;
    // factor out x^k (scan once: slicing per factor is O(deg^2)
    // for x^100000 and freezes far beyond the budget)
    let xk = 0;
    while (xk < cur.length - 1 && cur[xk].isZero())
        xk++;
    if (xk)
        cur = cur.slice(xk);
    for (;;) {
        tick();
        const d = cur.length - 1;
        if (d < 1)
            break;
        const root = findRationalRoot(cur);
        if (root === null)
            break;
        // synthetic division by (x - root)
        const next = Array.from({ length: d }, () => R0);
        let carry = R0;
        for (let i = d; i >= 1; i--) {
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
        // irreducible quadratic etc: still show content extraction if any
        return null;
    }
    const parts = [];
    const lead = cur[cur.length - 1];
    if (!lead.isOne())
        parts.push(lead.tex());
    if (xk)
        parts.push(xk === 1 ? v : `${v}^{${xk}}`);
    for (const { root, mult } of factors) {
        const inner = root.isZero()
            ? v
            : root.sign() > 0
                ? `${v} - ${root.tex()}`
                : `${v} + ${root.neg().tex()}`;
        parts.push(mult === 1 ? `\\left(${inner}\\right)` : `\\left(${inner}\\right)^{${mult}}`);
    }
    if (cur.length > 2 ||
        (cur.length === 2 && !lead.isOne()) ||
        (cur.length > 1 && factors.length === 0)) {
        // remaining factor of degree >= 1 (normalized by leading coefficient already shown)
        const rem = new Poly();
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
    for (let i = 1n; i * i <= n; i++) {
        tick();
        if (n % i === 0n) {
            out.push(i);
            if (i * i !== n)
                out.push(n / i);
        }
    }
    return out;
}
export function findRationalRoot(coeffs) {
    const d = coeffs.length - 1;
    // clear denominators
    let lcm = 1n;
    for (const c of coeffs)
        lcm = (lcm * c.d) / (bgcd(lcm, c.d) || 1n);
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
                for (let i = d; i >= 0; i--)
                    acc = acc.mul(r).add(coeffs[i]);
                if (acc.isZero())
                    return r;
            }
        }
    return null;
}
