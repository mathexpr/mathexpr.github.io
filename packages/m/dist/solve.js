// Solving algebraic equations diff = 0 for one unknown, with
// symbolic coefficients: linear and quadratic by formula, cubic by
// Cardano's formula with auxiliary quantities defined first (a single
// nested-radical expression would be unreadable). Numeric
// coefficients get exact rational roots factored out first; a numeric
// cubic with no rational root falls back to Cardano with exact
// rational p, q, Delta. The quartic formula (Ferrari) is not
// implemented; degree >= 5 has no general solution by radicals
// (Abel-Ruffini). Both facts are stated in the result instead of
// silently omitting it.
import { findRationalRoot } from "./factor.js";
import { monoKey, parseKey, Poly } from "./poly.js";
import { R0, Rat } from "./rat.js";
import { quadraticRoots } from "./symbolic.js";
// Coefficient of v^e in p, as a polynomial in the remaining variables.
function coeffIn(p, v, e) {
    const out = new Poly();
    for (const [k, c] of p.terms) {
        const m = parseKey(k);
        if ((m.get(v) ?? 0) !== e)
            continue;
        m.delete(v);
        out.terms.set(monoKey(m), c);
    }
    return out;
}
function degreeIn(p, v) {
    let d = 0;
    for (const k of p.terms.keys())
        d = Math.max(d, parseKey(k).get(v) ?? 0);
    return d;
}
const factorTex = (p) => (p.terms.size > 1 ? `\\left(${p.tex()}\\right)` : p.tex());
const factorText = (p) => (p.terms.size > 1 ? `(${p.toString()})` : p.toString());
// num/den for coefficient polynomials, simplified when den is a
// constant (1, -1, or a sign-normalized fraction).
function ratioTex(num, den) {
    if (num.isZero())
        return "0";
    const dc = den.constantValue();
    if (dc !== null) {
        if (dc.isOne())
            return num.tex();
        if (dc.n === -1n && dc.d === 1n)
            return num.neg().tex();
        return dc.sign() < 0
            ? `\\frac{${num.neg().tex()}}{${dc.neg().tex()}}`
            : `\\frac{${num.tex()}}{${dc.tex()}}`;
    }
    return `\\frac{${num.tex()}}{${den.tex()}}`;
}
function ratioText(num, den) {
    if (num.isZero())
        return "0";
    const dc = den.constantValue();
    if (dc !== null) {
        if (dc.isOne())
            return num.toString();
        if (dc.n === -1n && dc.d === 1n)
            return num.neg().toString();
        return dc.sign() < 0
            ? `${factorText(num.neg())}/${dc.neg().toString()}`
            : `${factorText(num)}/${dc.toString()}`;
    }
    return `${factorText(num)}/${factorText(den)}`;
}
// Cardano's formula for a monic cubic x^3 + A x^2 + B x + C with
// symbolic A, B, C given as TeX/text definitions of alpha, beta,
// gamma. Greek letters cannot collide with input variables (single
// Latin letters); p, q, u, v get a subscript if the input uses them.
function cardanoSymbolic(v, a, b, c, d, vars) {
    const name = (base) => vars.includes(base) ? { tex: `${base}_{1}`, text: `${base}_1` } : { tex: base, text: base };
    const p = name("p"), q = name("q"), u = name("u"), w = name("v");
    const note = a.constantValue() !== null
        ? { tex: "", text: "" }
        : {
            tex: ` \\quad \\left(${a.tex()} \\ne 0\\right)`,
            text: ` (assuming ${a.toString()} != 0)`,
        };
    const tex = [
        `\\alpha = ${ratioTex(b, a)},\\quad \\beta = ${ratioTex(c, a)},\\quad \\gamma = ${ratioTex(d, a)}${note.tex}`,
        `${p.tex} = \\beta - \\frac{\\alpha^{2}}{3},\\quad ${q.tex} = \\frac{2\\alpha^{3}}{27} - \\frac{\\alpha\\beta}{3} + \\gamma,\\quad \\Delta = \\left(\\frac{${q.tex}}{2}\\right)^{2} + \\left(\\frac{${p.tex}}{3}\\right)^{3}`,
        `${u.tex} = \\sqrt[3]{-\\frac{${q.tex}}{2} + \\sqrt{\\Delta}},\\quad ${w.tex} = \\sqrt[3]{-\\frac{${q.tex}}{2} - \\sqrt{\\Delta}} \\quad \\left(${u.tex}${w.tex} = -\\frac{${p.tex}}{3}\\right)`,
        `${v} = ${u.tex} + ${w.tex} - \\frac{\\alpha}{3},\\quad ${v} = \\omega ${u.tex} + \\omega^{2} ${w.tex} - \\frac{\\alpha}{3},\\quad ${v} = \\omega^{2} ${u.tex} + \\omega ${w.tex} - \\frac{\\alpha}{3}`,
        `\\omega = e^{2\\pi i/3} = \\frac{-1 + \\sqrt{-3}}{2}`,
    ].join(" \\\\ ");
    const text = [
        `alpha = ${ratioText(b, a)}, beta = ${ratioText(c, a)}, gamma = ${ratioText(d, a)}${note.text}`,
        `${p.text} = beta - alpha^2/3, ${q.text} = 2alpha^3/27 - alpha*beta/3 + gamma, Delta = (${q.text}/2)^2 + (${p.text}/3)^3`,
        `${u.text} = cubert(-${q.text}/2 + sqrt(Delta)), ${w.text} = cubert(-${q.text}/2 - sqrt(Delta)) (${u.text}*${w.text} = -${p.text}/3)`,
        `${v} = ${u.text} + ${w.text} - alpha/3, ${v} = omega*${u.text} + omega^2*${w.text} - alpha/3, ${v} = omega^2*${u.text} + omega*${w.text} - alpha/3`,
        `omega = e^(2pi i/3) = (-1 + sqrt(-3))/2`,
    ].join("; ");
    return { tex: `\\begin{aligned}${tex}\\end{aligned}`, text };
}
// Cardano with exact rational p, q, Delta for a numeric cubic with
// no rational root. coeffs are ascending: d + c x + b x^2 + a x^3.
function cardanoNumeric(v, coeffs) {
    const [d, c, b, a] = coeffs;
    const A = b.div(a), B = c.div(a), C = d.div(a);
    const p = B.sub(A.mul(A).div(Rat.of(3)));
    const q = A.pow(3)
        .mul(Rat.of(2))
        .div(Rat.of(27))
        .sub(A.mul(B).div(Rat.of(3)))
        .add(C);
    const delta = q
        .div(Rat.of(2))
        .pow(2)
        .add(p.div(Rat.of(3)).pow(3));
    const shift = A.div(Rat.of(3)).neg();
    const shiftTex = shift.isZero()
        ? ""
        : shift.sign() > 0
            ? ` + ${shift.tex()}`
            : ` - ${shift.neg().tex()}`;
    const shiftText = shift.isZero() ? "" : shift.sign() > 0 ? ` + ${shift}` : ` - ${shift.neg()}`;
    const omegaTex = `\\omega = e^{2\\pi i/3} = \\frac{-1 + \\sqrt{-3}}{2}`;
    const omegaText = `omega = e^(2pi i/3) = (-1 + sqrt(-3))/2`;
    if (p.isZero()) {
        // Depressed cubic y^3 + q = 0: roots are cube roots of -q.
        const rootTex = `\\sqrt[3]{${q.neg().tex()}}`;
        const rootText = `cubert(${q.neg()})`;
        return {
            tex: `\\begin{aligned}${v} = ${rootTex}${shiftTex},\\quad ${v} = \\omega ${rootTex}${shiftTex},\\quad ${v} = \\omega^{2} ${rootTex}${shiftTex} \\\\ ${omegaTex}\\end{aligned}`,
            text: `${v} = ${rootText}${shiftText}, ${v} = omega*${rootText}${shiftText}, ${v} = omega^2*${rootText}${shiftText}; ${omegaText}`,
        };
    }
    const halfQ = q.div(Rat.of(2));
    if (delta.isZero()) {
        // Multiple root: u = v = cubert(-q/2).
        const uTex = `\\sqrt[3]{${halfQ.neg().tex()}}`;
        const uText = `cubert(${halfQ.neg()})`;
        return {
            tex: `\\begin{aligned}u = ${uTex} \\\\ ${v} = 2u${shiftTex},\\quad ${v} = -u${shiftTex} \\text{ (double root)}\\end{aligned}`,
            text: `u = ${uText}; ${v} = 2u${shiftText}, ${v} = -u${shiftText} (double root)`,
        };
    }
    const tex = [
        `p = ${p.tex()},\\quad q = ${q.tex()},\\quad \\Delta = ${delta.tex()}`,
        `u = \\sqrt[3]{${halfQ.neg().tex()} + \\sqrt{${delta.tex()}}},\\quad v = \\sqrt[3]{${halfQ.neg().tex()} - \\sqrt{${delta.tex()}}} \\quad \\left(uv = -\\frac{p}{3}\\right)`,
        `${v} = u + v${shiftTex},\\quad ${v} = \\omega u + \\omega^{2} v${shiftTex},\\quad ${v} = \\omega^{2} u + \\omega v${shiftTex}`,
        omegaTex,
    ].join(" \\\\ ");
    const text = [
        `p = ${p}, q = ${q}, Delta = ${delta}`,
        `u = cubert(${halfQ.neg()} + sqrt(${delta})), v = cubert(${halfQ.neg()} - sqrt(${delta})) (u*v = -p/3)`,
        `${v} = u + v${shiftText}, ${v} = omega*u + omega^2*v${shiftText}, ${v} = omega^2*u + omega*v${shiftText}`,
        omegaText,
    ].join("; ");
    return { tex: `\\begin{aligned}${tex}\\end{aligned}`, text };
}
// Exact roots of a numeric-coefficient polynomial in v (ascending
// coefficients): rational roots factored out, a remaining quadratic
// by formula, a remaining cubic (only when the whole equation is
// cubic) by Cardano. A remaining factor of degree >= 3 in a higher
// equation is reported, not silently dropped.
export function numericRoots(coeffsIn, v) {
    let coeffs = [...coeffsIn];
    while (coeffs.length > 1 && coeffs[coeffs.length - 1].isZero())
        coeffs.pop();
    const rational = [];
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
        const ex = rational.find((f) => f.root.n === root.n && f.root.d === root.d);
        if (ex)
            ex.mult++;
        else
            rational.push({ root, mult: 1 });
    }
    const parts = rational.map(({ root, mult }) => ({
        tex: `${v} = ${root.tex()}${mult > 1 ? ` \\text{ (${mult === 2 ? "double" : mult === 3 ? "triple" : `${mult}-fold`} root)}` : ""}`,
        text: `${v} = ${root}${mult > 1 ? ` (${mult === 2 ? "double" : mult === 3 ? "triple" : `${mult}-fold`} root)` : ""}`,
    }));
    const remDeg = coeffs.length - 1;
    if (remDeg === 1) {
        const root = coeffs[0].neg().div(coeffs[1]);
        parts.push({ tex: `${v} = ${root.tex()}`, text: `${v} = ${root}` });
    }
    else if (remDeg === 2) {
        const rem = new Poly();
        coeffs.forEach((c, e) => {
            if (!c.isZero())
                rem.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c);
        });
        const roots = quadraticRoots(rem, v);
        if (roots)
            parts.push({ tex: roots, text: roots });
    }
    else if (remDeg === 3) {
        const cardano = cardanoNumeric(v, coeffs);
        if (!parts.length)
            return { ...cardano, complete: true };
        return {
            tex: `${parts.map((s) => s.tex).join(",\\quad ")},\\quad ${cardano.tex}`,
            text: `${parts.map((s) => s.text).join(", ")}; ${cardano.text}`,
            complete: true,
        };
    }
    else if (remDeg >= 4) {
        const note = remDeg === 4
            ? "remaining quartic factor: solvable by radicals (Ferrari's method), formula not implemented"
            : `remaining factor of degree ${remDeg}: no general solution by radicals (Abel-Ruffini)`;
        parts.push({ tex: `\\text{${note}}`, text: note });
        return {
            tex: parts.map((s) => s.tex).join(",\\quad "),
            text: parts.map((s) => s.text).join("; "),
            complete: false,
        };
    }
    return {
        tex: parts.map((s) => s.tex).join(",\\quad "),
        text: parts.map((s) => s.text).join(", "),
        complete: true,
    };
}
// Solve diff = 0 for one unknown, with symbolic coefficients. The
// unknown is x when present, else the unique highest-degree variable.
// A non-constant leading coefficient is assumed nonzero, and the
// assumption is stated in the result.
export function symbolicSolve(diff) {
    const vars = diff.variables().filter((v) => /^[a-zA-Z]$/.test(v));
    if (!vars.length || diff.variables().length !== vars.length)
        return null;
    let unknown = vars.includes("x") ? "x" : null;
    if (unknown === null) {
        const degrees = vars.map((v) => degreeIn(diff, v));
        const max = Math.max(...degrees);
        if (max >= 1 && degrees.filter((d) => d === max).length === 1)
            unknown = vars[degrees.indexOf(max)];
    }
    if (unknown === null)
        return null;
    const deg = degreeIn(diff, unknown);
    const assume = (a) => a.constantValue() !== null
        ? { tex: "", text: "" }
        : {
            tex: ` \\quad \\left(${a.tex()} \\ne 0\\right)`,
            text: ` (assuming ${a.toString()} != 0)`,
        };
    if (deg === 1) {
        const a = coeffIn(diff, unknown, 1), b = coeffIn(diff, unknown, 0);
        const negB = b.neg();
        const ac = a.constantValue(), bc = negB.constantValue();
        const exact = ac !== null && bc !== null && !ac.isZero() ? bc.div(ac) : null;
        const rhsTex = exact !== null
            ? exact.tex()
            : a.tex() === "1"
                ? negB.tex()
                : `\\frac{${negB.tex()}}{${a.tex()}}`;
        const rhsText = exact !== null
            ? exact.toString()
            : a.toString() === "1"
                ? negB.toString()
                : `(${negB.toString()})/(${a.toString()})`;
        const note = assume(a);
        return {
            tex: `${unknown} = ${rhsTex}${note.tex}`,
            text: `${unknown} = ${rhsText}${note.text}`,
        };
    }
    if (deg === 2) {
        const a = coeffIn(diff, unknown, 2), b = coeffIn(diff, unknown, 1), c = coeffIn(diff, unknown, 0);
        if (vars.length === 1) {
            const roots = quadraticRoots(diff, unknown);
            return roots ? { tex: roots, text: roots } : null;
        }
        const disc = b.mul(b).sub(a.mul(c).scale(Rat.of(4)));
        const negB = b.neg();
        const negBTex = negB.terms.size > 1 ? `\\left(${negB.tex()}\\right)` : negB.tex();
        const denom = a.scale(Rat.of(2)).tex();
        const note = assume(a);
        if (disc.isZero()) {
            return {
                tex: `${unknown} = \\frac{${negBTex}}{${denom}}${note.tex}`,
                text: `${unknown} = (${negB.toString()})/(${a.scale(Rat.of(2)).toString()})${note.text}`,
            };
        }
        // Discriminant in the conventional order b^2 - 4ac, not the
        // polynomial sort order (-4ac + b^2).
        const bSqTex = b.isZero() ? "" : b.tex() === "1" ? "1" : `${factorTex(b)}^{2}`;
        const acTex = a.tex() === "1" && c.tex() === "1"
            ? "4"
            : a.tex() === "1"
                ? `4${factorTex(c)}`
                : c.tex() === "1"
                    ? `4${factorTex(a)}`
                    : `4${factorTex(a)}${factorTex(c)}`;
        const discTex = bSqTex ? `${bSqTex} - ${acTex}` : `-${acTex}`;
        const discText = b.isZero()
            ? `-4${factorText(a)}${factorText(c)}`
            : `${factorText(b)}^2 - 4${a.toString() === "1" ? "" : factorText(a)}${c.toString() === "1" ? "" : factorText(c)}`;
        return {
            tex: `${unknown} = \\frac{${negBTex} \\pm \\sqrt{${discTex}}}{${denom}}${note.tex}`,
            text: `${unknown} = (${negB.toString()} +/- sqrt(${discText}))/(${a.scale(Rat.of(2)).toString()})${note.text}`,
        };
    }
    if (deg === 3) {
        const a = coeffIn(diff, unknown, 3), b = coeffIn(diff, unknown, 2), c = coeffIn(diff, unknown, 1), d = coeffIn(diff, unknown, 0);
        const numeric = [a, b, c, d].map((p) => p.constantValue());
        if (numeric.every((x) => x !== null)) {
            // Ascending coefficients d, c, b, a.
            const [na, nb, nc, nd] = numeric;
            return numericRoots([nd, nc, nb, na], unknown);
        }
        return cardanoSymbolic(unknown, a, b, c, d, vars);
    }
    if (deg >= 4) {
        // Numeric coefficients: rational roots and a remaining quadratic
        // are still exact; the rest is stated, not dropped.
        const coeffs = [];
        let numeric = true;
        for (let e = 0; e <= deg; e++) {
            const cv = coeffIn(diff, unknown, e).constantValue();
            if (cv === null) {
                numeric = false;
                break;
            }
            coeffs.push(cv);
        }
        if (numeric)
            return numericRoots(coeffs, unknown);
        const note = deg === 4
            ? "quartic equation: solvable by radicals (Ferrari's method), formula not implemented"
            : `degree ${deg} equation: no general solution by radicals (Abel-Ruffini)`;
        return { tex: `\\text{${note}}`, text: note };
    }
    return null;
}
