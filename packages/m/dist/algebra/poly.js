import { CasError, tick } from "../core/budget.js";
import { R0, R1, Rat } from "./rat.js";
import { texAtom } from "../language/tex.js";
export function monoKey(m) {
    return [...m.entries()]
        .filter(([, e]) => e !== 0)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([v, e]) => `${v}\u0002${e}`)
        .join("\u0001");
}
export function parseKey(key) {
    const m = new Map();
    if (!key)
        return m;
    for (const part of key.split("\u0001")) {
        const [v, e] = part.split("\u0002");
        m.set(v, Number(e));
    }
    return m;
}
function monoDegree(m) {
    // i is the imaginary unit, a constant: it contributes no degree,
    // so (x + i)^2 is quadratic in x and 1 + i is a constant.
    let s = 0;
    for (const [v, e] of m)
        if (v !== "i")
            s += e;
    return s;
}
export class Poly {
    terms = new Map();
    static zero() {
        return new Poly();
    }
    static constant(c) {
        const p = new Poly();
        if (!c.isZero())
            p.terms.set("", c);
        return p;
    }
    static variable(name) {
        const p = new Poly();
        p.terms.set(monoKey(new Map([[name, 1]])), R1);
        return p;
    }
    clone() {
        const p = new Poly();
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
        const s = new Set();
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
        // Reduce powers of the imaginary unit: i^2 = -1, so every
        // monomial carries i at most to the first power.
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
        const p = new Poly();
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
        const p = new Poly();
        for (const [k, v] of this.terms)
            p.terms.set(k, v.mul(c));
        return p;
    }
    mul(o) {
        const p = new Poly();
        for (const [k1, c1] of this.terms) {
            const m1 = parseKey(k1);
            for (const [k2, c2] of o.terms) {
                tick();
                const m = new Map(m1);
                for (const [v, e] of parseKey(k2))
                    m.set(v, (m.get(v) ?? 0) + e);
                p.addTerm(monoKey(m), c1.mul(c2));
            }
        }
        return p;
    }
    pow(k) {
        if (k < 0)
            throw new CasError("negative exponent of polynomial");
        // Constant base: one term, so mul tick points would never
        // check the deadline during giant coefficient growth;
        // Rat.pow carries the time-budget guard instead.
        const constant = this.constantValue();
        if (constant !== null)
            return Poly.constant(constant.pow(k));
        let result = Poly.constant(R1);
        // oxlint-disable-next-line typescript/no-this-alias -- exponentiation by squaring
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
        const p = new Poly();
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
        const p = new Poly();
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
            // Real part before imaginary part at equal degree: 1 + i, x + ix.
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
        return this.sortedTerms()
            .map(([k, c], i) => {
            const neg = c.sign() < 0;
            const abs = neg ? c.neg() : c;
            const vars = [...parseKey(k).entries()]
                .map(([v, e]) => (e === 1 ? v : `${v}^${e}`))
                // i*sqrt(2), not isqrt(2) (which would re-parse wrongly).
                .reduce((acc, f) => (acc && f.includes("(") && !acc.endsWith(")") ? `${acc}*${f}` : acc + f), "");
            const body = !k ? `${abs}` : abs.isOne() ? vars : `${abs}${vars}`;
            return i === 0 ? (neg ? `-${body}` : body) : neg ? ` - ${body}` : ` + ${body}`;
        })
            .join("");
    }
    tex() {
        if (this.isZero())
            return "0";
        return this.sortedTerms()
            .map(([k, c], i) => {
            const neg = c.sign() < 0;
            const abs = neg ? c.neg() : c;
            const vars = k
                ? [...parseKey(k).entries()]
                    .sort(([a], [b]) => (a < b ? -1 : 1))
                    .map(([v, e]) => (e === 1 ? texAtom(v) : `${texAtom(v)}^{${e}}`))
                    .join("")
                : "";
            const body = !k ? abs.tex() : abs.isOne() ? vars : `${abs.tex()}${vars}`;
            return i === 0 ? (neg ? `-${body}` : body) : neg ? ` - ${body}` : ` + ${body}`;
        })
            .join("");
    }
}
