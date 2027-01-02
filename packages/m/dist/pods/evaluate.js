// m.evaluate(): assemble the result pods (see pods.ts) for one input.
import { substitute } from "../language/ast.js";
import { CasError, resetBudget, tick } from "../core/budget.js";
import { complexValue, formatComplex, formatGaussian, gaussianDiv, gaussianValue, sqrtGaussianExact, sqrtRatParts, } from "../numeric/complex.js";
import { toPoly } from "../algebra/convert.js";
import { factorTex, findRationalRoot } from "../algebra/factor.js";
import { factorialDigits, factorialTail, isFactorialPartialOnly } from "../numeric/factorial.js";
import { eigen, evalMatrixExpression, matrixDeterminant, parseMatrix } from "../matrix/matrix.js";
import { decimalToRat, parse } from "../language/parser.js";
import { containsTrigFunction, samplePlot } from "../numeric/plot.js";
import { derivativePod, freeVariables, integralPod } from "./pods.js";
import { monoKey, parseKey, Poly } from "../algebra/poly.js";
import { polyDivide } from "../algebra/polyops.js";
import { factorInteger, nextPrime, previousPrime } from "../numeric/prime.js";
import { R0, R1, Rat } from "../algebra/rat.js";
import { numericRoots, solutionFromLines, symbolicSolve } from "../calculus/solve.js";
import { astDerivative, astIntegral, mainVariable, simplifyAst } from "../calculus/symbolic.js";
import { odePods } from "../calculus/ode.js";
import { parseSequence, sequencePods } from "./sequence.js";
import { astText, astTex } from "../language/tex.js";
import { casResultSchema } from "./schema.js";
import { approxValue, intValue } from "../numeric/values.js";
import { zetaExact } from "../numeric/zeta.js";
// Plot pod for an expression containing a trigonometric function,
// sampled numerically in its sole free variable: sin(x), cos(x),
// sin(x) + cos(2x), tan(x), x*sin(x). With another free variable
// besides the plot variable (sin(x) + y, sin(a*x)) there is no
// single-variable graph, so no pod.
function trigPlotPod(ast, exprTex, exprText) {
    if (!containsTrigFunction(ast))
        return null;
    const vars = [...freeVariables(ast)];
    if (vars.length !== 1)
        return null;
    const points = samplePlot(ast, vars[0]);
    if (points.filter((p) => p !== null).length <= 2)
        return null;
    return { title: "Plots", tex: `y = ${exprTex}`, text: `plot of y = ${exprText}`, plot: points };
}
function containsImaginaryUnit(a) {
    switch (a.t) {
        case "var":
            return a.name === "i";
        case "num":
            return false;
        case "neg":
        case "fact":
            return containsImaginaryUnit(a.a);
        case "call":
            return containsImaginaryUnit(a.a) || (a.args?.some(containsImaginaryUnit) ?? false);
        default:
            return containsImaginaryUnit(a.a) || containsImaginaryUnit(a.b);
    }
}
function containsZeta(a) {
    switch (a.t) {
        case "var":
        case "num":
            return false;
        case "neg":
        case "fact":
            return containsZeta(a.a);
        case "call":
            return a.name === "zeta" || containsZeta(a.a) || (a.args?.some(containsZeta) ?? false);
        default:
            return containsZeta(a.a) || containsZeta(a.b);
    }
}
// Exact forms for constant complex expressions that are not
// Gaussian rationals: exp(i*pi) = -1, sin(i) = i sinh(1),
// sqrt(i) = (1 + i)/sqrt(2), ln(-1) = i pi, abs(1 + i) = sqrt(2).
function exactComplexForm(ast) {
    if (ast.t === "fact" || (ast.t === "call" && ast.name === "gamma")) {
        // Half-integer gamma/factorial: gamma(1/2) = sqrt(pi),
        // (1/2)! = sqrt(pi)/2, as a sqrt(pi) atom with rational coeff.
        try {
            const poly = toPoly(ast);
            if (poly.terms.size === 1) {
                const [key, coeff] = [...poly.terms.entries()][0];
                const mono = parseKey(key);
                if (mono.size === 1 && mono.get("sqrt(pi)") === 1)
                    return {
                        tex: `${coeff.isOne() ? "" : coeff.tex()}\\sqrt{\\pi}`,
                        text: `${coeff.isOne() ? "" : `(${coeff})*`}sqrt(pi)`,
                    };
            }
        }
        catch {
            /* pole or too large: handled elsewhere */
        }
        if (ast.t === "call") {
            try {
                const c = toPoly(ast).constantValue();
                if (c !== null)
                    return { tex: c.tex(), text: c.toString() };
            }
            catch {
                /* pole: handled elsewhere */
            }
        }
        return null;
    }
    if (ast.t === "call" && ast.name === "zeta") {
        try {
            const c = toPoly(ast.a).constantValue();
            if (c !== null) {
                const exact = zetaExact(c);
                if (exact !== null && exact !== "pole")
                    return { tex: exact.tex, text: exact.text };
            }
        }
        catch {
            /* pole: handled elsewhere */
        }
        return null;
    }
    // e^z is exp(z): e^(i pi) = -1 exactly.
    if (ast.t === "pow" && ast.a.t === "var" && ast.a.name === "e")
        return exactComplexForm({ t: "call", name: "exp", a: ast.b });
    // i^i = e^(-pi/2), principal value.
    if (ast.t === "pow" &&
        ast.a.t === "var" &&
        ast.a.name === "i" &&
        ast.b.t === "var" &&
        ast.b.name === "i")
        return { tex: "e^{-\\pi/2}", text: "e^(-pi/2)" };
    if (ast.t !== "call")
        return null;
    let arg;
    try {
        arg = toPoly(ast.a);
    }
    catch {
        return null;
    }
    const g = gaussianValue(arg);
    if (ast.name === "sqrt" && g !== null && (!g.im.isZero() || g.re.sign() < 0))
        return sqrtGaussianExact(g);
    if (ast.name === "abs" && g !== null && !g.im.isZero()) {
        const r2 = g.re.mul(g.re).add(g.im.mul(g.im));
        if (r2.isZero())
            return { tex: "0", text: "0" };
        const { coeff, radicand } = sqrtRatParts(r2);
        if (radicand === 1n)
            return { tex: coeff.tex(), text: coeff.toString() };
        return {
            tex: `${coeff.isOne() ? "" : coeff.tex()}\\sqrt{${radicand}}`,
            text: `${coeff.isOne() ? "" : `${coeff}*`}sqrt(${radicand})`,
        };
    }
    if (["sin", "cos", "tan"].includes(ast.name) && g !== null && g.re.isZero() && !g.im.isZero()) {
        const y = g.im;
        const yTex = y.d === 1n ? `${y}` : `\\left(${y.tex()}\\right)`;
        if (ast.name === "sin")
            return { tex: `i\\sinh${yTex}`, text: `i*sinh(${y})` };
        if (ast.name === "cos")
            return { tex: `\\cosh${yTex}`, text: `cosh(${y})` };
        return { tex: `i\\tanh${yTex}`, text: `i*tanh(${y})` };
    }
    if (ast.name === "exp") {
        // exp(r*i*pi) for rational r: exact on the axes.
        for (const [k, c] of arg.terms) {
            const m = parseKey(k);
            if (arg.terms.size === 1 && m.get("i") === 1 && m.get("pi") === 1 && m.size === 2) {
                const r = (((Number(c.n) / Number(c.d)) % 2) + 2) % 2;
                if (r === 0)
                    return { tex: "1", text: "1" };
                if (r === 0.5)
                    return { tex: "i", text: "i" };
                if (r === 1)
                    return { tex: "-1", text: "-1" };
                if (r === 1.5)
                    return { tex: "-i", text: "-i" };
            }
        }
    }
    if (ast.name === "ln" && g !== null) {
        if (g.im.isZero() && g.re.sign() < 0) {
            const mag = g.re.neg();
            const real = mag.isOne() ? "" : `\\ln\\left(${mag.tex()}\\right) + `;
            const realText = mag.isOne() ? "" : `ln(${mag}) + `;
            return { tex: `${real}i\\pi`, text: `${realText}i*pi` };
        }
        if (g.re.isZero() && g.im.isOne())
            return { tex: "\\frac{i\\pi}{2}", text: "(i*pi)/2" };
    }
    return null;
}
// Factorial/gamma conversion form, shown whenever the top-level input
// is one of the two: z! = Gamma(z + 1) and gamma(z) = (z - 1)!.
// Symbolic arguments convert too (x! -> Gamma(x + 1),
// gamma(z) -> (z - 1)!), and so do the poles ((-1)! -> Gamma(0),
// gamma(0) -> (-1)!), where both sides are undefined.
function conversionPod(ast, input) {
    const isFact = ast.t === "fact";
    if (!isFact && !(ast.t === "call" && ast.name === "gamma"))
        return null;
    // A factorial of a natural number needs no Gamma form: 5! is
    // already in its native notation. The reverse conversion is
    // shown: gamma(6) gets its Factorial form 5!. Non-natural
    // factorials keep the Gamma form ((1/2)! -> Gamma(3/2),
    // x! -> Gamma(x + 1), and the poles (-1)! -> Gamma(0)).
    if (isFact) {
        try {
            const value = intValue(ast.a);
            if (value !== null && value >= 0n)
                return null;
        }
        catch {
            /* huge natural argument: still a natural factorial */
            return null;
        }
    }
    let tex, text;
    try {
        const shifted = isFact
            ? toPoly(ast.a).add(Poly.constant(R1))
            : toPoly(ast.a).sub(Poly.constant(R1));
        tex = shifted.tex();
        text = shifted.toString();
        // A huge constant (10^100 + 1 written out) is clearer in the
        // input's own notation than as a 101-digit integer.
        if (text.length > 30) {
            tex = `${astTex(ast.a)} ${isFact ? "+" : "-"} 1`;
            const argText = isFact
                ? input.trim().replace(/!$/, "")
                : input.trim().replace(/^gamma\((.*)\)$/i, "$1");
            text = `${argText} ${isFact ? "+" : "-"} 1`;
        }
    }
    catch {
        tex = `${astTex(ast.a)} ${isFact ? "+" : "-"} 1`;
        text = tex;
    }
    if (isFact)
        return { title: "Gamma form", tex: `\\Gamma\\left(${tex}\\right)`, text: `Gamma(${text})` };
    const simple = /^[A-Za-z0-9]+$/.test(text);
    return {
        title: "Factorial form",
        tex: simple ? `${tex}!` : `\\left(${tex}\\right)!`,
        text: simple ? `${text}!` : `(${text})!`,
    };
}
// Already in expanded form: a sum of distinct monomial terms,
// e.g. x^2 - 1 or sin(x) + x^2. (x+1)^2 and x + x are not.
function isExpandedAst(a) {
    const terms = [];
    const flatten = (x) => {
        if (x.t === "add" || x.t === "sub") {
            flatten(x.a);
            flatten(x.b);
        }
        else
            terms.push(x);
    };
    flatten(a);
    const isAtom = (x) => x.t === "num" ||
        x.t === "var" ||
        x.t === "call" ||
        x.t === "fact" ||
        (x.t === "pow" && isAtom(x.a) && x.b.t === "num") ||
        (x.t === "neg" && isAtom(x.a));
    const isMonomial = (x) => isAtom(x) ||
        (x.t === "mul" && isMonomial(x.a) && isMonomial(x.b)) ||
        (x.t === "div" && isMonomial(x.a) && x.b.t === "num") ||
        (x.t === "neg" && isMonomial(x.a));
    if (!terms.every(isMonomial))
        return false;
    try {
        const keys = terms.map((term) => {
            const poly = toPoly(term);
            return poly.terms.size === 1 ? [...poly.terms.keys()][0] : null;
        });
        return keys.every((key) => key !== null) && new Set(keys).size === keys.length;
    }
    catch {
        return false;
    }
}
// Rational recognition for exact special values at a point:
// continued fractions, denominator bounded, tight tolerance.
function ratFromNumber(x) {
    if (Math.abs(x) < 1e-15)
        return R0;
    let [p0, p1, q0, q1] = [0n, 1n, 1n, 0n];
    let y = x;
    for (let i = 0; i < 30; i++) {
        const a = Math.floor(y);
        [p0, p1] = [p1, BigInt(a) * p1 + p0];
        [q0, q1] = [q1, BigInt(a) * q1 + q0];
        if (q1 > 1000000n)
            return null;
        if (Math.abs(x - Number(p1) / Number(q1)) < 1e-12)
            return new Rat(p1, q1);
        const frac = y - a;
        if (frac < 1e-15)
            break;
        y = 1 / frac;
    }
    return null;
}
export function evaluate(input) {
    const result = evaluateInner(input);
    // No Result restating the Input: sqrt(2) goes straight to its
    // Decimal approximation.
    const inputPod = result.pods.find((pod) => pod.title === "Input");
    if (inputPod) {
        result.pods = result.pods.filter((pod) => !(pod.title === "Result" &&
            pod.tex === inputPod.tex &&
            pod.text.replaceAll(" ", "") === input.trim().replaceAll(" ", "")));
    }
    // The returned JSON is validated against the zod schema, so the
    // contract with consumers (the SPA) cannot silently drift.
    // No Decimal approximation restating an exact Result:
    // e^(i pi) is -1, with no decimal pod.
    const resultPod = result.pods.find((pod) => pod.title === "Result");
    if (resultPod && /^-?\d+(\.\d+)?$/.test(resultPod.text.trim())) {
        result.pods = result.pods.filter((pod) => !(pod.title === "Decimal approximation" && pod.text.trim() === resultPod.text.trim()));
    }
    return casResultSchema.parse(result);
}
function evaluateInner(input) {
    resetBudget();
    try {
        const solveM = /^solve\((.+)\)$/i.exec(input.trim());
        if (solveM) {
            const parts = [];
            let depth = 0, cur = "";
            for (const ch of solveM[1]) {
                if (ch === "(")
                    depth++;
                if (ch === ")")
                    depth--;
                if (ch === "," && depth === 0) {
                    parts.push(cur);
                    cur = "";
                }
                else
                    cur += ch;
            }
            parts.push(cur);
            const eqs = parts.map((part) => {
                const i = part.indexOf("=");
                if (i < 0)
                    throw new CasError("solve expects equations");
                return toPoly(parse(part.slice(0, i))).sub(toPoly(parse(part.slice(i + 1))));
            });
            const vars = [...new Set(eqs.flatMap((e) => e.variables()))]
                .filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i")
                .sort();
            if (vars.length !== eqs.length || vars.length > 4)
                throw new CasError("solve needs as many equations as variables (max 4)");
            const g0 = () => ({ re: R0, im: R0 });
            const coeffOf = (e, v) => {
                const out = g0();
                for (const [k, coeff] of e.terms) {
                    const m = parseKey(k);
                    const rest = new Map(m);
                    rest.delete("i");
                    const isCoeff = v === null ? rest.size === 0 : rest.size === 1 && rest.get(v) === 1;
                    if (!isCoeff)
                        continue;
                    if (m.get("i") === 1)
                        out.im = coeff;
                    else
                        out.re = coeff;
                }
                return out;
            };
            const rows = eqs.map((e) => {
                if (e.degree() > 1)
                    throw new CasError("solve handles linear systems");
                const constant = coeffOf(e, null);
                return [
                    ...vars.map((v) => coeffOf(e, v)),
                    { re: constant.re.neg(), im: constant.im.neg() },
                ];
            });
            const n = vars.length;
            const gMul = (x, y) => ({
                re: x.re.mul(y.re).sub(x.im.mul(y.im)),
                im: x.re.mul(y.im).add(x.im.mul(y.re)),
            });
            const gSub = (x, y) => ({ re: x.re.sub(y.re), im: x.im.sub(y.im) });
            const gZero = (x) => x.re.isZero() && x.im.isZero();
            for (let col = 0, row = 0; col < n && row < n; col++, row++) {
                let piv = row;
                while (piv < n && gZero(rows[piv][col]))
                    piv++;
                if (piv === n)
                    throw new CasError("system is singular");
                [rows[row], rows[piv]] = [rows[piv], rows[row]];
                const pv = rows[row][col];
                rows[row] = rows[row].map((x) => gaussianDiv(x, pv));
                for (let r = 0; r < n; r++) {
                    if (r === row || gZero(rows[r][col]))
                        continue;
                    const f = rows[r][col];
                    rows[r] = rows[r].map((x, j) => gSub(x, gMul(f, rows[row][j])));
                }
            }
            const sol = solutionFromLines(vars.map((v, i) => `${v} = ${formatGaussian(rows[i][n]).tex}`), vars.map((v, i) => `${v} = ${formatGaussian(rows[i][n]).text}`));
            return {
                ok: true,
                pods: [
                    {
                        title: "Input",
                        tex: eqs.map((e) => `${e.tex()} = 0`).join(",\\quad "),
                        text: input.trim(),
                    },
                    { title: "Solutions", tex: sol.tex, text: sol.text },
                ],
            };
        }
        // Matrix arithmetic: [[1,2],[3,4]] + [[5,6],[7,8]],
        // 2[[1,2],[3,4]], [[1,2],[3,4]]^2, [[1,2],[3,4]]^-1.
        const trimmedInput = input.trim();
        const singleMatrix = (() => {
            if (!trimmedInput.startsWith("[["))
                return false;
            let depth = 0;
            for (let i = 0; i < trimmedInput.length; i++) {
                if (trimmedInput[i] === "[")
                    depth++;
                else if (trimmedInput[i] === "]" && --depth === 0)
                    return i === trimmedInput.length - 1;
            }
            return false;
        })();
        if (trimmedInput.includes("[[") && !singleMatrix) {
            const value = evalMatrixExpression(trimmedInput);
            if (value !== null) {
                const pods = [
                    { title: "Input", tex: `\\text{${trimmedInput}}`, text: trimmedInput },
                    { title: "Result", tex: value.tex, text: value.text },
                ];
                if (value.rows.length === (value.rows[0]?.length ?? 0)) {
                    const d = matrixDeterminant(value.rows);
                    pods.push({ title: "Determinant", tex: d.tex(), text: d.toString() });
                    const trace = value.rows.reduce((acc, row, i) => acc.add(row[i]), Poly.zero());
                    pods.push({ title: "Trace", tex: trace.tex(), text: trace.toString() });
                }
                return { ok: true, pods };
            }
        }
        if (input.trim().startsWith("[[")) {
            const rows = parseMatrix(input);
            const n = rows.length;
            const texMat = (m) => `\\begin{pmatrix}${m.map((r) => r.map((e) => e.tex()).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
            const pods = [{ title: "Input", tex: texMat(rows), text: input.trim() }];
            const d = matrixDeterminant(rows);
            pods.push({ title: "Determinant", tex: d.tex(), text: d.toString() });
            if (n === 2) {
                const [[a, b], [c, e]] = rows;
                const dc = d.constantValue();
                if (dc !== null && !dc.isZero()) {
                    const inv = [
                        [e, b.neg()],
                        [c.neg(), a],
                    ].map((r) => r.map((x) => x.scale(R1.div(dc))));
                    pods.push({ title: "Inverse", tex: texMat(inv), text: "inverse matrix" });
                }
            }
            const trace = rows.reduce((acc, row, i) => acc.add(row[i]), Poly.zero());
            pods.push({ title: "Trace", tex: trace.tex(), text: trace.toString() });
            const eig = eigen(rows);
            pods.push({
                title: "Characteristic polynomial",
                tex: eig.characteristicPolynomial.tex,
                text: eig.characteristicPolynomial.text,
            });
            if (eig.eigenvalues.length) {
                pods.push({
                    title: "Eigenvalues",
                    tex: eig.eigenvalues
                        .map((e, i) => `\\lambda_{${i + 1}} = ${e.tex}${e.multiplicity > 1 ? ` \\text{ (multiplicity ${e.multiplicity})}` : ""}`)
                        .join(",\\quad "),
                    text: eig.eigenvalues
                        .map((e, i) => `lambda${i + 1} = ${e.text}${e.multiplicity > 1 ? ` (multiplicity ${e.multiplicity})` : ""}`)
                        .join(", "),
                });
                pods.push({
                    title: "Eigenvectors",
                    tex: eig.pairs
                        .map((pair) => `\\lambda = ${pair.eigenvalue.tex}:\\quad ${pair.eigenvector?.tex ?? "\\text{not written out}"}`)
                        .join(" \\\\ "),
                    text: eig.pairs
                        .map((pair) => `eigenvalue ${pair.eigenvalue.text}: ${pair.eigenvector?.text ?? "not written out"}` +
                        (pair.note ? ` (${pair.note})` : ""))
                        .join("; ") + (eig.note ? `; ${eig.note}` : ""),
                });
            }
            else if (eig.note) {
                pods.push({ title: "Eigenvalues", tex: `\\text{${eig.note}}`, text: eig.note });
            }
            return { ok: true, pods };
        }
        // A trailing "=" is well-formed wherever it makes sense:
        // 1+1= means 1+1. It is stripped only when no top-level "="
        // precedes it; an equation already containing "=" keeps the
        // trailing one as an error (x^2=1= is an unfinished chain).
        let body = input.trim();
        if (body.endsWith("=") && !/[=<>!]$/.test(body.slice(0, -1))) {
            const stripped = body.slice(0, -1).trimEnd();
            let depth = 0, topLevelEquals = false;
            for (const ch of stripped) {
                if (ch === "(" || ch === "[")
                    depth++;
                else if (ch === ")" || ch === "]")
                    depth--;
                else if (ch === "=" && depth === 0)
                    topLevelEquals = true;
            }
            if (!topLevelEquals && stripped)
                body = stripped;
        }
        const ode = odePods(body);
        if (ode !== null)
            return { ok: true, pods: ode };
        const sequence = parseSequence(body);
        if (sequence !== null)
            return { ok: true, pods: sequencePods(body, sequence) };
        const eq = body.indexOf("=");
        if (eq > 0) {
            const lhs = parse(body.slice(0, eq)), rhs = parse(body.slice(eq + 1));
            const diff = toPoly(lhs).sub(toPoly(rhs));
            const pods = [{ title: "Input", tex: `${astTex(lhs)} = ${astTex(rhs)}`, text: body }];
            const constant = diff.constantValue();
            if (constant !== null) {
                // A constant equation is simply true or false; Expanded
                // form is for algebraic expressions only.
                const truth = constant.isZero() ? "true" : "false";
                pods.push({ title: "Result", tex: `\\text{${truth}}`, text: truth });
                return { ok: true, pods };
            }
            // No Expanded form when it would restate the input:
            // x^2 - 1 = 0 is already expanded.
            const rhsZero = toPoly(rhs).isZero();
            const lhsZero = toPoly(lhs).isZero();
            if (!((rhsZero && isExpandedAst(lhs)) || (lhsZero && isExpandedAst(rhs))))
                pods.push({
                    title: "Expanded form",
                    tex: `${diff.tex()} = 0`,
                    text: `${diff.toString()} = 0`,
                });
            const f = factorTex(diff);
            if (f)
                pods.push({ title: "Factored form", tex: `${f} = 0`, text: f });
            const roots = symbolicSolve(diff);
            if (roots)
                pods.push({ title: "Solutions", tex: roots.tex, text: roots.text });
            // y = f(x) (or x = f(y)) gets its graph: y = x, y = x^2.
            const plotSide = (dep, expr, indep) => {
                if (dep.t !== "var")
                    return null;
                const vars = [...freeVariables(expr)];
                if (vars.some((v) => v !== indep))
                    return null;
                const sampled = samplePlot(expr, indep);
                const points = dep.name === "y"
                    ? sampled
                    : sampled.map((pt) => (pt === null ? null : { x: pt.y, y: pt.x }));
                if (points.filter((pt) => pt !== null).length <= 2)
                    return null;
                return {
                    title: "Plots",
                    tex: `${astTex(lhs)} = ${astTex(rhs)}`,
                    text: `plot of ${body}`,
                    plot: points,
                };
            };
            const eqPlot = (lhs.t === "var" && lhs.name === "y" ? plotSide(lhs, rhs, "x") : null) ??
                (rhs.t === "var" && rhs.name === "y" ? plotSide(rhs, lhs, "x") : null) ??
                (lhs.t === "var" && lhs.name === "x" ? plotSide(lhs, rhs, "y") : null) ??
                (rhs.t === "var" && rhs.name === "x" ? plotSide(rhs, lhs, "y") : null);
            if (eqPlot)
                pods.push(eqPlot);
            // Input first, then Solutions, then the plot, then the forms.
            const rank = (title) => title === "Input"
                ? 0
                : title === "Solutions"
                    ? 1
                    : title === "Plots"
                        ? 2
                        : title === "Expanded form"
                            ? 3
                            : 4;
            pods.sort((x, y) => rank(x.title) - rank(y.title));
            return { ok: true, pods };
        }
        const ast = parse(body);
        if (ast.t === "call" && ["factor", "expand", "differentiate", "integrate"].includes(ast.name)) {
            const calcVar = mainVariable(freeVariables(ast.a)) ?? "x";
            const innerText = body.slice(body.indexOf("(") + 1, -1);
            const inputPod = {
                title: "Input",
                tex: `\\mathrm{${ast.name}}\\left(${astTex(ast.a)}\\right)`,
                text: input.trim(),
            };
            let poly = null;
            try {
                poly = toPoly(ast.a);
            }
            catch {
                /* non-polynomial argument, e.g. integrate(1/x) */
            }
            const pods = [inputPod];
            if (ast.name === "integrate") {
                const integral = astIntegral(ast.a, calcVar);
                if (integral === null)
                    pods.push({
                        title: "Indefinite integral",
                        tex: "\\text{not identified}",
                        text: "not identified",
                    });
                else {
                    // Polynomial antiderivatives keep the polynomial rendering.
                    let resultTex = astTex(integral), resultText = astText(integral);
                    try {
                        const ip = toPoly(integral);
                        if (ip.variables().every((v) => /^[a-zA-Z]$/.test(v))) {
                            resultTex = ip.tex();
                            resultText = ip.toString();
                        }
                    }
                    catch {
                        /* elementary form, not a polynomial */
                    }
                    pods.push(integralPod(calcVar, astTex(ast.a), innerText, resultTex, resultText));
                }
            }
            else if (ast.name === "differentiate") {
                const derivative = simplifyAst(astDerivative(ast.a, calcVar));
                let resultTex = astTex(derivative), resultText = astText(derivative);
                try {
                    const dp = toPoly(derivative);
                    if (dp.variables().every((v) => /^[a-zA-Z]$/.test(v))) {
                        resultTex = dp.tex();
                        resultText = dp.toString();
                    }
                }
                catch {
                    /* elementary form, not a polynomial */
                }
                pods.push(derivativePod(calcVar, astTex(ast.a), innerText, resultTex, resultText));
            }
            else {
                if (poly === null)
                    throw new CasError(`${ast.name} expects a polynomial`);
                const resultTex = ast.name === "factor" ? (factorTex(poly) ?? poly.tex()) : poly.tex();
                pods.push({
                    title: "Result",
                    tex: resultTex,
                    text: ast.name === "factor" ? resultTex : poly.toString(),
                });
            }
            const vars = poly?.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i" && v !== "e") ?? [];
            if (poly !== null &&
                vars.length === 1 &&
                poly.variables().length === 1 &&
                poly.degree() >= 1) {
                const points = [];
                for (let i = 0; i <= 100; i++) {
                    const x = -5 + i / 10;
                    let y = 0;
                    for (const [k, c] of poly.terms)
                        y += c.toNumber() * x ** (parseKey(k).get(vars[0]) ?? 0);
                    if (Number.isFinite(y) && Math.abs(y) < 1e6)
                        points.push({ x, y });
                }
                pods.push({
                    title: "Plots",
                    tex: `y = ${poly.tex()}`,
                    text: `plot of y = ${poly.toString()}`,
                    plot: points,
                });
            }
            else {
                const plot = trigPlotPod(ast.a, astTex(ast.a), innerText);
                if (plot)
                    pods.push(plot);
            }
            return { ok: true, pods };
        }
        const pods = [{ title: "Input", tex: astTex(ast), text: input.trim() }];
        // Huge factorial: (10^100)! and friends. The Result is the
        // number itself in abbreviated digit form: the first 27
        // digits, the last non-zero digits, then trailing zeroes,
        // with the digit count and trailing-zero count in scientific
        // notation as small supplementary text (the pod note).
        if (ast.t === "fact") {
            // Unexpandable (10^E)!: log-domain partial information.
            if (ast.a.t === "pow") {
                let base = null;
                let exp = null;
                try {
                    base = intValue(ast.a.a);
                    exp = intValue(ast.a.b);
                }
                catch {
                    base = null;
                    exp = null;
                }
                if (base !== null &&
                    base >= 2n &&
                    exp !== null &&
                    exp > 0n &&
                    isFactorialPartialOnly() &&
                    Number(exp) * Math.log10(Number(base.toString().slice(0, 15))) > 300000) {
                    if (base !== 10n) {
                        // General unexpandable (base^exp)!: log-domain partial.
                        const log10n = Number(exp) *
                            (base.toString().length -
                                1 +
                                Math.log10(Number(base.toString().slice(0, 15)) /
                                    10 ** Math.min(14, base.toString().length - 1)));
                        const logDigits = log10n + Math.log10(log10n - Math.LOG10E);
                        const dExp = Math.floor(logDigits);
                        const dMant = 10 ** (logDigits - dExp);
                        const logZeros = log10n - Math.log10(4);
                        const zExp = Math.floor(logZeros);
                        const zMant = 10 ** (logZeros - zExp);
                        return {
                            ok: true,
                            pods: [
                                { title: "Input", tex: astTex(ast), text: input.trim() },
                                {
                                    title: "Number of digits",
                                    tex: `\\approx ${dMant.toFixed(5)}\\times 10^{${dExp}}`,
                                    text: `approx ${dMant.toFixed(5)}\u00d710^${dExp}`,
                                },
                                {
                                    title: "Trailing zeroes",
                                    tex: `\\approx ${zMant.toFixed(5)}\\times 10^{${zExp}}`,
                                    text: `approx ${zMant.toFixed(5)}\u00d710^${zExp}`,
                                },
                            ],
                        };
                    }
                    const eStr = exp.toString();
                    let mantValue = Number(eStr.slice(0, 15)) / 10 ** Math.min(14, eStr.length - 1) -
                        0.4342944819032518 / 10 ** (eStr.length - 1);
                    let digitsExp = exp + BigInt(eStr.length - 1);
                    if (mantValue < 1) {
                        mantValue *= 10;
                        digitsExp -= 1n;
                    }
                    const mant = mantValue.toFixed(12);
                    return {
                        ok: true,
                        pods: [
                            { title: "Input", tex: astTex(ast), text: input.trim() },
                            {
                                title: "Number of digits",
                                tex: `\\approx ${mant}\\times 10^{${digitsExp}}`,
                                text: `approx ${mant}\u00d710^${digitsExp}`,
                            },
                            {
                                title: "Trailing zeroes",
                                tex: `\\approx 2.5\\times 10^{${exp - 1n}}`,
                                text: `approx 2.5\u00d710^${exp - 1n}`,
                            },
                        ],
                    };
                }
            }
            const n = intValue(ast.a);
            if (n !== null && n > 5000n) {
                // Partial information: show whatever can be computed.
                // The Result form needs all four pieces; if any piece
                // is unavailable, split into independent sections, and
                // error only when nothing at all can be shown.
                let tail = null;
                try {
                    tail = factorialTail(n);
                }
                catch {
                    tail = null;
                }
                let fd = null;
                try {
                    fd = factorialDigits(n);
                }
                catch {
                    fd = null;
                }
                if (tail === null || fd === null) {
                    const pods = [{ title: "Input", tex: astTex(ast), text: input.trim() }];
                    if (fd !== null)
                        pods.push({
                            title: "First digits",
                            tex: `${fd.firstDigits.slice(0, 27)}\\ldots`,
                            text: `${fd.firstDigits.slice(0, 27)}...`,
                        });
                    if (tail !== null) {
                        pods.push({
                            title: "Last non-zero digits",
                            tex: `\\ldots${tail.last6}`,
                            text: `...${tail.last6}`,
                        });
                        const z = tail.zeros.toString();
                        pods.push({
                            title: "Trailing zeroes",
                            tex: z.length <= 6 ? z : `${z[0]}.${z.slice(1, 6)}\\times 10^{${z.length - 1}}`,
                            text: z.length <= 6 ? z : `${z[0]}.${z.slice(1, 6)}\u00d710^${z.length - 1}`,
                        });
                    }
                    if (fd !== null)
                        pods.push({
                            title: "Number of digits",
                            tex: `${fd.numberLength}`,
                            text: `${fd.numberLength}`,
                        });
                    if (fd === null) {
                        // Approximate digit count from Stirling in log space;
                        // exact leading digits need more constant precision
                        // than is embedded, but the count's magnitude is easy.
                        const digits = n.toString();
                        const log10n = digits.length - 1 + Math.log10(Number(digits.slice(0, 15)) / 1e14);
                        const logLog = log10n + Math.log10(Math.max(log10n - Math.LOG10E, 1e-9));
                        const exp = Math.floor(logLog);
                        const mant = 10 ** (logLog - exp);
                        pods.push({
                            title: "Number of digits",
                            tex: `\\approx ${mant.toFixed(5)}\\times 10^{${exp}}`,
                            text: `approx ${mant.toFixed(5)}\u00d710^${exp}`,
                        });
                    }
                    if (pods.length === 1)
                        throw new CasError("factorial argument too large");
                    const rank = (title) => title === "Input"
                        ? 0
                        : title === "Number of digits"
                            ? 1
                            : title === "Trailing zeroes"
                                ? 2
                                : title === "Last non-zero digits"
                                    ? 3
                                    : 4;
                    pods.sort((a, b) => rank(a.title) - rank(b.title));
                    return { ok: true, pods };
                }
                const lastDigits = tail.last6;
                const first = fd.firstDigits.slice(0, 27);
                const scientific = (value) => {
                    const digits = value.toString();
                    if (digits.length <= 6)
                        return digits;
                    return `${digits[0]}.${digits.slice(1, 6)}\u00d710^${digits.length - 1}`;
                };
                const scientificTex = (value) => {
                    const digits = value.toString();
                    if (digits.length <= 6)
                        return digits;
                    return `${digits[0]}.${digits.slice(1, 6)}\\times 10^{${digits.length - 1}}`;
                };
                return {
                    ok: true,
                    pods: [
                        { title: "Input", tex: astTex(ast), text: input.trim() },
                        {
                            title: "Result",
                            tex: `${first}\\ldots${lastDigits}00\\ldots0`,
                            text: `${first}...${lastDigits}00...0`,
                            note: `(${scientific(fd.numberLength)} decimal digits)\n(${scientific(tail.zeros)} trailing zeroes)`,
                            noteTex: [
                                `(${`\\(${scientificTex(fd.numberLength)}\\)`} decimal digits)`,
                                `(${`\\(${scientificTex(tail.zeros)}\\)`} trailing zeroes)`,
                            ],
                        },
                        {
                            title: "Power of 10 representation",
                            tex: `10^{10^{${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)}}}`,
                            text: `10^(10^${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)})`,
                        },
                    ],
                };
            }
        }
        if (ast.t === "call" && ast.name === "limit" && ast.args?.length === 3) {
            const [body, varAst, atAst] = ast.args;
            if (varAst.t === "var") {
                const at = approxValue(atAst);
                if (at !== null) {
                    const vals = [];
                    for (const h of [1e-4, 1e-6, 1e-8]) {
                        for (const sgn of [1, -1]) {
                            const v = approxValue(substitute(body, varAst.name, { t: "num", v: decimalToRat(String(at + sgn * h)) }));
                            if (v !== null)
                                vals.push(v);
                        }
                    }
                    if (vals.length) {
                        const est = vals[vals.length - 1];
                        pods.push({ title: "Limit (approx.)", tex: `${est.toPrecision(10)}`, text: `${est}` });
                    }
                }
            }
            return { ok: true, pods };
        }
        if (ast.t === "div") {
            try {
                const num = toPoly(ast.a), den = toPoly(ast.b);
                const vars = [...new Set([...num.variables(), ...den.variables()])];
                if (vars.length === 1 && num.degree() < den.degree()) {
                    const v = vars[0];
                    // roots of denominator via rational root search on a copy
                    const roots = [];
                    let rest = den;
                    for (;;) {
                        const r = findRationalRoot((() => {
                            const arr = Array.from({ length: rest.degree() + 1 }, () => R0);
                            for (const [k, c] of rest.terms)
                                arr[parseKey(k).get(v) ?? 0] = c;
                            return arr;
                        })());
                        if (r === null)
                            break;
                        roots.push(r);
                        const lin = new Poly();
                        lin.terms.set(monoKey(new Map([[v, 1]])), R1);
                        if (!r.isZero())
                            lin.terms.set("", r.neg());
                        const q = polyDivide(rest, lin);
                        if (!q)
                            break;
                        rest = q;
                        if (rest.degree() === 0)
                            break;
                    }
                    if (rest.degree() === 0 &&
                        roots.length === den.degree() &&
                        new Set(roots.map((r) => r.toString())).size === roots.length) {
                        const evalPoly = (p, x) => {
                            let acc = R0;
                            for (const [k, c] of p.terms)
                                acc = acc.add(c.mul(x.pow(parseKey(k).get(v) ?? 0)));
                            return acc;
                        };
                        const parts = roots.map((r) => {
                            // residue: num(r) / den'(r)
                            const coeff = evalPoly(num, r).div(evalPoly(den.derivative(v), r));
                            const denom = r.isZero()
                                ? v
                                : r.sign() > 0
                                    ? `${v} - ${r.tex()}`
                                    : `${v} + ${r.neg().tex()}`;
                            return `\\frac{${coeff.tex()}}{${denom}}`;
                        });
                        const decomposed = parts.join(" + ").replaceAll("+ -", "- ");
                        // A decomposition identical to the input (1/x) is no pod.
                        if (decomposed !== astTex(ast))
                            pods.push({
                                title: "Partial fraction decomposition",
                                tex: decomposed,
                                text: parts.join(" + "),
                            });
                    }
                }
            }
            catch {
                /* not a rational function we can decompose */
            }
        }
        if (ast.t === "pow" &&
            ast.a.t === "var" &&
            ast.b.t === "var" &&
            ast.a.name === ast.b.name &&
            !["i", "e", "pi", "tau", "phi"].includes(ast.a.name)) {
            const v = ast.a.name;
            const points = [];
            for (let i = 1; i <= 200; i++) {
                const x = i / 50;
                points.push({ x, y: x ** x });
            }
            return {
                ok: true,
                pods: [
                    { title: "Input", tex: astTex(ast), text: input.trim() },
                    {
                        title: "Plots",
                        tex: `y = ${astTex(ast)}`,
                        text: `plot of y = ${v}^${v}`,
                        plot: points,
                    },
                    { title: "Roots", tex: `\\text{no real roots}`, text: "no real roots" },
                    {
                        title: "Properties as a real function",
                        tex: `\\text{Domain: } ${v} > 0,\\quad \\text{Range: } y \\ge e^{-1/e} \\approx 0.6922,\\quad \\text{minimum at } ${v} = 1/e`,
                        text: `Domain: ${v} > 0; Range: y >= e^(-1/e) approx 0.6922; minimum at ${v} = 1/e`,
                    },
                    {
                        title: "Series expansion at x = 0",
                        tex: `1 + ${v}\\log(${v}) + \\frac{1}{2}${v}^{2}\\log^{2}(${v}) + \\cdots`,
                        text: `1 + ${v} log(${v}) + ...`,
                    },
                    derivativePod(v, astTex(ast), `${v}^${v}`, `${astTex(ast)}\\left(\\log(${v}) + 1\\right)`, `${v}^${v}(log(${v})+1)`),
                    {
                        title: "Global minimum",
                        tex: `e^{-1/e} \\text{ at } ${v} = 1/e`,
                        text: "e^(-1/e) at x = 1/e",
                    },
                    {
                        title: "Limit",
                        tex: `\\lim_{${v} \\to 0^{+}} ${astTex(ast)} = 1`,
                        text: "limit as x -> 0+ is 1",
                    },
                ],
            };
        }
        if (ast.t === "var" && ast.name === "pi") {
            return {
                ok: true,
                pods: [
                    { title: "Input", tex: "\\pi", text: "pi" },
                    {
                        title: "Decimal approximation",
                        tex: "3.14159265358979323846\\ldots",
                        text: "3.14159265358979323846...",
                    },
                    { title: "Symbol", tex: "\\pi", text: "pi" },
                    {
                        title: "Definition",
                        tex: "\\text{ratio of a circle's circumference to its diameter}",
                        text: "ratio of circumference to diameter",
                    },
                    {
                        title: "Continued fraction",
                        tex: "[3; 7, 15, 1, 292, 1, 1, 1, 2, 1, 3, 1, \\ldots]",
                        text: "[3; 7, 15, 1, 292, ...]",
                    },
                ],
            };
        }
        if (ast.t === "var" && ast.name === "tau") {
            return {
                ok: true,
                pods: [
                    { title: "Input", tex: "\\tau", text: "tau" },
                    {
                        title: "Decimal approximation",
                        tex: "6.28318530717958647693\\ldots",
                        text: "6.28318530717958647693...",
                    },
                    { title: "Symbol", tex: "\\tau", text: "tau" },
                    {
                        title: "Definition",
                        tex: "\\tau = 2\\pi\\text{, ratio of a circle's circumference to its radius}",
                        text: "tau = 2pi, ratio of circumference to radius",
                    },
                    {
                        title: "Continued fraction",
                        tex: "[6; 3, 1, 1, 7, 2, 146, 3, 6, 1, \\ldots]",
                        text: "[6; 3, 1, 1, 7, 2, 146, ...]",
                    },
                ],
            };
        }
        if (ast.t === "var" && ast.name === "phi") {
            return {
                ok: true,
                pods: [
                    { title: "Input", tex: "\\phi", text: "phi" },
                    {
                        title: "Decimal approximation",
                        tex: "1.61803398874989484820\\ldots",
                        text: "1.61803398874989484820...",
                    },
                    { title: "Symbol", tex: "\\phi", text: "phi" },
                    {
                        title: "Definition",
                        tex: "\\phi = \\frac{1 + \\sqrt{5}}{2}\\text{, the golden ratio}",
                        text: "phi = (1 + sqrt(5))/2, the golden ratio",
                    },
                    {
                        title: "Continued fraction",
                        tex: "[1; 1, 1, 1, 1, 1, 1, 1, \\ldots]",
                        text: "[1; 1, 1, 1, ...]",
                    },
                ],
            };
        }
        const exactInt = (() => {
            try {
                return intValue(ast);
            }
            catch {
                return null;
            }
        })();
        // Factorial/gamma poles are undefined, stated explicitly:
        // (-1)! and gamma(0) have no value, finite or otherwise.
        const zetaPole = ast.t === "call" && ast.name === "zeta" && intValue(ast.a) === 1n;
        if (zetaPole) {
            const message = "zeta(1) is undefined: the Riemann zeta function has a pole at s = 1";
            return {
                ok: false,
                pods: [
                    { title: "Input", tex: astTex(ast), text: input.trim() },
                    { title: "Error", tex: `\\text{${message}}`, text: message },
                ],
                error: message,
            };
        }
        const poleArg = ast.t === "fact"
            ? (() => {
                const v = intValue(ast.a);
                return v !== null && v < 0n ? `(${v})!` : null;
            })()
            : ast.t === "call" && ast.name === "gamma"
                ? (() => {
                    const v = intValue(ast.a);
                    return v !== null && v <= 0n ? `gamma(${v})` : null;
                })()
                : null;
        if (poleArg !== null) {
            const message = `${poleArg} is undefined: the gamma function has a pole there`;
            return {
                ok: false,
                pods: [
                    { title: "Input", tex: astTex(ast), text: input.trim() },
                    conversionPod(ast, input),
                    { title: "Error", tex: `\\text{${message}}`, text: message },
                ],
                error: message,
            };
        }
        let poly = null;
        try {
            poly = toPoly(ast);
        }
        catch (e) {
            if (!(e instanceof CasError))
                throw e;
            // "not a polynomial" is an internal limitation, not a fact
            // about the input; calculus pods below cover 1/x and friends.
            // Genuine notes (division by zero, exponent too large) stay.
            if (e.message === "division by zero") {
                return {
                    ok: true,
                    pods: [
                        { title: "Input", tex: astTex(ast), text: input.trim() },
                        { title: "Result", tex: "\\text{(undefined)}", text: "(undefined)" },
                    ],
                };
            }
            if (!e.message.startsWith("not a polynomial"))
                pods.push({ title: "Note", tex: `\\text{${e.message}}`, text: e.message });
        }
        if (poly !== null) {
            const expanded = poly.tex();
            const singleAtom = poly.terms.size === 1 && [...poly.terms.values()][0].isOne();
            const gaussian = gaussianValue(poly);
            const exactZeta = ast.t === "call" &&
                ast.name === "zeta" &&
                (() => {
                    const c = (() => {
                        try {
                            return toPoly(ast.a).constantValue();
                        }
                        catch {
                            return null;
                        }
                    })();
                    return c !== null && zetaExact(c) !== null && zetaExact(c) !== "pole";
                })();
            const exactGamma = (ast.t === "fact" || (ast.t === "call" && ast.name === "gamma")) &&
                ((poly.variables().length === 1 && poly.variables()[0] === "sqrt(pi)") ||
                    (ast.t === "call" && poly.constantValue() !== null));
            // Expanded form is for algebraic expressions (with free
            // variables) only: 1+1 gets a Result, not an Expanded form.
            if (freeVariables(ast).size > 0 &&
                expanded !== astTex(ast) &&
                !isExpandedAst(ast) &&
                !singleAtom &&
                (gaussian === null || (gaussian.im.isZero() && !containsImaginaryUnit(ast))) &&
                !exactGamma &&
                !exactZeta)
                pods.push({ title: "Expanded form", tex: expanded, text: poly.toString() });
            const factored = freeVariables(ast).size > 0 && !exactZeta && (gaussian === null || gaussian.im.isZero())
                ? factorTex(poly)
                : null;
            if (factored !== null && factored !== expanded && factored !== astTex(ast) && !singleAtom)
                pods.push({ title: "Alternate form", tex: factored, text: factored });
            // i is the imaginary unit, a constant coefficient, not a variable.
            const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i" && v !== "e");
            const algebraic = poly.variables().every((v) => /^[a-zA-Z]$/.test(v));
            if (algebraic && vars.length >= 1 && poly.degree() >= 1) {
                // Every algebraic polynomial gets calculus pods, but only for
                // its main variable: (x+y)^3 differentiates/integrates w.r.t.
                // x alone, never one pair per variable.
                const v = mainVariable(vars);
                const d = poly.derivative(v);
                pods.push(derivativePod(v, astTex(ast), input.trim(), d.tex(), d.toString()));
                const integ = poly.integral(v);
                pods.push(integralPod(v, astTex(ast), input.trim(), integ.tex(), integ.toString()));
            }
            if (algebraic && vars.length === 1 && poly.degree() >= 1) {
                // Exact roots for degree 2 and 3 (quadratic formula, rational
                // roots, Cardano); approximate real roots in addition when
                // the exact form is not a plain list of rationals.
                let exactRational = false;
                if (poly.degree() === 2 || poly.degree() === 3) {
                    if (poly.variables().includes("i")) {
                        const roots = symbolicSolve(poly);
                        if (roots)
                            pods.push({ title: "Roots", tex: roots.tex, text: roots.text });
                    }
                    else {
                        const coeffs = Array.from({ length: poly.degree() + 1 }, () => R0);
                        for (const [k, c] of poly.terms)
                            coeffs[parseKey(k).get(vars[0]) ?? 0] = c;
                        const roots = numericRoots(coeffs, vars[0]);
                        pods.push({ title: "Roots", tex: roots.tex, text: roots.text });
                        exactRational = !roots.tex.includes("\\sqrt");
                    }
                }
                if (poly.degree() >= 3 && !exactRational && !poly.variables().includes("i")) {
                    const evalAt = (x) => {
                        let y = 0;
                        for (const [k, c] of poly.terms)
                            y += c.toNumber() * x ** (parseKey(k).get(vars[0]) ?? 0);
                        return y;
                    };
                    const found = [];
                    let px = -10, py = evalAt(px);
                    for (let i = 1; i <= 400; i++) {
                        tick();
                        const x = -10 + i / 20, y = evalAt(x);
                        if (py === 0)
                            found.push(px);
                        else if (y !== 0 && Math.sign(y) !== Math.sign(py)) {
                            let lo = px, hi = x;
                            for (let it = 0; it < 60; it++) {
                                const mid = (lo + hi) / 2;
                                if (Math.sign(evalAt(mid)) === Math.sign(py))
                                    lo = mid;
                                else
                                    hi = mid;
                            }
                            found.push((lo + hi) / 2);
                        }
                        px = x;
                        py = y;
                    }
                    if (found.length) {
                        const lines = solutionFromLines(found.map((r) => `${vars[0]} \\approx ${r.toPrecision(10)}`), found.map((r) => `${vars[0]} \u2248 ${r}`));
                        pods.push({
                            title: "Real roots (approx., in [-10, 10])",
                            tex: lines.tex,
                            text: lines.text,
                        });
                    }
                }
            }
            const c = poly.constantValue();
            if (c !== null &&
                ast.t !== "num" &&
                freeVariables(ast).size === 0 &&
                !pods.some((pod) => pod.title === "Result"))
                // 1+1, 5!, gcd(12,18): the value is the Result, directly
                // after Input. A bare number (42) gets number properties
                // instead, with no Result restating itself.
                pods.push({ title: "Result", tex: c.tex(), text: c.toString() });
            else if (gaussian !== null &&
                (!gaussian.im.isZero() || containsImaginaryUnit(ast)) &&
                exactComplexForm(ast) === null &&
                !pods.some((pod) => pod.title === "Result")) {
                const formatted = formatGaussian(gaussian);
                pods.push({ title: "Result", tex: formatted.tex, text: formatted.text });
                if (ast.t === "var" && ast.name === "i")
                    pods.push({
                        title: "Definition",
                        tex: "i^{2} = -1",
                        text: "i is the imaginary unit, i^2 = -1",
                    });
            }
        }
        if (poly !== null) {
            // sin(t)^2 + cos(t)^2 = 1 for a single argument t
            // oxlint-disable-next-line unicorn/no-useless-spread -- terms are mutated in the loop
            for (const k of [...poly.terms.keys()]) {
                const m = parseKey(k);
                for (const [v, e] of m) {
                    if (e === 2 && v.startsWith("sin(")) {
                        const cosName = `cos(${v.slice(4, -1)})`;
                        const cosKey = monoKey(new Map([[cosName, 2]]));
                        const c1 = poly.terms.get(k), c2 = poly.terms.get(cosKey);
                        if (c1 && c2 && c1.n === c2.n && c1.d === c2.d && m.size === 1) {
                            poly.terms.delete(k);
                            poly.terms.delete(cosKey);
                            const old = poly.terms.get("") ?? R0;
                            poly.terms.set("", old.add(c1));
                            pods.push({ title: "Simplified form", tex: poly.tex(), text: poly.toString() });
                        }
                    }
                }
            }
        }
        // Expression simplification (cancellation, common denominators,
        // exponent laws): x^2*x^3 = x^5, x/x = 1, 1/x + 1/y = (x+y)/(xy),
        // exp(x)*exp(x) = exp(2x), sqrt(x)^2 = x.
        if (exactComplexForm(ast) === null &&
            !pods.some((pod) => pod.title === "Simplified form" || pod.title === "Result")) {
            const simplified = simplifyAst(ast);
            const simplifiedText = astText(simplified);
            if (simplifiedText !== astText(ast) && !pods.some((pod) => pod.text === simplifiedText)) {
                if (simplified.t === "num")
                    pods.push({ title: "Result", tex: simplified.v.tex(), text: simplifiedText });
                else
                    pods.push({ title: "Simplified form", tex: astTex(simplified), text: simplifiedText });
            }
        }
        // Constant complex expressions: exact form when there is one
        // (sqrt(i) = (1+i)/sqrt(2), exp(i*pi) = -1, sin(i) = i sinh(1)),
        // otherwise the gamma/factorial value written with its numeric
        // approximation (i! = Gamma(1+i) approx ...).
        let approxInResult = false;
        if (freeVariables(ast).size === 0 && !pods.some((pod) => pod.title === "Result")) {
            const exact = exactComplexForm(ast);
            if (exact !== null) {
                pods.push({ title: "Result", tex: exact.tex, text: exact.text });
            }
            else if (ast.t === "call" && ast.name === "zeta") {
                const value = complexValue(ast);
                if (value !== null) {
                    const approx = formatComplex(value);
                    pods.push({
                        title: "Result",
                        tex: `${astTex(ast)} \\approx ${approx}`,
                        text: `${input.trim()} approx ${approx}`,
                    });
                    approxInResult = true;
                }
            }
            else if ((ast.t === "fact" || (ast.t === "call" && ast.name === "gamma")) &&
                exactInt === null &&
                (poly === null || gaussianValue(poly) === null)) {
                const value = complexValue(ast);
                if (value !== null) {
                    // z! = Gamma(z + 1), stated in the result.
                    let argTex, argText;
                    try {
                        const argPoly = ast.t === "fact" ? toPoly(ast.a).add(Poly.constant(R1)) : toPoly(ast.a);
                        const g = gaussianValue(argPoly);
                        if (g !== null) {
                            const formatted = formatGaussian(g);
                            argTex = formatted.tex;
                            argText = formatted.text;
                        }
                        else {
                            argTex = astTex(ast.t === "fact" ? ast.a : ast.a);
                            argText = input.trim();
                        }
                    }
                    catch {
                        argTex = astTex(ast.a);
                        argText = input.trim();
                    }
                    const approx = formatComplex(value);
                    pods.push({
                        title: "Result",
                        tex: `\\Gamma\\left(${argTex}\\right) \\approx ${approx.replaceAll("i", "i")}`,
                        text: `Gamma(${argText}) approx ${approx}`,
                    });
                    approxInResult = true;
                }
            }
            else if (poly !== null && ast.t !== "num") {
                // Constant exact form with atoms: sqrt(2), sin(1), 2pi.
                pods.push({ title: "Result", tex: poly.tex(), text: poly.toString() });
            }
        }
        // Derivative and indefinite integral for non-polynomial
        // expressions (sin(x), 1/x, x*sin(x), ...): both pods, for the
        // main variable, whenever the rules identify them. Polynomial
        // expressions already got their pair above.
        if (!pods.some((pod) => pod.title === "Derivative")) {
            const v = mainVariable(freeVariables(ast));
            if (v !== null) {
                const render = (x) => {
                    try {
                        const xp = toPoly(x);
                        if (xp.variables().every((name) => /^[a-zA-Z]$/.test(name)))
                            return { tex: xp.tex(), text: xp.toString() };
                    }
                    catch {
                        /* elementary form, not a polynomial */
                    }
                    return { tex: astTex(x), text: astText(x) };
                };
                try {
                    const d = render(simplifyAst(astDerivative(ast, v)));
                    pods.push(derivativePod(v, astTex(ast), input.trim(), d.tex, d.text));
                }
                catch {
                    /* not differentiable here */
                }
                const integral = astIntegral(ast, v);
                if (integral !== null) {
                    const r = render(integral);
                    pods.push(integralPod(v, astTex(ast), input.trim(), r.tex, r.text));
                }
            }
        }
        // Taylor series at 0 for a one-variable non-polynomial
        // expression: coefficients f^(n)(0)/n! from repeated symbolic
        // differentiation, exact rational values only. Covers
        // 2 sin(x), sin(x) + cos(x), ln(1 + x), 1/(1 - x), ...
        {
            const vars = freeVariables(ast);
            const v = vars.size === 1 ? [...vars][0] : null;
            const polyOnly = poly !== null && poly.variables().every((name) => name === v);
            const taylorable = (a) => a.t === "call"
                ? [
                    "sin",
                    "cos",
                    "tan",
                    "csc",
                    "sec",
                    "cot",
                    "sinh",
                    "cosh",
                    "tanh",
                    "exp",
                    "ln",
                    "log",
                    "sqrt",
                ].includes(a.name) && taylorable(a.a)
                : a.t === "num" || a.t === "var"
                    ? true
                    : a.t === "fact"
                        ? false
                        : taylorable(a.a) && (!("b" in a) || taylorable(a.b));
            if (v !== null && !polyOnly && taylorable(ast)) {
                try {
                    const coeffs = [];
                    let deriv = ast;
                    let factorial = 1n;
                    for (let n = 0; n <= 7; n++) {
                        if (n > 0) {
                            deriv = simplifyAst(astDerivative(deriv, v));
                            factorial *= BigInt(n);
                        }
                        const at0 = simplifyAst(substitute(deriv, v, { t: "num", v: R0 }));
                        let c = null;
                        try {
                            c = toPoly(at0).constantValue();
                        }
                        catch {
                            c = null;
                        }
                        if (c === null) {
                            // Exact special values (cos(0) = 1, sin(0) = 0, ...)
                            // recognized from the numeric value as a rational.
                            const num = approxValue(at0);
                            if (num === null || !Number.isFinite(num))
                                throw new Error("not exact at 0");
                            c = ratFromNumber(num);
                            if (c === null)
                                throw new Error("not rational at 0");
                        }
                        coeffs.push(c.div(new Rat(factorial)));
                    }
                    const terms = coeffs.map((c, n) => ({ c, n })).filter(({ c }) => !c.isZero());
                    if (terms.length >= 2) {
                        const termTex = ({ c, n }) => {
                            const abs = c.n < 0n ? c.neg() : c;
                            const coef = n === 0
                                ? abs.toString()
                                : abs.isOne()
                                    ? ""
                                    : abs.d === 1n
                                        ? `${abs.n}`
                                        : `\\frac{${abs.n}}{${abs.d}}`;
                            const power = n === 0 ? "" : n === 1 ? v : `${v}^{${n}}`;
                            return coef + power;
                        };
                        const termText = ({ c, n }) => {
                            const abs = c.n < 0n ? c.neg() : c;
                            const coef = n === 0 ? abs.toString() : abs.isOne() ? "" : `${abs}*`;
                            const power = n === 0 ? "" : n === 1 ? v : `${v}^${n}`;
                            return coef + power;
                        };
                        const join = (render, dots) => terms
                            .map((t, i) => i === 0
                            ? `${t.c.n < 0n ? "-" : ""}${render(t)}`
                            : ` ${t.c.n < 0n ? "-" : "+"} ${render(t)}`)
                            .join("") + ` ${dots}`;
                        pods.push({
                            title: "Taylor series",
                            tex: `${astTex(ast)} = ${join(termTex, "+ \\cdots")}`,
                            text: `${input.trim()} = ${join(termText, "+ ...")}`,
                        });
                    }
                }
                catch {
                    /* no exact Taylor series at 0 */
                }
            }
        }
        if (poly !== null) {
            const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i" && v !== "e");
            if (vars.length === 1 && poly.variables().length === 1 && poly.degree() >= 1) {
                const points = [];
                for (let i = 0; i <= 100; i++) {
                    const x = -5 + i / 10;
                    let y = 0;
                    for (const [k, c] of poly.terms)
                        y += c.toNumber() * x ** (parseKey(k).get(vars[0]) ?? 0);
                    if (Number.isFinite(y) && Math.abs(y) < 1e6)
                        points.push({ x, y });
                }
                if (points.length > 2)
                    pods.push({
                        title: "Plots",
                        tex: `y = ${poly.tex()}`,
                        text: `plot of y = ${poly.toString()}`,
                        plot: points,
                    });
            }
        }
        if (ast.t === "call" && ast.name === "zeta" && freeVariables(ast.a).size >= 1) {
            const t = astTex(ast.a);
            const plain = ast.a.t === "var" ? ast.a.name : t;
            pods.push({
                title: "Series expansion",
                tex: `\\zeta\\left(${t}\\right) = 1 + \\frac{1}{2^{${t}}} + \\frac{1}{3^{${t}}} + \\cdots \\quad \\left(\\operatorname{Re} ${t} > 1\\right)`,
                text: `zeta(${plain}) = 1 + 1/2^${plain} + 1/3^${plain} + ... (for Re(${plain}) > 1; analytic continuation elsewhere)`,
            });
        }
        if (!pods.some((p) => p.title === "Plots")) {
            const plot = trigPlotPod(ast, astTex(ast), input.trim());
            if (plot)
                pods.push(plot);
            else if (containsZeta(ast)) {
                const vars = [...freeVariables(ast)];
                if (vars.length === 1) {
                    const points = samplePlot(ast, vars[0]);
                    if (points.filter((pt) => pt !== null).length > 2)
                        pods.push({
                            title: "Plots",
                            tex: `y = ${astTex(ast)}`,
                            text: `plot of y = ${input.trim()}`,
                            plot: points,
                        });
                }
            }
        }
        {
            const iv = exactInt;
            const digits = iv === null ? 0 : iv.toString().length;
            if (iv !== null && iv > 1n && digits <= 100) {
                // Deterministic Miller-Rabin below 2^64, Baillie-PSW above,
                // Pollard-Brent splitting (see prime.ts). Always produces a
                // pod: prime, probable prime, full factorization, or an
                // explicitly incomplete factorization when the budget runs
                // out on a hard composite.
                const fac = factorInteger(iv);
                const facTex = fac.factors
                    .map(([q, c]) => (c === 1 ? `${q}` : `${q}^{${c}}`))
                    .join(" \\times ");
                if (fac.complete && fac.factors.length === 1 && fac.factors[0][1] === 1) {
                    pods.push(fac.proven
                        ? {
                            title: "Prime factorization",
                            tex: `${iv} \\text{ is prime}`,
                            text: `${iv} is prime`,
                        }
                        : {
                            title: "Prime factorization",
                            tex: `${iv} \\text{ is a probable prime (Baillie-PSW)}`,
                            text: `${iv} is a probable prime (Baillie-PSW; no counterexample known)`,
                        });
                }
                else if (fac.complete) {
                    const note = fac.proven ? "" : " (factors above 2^64 are probable primes)";
                    pods.push({ title: "Prime factorization", tex: facTex, text: facTex + note });
                }
                else {
                    const known = facTex === "" ? "" : `${facTex} \\times `;
                    pods.push({
                        title: "Prime factorization",
                        tex: `${known}${fac.unfactored} \\text{ (composite; factorization incomplete within budget)}`,
                        text: `${known}${fac.unfactored} (composite; factorization incomplete within budget)`,
                    });
                }
                if (iv <= 1000000n) {
                    const roman = (n) => {
                        const table = [
                            [1000, "M"],
                            [900, "CM"],
                            [500, "D"],
                            [400, "CD"],
                            [100, "C"],
                            [90, "XC"],
                            [50, "L"],
                            [40, "XL"],
                            [10, "X"],
                            [9, "IX"],
                            [5, "V"],
                            [4, "IV"],
                            [1, "I"],
                        ];
                        let r = "", x = n;
                        for (const [v, sym] of table)
                            while (x >= v) {
                                r += sym;
                                x -= v;
                            }
                        return r;
                    };
                    const divs = [];
                    for (let d = 1n; d * d <= iv; d++)
                        if (iv % d === 0n) {
                            divs.push(d);
                            if (d * d !== iv)
                                divs.push(iv / d);
                        }
                    divs.sort((a, b) => (a < b ? -1 : 1));
                    if (iv <= 9999n)
                        pods.push({
                            title: "Roman numerals",
                            tex: `\\mathrm{${roman(Number(iv))}}`,
                            text: roman(Number(iv)),
                        });
                    pods.push({
                        title: "Base conversions",
                        tex: `\\begin{array}{ll} \\text{binary} & ${iv.toString(2)}_{2} \\\\ \\text{octal} & ${iv.toString(8)}_{8} \\\\ \\text{hexadecimal} & \\mathrm{${iv.toString(16).toUpperCase()}}_{16} \\end{array}`,
                        text: `binary ${iv.toString(2)}, octal ${iv.toString(8)}, hexadecimal ${iv.toString(16).toUpperCase()}`,
                    }, {
                        title: "Divisors",
                        tex: divs.join(", "),
                        text: divs.join(", "),
                        note: `(${divs.length} divisor${divs.length === 1 ? "" : "s"})`,
                        noteInline: true,
                    });
                }
            }
            if (iv !== null && iv >= 1n && digits <= 300) {
                // Adjacent primes are shown for a positive integer (up to
                // 300 digits; beyond that each Baillie-PSW candidate test
                // costs tens of milliseconds and the search would exceed
                // the worker budget), including when the input is itself
                // prime (its neighbours, not itself). When no adjacent
                // prime exists (no previous prime for n <= 2) the pod is
                // simply omitted, never shown as "none". Above 2^64 the
                // neighbour is a Baillie-PSW probable prime and is labelled
                // as such; a search that runs out of span says so, since
                // that is unknown, not none.
                const adjacentPod = (title, result, direction) => {
                    if (result.prime !== null) {
                        const note = result.proven ? "" : " (probable prime, Baillie-PSW)";
                        return {
                            title,
                            tex: result.proven
                                ? `${result.prime}`
                                : `${result.prime} \\text{ (probable prime, Baillie-PSW)}`,
                            text: `${result.prime}${note}`,
                        };
                    }
                    if (result.complete)
                        return null;
                    const message = `none found within 1000000 ${direction} ${iv} (search incomplete)`;
                    return { title, tex: `\\text{${message}}`, text: message };
                };
                for (const pod of [
                    adjacentPod("Previous prime", previousPrime(iv), "below"),
                    adjacentPod("Next prime", nextPrime(iv), "above"),
                ])
                    if (pod !== null)
                        pods.push(pod);
            }
        }
        // An exact integer needs neither a decimal approximation nor a
        // Result pod restating itself.
        const approx = exactInt === null ? approxValue(ast) : null;
        if (approx !== null && !approxInResult)
            pods.push({ title: "Decimal approximation", tex: `${approx}\\ldots`, text: `${approx}...` });
        else if (exactInt === null && !approxInResult && freeVariables(ast).size === 0) {
            // Complex numeric value: sin(i), sqrt(i), gamma(1/2), ...
            // Suppressed when the Result is already an exact Gaussian
            // rational (1 + i needs no decimal restatement).
            const value = complexValue(ast);
            const exactGaussianResult = poly !== null && gaussianValue(poly) !== null && pods.some((pod) => pod.title === "Result");
            if (value !== null && !exactGaussianResult) {
                const formatted = formatComplex(value);
                if (!pods.some((pod) => pod.title === "Result" && pod.text === formatted))
                    pods.push({
                        title: "Decimal approximation",
                        tex: `${formatted}\\ldots`,
                        text: `${formatted}...`,
                    });
            }
        }
        if (pods.length === 1 && exactInt === null)
            pods.push({ title: "Result", tex: astTex(ast), text: input.trim() });
        // Wolfram Alpha order for a bare expression:
        // Input / Plots / Geometric figure / Alternate form / Roots / ...
        if (poly !== null &&
            poly.degree() === 2 &&
            poly.variables().length === 1 &&
            /^[a-zA-Z]$/.test(poly.variables()[0])) {
            const v = poly.variables()[0];
            const coeff = (e) => {
                for (const [k, c] of poly.terms)
                    if ((parseKey(k).get(v) ?? 0) === e)
                        return c;
                return R0;
            };
            const a = coeff(2), b = coeff(1);
            const vertex = b.neg().div(a.mul(Rat.of(2)));
            pods.push({
                title: "Geometric figure",
                tex: `\\text{parabola, vertex at } ${v} = ${vertex.tex()}`,
                text: `parabola, vertex at ${v} = ${vertex}`,
            });
        }
        const conversion = conversionPod(ast, input);
        if (conversion !== null &&
            !(conversion.title === "Gamma form" &&
                pods.some((pod) => pod.title === "Result" && pod.text.startsWith("Gamma("))))
            pods.push(conversion);
        const rank = (title) => {
            if (title === "Input")
                return 0;
            if (title === "Result" || title === "Solutions")
                return 1;
            if (title === "Gamma form" || title === "Factorial form")
                return 2;
            if (title === "Plots")
                return 3;
            if (title === "Geometric figure")
                return 4;
            if (title === "Alternate form")
                return 5;
            if (title === "Simplified form")
                return 6;
            if (title === "Expanded form")
                return 7;
            if (title === "Roots" || title.startsWith("Real roots"))
                return 8;
            // Derivative and integral share a rank so each variable's pair
            // stays together in push order.
            if (title.startsWith("Derivative") || title.startsWith("Indefinite integral"))
                return 9;
            if (title === "Taylor series")
                return 10;
            if (title === "Prime factorization")
                return 11;
            if (title === "Divisors")
                return 12;
            if (title === "Previous prime")
                return 13;
            if (title === "Next prime")
                return 14;
            if (title === "Base conversions")
                return 15;
            if (title === "Roman numerals")
                return 98;
            if (title === "Decimal approximation")
                return 17;
            return 99;
        };
        pods.sort((x, y) => rank(x.title) - rank(y.title));
        return { ok: true, pods };
    }
    catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        // Input is always the first pod, even when it does not parse.
        const pods = [];
        if (input.trim())
            pods.push({
                title: "Input",
                tex: `\\text{${input.trim().replaceAll("\\", "\\textbackslash{}").replaceAll("_", "\\_").replaceAll("^", "\\^{}").replaceAll("{", "\\{").replaceAll("}", "\\}").replaceAll("$", "\\$").replaceAll("#", "\\#").replaceAll("%", "\\%").replaceAll("&", "\\&")}}`,
                text: input.trim(),
            });
        pods.push({
            title: "Error",
            tex: `\\text{${message.replaceAll("_", "\\_")}}`,
            text: message,
        });
        return { ok: false, pods, error: message };
    }
}
