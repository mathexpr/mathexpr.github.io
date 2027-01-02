// Matrices in the M language: [[1,2],[3,4]] (rows of comma-separated
// entries, square, at most 4x4). Eigenvalues and eigenvectors are
// exact: numeric (rational-entry) 2x2 and 3x3 matrices through the
// characteristic polynomial (rational roots factored out, then the
// quadratic formula or Cardano written out in full); symbolic 2x2
// matrices by the trace/determinant formula in the entries
// themselves; symbolic 3x3 eigenvalues written out from the
// characteristic coefficients. Eigenvectors for rational eigenvalues
// are an exact rational nullspace basis (free variable set to 1);
// for irrational or complex eigenvalues an adjugate column of
// A - lambda I with the eigenvalue expression substituted (not
// normalized). When the geometric multiplicity is smaller than the
// algebraic multiplicity, that is stated (defective eigenvalue).
import { CasError, tick } from "../core/budget.js";
import { formatGaussian, gaussianDiv, gaussianPoly, gaussianValue, sqrtGaussianExact, sqrtGaussianValue, } from "../numeric/complex.js";
import { toPoly } from "../algebra/convert.js";
import { findRationalRoot } from "../algebra/factor.js";
import { parse } from "../language/parser.js";
import { monoKey, parseKey, Poly } from "../algebra/poly.js";
import { R0, R1, Rat } from "../algebra/rat.js";
import { cubicRootExpressions } from "../calculus/solve.js";
const cx = (re, im = 0) => ({ re, im });
const cxAdd = (x, y) => cx(x.re + y.re, x.im + y.im);
const cxMul = (x, y) => cx(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re);
const cxScale = (x, k) => cx(x.re * k, x.im * k);
const cxSub = (x, y) => cx(x.re - y.re, x.im - y.im);
const cxDiv = (x, y) => {
    const d = y.re * y.re + y.im * y.im;
    return cx((x.re * y.re + x.im * y.im) / d, (x.im * y.re - x.re * y.im) / d);
};
function cxSqrt(x) {
    const r = Math.hypot(x.re, x.im);
    const u = Math.sqrt((r + x.re) / 2);
    const v = Math.sqrt(Math.max(0, (r - x.re) / 2));
    return cx(u, x.im < 0 ? -v : v);
}
function cxCubert(x) {
    // Real cube root for real input (the Cardano convention), principal
    // cube root otherwise.
    if (x.im === 0)
        return cx(Math.cbrt(x.re));
    const r = Math.hypot(x.re, x.im) ** (1 / 3);
    const t = Math.atan2(x.im, x.re) / 3;
    return cx(r * Math.cos(t), r * Math.sin(t));
}
// Split on commas at bracket/paren depth 0.
function splitTop(s) {
    const parts = [];
    let depth = 0, cur = "";
    for (const ch of s) {
        if (ch === "(" || ch === "[")
            depth++;
        if (ch === ")" || ch === "]")
            depth--;
        if (ch === "," && depth === 0) {
            parts.push(cur);
            cur = "";
        }
        else
            cur += ch;
    }
    parts.push(cur);
    return parts;
}
export function parseMatrix(input) {
    const body = input.trim();
    if (!body.startsWith("[[") || !body.endsWith("]]"))
        throw new CasError("matrix input looks like [[1,2],[3,4]]");
    const rows = splitTop(body.slice(1, -1)).map((row) => {
        const r = row.trim();
        if (!r.startsWith("[") || !r.endsWith("]"))
            throw new CasError("matrix input looks like [[1,2],[3,4]]");
        return splitTop(r.slice(1, -1)).map((e) => toPoly(parse(e.trim())));
    });
    const n = rows.length;
    if (rows.some((r) => r.length !== n) || n > 4)
        throw new CasError("matrix must be square, at most 4x4");
    return rows;
}
export function matrixDeterminant(m) {
    if (m.length === 1)
        return m[0][0];
    let acc = Poly.zero();
    for (let j = 0; j < m.length; j++) {
        tick();
        const minor = m.slice(1).map((r) => r.filter((_, k) => k !== j));
        const term = m[0][j].mul(matrixDeterminant(minor));
        acc = j % 2 ? acc.sub(term) : acc.add(term);
    }
    return acc;
}
export function characteristicPolynomial(rows) {
    const lambda = Poly.variable("lambda");
    return matrixDeterminant(rows.map((row, i) => row.map((e, j) => (i === j ? lambda.sub(e) : e.neg()))));
}
function polyTex(p) {
    return p.tex();
}
function texMatrix(rows) {
    return `\\begin{pmatrix}${rows.map((r) => r.map((e) => e.tex).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
}
// Exact rational nullspace basis of a numeric matrix (RREF; each basis
// vector has its free variable set to 1).
function nullspaceBasis(mat) {
    const rows = mat.map((r) => [...r]);
    const n = rows[0]?.length ?? 0;
    const pivotCols = [];
    let r = 0;
    for (let col = 0; col < n && r < rows.length; col++) {
        let piv = r;
        while (piv < rows.length && rows[piv][col].isZero())
            piv++;
        if (piv === rows.length)
            continue;
        [rows[r], rows[piv]] = [rows[piv], rows[r]];
        const pv = rows[r][col];
        rows[r] = rows[r].map((x) => x.div(pv));
        for (let i = 0; i < rows.length; i++) {
            if (i === r || rows[i][col].isZero())
                continue;
            const f = rows[i][col];
            rows[i] = rows[i].map((x, j) => x.sub(f.mul(rows[r][j])));
        }
        pivotCols.push(col);
        r++;
    }
    const free = [...Array(n).keys()].filter((c) => !pivotCols.includes(c));
    return free.map((f) => {
        const v = Array.from({ length: n }, () => R0);
        v[f] = R1;
        pivotCols.forEach((pc, i) => {
            v[pc] = rows[i][f].neg();
        });
        return v;
    });
}
// sqrt(r) = coeff * sqrt(radicand), square factors extracted (r > 0).
function sqrtRatParts(r) {
    let rest = r.n * r.d, extracted = 1n;
    for (let i = 2n; i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
        tick();
        while (rest % (i * i) === 0n) {
            rest /= i * i;
            extracted *= i;
        }
    }
    return { coeff: new Rat(extracted, r.d), radicand: rest };
}
// Eigenvalues of a numeric characteristic polynomial (ascending
// coefficients, degree 2 or 3): rational roots first, then the
// quadratic formula or Cardano written out in full.
function numericEigenvalues(coeffsIn) {
    let coeffs = [...coeffsIn];
    const out = [];
    while (coeffs.length > 1) {
        const root = findRationalRoot(coeffs);
        if (root === null)
            break;
        const deg = coeffs.length - 1;
        const next = Array.from({ length: deg }, () => R0);
        let carry = R0;
        for (let i = deg; i >= 1; i--) {
            carry = coeffs[i].add(carry.mul(root));
            next[i - 1] = carry;
        }
        coeffs = next;
        const ex = out.find((e) => e.rational?.n === root.n && e.rational?.d === root.d);
        if (ex)
            ex.multiplicity++;
        else
            out.push({
                tex: root.tex(),
                text: root.toString(),
                multiplicity: 1,
                value: cx(root.toNumber()),
                rational: root,
            });
    }
    const remDeg = coeffs.length - 1;
    if (remDeg === 1) {
        const root = coeffs[0].neg().div(coeffs[1]);
        out.push({
            tex: root.tex(),
            text: root.toString(),
            multiplicity: 1,
            value: cx(root.toNumber()),
            rational: root,
        });
    }
    else if (remDeg === 2) {
        const [c, b, a] = coeffs;
        const disc = b.mul(b).sub(a.mul(c).mul(Rat.of(4)));
        const twoA = a.mul(Rat.of(2));
        const negB = b.neg();
        if (disc.isZero()) {
            const root = negB.div(twoA);
            out.push({
                tex: root.tex(),
                text: root.toString(),
                multiplicity: 2,
                value: cx(root.toNumber()),
                rational: root,
            });
        }
        else {
            const { coeff: k, radicand } = sqrtRatParts(disc.sign() < 0 ? disc.neg() : disc);
            const imag = disc.sign() < 0;
            const sqrtTex = radicand === 1n ? "" : `\\sqrt{${radicand}}`;
            const termTex = `${k.isOne() && (sqrtTex || imag) ? "" : k.tex()}${imag ? "i" : ""}${sqrtTex}`;
            const termText = `${k.isOne() && (radicand !== 1n || imag) ? "" : k.toString()}${imag ? "i" : ""}${radicand === 1n ? "" : `${k.isOne() && !imag ? "" : "*"}sqrt(${radicand})`}`;
            const s = cxSqrt(cx(disc.toNumber()));
            for (const sign of [1, -1]) {
                if (negB.isZero()) {
                    const coeff = k.div(twoA);
                    const coeffAbs = coeff.sign() < 0 ? coeff.neg() : coeff;
                    const bodyTex = `${coeffAbs.isOne() && (sqrtTex || imag) ? "" : coeffAbs.tex()}${imag ? "i" : ""}${sqrtTex}`;
                    const bodyText = `${coeffAbs.isOne() && (radicand !== 1n || imag) ? "" : coeffAbs.toString()}${imag ? "i" : ""}${radicand === 1n ? "" : `${coeffAbs.isOne() && !imag ? "" : "*"}sqrt(${radicand})`}`;
                    const signed = sign * coeff.sign() < 0;
                    out.push({
                        tex: signed ? `-${bodyTex}` : bodyTex,
                        text: signed ? `-${bodyText}` : bodyText,
                        multiplicity: 1,
                        value: cxScale(cxAdd(cx(negB.toNumber()), cxScale(s, sign)), 1 / twoA.toNumber()),
                        rational: null,
                    });
                    continue;
                }
                const numTex = `${negB.tex()} ${sign > 0 ? "+" : "-"} ${termTex}`;
                const numText = `${negB} ${sign > 0 ? "+" : "-"} ${termText}`;
                out.push({
                    tex: twoA.isOne() ? numTex : `\\frac{${numTex}}{${twoA.tex()}}`,
                    text: twoA.isOne() ? numText : `(${numText})/(${twoA})`,
                    multiplicity: 1,
                    value: cxScale(cxAdd(cx(negB.toNumber()), cxScale(s, sign)), 1 / twoA.toNumber()),
                    rational: null,
                });
            }
        }
    }
    else if (remDeg === 3) {
        const [d, c, b, a] = coeffs;
        const exprs = cubicRootExpressions(Poly.constant(a), Poly.constant(b), Poly.constant(c), Poly.constant(d));
        // Numeric values by the same Cardano form (real cube root for a
        // real radicand, principal otherwise), in the same order.
        const A = b.div(a).toNumber(), B = c.div(a).toNumber(), C = d.div(a).toNumber();
        const p = B - (A * A) / 3;
        const q = (2 * A ** 3) / 27 - (A * B) / 3 + C;
        const delta = (q / 2) ** 2 + (p / 3) ** 3;
        const shift = -A / 3;
        let values;
        if (p === 0) {
            const base = cxCubert(cx(-q));
            const omega = cx(-1 / 2, Math.sqrt(3) / 2);
            values = [base, cxMul(omega, base), cxMul(cxMul(omega, omega), base)].map((y) => cxAdd(cx(shift), y));
        }
        else if (delta === 0) {
            const u = Math.cbrt(-q / 2);
            values = [cx(shift + 2 * u), cx(shift - u)];
        }
        else {
            const sq = cxSqrt(cx(delta));
            const u = cxCubert(cxAdd(cx(-q / 2), sq));
            const w = cxCubert(cxAdd(cx(-q / 2), cxScale(sq, -1)));
            const omega = cx(-1 / 2, Math.sqrt(3) / 2);
            const omega2 = cxMul(omega, omega);
            values = [
                cxAdd(u, w),
                cxAdd(cxMul(omega, u), cxMul(omega2, w)),
                cxAdd(cxMul(omega2, u), cxMul(omega, w)),
            ].map((y) => cxAdd(cx(shift), y));
        }
        exprs.forEach((e, i) => {
            out.push({ ...e, value: values[i], rational: null });
        });
    }
    return out;
}
// Substitute an eigenvalue expression into a polynomial in lambda
// (adjugate entries), as TeX and as text.
function substituteLambda(p, ev) {
    const terms = p.sortedTerms();
    if (!terms.length)
        return { tex: "0", text: "0" };
    const partsTex = [];
    const partsText = [];
    for (const [k, coeff] of terms) {
        const e = parseKey(k).get("lambda") ?? 0;
        const neg = coeff.sign() < 0;
        const abs = neg ? coeff.neg() : coeff;
        // The monomial may contain other (symbolic entry) variables
        // besides lambda; keep them, substituting only lambda.
        const rest = parseKey(k);
        rest.delete("lambda");
        const restPoly = new Poly();
        restPoly.terms.set(monoKey(rest), abs);
        const restTex = rest.size ? restPoly.tex() : "";
        const restText = rest.size ? restPoly.toString() : "";
        let bodyTex, bodyText;
        if (e === 0) {
            bodyTex = rest.size ? restTex : abs.tex();
            bodyText = rest.size ? restText : abs.toString();
        }
        else {
            const powTex = e === 1 ? `\\left(${ev.tex}\\right)` : `\\left(${ev.tex}\\right)^{${e}}`;
            const powText = e === 1 ? `(${ev.text})` : `(${ev.text})^${e}`;
            bodyTex = rest.size ? `${restTex}${powTex}` : abs.isOne() ? powTex : `${abs.tex()}${powTex}`;
            bodyText = rest.size ? `${restText}*${powText}` : abs.isOne() ? powText : `${abs}*${powText}`;
        }
        partsTex.push(partsTex.length === 0
            ? neg
                ? `-${bodyTex}`
                : bodyTex
            : neg
                ? `- ${bodyTex}`
                : `+ ${bodyTex}`);
        partsText.push(partsText.length === 0
            ? neg
                ? `-${bodyText}`
                : bodyText
            : neg
                ? `- ${bodyText}`
                : `+ ${bodyText}`);
    }
    return { tex: partsTex.join(" "), text: partsText.join(" ") };
}
function evalLambdaPoly(p, value) {
    let acc = cx(0);
    for (const [k, coeff] of p.terms) {
        const m = parseKey(k);
        const e = m.get("lambda") ?? 0;
        let term = cx(coeff.toNumber());
        if (m.get("i") === 1)
            term = cxMul(term, cx(0, 1));
        for (let i = 0; i < e; i++)
            term = cxMul(term, value);
        acc = cxAdd(acc, term);
    }
    return acc;
}
// Adjugate of A - lambda I (entries are polynomials in lambda); its
// columns are eigenvectors or zero.
function adjugate(rows) {
    const lambda = Poly.variable("lambda");
    const m = rows.map((row, i) => row.map((e, j) => (i === j ? e.sub(lambda) : e)));
    return m.map((_, i) => m.map((__, j) => {
        const minor = m.filter((_, r) => r !== j).map((row) => row.filter((_, c) => c !== i));
        const det = minor.length ? matrixDeterminant(minor) : Poly.constant(R1);
        return (i + j) % 2 ? det.neg() : det;
    }));
}
function numericEigen(rows) {
    const n = rows.length;
    const charPoly = characteristicPolynomial(rows);
    const coeffs = Array.from({ length: n + 1 }, () => R0);
    for (const [k, c] of charPoly.terms)
        coeffs[parseKey(k).get("lambda") ?? 0] = c;
    const values = numericEigenvalues(coeffs);
    const numeric = rows.map((row) => row.map((e) => e.constantValue()));
    const adj = adjugate(rows);
    const pairs = [];
    for (const ev of values) {
        const eigenvalue = {
            tex: ev.tex,
            text: ev.text,
            multiplicity: ev.multiplicity,
            approx: ev.value,
        };
        if (ev.rational !== null) {
            const shifted = numeric.map((row, i) => row.map((e, j) => (i === j ? e.sub(ev.rational) : e)));
            const basis = nullspaceBasis(shifted);
            for (const v of basis) {
                pairs.push({
                    eigenvalue,
                    eigenvector: {
                        tex: texMatrix(v.map((x) => [{ tex: x.tex() }])),
                        text: `[${v.map((x) => x.toString()).join(", ")}]`,
                        approx: v.map((x) => ({ re: x.toNumber(), im: 0 })),
                    },
                    note: "free variable set to 1",
                });
            }
            if (basis.length < ev.multiplicity && pairs.length)
                pairs[pairs.length - 1].note =
                    `free variable set to 1; geometric multiplicity ${basis.length} < algebraic ` +
                        `multiplicity ${ev.multiplicity} (defective, not diagonalizable)`;
        }
        else {
            // Choose the adjugate column of largest numeric norm.
            let best = 0, bestNorm = -1;
            for (let col = 0; col < n; col++) {
                let norm = 0;
                for (let i = 0; i < n; i++) {
                    const z = evalLambdaPoly(adj[i][col], ev.value);
                    norm += z.re * z.re + z.im * z.im;
                }
                if (norm > bestNorm) {
                    bestNorm = norm;
                    best = col;
                }
            }
            const vector = adj.map((row) => substituteLambda(row[best], eigenvalue));
            pairs.push({
                eigenvalue,
                eigenvector: {
                    tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
                    text: `[${vector.map((x) => x.text).join(", ")}]`,
                    approx: adj.map((row) => evalLambdaPoly(row[best], ev.value)),
                },
                note: "adjugate column, not normalized",
            });
        }
    }
    return {
        characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
        eigenvalues: values.map(({ tex, text, multiplicity, value }) => ({
            tex,
            text,
            multiplicity,
            approx: value,
        })),
        pairs,
    };
}
// Matrices with Gaussian-rational entries ([[i,0],[0,1]]): exact
// eigenvalues (quadratic formula / Cardano written out in the
// entries, sqrt of a Gaussian rational simplified when possible)
// with numeric approximations, eigenvectors as adjugate columns.
function complexEigen(rows) {
    const n = rows.length;
    const charPoly = characteristicPolynomial(rows);
    const entries = rows.map((row) => row.map((e) => gaussianValue(e)));
    const gAdd = (x, y) => ({
        re: x.re.add(y.re),
        im: x.im.add(y.im),
    });
    const gSub = (x, y) => ({
        re: x.re.sub(y.re),
        im: x.im.sub(y.im),
    });
    const gMul = (x, y) => ({
        re: x.re.mul(y.re).sub(x.im.mul(y.im)),
        im: x.re.mul(y.im).add(x.im.mul(y.re)),
    });
    const gNum = (x) => cx(x.re.toNumber(), x.im.toNumber());
    const eigenvalues = [];
    if (n === 1) {
        const e = entries[0][0];
        const f = formatGaussian(e);
        eigenvalues.push({ tex: f.tex, text: f.text, multiplicity: 1, value: gNum(e) });
    }
    else if (n === 2) {
        const [[a, b], [c, d]] = entries;
        const trace = gAdd(a, d);
        const disc = gAdd(gMul(gSub(a, d), gSub(a, d)), gMul(gMul(b, c), { re: Rat.of(4), im: R0 }));
        const two = { re: Rat.of(2), im: R0 };
        if (disc.re.isZero() && disc.im.isZero()) {
            const root = gaussianDiv(trace, two);
            const f = formatGaussian(root);
            eigenvalues.push({ tex: f.tex, text: f.text, multiplicity: 2, value: gNum(root) });
        }
        else {
            const root = sqrtGaussianValue(disc);
            const discNum = gNum(disc);
            const sqrtNum = cxSqrt(discNum);
            for (const sign of [1, -1]) {
                const value = cxScale(cxAdd(gNum(trace), cxScale(sqrtNum, sign)), 0.5);
                if (root !== null) {
                    const ev = gaussianDiv(sign > 0 ? gAdd(trace, root) : gSub(trace, root), two);
                    const f = formatGaussian(ev);
                    eigenvalues.push({ tex: f.tex, text: f.text, multiplicity: 1, value });
                }
                else {
                    const sqrtDisc = sqrtGaussianExact(disc);
                    const traceF = formatGaussian(trace);
                    eigenvalues.push({
                        tex: `\\frac{${traceF.tex} ${sign > 0 ? "+" : "-"} \\left(${sqrtDisc.tex}\\right)}{2}`,
                        text: `((${traceF.text}) ${sign > 0 ? "+" : "-"} (${sqrtDisc.text}))/2`,
                        multiplicity: 1,
                        value,
                    });
                }
            }
        }
    }
    else {
        // n === 3: Cardano written out in the characteristic
        // coefficients (Gaussian rationals), approximations by the same
        // formula over the complex numbers (cube roots chosen with
        // uv = -p/3, as the written form requires).
        const coeff = (e) => {
            const out = { re: R0, im: R0 };
            for (const [k, coeff] of charPoly.terms) {
                const m = parseKey(k);
                if ((m.get("lambda") ?? 0) !== e)
                    continue;
                if (m.get("i") === 1)
                    out.im = coeff;
                else
                    out.re = coeff;
            }
            return out;
        };
        const [c0, c1, c2, c3] = [coeff(0), coeff(1), coeff(2), coeff(3)];
        const exprs = cubicRootExpressions(gaussianPoly(c3), gaussianPoly(c2), gaussianPoly(c1), gaussianPoly(c0));
        const A = cxDiv(gNum(c2), gNum(c3)), B = cxDiv(gNum(c1), gNum(c3)), C = cxDiv(gNum(c0), gNum(c3));
        const p = cxSub(B, cxScale(cxMul(A, A), 1 / 3));
        const q = cxAdd(cxSub(cxScale(cxMul(cxMul(A, A), A), 2 / 27), cxScale(cxMul(A, B), 1 / 3)), C);
        const shift = cxScale(A, -1 / 3);
        const omega = cx(-0.5, Math.sqrt(3) / 2);
        const omega2 = cxMul(omega, omega);
        let values;
        if (p.re === 0 && p.im === 0) {
            const base = cxCubert(cxScale(q, -1));
            values = [base, cxMul(omega, base), cxMul(omega2, base)].map((y) => cxAdd(shift, y));
        }
        else {
            const delta = cxAdd(cxMul(cxScale(q, 0.5), cxScale(q, 0.5)), cxMul(cxMul(cxScale(p, 1 / 3), cxScale(p, 1 / 3)), cxScale(p, 1 / 3)));
            if (delta.re === 0 && delta.im === 0) {
                const u = cxCubert(cxScale(q, -0.5));
                values = [cxAdd(shift, cxScale(u, 2)), cxSub(shift, u)];
            }
            else {
                const u = cxCubert(cxAdd(cxScale(q, -0.5), cxSqrt(delta)));
                const v = cxDiv(cxScale(p, -1 / 3), u);
                values = [
                    cxAdd(u, v),
                    cxAdd(cxMul(omega, u), cxMul(omega2, v)),
                    cxAdd(cxMul(omega2, u), cxMul(omega, v)),
                ].map((y) => cxAdd(shift, y));
            }
        }
        exprs.forEach((e, i) => {
            eigenvalues.push({ ...e, value: values[i] });
        });
    }
    const adj = adjugate(rows);
    const pairs = eigenvalues.map((ev) => {
        const eigenvalue = {
            tex: ev.tex,
            text: ev.text,
            multiplicity: ev.multiplicity,
            approx: ev.value,
        };
        let best = 0, bestNorm = -1;
        for (let col = 0; col < n; col++) {
            let norm = 0;
            for (let i = 0; i < n; i++) {
                const z = evalLambdaPoly(adj[i][col], ev.value);
                norm += z.re * z.re + z.im * z.im;
            }
            if (norm > bestNorm) {
                bestNorm = norm;
                best = col;
            }
        }
        const vector = adj.map((row) => substituteLambda(row[best], eigenvalue));
        return {
            eigenvalue,
            eigenvector: {
                tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
                text: `[${vector.map((x) => x.text).join(", ")}]`,
                approx: adj.map((row) => evalLambdaPoly(row[best], ev.value)),
            },
            note: "adjugate column, not normalized",
        };
    });
    return {
        characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
        eigenvalues: eigenvalues.map(({ tex, text, multiplicity, value }) => ({
            tex,
            text,
            multiplicity,
            approx: value,
        })),
        pairs,
    };
}
function symbolicEigen(rows) {
    const n = rows.length;
    const charPoly = characteristicPolynomial(rows);
    const result = {
        characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
        eigenvalues: [],
        pairs: [],
    };
    if (n === 1) {
        const e = rows[0][0];
        const eigenvalue = { tex: e.tex(), text: e.toString(), multiplicity: 1 };
        result.eigenvalues = [eigenvalue];
        result.pairs = [{ eigenvalue, eigenvector: { tex: texMatrix([[{ tex: "1" }]]), text: "[1]" } }];
        return result;
    }
    if (n === 2) {
        const [[a, b], [c, d]] = rows;
        const trace = a.add(d);
        // (a - d)^2 + 4bc, the discriminant, in the entries themselves.
        const disc = a
            .sub(d)
            .pow(2)
            .add(b.mul(c).scale(Rat.of(4)));
        const adj = adjugate(rows);
        if (disc.isZero()) {
            const eigenvalue = {
                tex: `\\frac{${trace.tex()}}{2}`,
                text: `(${trace.toString()})/2`,
                multiplicity: 2,
            };
            const vector = adj.map((row) => substituteLambda(row[0], eigenvalue));
            result.eigenvalues = [eigenvalue];
            result.pairs = [
                {
                    eigenvalue,
                    eigenvector: {
                        tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
                        text: `[${vector.map((x) => x.text).join(", ")}]`,
                    },
                    note: "adjugate column, not normalized; if it is the zero vector the matrix is a " +
                        "scalar multiple of the identity or defective (geometric multiplicity 1)",
                },
            ];
            return result;
        }
        for (const sign of [1, -1]) {
            const eigenvalue = {
                tex: `\\frac{${trace.tex()} ${sign > 0 ? "+" : "-"} \\sqrt{${disc.tex()}}}{2}`,
                text: `((${trace.toString()}) ${sign > 0 ? "+" : "-"} sqrt(${disc.toString()}))/2`,
                multiplicity: 1,
            };
            const vector = adj.map((row) => substituteLambda(row[0], eigenvalue));
            result.eigenvalues.push(eigenvalue);
            result.pairs.push({
                eigenvalue,
                eigenvector: {
                    tex: texMatrix(vector.map((x) => [{ tex: x.tex }])),
                    text: `[${vector.map((x) => x.text).join(", ")}]`,
                },
                note: "adjugate column, not normalized; if it is the zero vector, use the other " +
                    "adjugate column instead",
            });
        }
        return result;
    }
    if (n === 3) {
        // Eigenvalues written out from the characteristic coefficients
        // (polynomials in the entries); eigenvectors would substitute
        // those expressions into the adjugate and are not written out.
        const coeff = (e) => {
            const out = new Poly();
            for (const [k, coeff] of charPoly.terms) {
                const m = parseKey(k);
                if ((m.get("lambda") ?? 0) !== e)
                    continue;
                m.delete("lambda");
                out.terms.set(monoKey(m), coeff);
            }
            return out;
        };
        const exprs = cubicRootExpressions(coeff(3), coeff(2), coeff(1), coeff(0));
        result.eigenvalues = exprs.map((e) => ({
            tex: e.tex,
            text: e.text,
            multiplicity: e.multiplicity,
        }));
        result.pairs = result.eigenvalues.map((eigenvalue) => ({
            eigenvalue,
            eigenvector: null,
            note: "eigenvector not written out for a symbolic 3x3 matrix",
        }));
        return result;
    }
    result.note = "eigenvalues and eigenvectors are not implemented for 4x4 matrices";
    return result;
}
export function eigen(rows) {
    const n = rows.length;
    if (n > 4 || rows.some((r) => r.length !== n))
        throw new CasError("matrix must be square, at most 4x4");
    const numeric = rows.every((row) => row.every((e) => e.constantValue() !== null));
    if (numeric && n <= 3)
        return numericEigen(rows);
    const gaussian = rows.every((row) => row.every((e) => gaussianValue(e) !== null));
    if (gaussian && n <= 3)
        return complexEigen(rows);
    if (numeric) {
        const charPoly = characteristicPolynomial(rows);
        return {
            characteristicPolynomial: { tex: polyTex(charPoly), text: charPoly.toString() },
            eigenvalues: [],
            pairs: [],
            note: "eigenvalues and eigenvectors are not implemented for 4x4 matrices",
        };
    }
    return symbolicEigen(rows);
}
function matrixTex(rows) {
    return `\\begin{pmatrix}${rows.map((r) => r.map((e) => e.tex()).join(" & ")).join(" \\\\ ")}\\end{pmatrix}`;
}
function matrixText(rows) {
    return `[[${rows.map((r) => r.map((e) => e.toString()).join(",")).join("],[")}]]`;
}
function parseMatrixLiteral(s) {
    const rows = splitTop(s.slice(1, -1)).map((row) => {
        const r = row.trim();
        if (!r.startsWith("[") || !r.endsWith("]"))
            throw new CasError("matrix input looks like [[1,2],[3,4]]");
        return splitTop(r.slice(1, -1)).map((e) => toPoly(parse(e.trim())));
    });
    const cols = rows[0]?.length ?? 0;
    if (rows.length > 4 || cols > 4 || rows.some((r) => r.length !== cols))
        throw new CasError("matrix must be at most 4x4 with equal row lengths");
    return rows;
}
function matInverse(rows) {
    const n = rows.length;
    if (rows.some((r) => r.length !== n))
        throw new CasError("inverse needs a square matrix");
    const det = matrixDeterminant(rows).constantValue();
    if (det === null || det.isZero())
        throw new CasError("matrix is not invertible (determinant is zero or symbolic)");
    // Adjugate of A itself: cofactors transposed, divided by det.
    return rows.map((_, i) => rows.map((__, j) => {
        const minor = rows.filter((_, r) => r !== j).map((row) => row.filter((_, c) => c !== i));
        const cof = minor.length ? matrixDeterminant(minor) : Poly.constant(R1);
        const signed = (i + j) % 2 ? cof.neg() : cof;
        return signed.scale(R1.div(det));
    }));
}
function matMul(a, b) {
    if ((a[0]?.length ?? 0) !== b.length)
        throw new CasError("matrix dimensions do not match for multiplication");
    return a.map((row) => b[0].map((_, j) => row.reduce((acc, e, k) => acc.add(e.mul(b[k][j])), Poly.zero())));
}
export function evalMatrixExpression(input) {
    if (!input.includes("[["))
        return null;
    let pos = 0;
    const skip = () => {
        while (input[pos] === " ")
            pos++;
    };
    const peek = () => {
        skip();
        return input[pos] ?? "";
    };
    const shape = (rows) => `${rows.length}x${rows[0]?.length ?? 0}`;
    const addSub = (x, y, sign) => {
        if (x.kind === "scalar" && y.kind === "scalar")
            return { kind: "scalar", v: sign > 0 ? x.v.add(y.v) : x.v.sub(y.v) };
        if (x.kind !== "matrix" || y.kind !== "matrix" || shape(x.rows) !== shape(y.rows))
            throw new CasError("matrix dimensions do not match for addition/subtraction");
        return {
            kind: "matrix",
            rows: x.rows.map((row, i) => row.map((e, j) => (sign > 0 ? e.add(y.rows[i][j]) : e.sub(y.rows[i][j])))),
        };
    };
    const mul = (x, y) => {
        if (x.kind === "scalar" && y.kind === "scalar")
            return { kind: "scalar", v: x.v.mul(y.v) };
        if (x.kind === "scalar" && y.kind === "matrix")
            return { kind: "matrix", rows: y.rows.map((r) => r.map((e) => e.mul(x.v))) };
        if (x.kind === "matrix" && y.kind === "scalar")
            return { kind: "matrix", rows: x.rows.map((r) => r.map((e) => e.mul(y.v))) };
        if (x.kind === "matrix" && y.kind === "matrix")
            return { kind: "matrix", rows: matMul(x.rows, y.rows) };
        throw new CasError("invalid matrix multiplication");
    };
    function expr() {
        let v = term();
        for (;;) {
            const c = peek();
            if (c === "+" || c === "-") {
                pos++;
                v = addSub(v, term(), c === "+" ? 1 : -1);
            }
            else
                return v;
        }
    }
    function term() {
        let v = factor();
        for (;;) {
            const c = peek();
            if (c === "*") {
                pos++;
                v = mul(v, factor());
            }
            else if (c === "/") {
                pos++;
                const d = factor();
                if (d.kind !== "scalar")
                    throw new CasError("cannot divide by a matrix");
                const dc = d.v.constantValue();
                if (dc === null || dc.isZero())
                    throw new CasError("division by a zero/symbolic scalar");
                v = mul(v, { kind: "scalar", v: Poly.constant(R1.div(dc)) });
            }
            else if (c === "[" || c === "(" || /[0-9a-zA-Z]/.test(c)) {
                v = mul(v, factor());
            }
            else
                return v;
        }
    }
    function factor() {
        const c = peek();
        if (c === "-") {
            pos++;
            return mul({ kind: "scalar", v: Poly.constant(R1.neg()) }, factor());
        }
        if (c === "+") {
            pos++;
            return factor();
        }
        let v = atom();
        if (peek() === "^") {
            pos++;
            const e = factor();
            if (e.kind !== "scalar")
                throw new CasError("matrix exponent must be a scalar");
            const ec = e.v.constantValue();
            if (ec === null || ec.d !== 1n || ec.n > 10n || ec.n < -10n)
                throw new CasError("matrix exponent must be an integer between -10 and 10");
            const n = Number(ec.n);
            if (v.kind === "scalar") {
                let acc = Poly.constant(R1);
                for (let i = 0; i < Math.abs(n); i++)
                    acc = acc.mul(v.v);
                if (n < 0) {
                    const cst = acc.constantValue();
                    if (cst === null || cst.isZero())
                        throw new CasError("negative scalar power");
                    acc = Poly.constant(R1.div(cst));
                }
                return { kind: "scalar", v: acc };
            }
            const rows = v.rows;
            if (rows.some((r) => r.length !== rows.length))
                throw new CasError("matrix power needs a square matrix");
            let base = n < 0 ? matInverse(rows) : rows;
            let acc = rows.map((row, i) => row.map((_, j) => Poly.constant(i === j ? R1 : R0)));
            for (let i = 0; i < Math.abs(n); i++)
                acc = matMul(acc, base);
            v = { kind: "matrix", rows: acc };
        }
        return v;
    }
    function atom() {
        const c = peek();
        if (c === "[") {
            // Balanced matrix literal.
            let depth = 0;
            const start = pos;
            while (pos < input.length) {
                if (input[pos] === "[")
                    depth++;
                else if (input[pos] === "]" && --depth === 0) {
                    pos++;
                    break;
                }
                pos++;
            }
            return { kind: "matrix", rows: parseMatrixLiteral(input.slice(start, pos)) };
        }
        if (c === "(") {
            pos++;
            const v = expr();
            if (peek() !== ")")
                throw new CasError("missing closing parenthesis");
            pos++;
            return v;
        }
        const match = /^[0-9]+(?:\.[0-9]+)?|^[a-zA-Z]/.exec(input.slice(pos));
        if (!match)
            throw new CasError(`unexpected character in matrix expression: ${c}`);
        pos += match[0].length;
        return { kind: "scalar", v: toPoly(parse(match[0])) };
    }
    const v = expr();
    if (peek() !== "")
        throw new CasError("unexpected trailing input in matrix expression");
    if (v.kind !== "matrix")
        return null;
    return { rows: v.rows, tex: matrixTex(v.rows), text: matrixText(v.rows) };
}
