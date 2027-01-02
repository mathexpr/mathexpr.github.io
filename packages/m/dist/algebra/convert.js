import { substitute } from "../language/ast.js";
import { gaussianPoly, gaussianValue, sqrtGaussianValue } from "../numeric/complex.js";
import { CasError, tick } from "../core/budget.js";
import { monoKey, parseKey, Poly } from "./poly.js";
import { polyDivide, polyGcd } from "./polyops.js";
import { bgcd, R1, Rat } from "./rat.js";
import { factorialBig, intValue, isqrt } from "../numeric/values.js";
import { zetaExact } from "../numeric/zeta.js";
// ---------- AST -> polynomial (when possible) ----------
export function toPoly(a) {
    tick();
    switch (a.t) {
        case "num":
            return Poly.constant(a.v);
        case "var":
            // tau is exactly 2pi.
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
            // Division by a Gaussian-rational constant: multiply through
            // by the conjugate, 1/i = -i, 1/(1+i) = (1-i)/2.
            const dg = gaussianValue(den);
            if (dg !== null && (!dg.re.isZero() || !dg.im.isZero())) {
                const norm = dg.re.mul(dg.re).add(dg.im.mul(dg.im));
                return num.mul(gaussianPoly({ re: dg.re, im: dg.im.neg() })).scale(R1.div(norm));
            }
            const q = polyDivide(num, den);
            if (q !== null)
                return q;
            // monomial denominator: shift exponents
            if (den.terms.size === 1) {
                const [dk, dc2] = [...den.terms.entries()][0];
                const dm = parseKey(dk);
                const p = new Poly();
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
                // symbolic power of an atom, e.g. x^y or 2^x: keep as an atom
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
                b: { t: "pow", a: a.a, b: { t: "num", v: Rat.of(-k) } },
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
            // Half-integer factorials are exact: (1/2)! = sqrt(pi)/2.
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
                for (let k = lo; k <= hi; k++) {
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
                        return Poly.constant(new Rat(vals.reduce((x, y) => x === 0n || y === 0n ? 0n : (x / bgcd(x, y)) * (y < 0n ? -y : y), 1n)));
                    const [n, k] = vals;
                    if (k < 0n || k > n)
                        return Poly.zero();
                    if (n > 100000n)
                        throw new CasError("binomial too large");
                    let r = 1n;
                    const kk = k > n - k ? n - k : k;
                    for (let i = 1n; i <= kk; i++) {
                        tick();
                        r = (r * (n - kk + i)) / i;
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
                        // sqrt(-4) = 2i (handled above), sqrt(-2) = i sqrt(2):
                        // fall through to the positive extraction, times i.
                        return Poly.variable("i").mul(toPoly({ t: "call", name: "sqrt", a: { t: "num", v: gv.re.neg() } }));
                }
                const v = argPoly.constantValue();
                if (v !== null) {
                    const rn = isqrt(v.n), rd = isqrt(v.d);
                    if (v.n >= 0n && rn * rn === v.n && rd * rd === v.d)
                        return Poly.constant(new Rat(rn, rd));
                }
                if (v !== null && v.n > 0n) {
                    // extract square factors from numerator and denominator
                    const extract = (n) => {
                        let out = 1n, rest = n;
                        for (let i = 2n; i * i <= rest && i < 100000n; i++) {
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
                        return exact.power === 0
                            ? Poly.constant(exact.coeff)
                            : Poly.variable("pi").pow(exact.power).scale(exact.coeff);
                }
            }
            return Poly.variable(atomName(a));
        }
    }
}
function atomName(a) {
    // stable printable name for non-polynomial atoms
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
// Exact gamma values at positive integers and half-integers:
// gamma(5) = 24, gamma(1/2) = sqrt(pi), gamma(-1/2) = -2 sqrt(pi).
// Null elsewhere (gamma(i) stays an atom; evaluate() approximates).
// Throws at the poles gamma(0), gamma(-1), ....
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
    // Recurrence gamma(z+1) = z gamma(z) down/up to gamma(1/2).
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
