// m.evaluate(): assemble the result pods (see pods.ts) for one input.
import { substitute } from "./ast.js";
import { CasError, resetBudget, tick } from "./budget.js";
import { toPoly } from "./convert.js";
import { factorTex, findRationalRoot } from "./factor.js";
import { factorialDigits, factorialInfo, lastNonZeroDigitsOfFactorial } from "./factorial.js";
import { eigen, matrixDeterminant, parseMatrix } from "./matrix.js";
import { decimalToRat, parse } from "./parser.js";
import { derivativePod, freeVariables, integralPod } from "./pods.js";
import { monoKey, parseKey, Poly } from "./poly.js";
import { polyDivide } from "./polyops.js";
import { R0, R1, Rat } from "./rat.js";
import { numericRoots, symbolicSolve } from "./solve.js";
import { astDerivative, mainVariable, simplifyAst } from "./symbolic.js";
import { astTex } from "./tex.js";
import { casResultSchema } from "./schema.js";
import { approxValue, intValue } from "./values.js";
export function evaluate(input) {
    // The returned JSON is validated against the zod schema, so the
    // contract with consumers (the SPA) cannot silently drift.
    return casResultSchema.parse(evaluateInner(input));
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
                .filter((v) => /^[a-zA-Z]$/.test(v))
                .sort();
            if (vars.length !== eqs.length || vars.length > 4)
                throw new CasError("solve needs as many equations as variables (max 4)");
            // Gaussian elimination over the rationals (linear systems)
            const rows = eqs.map((e) => {
                if (e.degree() > 1)
                    throw new CasError("solve handles linear systems");
                return [
                    ...vars.map((v) => {
                        let c = R0;
                        for (const [k, coeff] of e.terms)
                            if (parseKey(k).get(v) === 1)
                                c = coeff;
                        return c;
                    }),
                    (e.terms.get("") ?? R0).neg(),
                ];
            });
            const n = vars.length;
            for (let col = 0, row = 0; col < n && row < n; col++, row++) {
                let piv = row;
                while (piv < n && rows[piv][col].isZero())
                    piv++;
                if (piv === n)
                    throw new CasError("system is singular");
                [rows[row], rows[piv]] = [rows[piv], rows[row]];
                const pv = rows[row][col];
                rows[row] = rows[row].map((x) => x.div(pv));
                for (let r = 0; r < n; r++) {
                    if (r === row || rows[r][col].isZero())
                        continue;
                    const f = rows[r][col];
                    rows[r] = rows[r].map((x, j) => x.sub(f.mul(rows[row][j])));
                }
            }
            const sol = vars.map((v, i) => `${v} = ${rows[i][n].tex()}`).join(",\\quad ");
            return {
                ok: true,
                pods: [
                    {
                        title: "Input interpretation",
                        tex: eqs.map((e) => `${e.tex()} = 0`).join(",\\quad "),
                        text: input.trim(),
                    },
                    { title: "Results", tex: sol, text: sol },
                ],
            };
        }
        if (input.trim().startsWith("[[")) {
            const rows = parseMatrix(input);
            const n = rows.length;
            const texMat = (m) => `\\begin{pmatrix}${m.map((r) => r.map((e) => e.tex()).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
            const pods = [
                { title: "Input interpretation", tex: texMat(rows), text: input.trim() },
            ];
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
        const body = input.trim();
        const eq = body.indexOf("=");
        if (eq > 0) {
            const lhs = parse(body.slice(0, eq)), rhs = parse(body.slice(eq + 1));
            const diff = toPoly(lhs).sub(toPoly(rhs));
            const pods = [
                { title: "Input interpretation", tex: `${astTex(lhs)} = ${astTex(rhs)}`, text: body },
                { title: "Expanded form", tex: `${diff.tex()} = 0`, text: `${diff.toString()} = 0` },
            ];
            const f = factorTex(diff);
            if (f)
                pods.push({ title: "Factored form", tex: `${f} = 0`, text: f });
            const roots = symbolicSolve(diff);
            if (roots)
                pods.push({ title: "Results", tex: roots.tex, text: roots.text });
            return { ok: true, pods };
        }
        const ast = parse(body);
        if (ast.t === "call" && ["factor", "expand", "differentiate", "integrate"].includes(ast.name)) {
            const poly = toPoly(ast.a);
            const calcVar = mainVariable(freeVariables(ast.a)) ?? "x";
            const resultTex = ast.name === "factor"
                ? (factorTex(poly) ?? poly.tex())
                : ast.name === "differentiate"
                    ? poly.variables().every((v) => /^[a-zA-Z]$/.test(v))
                        ? poly.derivative(calcVar).tex()
                        : astTex(simplifyAst(astDerivative(ast.a, calcVar)))
                    : ast.name === "integrate"
                        ? poly.integral(calcVar).tex()
                        : poly.tex();
            const pods = ast.name === "integrate"
                ? [
                    integralPod(calcVar, astTex(ast.a), body.slice(body.indexOf("(") + 1, -1), resultTex, poly.integral(calcVar).toString()),
                ]
                : ast.name === "differentiate"
                    ? [
                        {
                            title: "Input interpretation",
                            tex: `\\mathrm{${ast.name}}\\left(${astTex(ast.a)}\\right)`,
                            text: input.trim(),
                        },
                        derivativePod(calcVar, astTex(ast.a), body.slice(body.indexOf("(") + 1, -1), resultTex, poly.variables().every((v) => /^[a-zA-Z]$/.test(v))
                            ? poly.derivative(calcVar).toString()
                            : resultTex),
                    ]
                    : [
                        {
                            title: "Input interpretation",
                            tex: `\\mathrm{${ast.name}}\\left(${astTex(ast.a)}\\right)`,
                            text: input.trim(),
                        },
                        { title: "Result", tex: resultTex, text: resultTex },
                    ];
            const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v));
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
                pods.push({
                    title: "Plots",
                    tex: `y = ${poly.tex()}`,
                    text: `plot of y = ${poly.toString()}`,
                    plot: points,
                });
            }
            return { ok: true, pods };
        }
        const pods = [{ title: "Input interpretation", tex: astTex(ast), text: input.trim() }];
        // huge factorial: (10^100)! and friends
        if (ast.t === "fact") {
            const n = intValue(ast.a);
            if (n !== null && n > 5000n) {
                const info = factorialInfo(n);
                const lastDigits = lastNonZeroDigitsOfFactorial(n, 6);
                const fd = factorialDigits(n);
                return {
                    ok: true,
                    pods: [
                        { title: "Input", tex: astTex(ast), text: input.trim() },
                        {
                            title: "Power of 10 representation",
                            tex: `10^{10^{${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)}}}`,
                            text: `10^(10^${(Math.log10(Number(fd.numberLength.toString().slice(0, 15))) + fd.numberLength.toString().length - 15).toFixed(13)})`,
                        },
                        {
                            title: "First few digits",
                            tex: `${fd.firstDigits}\\ldots`,
                            text: `${fd.firstDigits}...`,
                        },
                        {
                            title: "Number length",
                            tex: `${fd.numberLength.toString()[0]}.${fd.numberLength.toString().slice(1, 6)} \\times 10^{${fd.numberLength.toString().length - 1}} \\text{ decimal digits}`,
                            text: `${fd.numberLength} digits`,
                        },
                        {
                            title: "Number of trailing zeroes",
                            tex: `${info.trailingZeros}`,
                            text: `${info.trailingZeros}`,
                        },
                        {
                            title: "Last non-zero digits",
                            tex: `\\ldots ${lastDigits}`,
                            text: `...${lastDigits}`,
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
                        pods.push({
                            title: "Partial fraction decomposition",
                            tex: parts.join(" + ").replaceAll("+ -", "- "),
                            text: parts.join(" + "),
                        });
                    }
                }
            }
            catch {
                /* not a rational function we can decompose */
            }
        }
        if (ast.t === "pow" && ast.a.t === "var" && ast.b.t === "var" && ast.a.name === ast.b.name) {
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
        const exactInt = (() => {
            try {
                return intValue(ast);
            }
            catch {
                return null;
            }
        })();
        let poly = null;
        try {
            poly = toPoly(ast);
        }
        catch (e) {
            if (!(e instanceof CasError))
                throw e;
            pods.push({ title: "Note", tex: `\\text{${e.message}}`, text: e.message });
        }
        if (poly !== null) {
            const expanded = poly.tex();
            const singleAtom = poly.terms.size === 1 && [...poly.terms.values()][0].isOne();
            if (expanded !== astTex(ast) && !singleAtom)
                pods.push({ title: "Expanded form", tex: expanded, text: poly.toString() });
            const factored = factorTex(poly);
            if (factored !== null && factored !== expanded && !singleAtom)
                pods.push({ title: "Alternate form", tex: factored, text: factored });
            const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v));
            const algebraic = vars.length === poly.variables().length;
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
                    const coeffs = Array.from({ length: poly.degree() + 1 }, () => R0);
                    for (const [k, c] of poly.terms)
                        coeffs[parseKey(k).get(vars[0]) ?? 0] = c;
                    const roots = numericRoots(coeffs, vars[0]);
                    pods.push({ title: "Roots", tex: roots.tex, text: roots.text });
                    exactRational = !roots.tex.includes("\\sqrt");
                }
                if (poly.degree() >= 3 && !exactRational) {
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
                    if (found.length)
                        pods.push({
                            title: "Real roots (approx., in [-10, 10])",
                            tex: found.map((r) => `${vars[0]} \\approx ${r.toPrecision(10)}`).join(",\\quad "),
                            text: found.join(", "),
                        });
                }
            }
            const c = poly.constantValue();
            if (c !== null && pods.length === 1 && exactInt === null)
                pods.push({ title: "Result", tex: c.tex(), text: c.toString() });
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
        if (ast.t === "call" && ast.name === "sqrt") {
            // sqrt of a negative rational is imaginary: sqrt(-1) = i,
            // sqrt(-4) = 2i, sqrt(-2) = sqrt(2)i.
            try {
                const v = toPoly(ast.a).constantValue();
                if (v !== null && v.sign() < 0) {
                    const mag = toPoly({ t: "call", name: "sqrt", a: { t: "num", v: v.neg() } });
                    const magTex = mag.tex(), magText = mag.toString();
                    pods.push({
                        title: "Result",
                        tex: magTex === "1" ? "i" : `${magTex}i`,
                        text: magText === "1" ? "i" : `${magText}i`,
                    });
                }
            }
            catch {
                /* not a constant radicand */
            }
        }
        if (ast.t === "call" || (poly !== null && poly.variables().some((v) => v.includes("(")))) {
            const v = mainVariable(freeVariables(ast));
            if (v !== null) {
                try {
                    const d = simplifyAst(astDerivative(ast, v));
                    const dp = (() => {
                        try {
                            return toPoly(d).tex();
                        }
                        catch {
                            return astTex(d);
                        }
                    })();
                    pods.push(derivativePod(v, astTex(ast), input.trim(), dp, dp));
                }
                catch {
                    /* not differentiable here */
                }
            }
        }
        if (ast.t === "call" &&
            ["sin", "cos", "tan", "exp"].includes(ast.name) &&
            freeVariables(ast.a).size >= 1) {
            const t = astTex(ast.a);
            const plain = ast.a.t === "var" ? ast.a.name : input.trim();
            // NOTE: \\frac and \\cdots must be escaped in template literals;
            // a single backslash is a JS escape (\f, \c) and corrupts the TeX.
            const series = ast.name === "sin"
                ? `${t} - \\frac{${t}^{3}}{6} + \\frac{${t}^{5}}{120} - \\cdots`
                : ast.name === "cos"
                    ? `1 - \\frac{${t}^{2}}{2} + \\frac{${t}^{4}}{24} - \\cdots`
                    : ast.name === "tan"
                        ? `${t} + \\frac{${t}^{3}}{3} + \\frac{2${t}^{5}}{15} + \\cdots`
                        : `1 + ${t} + \\frac{${t}^{2}}{2} + \\frac{${t}^{3}}{6} + \\cdots`;
            const seriesText = ast.name === "sin"
                ? `${plain} - ${plain}^3/6 + ${plain}^5/120 - ...`
                : ast.name === "cos"
                    ? `1 - ${plain}^2/2 + ${plain}^4/24 - ...`
                    : ast.name === "tan"
                        ? `${plain} + ${plain}^3/3 + 2${plain}^5/15 + ...`
                        : `1 + ${plain} + ${plain}^2/2 + ${plain}^3/6 + ...`;
            pods.push({
                title: "Taylor series",
                tex: `${astTex(ast)} = ${series}`,
                text: `${input.trim()} = ${seriesText}`,
            });
        }
        if (poly !== null) {
            const vars = poly.variables().filter((v) => /^[a-zA-Z]$/.test(v));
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
        {
            const iv = exactInt;
            if (iv !== null && iv > 1n && iv.toString().length <= 100) {
                let rest = iv;
                const fac = [];
                for (let d = 2n; d * d <= rest && d <= 1000000n; d += d === 2n ? 1n : 2n) {
                    tick();
                    let c = 0;
                    while (rest % d === 0n) {
                        rest /= d;
                        c++;
                    }
                    if (c)
                        fac.push([d, c]);
                }
                if (rest > 1n)
                    fac.push([rest, 1]);
                if (fac.length > 1 || fac[0][1] > 1) {
                    const tex = fac.map(([q, c]) => (c === 1 ? `${q}` : `${q}^{${c}}`)).join(" \\times ");
                    pods.push({ title: "Prime factorization", tex, text: tex });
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
                    pods.push({
                        title: "Roman numerals",
                        tex: `\\mathrm{${roman(Number(iv))}}`,
                        text: roman(Number(iv)),
                    }, { title: "Binary form", tex: `${iv.toString(2)}_{2}`, text: iv.toString(2) }, { title: "Divisors", tex: divs.join(", "), text: divs.join(", ") });
                }
                if (fac.length === 1 && fac[0][1] === 1 && iv <= 1000000000000n) {
                    pods.push({
                        title: "Prime factorization",
                        tex: `${iv} \\text{ is prime}`,
                        text: `${iv} is prime`,
                    });
                }
            }
        }
        // An exact integer needs neither a decimal approximation nor a
        // Result pod restating itself.
        const approx = exactInt === null ? approxValue(ast) : null;
        if (approx !== null)
            pods.push({ title: "Decimal approximation", tex: `${approx}`, text: `${approx}` });
        if (pods.length === 1 && exactInt === null)
            pods.push({ title: "Result", tex: astTex(ast), text: input.trim() });
        // Wolfram Alpha order for a bare expression:
        // Input / Plots / Geometric figure / Alternate form / Roots / ...
        if (pods[0]?.title === "Input interpretation")
            pods[0].title = "Input";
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
        const rank = (title) => {
            if (title === "Input")
                return 0;
            if (title === "Result")
                return 1;
            if (title === "Plots")
                return 2;
            if (title === "Geometric figure")
                return 3;
            if (title === "Alternate form")
                return 4;
            if (title === "Expanded form")
                return 5;
            if (title === "Roots" || title.startsWith("Real roots"))
                return 6;
            // Derivative and integral share a rank so each variable's pair
            // stays together in push order.
            if (title.startsWith("Derivative") || title.startsWith("Indefinite integral"))
                return 7;
            if (title === "Taylor series")
                return 8;
            if (title === "Prime factorization")
                return 9;
            if (title === "Divisors")
                return 10;
            if (title === "Roman numerals")
                return 11;
            if (title === "Binary form")
                return 12;
            if (title === "Decimal approximation")
                return 13;
            return 99;
        };
        pods.sort((x, y) => rank(x.title) - rank(y.title));
        return { ok: true, pods };
    }
    catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        return {
            ok: false,
            pods: [{ title: "Error", tex: `\\text{${message.replaceAll("_", "\\_")}}`, text: message }],
            error: message,
        };
    }
}
