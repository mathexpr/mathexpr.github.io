import { CasError, tick } from "./budget.js";
import { parseKey } from "./poly.js";
import { R0, R1, Rat } from "./rat.js";
import { isqrt } from "./values.js";
export function quadraticRoots(p, v) {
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
    if (disc.sign() < 0)
        return `${v} = \\frac{${b.neg().tex()} \\pm i\\sqrt{${disc.neg().tex()}}}{${two.tex()}}`;
    const rn = isqrt(disc.n), rd = isqrt(disc.d);
    if (rn * rn === disc.n && rd * rd === disc.d) {
        const s = new Rat(rn, rd);
        const r1 = b.neg().add(s).div(two), r2 = b.neg().sub(s).div(two);
        return r1.n === r2.n && r1.d === r2.d ? `${v} = ${r1.tex()}` : `${v} = ${r1.tex()},\\quad ${v} = ${r2.tex()}`;
    }
    return `${v} = \\frac{${b.neg().tex()} \\pm \\sqrt{${disc.tex()}}}{${two.tex()}}`;
}
// symbolic derivative of an AST with respect to a variable
export function astDerivative(a, v) {
    tick();
    const num = (n) => ({ t: "num", v: Rat.of(n) });
    switch (a.t) {
        case "num": return num(0);
        case "var": return num(a.name === v ? 1 : a.name === "pi" || a.name === "e" ? 0 : 0);
        case "neg": return { t: "neg", a: astDerivative(a.a, v) };
        case "add": return { t: "add", a: astDerivative(a.a, v), b: astDerivative(a.b, v) };
        case "sub": return { t: "sub", a: astDerivative(a.a, v), b: astDerivative(a.b, v) };
        case "mul": return { t: "add",
            a: { t: "mul", a: astDerivative(a.a, v), b: a.b },
            b: { t: "mul", a: a.a, b: astDerivative(a.b, v) } };
        case "div": return { t: "div",
            a: { t: "sub", a: { t: "mul", a: astDerivative(a.a, v), b: a.b },
                b: { t: "mul", a: a.a, b: astDerivative(a.b, v) } },
            b: { t: "pow", a: a.b, b: num(2) } };
        case "pow": {
            const e = a.b.t === "num" ? a.b.v : null;
            if (e !== null)
                return { t: "mul",
                    a: { t: "mul", a: { t: "num", v: e }, b: { t: "pow", a: a.a, b: { t: "num", v: e.sub(R1) } } },
                    b: astDerivative(a.a, v) };
            // d/dx u^v = u^v (v' ln u + v u'/u)
            return { t: "mul", a, b: { t: "add",
                    a: { t: "mul", a: astDerivative(a.b, v), b: { t: "call", name: "ln", a: a.a } },
                    b: { t: "div", a: { t: "mul", a: a.b, b: astDerivative(a.a, v) }, b: a.a } } };
        }
        case "call": {
            const d = astDerivative(a.a, v);
            const chain = (f) => ({ t: "mul", a: f, b: d });
            switch (a.name) {
                case "sin": return chain({ t: "call", name: "cos", a: a.a });
                case "cos": return chain({ t: "neg", a: { t: "call", name: "sin", a: a.a } });
                case "exp": return chain(a);
                case "ln":
                case "log": return { t: "div", a: d, b: a.name === "ln" ? a.a : { t: "mul", a: a.a, b: { t: "call", name: "ln", a: num(10) } } };
                case "sqrt": return { t: "div", a: d, b: { t: "mul", a: num(2), b: a } };
                case "tan": return { t: "div", a: d, b: { t: "pow", a: { t: "call", name: "cos", a: a.a }, b: num(2) } };
                default: throw new CasError(`derivative of ${a.name} not implemented`);
            }
        }
        case "fact": throw new CasError("derivative of factorial not implemented");
    }
}
export function simplifyAst(a) {
    const isNum = (x, n) => x.t === "num" && x.v.n === BigInt(n) && x.v.d === 1n;
    switch (a.t) {
        case "num":
        case "var": return a;
        case "neg": {
            const x = simplifyAst(a.a);
            return x.t === "num" ? { t: "num", v: x.v.neg() } : x.t === "neg" ? x.a : { t: "neg", a: x };
        }
        case "fact": return { t: "fact", a: simplifyAst(a.a) };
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
                    const v = a.t === "add" ? x.v.add(y.v) : a.t === "sub" ? x.v.sub(y.v)
                        : a.t === "mul" ? x.v.mul(y.v) : a.t === "div" ? x.v.div(y.v) : null;
                    if (v)
                        return { t: "num", v };
                }
                catch { /* keep symbolic */ }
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
