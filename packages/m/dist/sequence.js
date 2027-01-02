// Sequence identification: a comma-separated list of exact rational
// terms, optionally ending in "...", identified as a polynomial,
// geometric, factorial-like, Catalan, or linear-recurrence sequence,
// with a closed form, the recurrence, and the next terms. The first
// given term is a_0. A finite list never determines a unique
// sequence; the identification is the simplest form fitting every
// given term, and the pods say so.
import { tick } from "./budget.js";
import { toPoly } from "./convert.js";
import { parse } from "./parser.js";
import { R0, R1, Rat } from "./rat.js";
// Top-level comma-separated exact rational terms, or null when the
// input is not a sequence list. An ellipsis is optional when at
// least four terms are given.
export function parseSequence(input) {
    const body = input.trim();
    if (body.startsWith("[[") || /^solve\(/i.test(body))
        return null;
    const parts = [];
    let depth = 0, cur = "";
    for (const ch of body) {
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
    if (parts.length < 3)
        return null;
    let ellipsis = false;
    if (parts.at(-1).trim() === "...") {
        ellipsis = true;
        parts.pop();
    }
    if (parts.length < 3 || (!ellipsis && parts.length < 4))
        return null;
    const terms = [];
    for (const part of parts) {
        if (!part.trim())
            return null;
        try {
            const value = toPoly(parse(part.trim())).constantValue();
            if (value === null)
                return null;
            terms.push(value);
        }
        catch {
            return null;
        }
    }
    return terms;
}
// ---------- formatting ----------
const ratTex = (r) => r.tex();
const ratText = (r) => (r.d === 1n ? `${r.n}` : `(${r})`);
// Join signed terms: each entry is [isNegative, texBody, textBody]
// with bodies written for the absolute value.
function joinTerms(terms) {
    const kept = terms.filter(([, tex]) => tex !== "");
    if (!kept.length)
        return { tex: "0", text: "0" };
    let tex = "", text = "";
    kept.forEach(([neg, t, x], i) => {
        if (i === 0) {
            tex = neg ? `-${t}` : t;
            text = neg ? `-${x}` : x;
        }
        else {
            tex += neg ? ` - ${t}` : ` + ${t}`;
            text += neg ? ` - ${x}` : ` + ${x}`;
        }
    });
    return { tex, text };
}
// coeff * factor, with coeff 1 / -1 absorbed into the sign.
function coeffTerm(coeff, factorTex, factorText) {
    if (coeff.isZero())
        return [false, "", ""];
    const abs = coeff.sign() < 0 ? coeff.neg() : coeff;
    if (!factorTex)
        return [coeff.sign() < 0, ratTex(abs), ratText(abs)];
    if (abs.isOne())
        return [coeff.sign() < 0, factorTex, factorText];
    return [
        coeff.sign() < 0,
        /^[0-9]/.test(factorTex) ? `${ratTex(abs)}\\cdot ${factorTex}` : `${ratTex(abs)}${factorTex}`,
        `${ratText(abs)}*${factorText}`,
    ];
}
const aTex = (sub) => `a_{${sub}}`;
const initialTex = (terms, count) => terms
    .slice(0, count)
    .map((t, i) => `${aTex(`${i}`)} = ${ratTex(t)}`)
    .join(",\\quad ");
const initialText = (terms, count) => terms
    .slice(0, count)
    .map((t, i) => `a_${i} = ${ratText(t)}`)
    .join(", ");
// ---------- exact rational linear algebra ----------
function solveLinear(matrix, rhs) {
    const n = rhs.length;
    const rows = matrix.map((row, i) => [...row, rhs[i]]);
    for (let col = 0; col < n; col++) {
        tick();
        let piv = col;
        while (piv < n && rows[piv][col].isZero())
            piv++;
        if (piv === n)
            return null;
        [rows[col], rows[piv]] = [rows[piv], rows[col]];
        const pv = rows[col][col];
        rows[col] = rows[col].map((x) => x.div(pv));
        for (let r = 0; r < n; r++) {
            if (r === col || rows[r][col].isZero())
                continue;
            const f = rows[r][col];
            rows[r] = rows[r].map((x, j) => x.sub(f.mul(rows[col][j])));
        }
    }
    return rows.map((row) => row[n]);
}
const binomSmall = (n, k) => {
    let r = 1n;
    for (let i = 1; i <= k; i++)
        r = (r * BigInt(n - k + i)) / BigInt(i);
    return new Rat(r);
};
// sqrt(|r|) = coeff * sqrt(radicand), square factors extracted.
function sqrtParts(r) {
    let rest = (r.n < 0n ? -r.n : r.n) * r.d;
    let extracted = 1n;
    for (let i = 2n; i * i <= rest && i <= 1000000n; i += i === 2n ? 1n : 2n) {
        tick();
        while (rest % (i * i) === 0n) {
            rest /= i * i;
            extracted *= i;
        }
    }
    return { coeff: new Rat(extracted, r.d), radicand: rest };
}
export function identifySequence(terms) {
    return (polynomialSequence(terms) ??
        geometricSequence(terms) ??
        factorialSequence(terms) ??
        catalanSequence(terms) ??
        derangementSequence(terms) ??
        linearRecurrenceSequence(terms));
}
export function sequencePods(input, terms) {
    const inputPod = {
        title: "Input",
        tex: `${terms.map(ratTex).join(", ")}, \\ldots`,
        text: input.trim(),
    };
    const id = identifySequence(terms);
    if (id === null)
        return [
            inputPod,
            {
                title: "Sequence identification",
                tex: "\\text{no closed form or linear recurrence identified from these terms}",
                text: "no closed form or linear recurrence identified from these terms",
                note: `a_0 is the first given term; ${terms.length} terms given`,
            },
        ];
    const pods = [inputPod];
    if (id.name)
        pods.push({
            title: "Sequence identification",
            tex: `\\text{${id.name}}`,
            text: id.name,
        });
    pods.push({
        title: "Closed form",
        tex: id.closedTex,
        text: id.closedText,
        note: `a_0 is the first given term; identified from ${terms.length} given terms (a finite list does not determine a unique sequence)`,
    }, { title: "Recurrence relation", tex: id.recurrenceTex, text: id.recurrenceText }, {
        title: "Next terms",
        tex: id.next.map(ratTex).join(", "),
        text: id.next.map((t) => `${t}`).join(", "),
    });
    return pods;
}
// ---------- polynomial sequences (finite differences) ----------
function polynomialSequence(terms) {
    let diffs = [...terms];
    for (let degree = 0; degree <= 6; degree++) {
        if (diffs.every((d) => d.n === diffs[0].n && d.d === diffs[0].d)) {
            // A degree-d fit needs at least d + 3 terms to be an
            // identification rather than interpolation through the points.
            if (terms.length < degree + 3 && degree > 0)
                return null;
            const coeffs = solveLinear(Array.from({ length: degree + 1 }, (_, n) => Array.from({ length: degree + 1 }, (_, e) => Rat.of(n).pow(e))), terms.slice(0, degree + 1));
            if (coeffs === null)
                return null;
            const valueAt = (n) => coeffs.reduce((s, c, e) => s.add(c.mul(Rat.of(n).pow(e))), R0);
            if (!terms.every((t, n) => valueAt(n).sub(t).isZero()))
                return null;
            const closed = joinTerms(coeffs
                .map((c, e) => coeffTerm(c, e === 0 ? "" : e === 1 ? "n" : `n^{${e}}`, e === 0 ? "" : e === 1 ? "n" : `n^${e}`))
                .reverse());
            let recurrenceTex, recurrenceText;
            if (degree === 0) {
                recurrenceTex = `${aTex("n")} = ${aTex("n-1")},\\quad ${initialTex(terms, 1)}`;
                recurrenceText = `a_n = a_{n-1}, ${initialText(terms, 1)}`;
            }
            else if (degree === 1) {
                const d = terms[1].sub(terms[0]);
                const rhs = joinTerms([[false, aTex("n-1"), "a_{n-1}"], coeffTerm(d, "", "")]);
                recurrenceTex = `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, 1)}`;
                recurrenceText = `a_n = ${rhs.text}, ${initialText(terms, 1)}`;
            }
            else {
                // (1 - shift)^(degree+1) annihilates a degree-d polynomial.
                const rhs = joinTerms(Array.from({ length: degree + 1 }, (_, i) => {
                    const k = i + 1;
                    const c = binomSmall(degree + 1, k);
                    return coeffTerm(k % 2 ? c : c.neg(), aTex(`n-${k}`), `a_{n-${k}}`);
                }));
                recurrenceTex = `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, degree + 1)}`;
                recurrenceText = `a_n = ${rhs.text}, ${initialText(terms, degree + 1)}`;
            }
            return {
                closedTex: `${aTex("n")} = ${closed.tex}`,
                closedText: `a_n = ${closed.text}`,
                recurrenceTex,
                recurrenceText,
                next: [0, 1, 2].map((i) => valueAt(terms.length + i)),
            };
        }
        if (diffs.length < 3)
            return null;
        diffs = diffs.slice(1).map((d, i) => d.sub(diffs[i]));
    }
    return null;
}
// ---------- geometric sequences ----------
function geometricSequence(terms) {
    if (terms[0].isZero())
        return null;
    const r = terms[1].div(terms[0]);
    if (!terms.every((t, n) => t.sub(terms[0].mul(r.pow(n))).isZero()))
        return null;
    const baseTex = r.sign() < 0 || r.d !== 1n ? `\\left(${ratTex(r)}\\right)` : ratTex(r);
    const baseText = r.sign() < 0 || r.d !== 1n ? `(${r})` : `${r}`;
    const closed = coeffTerm(terms[0], `${baseTex}^{n}`, `${baseText}^n`);
    const closedJoined = joinTerms([closed]);
    const rhs = joinTerms([coeffTerm(r, aTex("n-1"), "a_{n-1}")]);
    return {
        closedTex: `${aTex("n")} = ${closedJoined.tex}`,
        closedText: `a_n = ${closedJoined.text}`,
        recurrenceTex: `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, 1)}`,
        recurrenceText: `a_n = ${rhs.text}, ${initialText(terms, 1)}`,
        next: [0, 1, 2].map((i) => terms[0].mul(r.pow(terms.length + i))),
    };
}
// ---------- factorial-like sequences: a_n = a_0 (n+b)!/b! ----------
function factorialSequence(terms) {
    if (terms.some((t) => t.isZero()))
        return null;
    // ratios a_n/a_{n-1} = n + b for an integer b >= 0
    const bRat = terms[1].div(terms[0]).sub(R1);
    if (bRat.d !== 1n || bRat.sign() < 0 || bRat.n > 1000n)
        return null;
    const b = Number(bRat.n);
    for (let n = 1; n < terms.length; n++)
        if (!terms[n].sub(terms[n - 1].mul(Rat.of(n + b))).isZero())
            return null;
    let factB = 1n;
    for (let i = 2; i <= b; i++)
        factB *= BigInt(i);
    const coeff = terms[0].div(new Rat(factB));
    const factTex = b === 0 ? "n!" : `\\left(n + ${b}\\right)!`;
    const factText = b === 0 ? "n!" : `(n + ${b})!`;
    const closed = joinTerms([coeffTerm(coeff, factTex, factText)]);
    const next = [];
    let last = terms.at(-1);
    for (let i = 0; i < 3; i++) {
        last = last.mul(Rat.of(terms.length + i + b));
        next.push(last);
    }
    return {
        closedTex: `${aTex("n")} = ${closed.tex}`,
        closedText: `a_n = ${closed.text}`,
        recurrenceTex: `${aTex("n")} = ${b === 0 ? "n" : `\\left(n + ${b}\\right)`}${aTex("n-1")},\\quad ${initialTex(terms, 1)}`,
        recurrenceText: `a_n = ${b === 0 ? "n" : `(n + ${b})`}*a_{n-1}, ${initialText(terms, 1)}`,
        next,
    };
}
// ---------- Catalan numbers, up to a constant factor ----------
function catalanSequence(terms) {
    const catalan = (n) => {
        let r = 1n;
        for (let i = 1; i <= n; i++)
            r = (r * BigInt(n + i)) / BigInt(i);
        return new Rat(r, BigInt(n + 1));
    };
    if (terms[0].isZero())
        return null;
    const scale = terms[0];
    if (!terms.every((t, n) => t.sub(scale.mul(catalan(n))).isZero()))
        return null;
    const bodyTex = "\\frac{\\binom{2n}{n}}{n + 1}";
    const bodyText = "binom(2n, n)/(n + 1)";
    const closed = joinTerms([coeffTerm(scale, bodyTex, bodyText)]);
    return {
        name: scale.isOne() ? "Catalan numbers" : undefined,
        closedTex: `${aTex("n")} = ${closed.tex}`,
        closedText: `a_n = ${closed.text}`,
        recurrenceTex: `${aTex("n")} = \\sum_{k=0}^{n-1} ${aTex("k")}${aTex("n-1-k")},\\quad ${initialTex(terms, 1)}`,
        recurrenceText: `a_n = sum_{k=0}^{n-1} a_k*a_{n-1-k}, ${initialText(terms, 1)}`,
        next: [0, 1, 2].map((i) => scale.mul(catalan(terms.length + i))),
    };
}
// ---------- derangements (subfactorials), up to scale and shift ----------
function derangementSequence(terms) {
    const subfactorial = (n) => {
        // !n = n * !(n-1) + (-1)^n, !0 = 1
        let value = 1n;
        for (let k = 1; k <= n; k++)
            value = BigInt(k) * value + (k % 2 ? -1n : 1n);
        return new Rat(value);
    };
    for (let b = 0; b <= 3; b++) {
        const firstNonZero = terms.findIndex((t) => !t.isZero());
        if (firstNonZero < 0)
            return null;
        const base = subfactorial(firstNonZero + b);
        if (base.isZero())
            continue;
        const scale = terms[firstNonZero].div(base);
        if (!terms.every((t, n) => t.sub(scale.mul(subfactorial(n + b))).isZero()))
            continue;
        const shiftedTex = b === 0 ? "n" : `\\left(n + ${b}\\right)`;
        const shiftedText = b === 0 ? "n" : `(n + ${b})`;
        const sumTex = `\\sum_{k=0}^{${b === 0 ? "n" : `n + ${b}`}} \\frac{\\left(-1\\right)^{k}}{k!}`;
        const sumText = `sum_{k=0}^{${b === 0 ? "n" : `n + ${b}`}} (-1)^k/k!`;
        const bodyTex = `${shiftedTex}!\\left(${sumTex}\\right)`;
        const bodyText = `${shiftedText}!*(${sumText})`;
        const closed = joinTerms([coeffTerm(scale, bodyTex, bodyText)]);
        const signTex = b % 2 ? "-\\left(-1\\right)^{n}" : "\\left(-1\\right)^{n}";
        const signText = b % 2 ? "-(-1)^n" : "(-1)^n";
        const recurrence = joinTerms([
            [false, `${shiftedTex}${aTex("n-1")}`, `${shiftedText}*a_{n-1}`],
            coeffTerm(scale, signTex, signText),
        ]);
        return {
            name: scale.isOne() && b === 0 ? "Derangements (subfactorial numbers)" : undefined,
            closedTex: `${aTex("n")} = ${closed.tex}`,
            closedText: `a_n = ${closed.text}`,
            recurrenceTex: `${aTex("n")} = ${recurrence.tex},\\quad ${initialTex(terms, 1)}`,
            recurrenceText: `a_n = ${recurrence.text}, ${initialText(terms, 1)}`,
            next: [0, 1, 2].map((i) => scale.mul(subfactorial(terms.length + i + b))),
        };
    }
    return null;
}
// ---------- linear recurrences with constant coefficients ----------
function linearRecurrenceSequence(terms) {
    for (let order = 2; order <= 4; order++) {
        if (terms.length < 2 * order + 1)
            continue;
        const coeffs = solveLinear(Array.from({ length: order }, (_, i) => {
            const n = order + i;
            return Array.from({ length: order }, (_, k) => terms[n - 1 - k]);
        }), terms.slice(order, 2 * order));
        if (coeffs === null)
            continue;
        const valueAt = (seq, n) => coeffs.reduce((s, c, k) => s.add(c.mul(seq[n - 1 - k])), R0);
        if (!terms.every((t, n) => n < order || valueAt(terms, n).sub(t).isZero()))
            continue;
        const seq = [...terms];
        const next = [];
        for (let i = 0; i < 3; i++) {
            const value = valueAt(seq, seq.length);
            seq.push(value);
            next.push(value);
        }
        const rhs = joinTerms(coeffs.map((c, k) => coeffTerm(c, aTex(`n-${k + 1}`), `a_{n-${k + 1}}`)));
        const closed = order === 2
            ? closedFormOrder2(terms, coeffs[0], coeffs[1])
            : generatingFunctionForm(terms, coeffs);
        return {
            name: sequenceName(terms, coeffs),
            closedTex: closed.tex,
            closedText: closed.text,
            recurrenceTex: `${aTex("n")} = ${rhs.tex},\\quad ${initialTex(terms, order)}`,
            recurrenceText: `a_n = ${rhs.text}, ${initialText(terms, order)}`,
            next,
        };
    }
    return null;
}
function sequenceName(terms, coeffs) {
    const eq = (r, n) => r.n === BigInt(n) && r.d === 1n;
    if (coeffs.length !== 2)
        return undefined;
    const [u, v] = coeffs;
    if (eq(u, 1) && eq(v, 1)) {
        if (eq(terms[0], 1) && eq(terms[1], 1))
            return "Fibonacci numbers";
        if (eq(terms[0], 0) && eq(terms[1], 1))
            return "Fibonacci numbers";
        if (eq(terms[0], 2) && eq(terms[1], 1))
            return "Lucas numbers";
    }
    if (eq(u, 2) && eq(v, 1) && eq(terms[0], 0) && eq(terms[1], 1))
        return "Pell numbers";
    return undefined;
}
// a_n = [x^n] P(x)/(1 - c_1 x - ... - c_k x^k), P from the initials.
function generatingFunctionForm(terms, coeffs) {
    const order = coeffs.length;
    const p = [];
    for (let n = 0; n < order; n++) {
        let value = terms[n];
        for (let k = 1; k <= n; k++)
            value = value.sub(coeffs[k - 1].mul(terms[n - k]));
        p.push(value);
    }
    const poly = (cs, sign) => joinTerms(cs.map((c, e) => coeffTerm(sign(c), e === 0 ? "" : e === 1 ? "x" : `x^{${e}}`, e === 0 ? "" : e === 1 ? "x" : `x^${e}`)));
    const numerator = poly(p, (c) => c);
    const denominator = poly([R1, ...coeffs], (c) => c);
    // denominator is 1 - c_1 x - ...: rebuild with negated coefficients
    const den = joinTerms([
        [false, "1", "1"],
        ...coeffs.map((c, k) => coeffTerm(c.neg(), k === 0 ? "x" : `x^{${k + 1}}`, k === 0 ? "x" : `x^${k + 1}`)),
    ]);
    void denominator;
    return {
        tex: `${aTex("n")} = \\left[x^{n}\\right] \\frac{${numerator.tex}}{${den.tex}}`,
        text: `a_n = [x^n] (${numerator.text})/(${den.text})`,
    };
}
// Closed form for a_n = u a_{n-1} + v a_{n-2}: Binet-style, with the
// characteristic roots and coefficients written out in full (no
// auxiliary constant such as phi left undefined).
function closedFormOrder2(terms, u, v) {
    const [a0, a1] = terms;
    const disc = u.mul(u).add(v.mul(Rat.of(4)));
    const { coeff: sqrtCoeff, radicand } = sqrtParts(disc);
    if (radicand === 1n) {
        // Rational roots (disc >= 0 here, since radicand 1 with a
        // negative discriminant means disc = -coeff^2, handled below).
        if (disc.sign() >= 0) {
            const s = sqrtCoeff;
            const r1 = u.add(s).div(Rat.of(2));
            const r2 = u.sub(s).div(Rat.of(2));
            if (r1.sub(r2).isZero()) {
                if (r1.isZero())
                    return {
                        tex: `${aTex("n")} = \\begin{cases}${ratTex(a0)} & n = 0\\\\${ratTex(a1)} & n = 1\\\\0 & n \\ge 2\\end{cases}`,
                        text: `a_n = ${a0} (n = 0), ${a1} (n = 1), 0 (n >= 2)`,
                    };
                const bCoeff = a1.div(r1).sub(a0);
                const inner = joinTerms([coeffTerm(a0, "", ""), coeffTerm(bCoeff, "n", "n")]);
                const baseTex = r1.sign() < 0 || r1.d !== 1n ? `\\left(${ratTex(r1)}\\right)` : ratTex(r1);
                const baseText = r1.sign() < 0 || r1.d !== 1n ? `(${r1})` : `${r1}`;
                return {
                    tex: `${aTex("n")} = \\left(${inner.tex}\\right)${baseTex}^{n}`,
                    text: `a_n = (${inner.text})*${baseText}^n`,
                };
            }
            const bigA = a1.sub(a0.mul(r2)).div(r1.sub(r2));
            const bigB = a0.sub(bigA);
            const term = (c, r) => {
                const baseTex = r.sign() < 0 || r.d !== 1n ? `\\left(${ratTex(r)}\\right)` : ratTex(r);
                const baseText = r.sign() < 0 || r.d !== 1n ? `(${r})` : `${r}`;
                return coeffTerm(c, `${baseTex}^{n}`, `${baseText}^n`);
            };
            const joined = joinTerms([term(bigA, r1), term(bigB, r2)]);
            return { tex: `${aTex("n")} = ${joined.tex}`, text: `a_n = ${joined.text}` };
        }
    }
    // Irrational or complex roots r = (u +/- sqrt(disc))/2, written
    // with sqrt(disc) = sqrtCoeff*sqrt(radicand) (times i if disc < 0).
    const imag = disc.sign() < 0;
    const sqrtTex = imag
        ? radicand === 1n
            ? "i"
            : `i\\sqrt{${radicand}}`
        : radicand === 1n
            ? ""
            : `\\sqrt{${radicand}}`;
    const sqrtText = imag
        ? radicand === 1n
            ? "i"
            : `i*sqrt(${radicand})`
        : radicand === 1n
            ? ""
            : `sqrt(${radicand})`;
    // Root (u + s)/2 and (u - s)/2 where s = sqrtCoeff * sqrtTex.
    const root = (plus) => {
        // (2 + 2 sqrt(2))/2 is written 1 + sqrt(2): cancel a common
        // integer factor of u, sqrtCoeff, and the denominator 2.
        let uRoot = u, sRoot = sqrtCoeff, denRoot = 2n;
        if (u.d === 1n && sqrtCoeff.d === 1n) {
            const g = [u.n < 0n ? -u.n : u.n, sqrtCoeff.n, 2n].reduce((x, y) => {
                let a = x, b = y;
                while (b)
                    [a, b] = [b, a % b];
                return a;
            });
            if (g > 1n) {
                uRoot = new Rat(u.n / g);
                sRoot = new Rat(sqrtCoeff.n / g);
                denRoot = 2n / g;
            }
        }
        const sTerm = coeffTerm(sRoot, sqrtTex, sqrtText);
        const inner = joinTerms([
            coeffTerm(uRoot, "", ""),
            plus ? sTerm : [!sTerm[0], sTerm[1], sTerm[2]],
        ]);
        if (denRoot === 1n)
            return { tex: `\\left(${inner.tex}\\right)`, text: `(${inner.text})` };
        if (u.isZero()) {
            const half = coeffTerm(sqrtCoeff.div(Rat.of(2)), sqrtTex, sqrtText);
            const joined = joinTerms([plus ? half : [!half[0], half[1], half[2]]]);
            return { tex: `\\left(${joined.tex}\\right)`, text: `(${joined.text})` };
        }
        return {
            tex: `\\left(\\frac{${inner.tex}}{2}\\right)`,
            text: `((${inner.text})/2)`,
        };
    };
    const r1 = root(true), r2 = root(false);
    // Fibonacci recurrence: Binet's formula in the F_n basis,
    // a_n = a_0 F_{n+1} + (a_1 - a_0) F_n with
    // F_m = (r_1^m - r_2^m)/sqrt(5), unless the coefficients collapse
    // to the Lucas form r_1^n + r_2^n.
    const alpha = a0.div(Rat.of(2));
    const beta = a1.sub(a0.mul(u).div(Rat.of(2))).div(disc);
    if (u.isOne() && v.isOne() && !beta.isZero()) {
        const binet = (shift) => {
            const exp = shift === 0 ? "n" : `n + ${shift}`;
            return {
                tex: `\\frac{${r1.tex}^{${exp}} - ${r2.tex}^{${exp}}}{\\sqrt{5}}`,
                text: `(${r1.text}^(${exp}) - ${r2.text}^(${exp}))/sqrt(5)`,
            };
        };
        const joined = joinTerms([
            coeffTerm(a0, binet(1).tex, binet(1).text),
            coeffTerm(a1.sub(a0), binet(0).tex, binet(0).text),
        ]);
        return { tex: `${aTex("n")} = ${joined.tex}`, text: `a_n = ${joined.text}` };
    }
    // General coefficients A = alpha + beta*sqrt(disc), B = alpha - ...
    const betaScaled = beta.mul(sqrtCoeff);
    const coeff = (plus) => {
        const sTerm = coeffTerm(betaScaled, sqrtTex, sqrtText);
        const terms = [
            coeffTerm(alpha, "", ""),
            plus ? sTerm : [!sTerm[0], sTerm[1], sTerm[2]],
        ];
        const kept = terms.filter(([, tex]) => tex !== "");
        if (kept.length === 1) {
            const [neg, tex, text] = kept[0];
            // A coefficient of 1 is absorbed into the root power.
            return tex === "1" ? { neg, tex: "", text: "" } : { neg, tex, text };
        }
        const joined = joinTerms(terms);
        return { neg: false, tex: `\\left(${joined.tex}\\right)`, text: `(${joined.text})` };
    };
    const bigA = coeff(true), bigB = coeff(false);
    const joined = joinTerms([
        [
            bigA.neg,
            `${bigA.tex}${r1.tex}^{n}`,
            bigA.text ? `${bigA.text}*${r1.text}^n` : `${r1.text}^n`,
        ],
        [
            bigB.neg,
            `${bigB.tex}${r2.tex}^{n}`,
            bigB.text ? `${bigB.text}*${r2.text}^n` : `${r2.text}^n`,
        ],
    ]);
    return { tex: `${aTex("n")} = ${joined.tex}`, text: `a_n = ${joined.text}` };
}
