// Ordinary differential equations: y'' = -y and friends, with
// initial conditions y(0) = 1, y'(0) = 0. Linear equations are
// solved by characteristic equation / integrating factor /
// reduction of order, with a step-by-step solution in the pod
// details and arbitrary constants C_1, C_2, ... .
import { substitute } from "../language/ast.js";
import { toPoly } from "../algebra/convert.js";
import { parse } from "../language/parser.js";
import { parseKey, Poly } from "../algebra/poly.js";
import { Rat } from "../algebra/rat.js";
import { astDerivative, astIntegral, simplifyAst } from "./symbolic.js";
import { astText, astTex } from "../language/tex.js";
import { approxValue } from "../numeric/values.js";
const R0 = Rat.of(0);
const R1 = Rat.of(1);
const num = (v) => ({ t: "num", v: typeof v === "number" ? Rat.of(v) : v });
const vr = (name) => ({ t: "var", name });
const add = (a, b) => simplifyAst({ t: "add", a, b });
const sub = (a, b) => simplifyAst({ t: "sub", a, b });
const mul = (a, b) => simplifyAst({ t: "mul", a, b });
const div = (a, b) => simplifyAst({ t: "div", a, b });
const pow = (a, b) => simplifyAst({ t: "pow", a, b });
const call = (name, a) => ({ t: "call", name, a });
const neg = (a) => simplifyAst({ t: "neg", a });
const isZeroAst = (a) => a.t === "num" && a.v.isZero();
function addTerm(p, key, c) {
    const next = (p.terms.get(key) ?? R0).add(c);
    if (next.isZero())
        p.terms.delete(key);
    else
        p.terms.set(key, next);
}
// Polynomial (in x and atoms) back to an AST.
function polyAst(p) {
    let acc = num(R0);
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
function constRat(a) {
    const s = simplifyAst(a);
    return s.t === "num" ? s.v : null;
}
function polyConst(p) {
    return p.constantValue();
}
// sqrt of a rational, simplified: coeff * sqrt(radicand).
function sqrtRat(r) {
    if (r.sign() < 0)
        return mul(sqrtRat(r.neg()), vr("i"));
    let n = r.n, d = r.d, coeffN = 1n, coeffD = 1n;
    for (let p = 2n; p * p <= n; p++)
        while (n % (p * p) === 0n) {
            n /= p * p;
            coeffN *= p;
        }
    for (let p = 2n; p * p <= d; p++)
        while (d % (p * p) === 0n) {
            d /= p * p;
            coeffD *= p;
        }
    const coeff = new Rat(coeffN, coeffD);
    const radicand = n * d;
    // sqrt(n/d) = sqrt(n*d)/d; fold the /d into the coefficient.
    const total = coeff.div(Rat.of(Number(d)));
    return mul(num(total), radicand === 1n ? num(R1) : call("sqrt", num(Rat.of(Number(radicand)))));
}
function ratSolve(matrix, rhs) {
    const n = rhs.length;
    const a = matrix.map((row, i) => [...row, rhs[i]]);
    for (let col = 0, row = 0; col < n && row < n; col++, row++) {
        let pivot = -1;
        for (let i = row; i < n; i++)
            if (!a[i][col].isZero()) {
                pivot = i;
                break;
            }
        if (pivot < 0)
            return null;
        [a[row], a[pivot]] = [a[pivot], a[row]];
        const pv = a[row][col];
        for (let j = col; j <= n; j++)
            a[row][j] = a[row][j].div(pv);
        for (let i = 0; i < n; i++) {
            if (i === row || a[i][col].isZero())
                continue;
            const f = a[i][col];
            for (let j = col; j <= n; j++)
                a[i][j] = a[i][j].sub(f.mul(a[row][j]));
        }
    }
    return a.map((row) => row[n]);
}
function splitTopLevel(s) {
    const parts = [];
    let depth = 0, start = 0;
    for (let i = 0; i < s.length; i++) {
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
// y''' -> W, y'' -> V, y' -> U, y(x) -> y, dy/dx -> U.
// (Parser variables are single letters, so Y1 would read as Y*1.)
function placeholder(s, v) {
    return s
        .replaceAll(`d^2y/d${v}^2`, "V")
        .replaceAll(`dy/d${v}`, "U")
        .replace(/y'''/g, "W")
        .replace(/y''/g, "V")
        .replace(/y'/g, "U")
        .replace(new RegExp(`y\\(\\s*${v}\\s*\\)`, "g"), "y");
}
// Derivative with respect to v where y, U, V are successive
// derivatives: d/dx (x^2 y') = 2x y' + x^2 y''.
function diffOde(a, v) {
    switch (a.t) {
        case "num":
            return num(R0);
        case "var":
            if (a.name === v)
                return num(R1);
            if (a.name === "y")
                return vr("U");
            if (a.name === "U")
                return vr("V");
            if (a.name === "V")
                return vr("W");
            return num(R0);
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
            const e = constRat(a.b);
            if (e !== null)
                return mul(mul(num(e), pow(a.a, num(e.sub(R1)))), diffOde(a.a, v));
            return astDerivative(a, v);
        }
        case "call":
            return mul(astDerivative(call(a.name, vr(v)), v), diffOde(a.a, v));
        default:
            return num(R0);
    }
}
// Rational-function form of an AST: numerator / denominator.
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
            const numPart = a.t === "add"
                ? add(mul(x.num, y.den), mul(y.num, x.den))
                : sub(mul(x.num, y.den), mul(y.num, x.den));
            return { num: numPart, den: mul(x.den, y.den) };
        }
        case "neg": {
            const x = rationalAst(a.a);
            return { num: neg(x.num), den: x.den };
        }
        case "pow": {
            const e = constRat(a.b);
            if (e !== null && e.d === 1n) {
                const x = rationalAst(a.a);
                const n = Number(e.n);
                return n >= 0
                    ? { num: pow(x.num, num(n)), den: pow(x.den, num(n)) }
                    : { num: pow(x.den, num(-n)), den: pow(x.num, num(-n)) };
            }
            return { num: a, den: num(R1) };
        }
        default:
            return { num: a, den: num(R1) };
    }
}
function linearOde(equation, v) {
    const eq = equation.indexOf("=");
    if (eq < 0)
        return null;
    let lhsText = equation.slice(0, eq).trim();
    const rhsText = equation.slice(eq + 1).trim();
    // (f(x) y')' or (f(x) y')'/g(x): expand the outer derivative.
    const outer = lhsText.match(/^\((.*)\)'\s*(?:\/\s*(.+))?$/s);
    let lhs;
    if (outer && /y'/.test(outer[1])) {
        lhs = diffOde(parse(placeholder(outer[1], v)), v);
        if (outer[2])
            lhs = div(lhs, parse(placeholder(outer[2], v)));
    }
    else
        lhs = parse(placeholder(lhsText, v));
    const rhs = parse(placeholder(rhsText, v));
    const diff = sub(lhs, rhs);
    // Clear denominators: (x^2 y')'/x^2 + 1 = 0 becomes
    // x^2 y'' + 2x y' + x^2 = 0.
    let poly;
    try {
        poly = toPoly(rationalAst(diff).num);
    }
    catch {
        return null;
    }
    const names = ["y", "U", "V", "W"];
    const coeffs = [new Poly(), new Poly(), new Poly(), new Poly()];
    const rest = new Poly();
    for (const [key, c] of poly.terms) {
        const mono = parseKey(key);
        const yFactors = names.filter((name) => (mono.get(name) ?? 0) > 0);
        const yDegree = names.reduce((sum, name) => sum + (mono.get(name) ?? 0), 0);
        if (yDegree > 1)
            return null; // nonlinear
        const target = yFactors.length === 1 ? coeffs[names.indexOf(yFactors[0])] : rest;
        const reduced = new Map(mono);
        if (yFactors.length === 1)
            reduced.delete(yFactors[0]);
        const reducedKey = [...reduced.entries()]
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([name, e]) => `${name}\u0002${e}`)
            .join("\u0001");
        addTerm(target, reducedKey, c);
    }
    let order = 3;
    while (order > 0 && coeffs[order].isZero())
        order--;
    if (order === 0)
        return null;
    const rhsPoly = new Poly();
    for (const [key, c] of rest.terms)
        addTerm(rhsPoly, key, c.neg());
    return { order, coeffs: coeffs.slice(0, order + 1), rhs: rhsPoly, v };
}
// a r^2 + b r + c with 1s and 0s omitted.
function equationTex(coeffs, variable) {
    const terms = [];
    for (let e = coeffs.length - 1; e >= 0; e--) {
        const c = coeffs[e];
        if (c.isZero())
            continue;
        const abs = c.sign() < 0 ? c.neg() : c;
        const factor = e === 0 ? "" : e === 1 ? variable : `${variable}^{${e}}`;
        const coeff = factor && abs.isOne() ? "" : texOf(num(abs));
        terms.push(`${terms.length === 0 ? (c.sign() < 0 ? "-" : "") : c.sign() < 0 ? " - " : " + "}${coeff}${factor}`);
    }
    return terms.length ? terms.join("") : "0";
}
// e^a e^b -> e^(a+b), exp(u) -> e^u, so particular solutions
// do not keep an integrating factor and its inverse side by side.
function simplifyExp(a) {
    const factors = [];
    const flatten = (x, sign) => {
        if (x.t === "mul") {
            flatten(x.a, sign);
            flatten(x.b, sign);
        }
        else if (x.t === "div") {
            flatten(x.a, sign);
            flatten(x.b, sign === 1 ? -1 : 1);
        }
        else
            factors.push({ ast: x, sign });
    };
    if (a.t === "mul" || a.t === "div") {
        flatten(a, 1);
        let exponent = num(R0);
        const rest = [];
        let denominator = num(R1);
        for (const { ast, sign } of factors) {
            const expArg = ast.t === "call" && ast.name === "exp"
                ? ast.a
                : ast.t === "pow" && ast.a.t === "var" && ast.a.name === "e"
                    ? ast.b
                    : null;
            if (expArg !== null)
                exponent = sign === 1 ? add(exponent, expArg) : sub(exponent, expArg);
            else if (sign === 1)
                rest.push(simplifyExp(ast));
            else
                denominator = mul(denominator, simplifyExp(ast));
        }
        try {
            exponent = polyAst(toPoly(exponent));
        }
        catch {
            /* non-polynomial exponent */
        }
        let out = isZeroAst(exponent) ? num(R1) : pow(vr("e"), exponent);
        for (const factor of rest)
            out = mul(out, factor);
        return isZeroAst(sub(denominator, num(R1))) ? out : div(out, denominator);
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
// (2 + 2 sqrt(2))/2 -> 1 + sqrt(2), 2x^2/2 -> x^2.
function simplifyPoly(a) {
    try {
        return polyAst(toPoly(a));
    }
    catch {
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
        }
        else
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
        }
        else
            terms.push(mul(vr(`C_${i + 1}`), b));
    });
    if (!isZeroAst(particular))
        terms.push(particular);
    if (terms.length === 0)
        return "0";
    return astText(terms.reduce((acc, t) => add(acc, t)));
}
// Particular polynomial solution for constant coefficients, by
// undetermined coefficients. Null when rhs is not a polynomial in v.
function polynomialParticular(coeffs, rhs, v) {
    if (rhs.variables().some((name) => name !== v))
        return null;
    const degree = Math.max(0, rhs.degree());
    // Multiplicity of root 0: lowest nonzero coefficient index.
    let mult = 0;
    while (mult < coeffs.length && coeffs[mult].isZero())
        mult++;
    const exponents = Array.from({ length: degree + 1 }, (_, i) => mult + i);
    // Operator applied to x^e, as a polynomial.
    const apply = (e) => {
        const out = new Poly();
        coeffs.forEach((c, order) => {
            if (c.isZero() || e < order)
                return;
            let falling = R1;
            for (let i = 0; i < order; i++)
                falling = falling.mul(Rat.of(e - i));
            const key = e - order === 0 ? "" : `${v}\u0002${e - order}`;
            addTerm(out, key, c.mul(falling));
        });
        return out;
    };
    const rows = [];
    const target = [];
    for (let e = 0; e <= degree; e++) {
        rows.push(exponents.map((exp) => {
            const p = apply(exp);
            const key = e === 0 ? "" : `${v}\u0002${e}`;
            return p.terms.get(key) ?? R0;
        }));
        target.push(rhs.terms.get(e === 0 ? "" : `${v}\u0002${e}`) ?? R0);
    }
    const solved = ratSolve(rows, target);
    if (solved === null)
        return null;
    let particular = num(R0);
    exponents.forEach((e, i) => {
        if (!solved[i].isZero())
            particular = add(particular, mul(num(solved[i]), pow(vr(v), num(e))));
    });
    return {
        particular,
        steps: [
            `\\text{Particular solution by undetermined coefficients: } y_p = ${texOf(particular)}`,
        ],
    };
}
// Variation of parameters for order 2, when the integrals are
// identified by the elementary integrator.
function variationParticular(basis, rhs, lead, v) {
    if (basis.length !== 2)
        return null;
    const [y1, y2] = basis;
    let wronskian = sub(mul(y1, astDerivative(y2, v)), mul(astDerivative(y1, v), y2));
    const samples = [0.3, 0.7, 1.1].map((x) => approxValue(wronskian, new Map([[v, x]])));
    if (samples.every((w) => w !== null && Math.abs(w - samples[0]) < 1e-9)) {
        // Constant Wronskian (cos^2 + sin^2 = 1 and friends).
        const w = samples[0];
        for (let d = 1; d <= 1000; d++) {
            const n = Math.round(w * d);
            if (Math.abs(n / d - w) < 1e-9) {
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
            `y_p = -y_1 \\int \\frac{y_2 f}{W}\\,d${v} + y_2 \\int \\frac{y_1 f}{W}\\,d${v} = ${texOf(particular)}`,
        ],
    };
}
// Separable first-order equations y' = f(v) g(y), solved by
// separation of variables: y' = y separates as dy/y = dx.
function solveSeparable(equation, v) {
    const eq = equation.indexOf("=");
    if (eq < 0)
        return null;
    let lhs, rhs;
    try {
        lhs = parse(placeholder(equation.slice(0, eq).trim(), v));
        rhs = parse(placeholder(equation.slice(eq + 1).trim(), v));
    }
    catch {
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
    // Split rhs into f(v) * g(y) by factors.
    const factors = [];
    const flatten = (a, sign) => {
        if (a.t === "mul") {
            flatten(a.a, sign);
            flatten(a.b, sign);
        }
        else if (a.t === "div") {
            flatten(a.a, sign);
            flatten(a.b, sign === 1 ? -1 : 1);
        }
        else
            factors.push({ ast: a, sign });
    };
    flatten(rhs, 1);
    let f = num(R1), g = num(R1);
    for (const { ast, sign } of factors) {
        const hasY = contains(ast, "y");
        const hasV = contains(ast, v);
        if (hasY && hasV)
            return null;
        const target = hasY ? "g" : "f";
        const factor = sign === 1 ? ast : div(num(R1), ast);
        if (target === "g")
            g = mul(g, factor);
        else
            f = mul(f, factor);
    }
    if (isZeroAst(sub(g, num(R1))))
        return null; // y' = f(v): linear path
    const F = astIntegral(f, v);
    if (F === null)
        return null;
    const steps = [
        `\\text{Separable equation: } \\frac{dy}{d${v}} = ${texOf(rhs)}`,
        `\\text{Separate the variables: } \\frac{dy}{${texOf(g)}} = ${isZeroAst(sub(f, num(R1))) ? "" : texOf(f)}\\,d${v}`,
        `\\text{Integrate both sides: } \\int \\frac{dy}{${texOf(g)}} = \\int ${isZeroAst(sub(f, num(R1))) ? "" : texOf(f)}\\,d${v}`,
    ];
    const classification = "first-order nonlinear separable ordinary differential equation";
    // g(y) = a y + b: logarithmic integral, exponential solution.
    let gPoly = null;
    try {
        gPoly = toPoly(g);
    }
    catch {
        gPoly = null;
    }
    if (gPoly !== null && gPoly.variables().every((name) => name === "y") && gPoly.degree() <= 1) {
        const a = gPoly.terms.get(`y\u00021`) ?? R0;
        const b = gPoly.terms.get("") ?? R0;
        if (!a.isZero()) {
            steps.push(`\\text{Evaluate the integrals: } ${a.isOne() ? "" : `\\frac{1}{${texOf(num(a))}}`}\\ln\\left|${texOf(g)}\\right| = ${texOf(F)} + C`, `\\text{Simplify the equation: } \\ln\\left|${texOf(g)}\\right| = ${texOf(simplifyPoly(mul(num(a), F)))} + C_1`, `\\text{Exponentiate and rename the constant: } ${texOf(g)} = C_1 e^{${texOf(simplifyPoly(mul(num(a), F)))}}`);
            const basis = [pow(vr("e"), simplifyPoly(mul(num(a), F)))];
            const particular = b.isZero() ? num(R0) : num(b.div(a).neg());
            if (!b.isZero())
                steps.push(`\\text{Solve the equation for y: } y = C_1 e^{${texOf(simplifyPoly(mul(num(a), F)))}} ${particular.t === "num" && particular.v.sign() < 0 ? "-" : "+"} ${texOf(num(b.div(a).sign() < 0 ? b.div(a).neg() : b.div(a)))}`);
            // y' = f(v)(a y + b) is also a first-order linear ODE.
            return {
                classification: `first-order linear ${b.isZero() ? "homogeneous" : "nonhomogeneous"} ordinary differential equation ${constRat(f) !== null ? "with constant coefficients" : "with variable coefficients"}`,
                basis,
                particular,
                steps,
            };
        }
    }
    // g(y) = k y^2.
    if (gPoly !== null && gPoly.terms.size === 1 && gPoly.degree() === 2) {
        const k = [...gPoly.terms.values()][0];
        steps.push(`\\text{Evaluate the integrals: } -\\frac{1}{${texOf(num(k))}y} = ${texOf(F)} + C`, `\\text{Solve the equation for y: } y = -\\frac{1}{${texOf(num(k))}\\left(${texOf(F)} + C_1\\right)}`);
        const particular = div(num(R1.neg()), mul(num(k), add(F, vr("C_1"))));
        return { classification, basis: [], particular, steps };
    }
    // g(y) = 1/y.
    if (g.t === "div" && isZeroAst(sub(g.a, num(R1))) && g.b.t === "var" && g.b.name === "y") {
        steps.push(`\\text{Rewrite the equation: } \\int y\\,dy = \\int ${texOf(f)}\\,d${v}`, `\\text{Evaluate the integrals: } \\frac{y^2}{2} = ${texOf(F)} + C`, `\\text{Solve the equation for y: } y = \\pm\\sqrt{${texOf(simplifyPoly(mul(num(2), F)))} + C_1}`);
        const particular = call("sqrt", add(simplifyPoly(mul(num(2), F)), vr("C_1")));
        return {
            classification,
            basis: [],
            particular,
            steps,
            customTex: `\\pm\\sqrt{${texOf(simplifyPoly(mul(num(2), F)))} + C_1}`,
            customText: `+-sqrt(${astText(simplifyPoly(mul(num(2), F)))} + C_1)`,
        };
    }
    return null;
}
function solveLinear(ode) {
    const { order, coeffs, rhs, v } = ode;
    const rhsAst = polyAst(rhs);
    const homogeneous = rhs.isZero();
    const constantCoeffs = coeffs.map(polyConst);
    const steps = [];
    const classParts = [
        `${["", "first", "second", "third"][order]}-order`,
        "linear",
        homogeneous ? "homogeneous" : "nonhomogeneous",
    ];
    classParts.push("ordinary differential equation");
    classParts.push(constantCoeffs.every((c) => c !== null)
        ? "with constant coefficients"
        : "with variable coefficients");
    const classification = classParts.join(" ");
    // y'' = f(v): integrate twice.
    if (order === 2 &&
        constantCoeffs[2] !== null &&
        !constantCoeffs[2].isZero() &&
        constantCoeffs[1]?.isZero() &&
        constantCoeffs[0]?.isZero() &&
        !homogeneous) {
        const f = div(rhsAst, num(constantCoeffs[2]));
        const once = astIntegral(f, v);
        const twice = once === null ? null : astIntegral(once, v);
        if (once !== null && twice !== null) {
            steps.push(`\\text{Integrate both sides: } y' = ${texOf(once)} + C_2`, `\\text{Integrate both sides again: } y = ${texOf(twice)} + C_2 ${v} + C_1`);
            return { classification, basis: [num(R1), vr(v)], particular: twice, steps };
        }
    }
    // Constant coefficients, order 1.
    if (order === 1 && constantCoeffs.every((c) => c !== null)) {
        const [a0, a1] = constantCoeffs;
        const rate = a0.div(a1).neg();
        const basis = [
            rate.isZero()
                ? num(R1)
                : rate.isOne()
                    ? pow(vr("e"), vr(v))
                    : pow(vr("e"), mul(num(rate), vr(v))),
        ];
        steps.push(`\\text{Standard form: } y' ${a0.div(a1).sign() < 0 ? "-" : "+"} ${texOf(num(a0.div(a1).sign() < 0 ? a0.div(a1).neg() : a0.div(a1)))}y = ${texOf(div(rhsAst, num(a1)))}`, `\\text{Integrating factor: } \\mu = e^{\\int ${texOf(num(a0.div(a1)))}\\,d${v}} = ${texOf(call("exp", mul(num(a0.div(a1)), vr(v))))}`, `\\text{Multiply both sides by the integrating factor: } \\left(\\mu y\\right)' = \\mu\\left(${texOf(div(rhsAst, num(a1)))}\\right)`, `\\text{Integrate both sides and divide by } \\mu`);
        let particular = num(R0);
        if (!homogeneous) {
            const inner = astIntegral(mul(call("exp", mul(num(a0.div(a1)), vr(v))), div(rhsAst, num(a1))), v);
            if (inner === null)
                return null;
            particular = simplifyPoly(simplifyExp(mul(basis[0], inner)));
            steps.push(`\\text{Particular solution: } y_p = ${texOf(particular)}`);
        }
        return { classification, basis, particular, steps };
    }
    // Constant coefficients, order 2.
    if (order === 2 && constantCoeffs.every((c) => c !== null)) {
        const [a0, a1, a2] = constantCoeffs;
        const disc = a1.mul(a1).sub(Rat.of(4).mul(a2).mul(a0));
        steps.push(`\\text{Assume a solution of the form: } y = e^{r${v}}`, `\\text{Differentiate both sides with respect to ${v}: } y' = re^{r${v}},\\quad y'' = r^2e^{r${v}}`, `\\text{Substitute into the left-hand side: } \\left(${equationTex([a0, a1, a2], "r")}\\right)e^{r${v}} = 0`, `\\text{Characteristic equation: } ${equationTex([a0, a1, a2], "r")} = 0`);
        let basis;
        if (disc.sign() > 0) {
            const root = sqrtRat(disc);
            const r1 = simplifyPoly(div(add(num(a1.neg()), root), num(Rat.of(2).mul(a2))));
            const r2 = simplifyPoly(div(sub(num(a1.neg()), root), num(Rat.of(2).mul(a2))));
            steps.push(`\\text{Solve the characteristic equation: } r = ${texOf(r1)},\\quad r = ${texOf(r2)}`);
            basis = [
                pow(vr("e"), simplifyPoly(mul(r1, vr(v)))),
                pow(vr("e"), simplifyPoly(mul(r2, vr(v)))),
            ];
            // exp(0*x) and exp(1*x) read as 1 and e^x.
            basis = basis.map((b, i) => {
                const r = i === 0 ? r1 : r2;
                const rc = constRat(r);
                if (rc?.isZero())
                    return num(R1);
                if (rc?.isOne())
                    return pow(vr("e"), vr(v));
                if (rc !== null)
                    return pow(vr("e"), mul(num(rc), vr(v)));
                return b;
            });
        }
        else if (disc.isZero()) {
            const r = a1.neg().div(Rat.of(2).mul(a2));
            steps.push(`\\text{Solve the characteristic equation: } r = ${texOf(num(r))} \\text{ (double root)}`);
            const expTerm = r.isZero() ? num(R1) : pow(vr("e"), mul(num(r), vr(v)));
            basis = [expTerm, mul(vr(v), expTerm)];
        }
        else {
            const alpha = a1.neg().div(Rat.of(2).mul(a2));
            const betaAst = div(sqrtRat(disc.neg()), num(Rat.of(2).mul(a2)));
            const beta = constRat(betaAst);
            steps.push(`\\text{Solve the characteristic equation: } r = ${alpha.isZero() ? "" : `${texOf(num(alpha))} `}\\pm ${beta?.isOne() ? "" : texOf(betaAst)}i`);
            const envelope = alpha.isZero() ? num(R1) : pow(vr("e"), mul(num(alpha), vr(v)));
            const arg = beta !== null ? mul(num(beta), vr(v)) : mul(betaAst, vr(v));
            basis = [mul(envelope, call("cos", arg)), mul(envelope, call("sin", arg))];
        }
        steps.push(`\\text{Homogeneous solution: } y_h = C_1 ${texOf(basis[0])} + C_2 ${texOf(basis[1])}`);
        let particular = num(R0);
        if (!homogeneous) {
            const found = polynomialParticular(constantCoeffs, rhs, v) ??
                variationParticular(basis, rhsAst, a2, v);
            if (found === null)
                return null;
            particular = found.particular;
            steps.push(...found.steps);
        }
        return { classification, basis, particular, steps };
    }
    // Constant coefficients, order 3, rational roots.
    if (order === 3 && constantCoeffs.every((c) => c !== null)) {
        const [a0, a1, a2, a3] = constantCoeffs;
        const roots = [];
        let coeffsLeft = [a0, a1, a2, a3];
        for (let attempt = 0; attempt < 3; attempt++) {
            const degree = coeffsLeft.length - 1;
            let found = null;
            for (let p = -24; p <= 24 && found === null; p++)
                for (let q = 1; q <= 12; q++) {
                    const r = new Rat(BigInt(p), BigInt(q));
                    let value = R0;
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
            const next = Array.from({ length: degree }, () => R0);
            let carry = R0;
            for (let i = degree; i >= 1; i--) {
                carry = coeffsLeft[i].add(carry.mul(found));
                next[i - 1] = carry;
            }
            coeffsLeft = next;
        }
        if (roots.length === 3) {
            steps.push(`\\text{Characteristic roots: } ${roots.map((r) => `r = ${texOf(num(r))}`).join(",\\quad ")}`);
            const seen = new Map();
            const basis = roots.map((r) => {
                const key = r.toString();
                const multiplicity = seen.get(key) ?? 0;
                seen.set(key, multiplicity + 1);
                const expTerm = r.isZero() ? num(R1) : pow(vr("e"), mul(num(r), vr(v)));
                return multiplicity === 0 ? expTerm : mul(pow(vr(v), num(multiplicity)), expTerm);
            });
            let particular = num(R0);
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
    // Reduction of order: x*y'' + k*y' = rhs (i.e. y'' + (k/x) y'),
    // the (x^k y')' form. Polynomial rhs.
    if (order === 2 && coeffs[0].isZero()) {
        const a2 = coeffs[2];
        const a1 = coeffs[1];
        const a2Terms = [...a2.terms.entries()];
        const a1Terms = [...a1.terms.entries()];
        if (a2Terms.length === 1 &&
            a1Terms.length <= 1 &&
            rhs.variables().every((name) => name === v)) {
            const [key, lead] = a2Terms[0];
            const exponent = parseKey(key).get(v) ?? 0;
            const a1Coeff = a1Terms.length === 0 ? R0 : a1Terms[0][1];
            const a1Exponent = a1Terms.length === 0 ? exponent - 1 : (parseKey(a1Terms[0][0]).get(v) ?? 0);
            if (exponent >= 1 && a1Exponent === exponent - 1 && !lead.isZero()) {
                const k = a1Coeff.div(lead);
                const shifted = (shift) => {
                    const out = new Poly();
                    for (const [key, c] of rhs.terms) {
                        const e = (parseKey(key).get(v) ?? 0) + shift;
                        addTerm(out, e === 0 ? "" : `${v}\u0002${e}`, c.div(lead));
                    }
                    return polyAst(out);
                };
                const standardRhs = shifted(-exponent);
                steps.push(`\\text{Standard form: } y'' + \\frac{${texOf(num(k))}}{${v}}y' = ${texOf(standardRhs)}`, `\\text{Integrating factor } ${v}^{${texOf(num(k))}}\\text{: } \\left(${v}^{${texOf(num(k))}}y'\\right)' = ${texOf(k.d === 1n ? shifted(Number(k.n) - exponent) : mul(pow(vr(v), num(k)), standardRhs))}`);
                // Particular solution by undetermined coefficients: the
                // operator sends x^e to a multiple of x^(e+exponent-2).
                // Ansatz exponents are chosen to cover the rhs terms;
                // exponents in the homogeneous solution are excluded.
                const outputs = [...rhs.terms.keys()]
                    .map((key) => parseKey(key).get(v) ?? 0)
                    .sort((a, b) => a - b);
                const exponents = outputs.map((e) => e + 2 - exponent);
                const operatorCoeff = (exp) => lead.mul(Rat.of(exp * (exp - 1))).add(a1Coeff.mul(Rat.of(exp)));
                if (exponents.some((exp) => operatorCoeff(exp).isZero()))
                    return null;
                const rows = outputs.map((e) => exponents.map((exp) => (exp + exponent - 2 === e ? operatorCoeff(exp) : R0)));
                const target = outputs.map((e) => rhs.terms.get(e === 0 ? "" : `${v}\u0002${e}`) ?? R0);
                const solved = outputs.length === 0 ? [] : ratSolve(rows, target);
                if (solved === null)
                    return null;
                let particular = num(R0);
                exponents.forEach((e, i) => {
                    if (!solved[i].isZero())
                        particular = add(particular, mul(num(solved[i]), pow(vr(v), num(e))));
                });
                const second = k.isOne() ? call("ln", call("abs", vr(v))) : pow(vr(v), num(R1.sub(k)));
                steps.push(`\\text{Integrate twice; homogeneous solutions } 1 \\text{ and } ${texOf(second)}`, `\\text{Particular solution: } y_p = ${texOf(particular)}`);
                return { classification, basis: [num(R1), second], particular, steps };
            }
        }
    }
    // Euler equation x^2 y'' + a x y' + b y = 0: try y = x^m.
    if (order === 2 && homogeneous) {
        const term = (p, e) => {
            const entries = [...p.terms.entries()];
            if (entries.length === 0)
                return R0;
            if (entries.length !== 1)
                return null;
            const [key, c] = entries[0];
            return (parseKey(key).get(v) ?? 0) === e && p.variables().every((name) => name === v)
                ? c
                : null;
        };
        const a2 = term(coeffs[2], 2);
        const a1 = term(coeffs[1], 1);
        const a0 = term(coeffs[0], 0);
        if (a2 !== null && a1 !== null && a0 !== null && !a2.isZero()) {
            // Indicial: a2 m(m-1) + a1 m + a0 = 0.
            const b = a1.sub(a2);
            const disc = b.mul(b).sub(Rat.of(4).mul(a2).mul(a0));
            steps.push(`\\text{Euler equation: try } y = ${v}^m\\text{, indicial equation } ${equationTex([a0, b, a2], "m")} = 0`);
            if (disc.sign() >= 0) {
                const root = sqrtRat(disc);
                const m1 = simplifyPoly(div(add(num(b.neg()), root), num(Rat.of(2).mul(a2))));
                const m2 = simplifyPoly(div(sub(num(b.neg()), root), num(Rat.of(2).mul(a2))));
                steps.push(`m = ${texOf(m1)},\\quad m = ${texOf(m2)}`);
                const basis = disc.isZero()
                    ? [pow(vr(v), m1), mul(call("ln", call("abs", vr(v))), pow(vr(v), m1))]
                    : [pow(vr(v), m1), pow(vr(v), m2)];
                return { classification, basis, particular: num(R0), steps };
            }
            const alpha = b.neg().div(Rat.of(2).mul(a2));
            const beta = div(sqrtRat(disc.neg()), num(Rat.of(2).mul(a2)));
            steps.push(`m = ${texOf(num(alpha))} \\pm ${texOf(beta)}i`);
            const envelope = pow(vr(v), num(alpha));
            const arg = mul(beta, call("ln", call("abs", vr(v))));
            return {
                classification,
                basis: [mul(envelope, call("cos", arg)), mul(envelope, call("sin", arg))],
                particular: num(R0),
                steps,
            };
        }
    }
    return null;
}
// Value or finite limit of an AST at v = at; "singular" when it
// blows up (C_2/x at x = 0 forces C_2 = 0 for a finite solution).
function limitRat(a, v, at) {
    const exact = constRat(substitute(a, v, num(at)));
    if (exact !== null)
        return exact;
    const center = at.toNumber();
    const atCenter = approxValue(a, new Map([[v, center]]));
    if (atCenter !== null && Number.isFinite(atCenter)) {
        for (let d = 1; d <= 10000; d++) {
            const n = Math.round(atCenter * d);
            if (Math.abs(n / d - atCenter) < 1e-9)
                return new Rat(BigInt(n), BigInt(d));
        }
    }
    const values = [];
    for (const eps of [1e-4, 1e-6, 1e-8]) {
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
    if (Math.abs(last) < 1e-6)
        return R0;
    // Recognize a rational with a small denominator.
    for (let d = 1; d <= 10000; d++) {
        const n = Math.round(last * d);
        if (Math.abs(n / d - last) < 1e-9)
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
        for (let i = 0; i < order; i++)
            out = simplifyAst(astDerivative(out, v));
        return out;
    };
    for (const ic of ics) {
        const row = Array.from({ length: n }, () => R0);
        let particularValue = limitRat(derivative(solution.particular, ic.order), v, ic.at);
        if (particularValue === "singular" || particularValue === null)
            return null;
        let singular = false;
        for (let i = 0; i < n; i++) {
            const value = limitRat(derivative(solution.basis[i], ic.order), v, ic.at);
            if (value === "singular") {
                // Finiteness at the singular point forces this constant to 0.
                const constraint = Array.from({ length: n }, () => R0);
                constraint[i] = R1;
                rows.push(constraint);
                rhs.push(R0);
                steps.push(`\\text{The term } C_${i + 1} ${texOf(solution.basis[i])}\\text{ is singular at } ${v} = ${texOf(num(ic.at))}\\text{, so finiteness gives } C_${i + 1} = 0`);
                singular = true;
            }
            else if (value === null)
                return null;
            else
                row[i] = value;
        }
        rows.push(row);
        rhs.push(ic.value.sub(particularValue));
        if (!singular)
            steps.push(`${ic.text.replaceAll("'", "'")}\\text{: } ${row
                .map((c, i) => c.isZero() ? null : c.isOne() ? `C_${i + 1}` : `${texOf(num(c))}C_${i + 1}`)
                .filter(Boolean)
                .join(" + ")} = ${texOf(num(ic.value.sub(particularValue)))}`);
    }
    // Solve the (possibly overdetermined) system by least squares
    // over the rationals: use the first independent rows.
    const solved = solveRows(rows, rhs, n);
    if (solved === null)
        return null;
    solved.forEach((value, i) => {
        constants[i] = value;
    });
    steps.push(constants
        .map((c, i) => (c === null ? null : `C_${i + 1} = ${texOf(num(c))}`))
        .filter(Boolean)
        .join(",\\quad "));
    return { constants, steps };
}
function solveRows(rows, rhs, n) {
    const a = rows.map((row, i) => [...row, rhs[i]]);
    const pivotColOfRow = [];
    let row = 0;
    for (let col = 0; col < n && row < a.length; col++) {
        let pivot = -1;
        for (let i = row; i < a.length; i++)
            if (!a[i][col].isZero()) {
                pivot = i;
                break;
            }
        if (pivot < 0)
            continue;
        [a[row], a[pivot]] = [a[pivot], a[row]];
        const pv = a[row][col];
        for (let j = col; j <= n; j++)
            a[row][j] = a[row][j].div(pv);
        for (let i = 0; i < a.length; i++) {
            if (i === row || a[i][col].isZero())
                continue;
            const f = a[i][col];
            for (let j = col; j <= n; j++)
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
    return input
        .replace(/\^(\d+)/g, "^{$1}")
        .replaceAll("(", "\\left(")
        .replaceAll(")", "\\right)")
        .replaceAll(",", ",\\ ");
}
/** ODE pods for an input like y'' = -y or with initial conditions. */
export function odePods(input) {
    if (!/y'''|y''|y'|dy\/d|d\^2y\/d/.test(input))
        return null;
    const v = /\bt\b/.test(input) && !/\bx\b/.test(input) ? "t" : "x";
    const parts = splitTopLevel(input);
    const ics = [];
    const equationParts = [];
    for (const part of parts) {
        const ic = part.match(/^y('{0,3})\(\s*([^)]+)\)\s*=\s*(.+)$/);
        if (ic) {
            const at = constRat(parse(ic[2]));
            const value = constRat(parse(ic[3]));
            if (at === null || value === null)
                return null;
            ics.push({ order: ic[1].length, at, value, text: part });
        }
        else
            equationParts.push(part);
    }
    if (equationParts.length !== 1)
        return null;
    const separable = solveSeparable(equationParts[0], v);
    let ode = null;
    if (separable === null) {
        try {
            ode = linearOde(equationParts[0], v);
        }
        catch {
            return null;
        }
    }
    const pods = [{ title: "Input", tex: inputTex(input.trim()), text: input.trim() }];
    if (ode === null && separable === null) {
        pods.push({
            title: "ODE classification",
            tex: "\\text{nonlinear or not identified ordinary differential equation}",
            text: "nonlinear or not identified ordinary differential equation",
        });
        return pods;
    }
    const solution = separable ?? solveLinear(ode);
    if (solution === null) {
        pods.push({
            title: "ODE classification",
            tex: `\\text{${ode.order === 2 ? "second" : ode.order === 1 ? "first" : "third"}-order linear}`,
            text: "linear ODE; no closed-form solution identified",
        });
        return pods;
    }
    const applied = applyInitialConditions(solution, ics, v);
    const constants = applied?.constants ?? solution.basis.map(() => null);
    const steps = [...new Set([...solution.steps, ...(applied?.steps ?? [])])];
    steps.push(`\\text{General solution: } y = ${solution.customTex ?? solutionTex(solution.basis, solution.particular, constants)}`);
    pods.push({
        title: "ODE classification",
        tex: `\\text{${solution.classification}}`,
        text: solution.classification,
    });
    pods.push({
        title: "Solution",
        tex: `y = ${solution.customTex ?? solutionTex(solution.basis, solution.particular, constants)}`,
        text: `y = ${solution.customText ?? solutionText(solution.basis, solution.particular, constants)}`,
        details: steps,
    });
    // Plot when every constant is determined.
    if (constants.every((c) => c !== null)) {
        let expr = solution.particular;
        solution.basis.forEach((b, i) => {
            expr = add(expr, mul(num(constants[i]), b));
        });
        const points = [];
        for (let i = 0; i <= 200; i++) {
            const x = -5 + i / 20;
            const y = approxValue(expr, new Map([[v, x]]));
            points.push(y !== null && Number.isFinite(y) && Math.abs(y) < 1e6 ? { x, y } : null);
        }
        if (points.some((p) => p !== null))
            pods.push({
                title: "Plots",
                tex: `y = ${solutionTex(solution.basis, solution.particular, constants)}`,
                text: `plot of y = ${solutionText(solution.basis, solution.particular, constants)}`,
                plot: points,
            });
    }
    return pods;
}
