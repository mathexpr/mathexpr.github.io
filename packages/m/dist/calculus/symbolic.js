import { CasError, tick } from "../core/budget.js";
import { parseKey, Poly } from "../algebra/poly.js";
import { R0, R1, Rat } from "../algebra/rat.js";
import { isqrt } from "../numeric/values.js";
// Roots of a numeric-coefficient quadratic, one root per line: a
// \pm pair is written out as two lines, never compressed into one.
export function quadraticRoots(p, v) {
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
    // sqrt(r) = coeff * sqrt(radicand) with square factors extracted,
    // for r > 0: sqrt(8) = 2 sqrt(2), sqrt(16) = 4.
    const sqrtRat = (r) => {
        let rest = r.n * r.d, extracted = 1n;
        for (let i = 2n; i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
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
        textLines: [`${v} = ${plusText}`, `${v} = ${minusText}`],
    });
    if (disc.sign() < 0) {
        const { coeff: k0, radicand } = sqrtRat(disc.neg());
        if (radicand === 1n) {
            // x^2 + 4 = 0 -> x = 2i and x = -2i, one per line;
            // x^2 + 2x + 5 = 0 -> x = -1 + 2i and x = -1 - 2i.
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
        return r1.n === r2.n && r1.d === r2.d
            ? { texLines: [`${v} = ${r1.tex()}`], textLines: [`${v} = ${r1}`] }
            : pair(r1.tex(), r2.tex(), `${r1}`, `${r2}`);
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
// The main variable of an expression, for calculus pods: only one
// variable gets derivative/integral pods, never one pair per variable.
// Among the conventional calculus variables t, u, v, w, x, y, z that
// occur, the alphabetically first wins ((x+y)^3 -> x, (y+z)^2 -> y,
// t and x -> t). When none of them occurs (a+b), fall back to the
// alphabetically first variable present, so every algebraic
// polynomial still gets calculus pods. Null when there is no variable.
export function mainVariable(vars) {
    // i is the imaginary unit, never a variable.
    const present = [...vars].filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i");
    for (const v of ["t", "u", "v", "w", "x", "y", "z"])
        if (present.includes(v))
            return v;
    return present.sort()[0] ?? null;
}
// symbolic derivative of an AST with respect to a variable
export function astDerivative(a, v) {
    tick();
    const num = (n) => ({ t: "num", v: Rat.of(n) });
    switch (a.t) {
        case "num":
            return num(0);
        case "var":
            return num(a.name === v
                ? 1
                : a.name === "pi" || a.name === "tau" || a.name === "phi" || a.name === "e"
                    ? 0
                    : 0);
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
                b: { t: "mul", a: a.a, b: astDerivative(a.b, v) },
            };
        case "div":
            return {
                t: "div",
                a: {
                    t: "sub",
                    a: { t: "mul", a: astDerivative(a.a, v), b: a.b },
                    b: { t: "mul", a: a.a, b: astDerivative(a.b, v) },
                },
                b: { t: "pow", a: a.b, b: num(2) },
            };
        case "pow": {
            const e = a.b.t === "num" ? a.b.v : null;
            if (e !== null)
                return {
                    t: "mul",
                    a: {
                        t: "mul",
                        a: { t: "num", v: e },
                        b: { t: "pow", a: a.a, b: { t: "num", v: e.sub(R1) } },
                    },
                    b: astDerivative(a.a, v),
                };
            // d/dx u^v = u^v (v' ln u + v u'/u)
            return {
                t: "mul",
                a,
                b: {
                    t: "add",
                    a: { t: "mul", a: astDerivative(a.b, v), b: { t: "call", name: "ln", a: a.a } },
                    b: { t: "div", a: { t: "mul", a: a.b, b: astDerivative(a.a, v) }, b: a.a },
                },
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
                    // log and ln are both the natural logarithm.
                    return { t: "div", a: d, b: a.a };
                case "sqrt":
                    return { t: "div", a: d, b: { t: "mul", a: num(2), b: a } };
                case "tan":
                    return {
                        t: "div",
                        a: d,
                        b: { t: "pow", a: { t: "call", name: "cos", a: a.a }, b: num(2) },
                    };
                case "csc":
                    return chain({
                        t: "neg",
                        a: {
                            t: "mul",
                            a: { t: "call", name: "csc", a: a.a },
                            b: { t: "call", name: "cot", a: a.a },
                        },
                    });
                case "sec":
                    return chain({
                        t: "mul",
                        a: { t: "call", name: "sec", a: a.a },
                        b: { t: "call", name: "tan", a: a.a },
                    });
                case "cot":
                    return chain({
                        t: "neg",
                        a: { t: "pow", a: { t: "call", name: "csc", a: a.a }, b: num(2) },
                    });
                case "sinh":
                    return chain({ t: "call", name: "cosh", a: a.a });
                case "cosh":
                    return chain({ t: "call", name: "sinh", a: a.a });
                case "tanh":
                    return {
                        t: "div",
                        a: d,
                        b: { t: "pow", a: { t: "call", name: "cosh", a: a.a }, b: num(2) },
                    };
                case "csch":
                    return chain({
                        t: "neg",
                        a: {
                            t: "mul",
                            a: { t: "call", name: "csch", a: a.a },
                            b: { t: "call", name: "coth", a: a.a },
                        },
                    });
                case "sech":
                    return chain({
                        t: "neg",
                        a: {
                            t: "mul",
                            a: { t: "call", name: "sech", a: a.a },
                            b: { t: "call", name: "tanh", a: a.a },
                        },
                    });
                case "coth":
                    return chain({
                        t: "neg",
                        a: { t: "pow", a: { t: "call", name: "csch", a: a.a }, b: num(2) },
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
                                a: { t: "sub", a: num(1), b: { t: "pow", a: a.a, b: num(2) } },
                            },
                        },
                    };
                case "arctan":
                    return {
                        t: "div",
                        a: d,
                        b: { t: "add", a: num(1), b: { t: "pow", a: a.a, b: num(2) } },
                    };
                case "arcsin":
                    return {
                        t: "div",
                        a: d,
                        b: {
                            t: "call",
                            name: "sqrt",
                            a: { t: "sub", a: num(1), b: { t: "pow", a: a.a, b: num(2) } },
                        },
                    };
                case "arccsc":
                case "arcsec": {
                    const denom = {
                        t: "mul",
                        a: { t: "call", name: "abs", a: a.a },
                        b: {
                            t: "call",
                            name: "sqrt",
                            a: { t: "sub", a: { t: "pow", a: a.a, b: num(2) }, b: num(1) },
                        },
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
                            b: { t: "add", a: num(1), b: { t: "pow", a: a.a, b: num(2) } },
                        },
                    };
                default:
                    throw new CasError(`derivative of ${a.name} not implemented`);
            }
        }
        case "fact":
            throw new CasError("derivative of factorial not implemented");
    }
}
export function simplifyAst(a) {
    const isNum = (x, n) => x.t === "num" && x.v.n === BigInt(n) && x.v.d === 1n;
    // Structural equality (Rat values compare by numerator/denominator).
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
                    const v = a.t === "add"
                        ? x.v.add(y.v)
                        : a.t === "sub"
                            ? x.v.sub(y.v)
                            : a.t === "mul"
                                ? x.v.mul(y.v)
                                : a.t === "div"
                                    ? x.v.div(y.v)
                                    : null;
                    if (v)
                        return { t: "num", v };
                }
                catch {
                    /* keep symbolic */
                }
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
                // Common denominator: a/b + c/d = (ad + cb)/(bd).
                if (x.t === "div" && y.t === "div" && !sameAst(x.b, y.b))
                    return simplifyAst({
                        t: "div",
                        a: {
                            t: "add",
                            a: { t: "mul", a: x.a, b: y.b },
                            b: { t: "mul", a: y.a, b: x.b },
                        },
                        b: { t: "mul", a: x.b, b: y.b },
                    });
                if (y.t === "mul" && y.a.t === "num" && y.a.v.sign() < 0)
                    return simplifyAst({
                        t: "sub",
                        a: x,
                        b: { t: "mul", a: { t: "num", v: y.a.v.neg() }, b: y.b },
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
                // merge numeric coefficients: 2*(3*z) = 6*z, (2*z)*3 = 6*z
                if (x.t === "num" && y.t === "mul" && y.a.t === "num")
                    return simplifyAst({ t: "mul", a: { t: "num", v: x.v.mul(y.a.v) }, b: y.b });
                if (y.t === "num" && x.t === "mul" && x.a.t === "num")
                    return simplifyAst({ t: "mul", a: { t: "num", v: y.v.mul(x.a.v) }, b: x.b });
                if (x.t === "num" && y.t === "div")
                    return simplifyAst({ t: "div", a: { t: "mul", a: x, b: y.a }, b: y.b });
                // Exponent laws: a^m a^n = a^(m+n), a a^n = a^(n+1),
                // exp(u) exp(v) = exp(u+v), sqrt(u) sqrt(u) = u.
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
                // Cancellation and exponent laws: x/x = 1, a^m/a^n = a^(m-n).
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
            // i^2 = -1, i^3 = -i, i^4 = 1, ...
            if (x.t === "var" && x.name === "i" && y.t === "num" && y.v.d === 1n) {
                const k = Number(((y.v.n % 4n) + 4n) % 4n);
                if (k === 0)
                    return { t: "num", v: R1 };
                if (k === 1)
                    return x;
                if (k === 2)
                    return { t: "num", v: R1.neg() };
                return { t: "neg", a: x };
            }
            // i^(k i) = e^(-k pi/2), principal value: i^i = e^(-pi/2).
            if (x.t === "var" && x.name === "i") {
                const k = y.t === "var" && y.name === "i"
                    ? R1
                    : y.t === "mul" && y.a.t === "num" && y.b.t === "var" && y.b.name === "i"
                        ? y.a.v
                        : y.t === "mul" && y.b.t === "num" && y.a.t === "var" && y.a.name === "i"
                            ? y.b.v
                            : null;
                if (k !== null)
                    return {
                        t: "pow",
                        a: { t: "var", name: "e" },
                        b: simplifyAst({
                            t: "mul",
                            a: { t: "num", v: k.mul(new Rat(-1n, 2n)) },
                            b: { t: "var", name: "pi" },
                        }),
                    };
            }
            // (a^m)^n = a^(mn) for integer n; sqrt(u)^2 = u.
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
// ---------- indefinite integral ----------
// Elementary antiderivatives over ASTs: polynomials, sin/cos/tan/exp/
// ln/log/sqrt of a linear argument, powers, a^x, rational functions
// with distinct linear factors (partial fractions), 1/(x^2+1),
// polynomial times sin/cos/exp (integration by parts), x*ln(x),
// sin^2/cos^2/tan^2. Null when no rule applies; never a wrong answer
// dressed as an integral. The caller appends "+ C".
import { toPoly } from "../algebra/convert.js";
const numAst = (r) => ({ t: "num", v: r });
const varAst = (v) => ({ t: "var", name: v });
const callAst = (name, a) => ({ t: "call", name, a });
const mulAst = (a, b) => simplifyAst({ t: "mul", a, b });
const divAst = (a, b) => simplifyAst({ t: "div", a, b });
const negAst = (a) => simplifyAst({ t: "neg", a });
const addAst = (a, b) => simplifyAst({ t: "add", a, b });
const subAst = (a, b) => simplifyAst({ t: "sub", a, b });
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
// Rational constant value, or null.
function constRat(a) {
    try {
        return toPoly(a).constantValue();
    }
    catch {
        return null;
    }
}
// k*v + b with rational k, b and k != 0, or null.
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
    }
    catch {
        return null;
    }
}
// Polynomial in v alone (rational coefficients), or null.
function polyInVar(a, v) {
    try {
        const p = toPoly(a);
        return p.variables().every((x) => x === v) ? p : null;
    }
    catch {
        return null;
    }
}
// AST for a univariate polynomial in v.
function polyAst(p, v) {
    let acc = numAst(R0);
    for (const [key, c] of p.sortedTerms()) {
        const e = parseKey(key).get(v) ?? 0;
        const abs = c.sign() < 0 ? c.neg() : c;
        const term = e === 0
            ? numAst(abs)
            : mulAst(numAst(abs), e === 1 ? varAst(v) : { t: "pow", a: varAst(v), b: numAst(Rat.of(e)) });
        acc = c.sign() < 0 ? subAst(acc, term) : addAst(acc, term);
    }
    return acc;
}
// AST for a multivariate polynomial with single-letter variables.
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
export function astIntegral(a, v) {
    try {
        // Multivariate polynomial: integrate term by term, other
        // variables as coefficients ((y+z)^2 with respect to y).
        try {
            const poly = toPoly(a);
            if (poly.variables().every((name) => /^[a-zA-Z]$/.test(name)))
                return polyTermsAst(poly.integral(v));
        }
        catch {
            /* not a polynomial: elementary rules below */
        }
        const r = integ(a, v, 0);
        return r === null ? null : simplifyAst(r);
    }
    catch {
        return null;
    }
}
function integ(a, v, depth) {
    tick();
    if (depth > 60)
        return null;
    // Constant factor of the integration: integral c dx = c*x.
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
    void depth;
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
            // integral ln(u) dx = (u ln u - u)/k for u = k*x + b
            return over(subAst(mulAst(a.a, callAst("ln", a.a)), a.a));
        case "log":
            // log and ln are both the natural logarithm.
            return over(subAst(mulAst(a.a, callAst("log", a.a)), a.a));
        case "sqrt":
            // integral sqrt(u) dx = (2/(3k)) u^(3/2)
            return mulAst(divAst(numAst(Rat.of(2)), numAst(k.mul(Rat.of(3)))), {
                t: "pow",
                a: a.a,
                b: numAst(new Rat(3n, 2n)),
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
                return a.name === "arcsec"
                    ? subAst(mulAst(varAst(v), a), logTerm)
                    : addAst(mulAst(varAst(v), a), logTerm);
            }
            return null;
        default:
            return null;
    }
}
function integPow(a, v, depth) {
    void depth;
    if (a.t !== "pow")
        return null;
    const exp = constRat(a.b);
    if (exp !== null) {
        // (linear)^r, r != -1; (linear)^(-1) is the logarithm.
        const lin = linearCoeffs(a.a, v);
        if (lin !== null) {
            if (exp.add(R1).isZero())
                return divAst(callAst("ln", callAst("abs", a.a)), numAst(lin.k));
            const e1 = exp.add(R1);
            return divAst({ t: "pow", a: a.a, b: numAst(e1) }, numAst(lin.k.mul(e1)));
        }
        // sin(u)^2, cos(u)^2, tan(u)^2 by the double-angle identities.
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
    // a^(linear): integral = a^(linear) / (k ln a); e^(linear) has ln e = 1.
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
        }
        else
            factors.push(x);
    };
    flatten(a);
    const consts = factors.filter((f) => !containsVar(f, v));
    const rest = factors.filter((f) => containsVar(f, v));
    const coeff = consts.reduce((acc, f) => mulAst(acc, f), numAst(R1));
    const scale = (x) => (x === null ? null : mulAst(coeff, x));
    if (rest.length === 1)
        return scale(integ(rest[0], v, depth + 1));
    if (rest.length !== 2)
        return null;
    const [f, g] = rest;
    // sin(u)*cos(u) = sin(u)^2/(2k)
    const sinF = f.t === "call" && f.name === "sin" ? f : g.t === "call" && g.name === "sin" ? g : null;
    const cosF = f.t === "call" && f.name === "cos" ? f : g.t === "call" && g.name === "cos" ? g : null;
    if (sinF && cosF && JSON.stringify(sinF.a) === JSON.stringify(cosF.a)) {
        const lin = linearCoeffs(sinF.a, v);
        if (lin !== null)
            return scale(divAst({ t: "pow", a: sinF, b: numAst(Rat.of(2)) }, numAst(lin.k.mul(Rat.of(2)))));
    }
    // sin(u)^2 / cos(u)^2 written as a product.
    if (f.t === "call" &&
        g.t === "call" &&
        f.name === g.name &&
        (f.name === "sin" || f.name === "cos") &&
        JSON.stringify(f.a) === JSON.stringify(g.a))
        return scale(integ({ t: "pow", a: f, b: numAst(Rat.of(2)) }, v, depth + 1));
    // e^(a x) e^(b x) = e^((a+b) x).
    const expArg = (x) => x.t === "call" && x.name === "exp"
        ? x.a
        : x.t === "pow" && x.a.t === "var" && x.a.name === "e"
            ? x.b
            : null;
    const ea = expArg(f), eb = expArg(g);
    if (ea !== null && eb !== null) {
        const sum = addAst(ea, eb);
        const lin = linearCoeffs(sum, v);
        if (lin !== null)
            return scale(divAst({ t: "call", name: "exp", a: sum }, numAst(lin.k)));
        if (constRat(sum) !== null)
            return scale(mulAst({ t: "call", name: "exp", a: sum }, varAst(v)));
    }
    // e^(a x) sin(b x) / cos(b x): the standard closed form.
    const expF = f.t === "call" && f.name === "exp"
        ? f
        : g.t === "call" && g.name === "exp"
            ? g
            : f.t === "pow" && f.a.t === "var" && f.a.name === "e"
                ? { t: "call", name: "exp", a: f.b }
                : g.t === "pow" && g.a.t === "var" && g.a.name === "e"
                    ? { t: "call", name: "exp", a: g.b }
                    : null;
    const trigF = sinF ?? cosF;
    if (expF && trigF) {
        const la = linearCoeffs(expF.a, v);
        const lb = linearCoeffs(trigF.a, v);
        if (la !== null && lb !== null && la.b.isZero() && lb.b.isZero()) {
            const a = la.k, b = lb.k;
            const denom = a.mul(a).add(b.mul(b));
            const sinT = { t: "call", name: "sin", a: trigF.a };
            const cosT = { t: "call", name: "cos", a: trigF.a };
            const combo = trigF.name === "sin"
                ? subAst(mulAst(numAst(a), sinT), mulAst(numAst(b), cosT))
                : addAst(mulAst(numAst(a), cosT), mulAst(numAst(b), sinT));
            return scale(divAst(mulAst(expF, combo), numAst(denom)));
        }
    }
    // Polynomial times an elementary factor: integration by parts.
    for (const [pAst, eAst] of [
        [f, g],
        [g, f],
    ]) {
        const p = polyInVar(pAst, v);
        if (p === null || p.degree() < 1)
            continue;
        // P(x)*ln(x): Q = integral of P with Q(0) = 0, then
        // integral = Q*ln(x) - integral Q/x, and Q/x is a polynomial.
        if (eAst.t === "call" && eAst.name === "ln" && eAst.a.t === "var" && eAst.a.name === v) {
            const q = p.integral(v);
            const qOverX = new Poly();
            for (const [key, c] of q.terms) {
                const e = parseKey(key).get(v) ?? 0;
                if (e === 0)
                    continue;
                qOverX.terms.set(monoKeyOf(v, e - 1), c);
            }
            return scale(subAst(mulAst(polyAst(q, v), eAst), polyAst(qOverX.integral(v), v)));
        }
        const isCyclic = (eAst.t === "call" && ["sin", "cos", "exp"].includes(eAst.name)) ||
            (eAst.t === "pow" && !containsVar(eAst.a, v));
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
    return e === 0 ? "" : `${v}\u0002${e}`;
}
function integDiv(a, v, depth) {
    if (a.t !== "div")
        return null;
    const denConst = constRat(a.b);
    if (denConst !== null && !denConst.isZero()) {
        const r = integ(a.a, v, depth + 1);
        return r === null ? null : divAst(r, numAst(denConst));
    }
    // c/sqrt(1 - x^2) = c*arcsin(x)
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
    // Rational function in v: long division, then partial fractions
    // over distinct rational linear factors, or arctan for x^2 + 1.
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
        const p = new Poly();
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
    for (let i = nArr.length - dArr.length; i >= 0; i--) {
        const c = rem[i + dArr.length - 1].div(dArr[dArr.length - 1]);
        quot[i] = c;
        for (let j = 0; j < dArr.length; j++)
            rem[i + j] = rem[i + j].sub(c.mul(dArr[j]));
    }
    let acc = polyAst(fromCoeffs(quot).integral(v), v);
    const remPoly = fromCoeffs(rem.slice(0, dArr.length - 1));
    if (remPoly.isZero())
        return acc;
    const evalAt = (arr, x) => arr.reduceRight((s, c) => s.mul(x).add(c), R0);
    // Distinct rational roots of the denominator.
    const roots = [];
    {
        let rest = [...dArr];
        while (rest.length > 1) {
            const root = rationalRoot(rest);
            if (root === null)
                break;
            roots.push(root);
            // synthetic division by (x - root)
            const next = Array.from({ length: rest.length - 1 }, () => R0);
            let carry = R0;
            for (let i = rest.length - 1; i >= 1; i--) {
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
    // (p*x + q)/(x^2 + 1): (p/2) ln(x^2 + 1) + q arctan(x)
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
// One rational root of a polynomial (coefficients low to high), or null.
function rationalRoot(arr) {
    const lead = arr[arr.length - 1];
    const constant = arr[0];
    if (constant.isZero())
        return R0;
    const divisors = (n) => {
        const out = [];
        const m = n < 0n ? -n : n;
        for (let d = 1n; d * d <= m && d < 100000n; d++)
            if (m % d === 0n)
                out.push(d, m / d);
        return [...new Set(out)];
    };
    // root = p/q in lowest terms: p | constant numerator, q | leading numerator
    // after clearing denominators by scaling to integer coefficients.
    let lcm = 1n;
    for (const c of arr)
        lcm = (lcm / gcdBig(lcm, c.d)) * c.d;
    const ints = arr.map((c) => c.n * (lcm / c.d));
    for (const p of divisors(ints[0]))
        for (const q of divisors(ints[ints.length - 1]))
            for (const sgn of [1n, -1n]) {
                const r = new Rat(sgn * p, q);
                const val = arr.reduceRight((s, c) => s.mul(r).add(c), R0);
                if (val.isZero())
                    return r;
            }
    void lead;
    return null;
}
function gcdBig(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b)
        [a, b] = [b, a % b];
    return a;
}
