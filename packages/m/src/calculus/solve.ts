// Solving algebraic equations diff = 0 for one unknown, with
// symbolic coefficients: linear and quadratic by formula, cubic by
// Cardano's formula written out in full. No auxiliary variables are
// introduced: each root is written as unknown = expression using
// only the coefficients present in the input (and numbers, arithmetic
// and radicals), however long that expression becomes. Numeric
// coefficients get exact rational roots factored out first; a numeric
// cubic with no rational root falls back to the same written-out
// Cardano form. The quartic formula (Ferrari) is likewise written
// out in full; degree >= 5 has no general solution by radicals
// (Abel-Ruffini). Both facts are stated in the result instead of
// silently omitting it.
import { formatGaussian, gaussianDiv, gaussianValue } from "../numeric/complex.ts";
import { findRationalRoot } from "../algebra/factor.ts";
import { monoKey, parseKey, Poly } from "../algebra/poly.ts";
import { R0, Rat } from "../algebra/rat.ts";
import { quadraticRoots } from "./symbolic.ts";

export interface Solution {
  tex: string;
  text: string;
}

// Break one long solution TeX line at suitable + / - points
// (shallow nesting first) into aligned rows, so it wraps within
// itself at an appropriate position instead of overflowing.
// MathJax automatic line breaking does not do this reliably.
function breakLongTexRows(line: string): string[] {
  const LIMIT = 40;
  if (line.length <= LIMIT) return [line.replace(" = ", " &= ")];
  // Candidate break positions: + or - at nesting depth === 0,
  // not in an exponent/subscript.
  const candidates: number[] = [];
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    if (line.startsWith("\\left", i)) depth++;
    else if (line.startsWith("\\right", i)) depth--;
    else if (line[i] === "{") depth++;
    else if (line[i] === "}") depth--;
    else if (
      (line[i] === "+" || line[i] === "-") &&
      depth === 0 &&
      i > 0 &&
      !"^{_".includes(line[i - 1]!)
    )
      candidates.push(i);
  }
  const rows: string[] = [];
  let start = 0;
  while (line.length - start > LIMIT) {
    const usable = candidates.filter((i) => i > start && i - start <= LIMIT);
    const at = usable.length ? usable[usable.length - 1]! : candidates.find((i) => i > start);
    if (at === undefined) break;
    rows.push(line.slice(start, at).trimEnd());
    start = at;
  }
  rows.push(line.slice(start).trim());
  if (rows.length === 1) return [line.replace(" = ", " &= ")];
  const first = rows[0]!.replace(" = ", " &= ");
  const rest = rows.slice(1).map((r) => `&\\quad ${r}`);
  return [first, ...rest];
}

// One solution per line, all in a single aligned LaTeX formula:
// each long solution breaks into aligned rows within itself, and
// the line breaks between solutions are kept as aligned rows.
// Text is newline-separated lines. A \pm pair counts as two
// solutions and is always written out as two lines.
export function solutionFromLines(texLines: string[], textLines: string[]): Solution {
  const rows = texLines.flatMap(breakLongTexRows);
  return {
    tex:
      rows.length === 1
        ? texLines[0]!
        : `\\begin{aligned}${rows.join(" \\\\ ")}\\end{aligned}`,
    text: textLines.join("\n"),
  };
}

// Symbolic leading coefficient assumption, as its own first
// line: "a != 0," before the roots, never a trailing parenthesis.
function assumption(a: Poly): { tex: string; text: string } | null {
  const ag = gaussianValue(a);
  if (ag !== null && (!ag.re.isZero() || !ag.im.isZero())) return null;
  return { tex: `${a.tex()} \\ne 0,`, text: `${a.toString()} != 0,` };
}
function withAssumption(a: Poly, sol: Solution): Solution {
  const note = assumption(a);
  if (!note) return sol;
  // The assumption is the first row of the same aligned formula.
  const tex = sol.tex.startsWith("\\begin{aligned}")
    ? sol.tex.replace("\\begin{aligned}", `\\begin{aligned}${note.tex} \\\\ `)
    : `\\begin{aligned}${note.tex} \\\\ ${sol.tex.replace(" = ", " &= ")}\\end{aligned}`;
  return { tex, text: `${note.text}\n${sol.text}` };
}

// Coefficient of v^e in p, as a polynomial in the remaining variables.
function coeffIn(p: Poly, v: string, e: number): Poly {
  const out = new Poly();
  for (const [k, c] of p.terms) {
    const m = parseKey(k);
    if ((m.get(v) ?? 0) !== e) continue;
    m.delete(v);
    out.terms.set(monoKey(m), c);
  }
  return out;
}
function degreeIn(p: Poly, v: string): number {
  let d = 0;
  for (const k of p.terms.keys()) d = Math.max(d, parseKey(k).get(v) ?? 0);
  return d;
}
const factorTex = (p: Poly): string => (p.terms.size > 1 ? `\\left(${p.tex()}\\right)` : p.tex());
const factorText = (p: Poly): string => (p.terms.size > 1 ? `(${p.toString()})` : p.toString());

// num/den for coefficient polynomials, simplified when both are
// constant (exact rational) or the denominator is constant.
function ratioTex(num: Poly, den: Poly): string {
  if (num.isZero()) return "0";
  const ng = gaussianValue(num),
    dg = gaussianValue(den);
  if (ng !== null && dg !== null && (!dg.re.isZero() || !dg.im.isZero()))
    return formatGaussian(gaussianDiv(ng, dg)).tex;
  const nc = num.constantValue(),
    dc = den.constantValue();
  if (nc !== null && dc !== null) return nc.div(dc).tex();
  if (dc !== null) {
    if (dc.isOne()) return num.tex();
    if (dc.n === -1n && dc.d === 1n) return num.neg().tex();
    return dc.sign() < 0
      ? `\\frac{${num.neg().tex()}}{${dc.neg().tex()}}`
      : `\\frac{${num.tex()}}{${dc.tex()}}`;
  }
  if (den.tex() === "1") return num.tex();
  return `\\frac{${num.tex()}}{${den.tex()}}`;
}
function ratioText(num: Poly, den: Poly): string {
  if (num.isZero()) return "0";
  const ng = gaussianValue(num),
    dg = gaussianValue(den);
  if (ng !== null && dg !== null && (!dg.re.isZero() || !dg.im.isZero()))
    return formatGaussian(gaussianDiv(ng, dg)).text;
  const nc = num.constantValue(),
    dc = den.constantValue();
  if (nc !== null && dc !== null) return nc.div(dc).toString();
  if (dc !== null) {
    if (dc.isOne()) return num.toString();
    if (dc.n === -1n && dc.d === 1n) return num.neg().toString();
    return dc.sign() < 0
      ? `(${num.neg().toString()})/(${dc.neg().toString()})`
      : `(${num.toString()})/(${dc.toString()})`;
  }
  if (den.toString() === "1") return num.toString();
  return `(${num.toString()})/(${den.toString()})`;
}

// Cardano's formula for a x^3 + b x^2 + c x + d = 0, written out in
// full in the coefficients a, b, c, d themselves: no auxiliary
// variables (no alpha/beta/gamma/p/q/Delta/u/v/omega) are introduced.
// With P = 3ac - b^2 and Q = 2b^3 - 9abc + 27a^2d (both substituted
// into the output, never named), the depressed cubic obtained by
// x -> x - b/(3a) has p = P/(3a^2), q = Q/(27a^3), and the roots are
// -b/(3a) plus the two cube roots of -Q/(54a^3) +/- sqrt((Q/(54a^3))^2
// + (P/(9a^2))^3), combined with the primitive cube roots of unity
// (-1 +/- sqrt(-3))/2 written out likewise. At most three roots are
// listed, each as unknown = expression.
export interface RootExpression {
  tex: string;
  text: string;
  multiplicity: number;
}

export function cubicRootExpressions(a: Poly, b: Poly, c: Poly, d: Poly): RootExpression[] {
  const P = a.mul(c).scale(Rat.of(3)).sub(b.mul(b));
  const Q = b
    .pow(3)
    .scale(Rat.of(2))
    .sub(a.mul(b).mul(c).scale(Rat.of(9)))
    .add(a.pow(2).mul(d).scale(Rat.of(27)));
  const shiftTex = b.isZero() ? "" : `${ratioTex(b.neg(), a.scale(Rat.of(3)))} + `;
  const shiftText = b.isZero() ? "" : `${ratioText(b.neg(), a.scale(Rat.of(3)))} + `;
  const omegaTex = `\\frac{-1 + \\sqrt{-3}}{2}`;
  const omega2Tex = `\\frac{-1 - \\sqrt{-3}}{2}`;
  const omegaText = `((-1 + sqrt(-3))/2)`;
  const omega2Text = `((-1 - sqrt(-3))/2)`;
  const finish = (rootsTex: string[], rootsText: string[]): RootExpression[] =>
    rootsTex.map((tex, i) => ({ tex, text: rootsText[i]!, multiplicity: 1 }));
  if (P.isZero() && Q.isZero()) {
    // Triple root at -b/(3a).
    const rootTex = b.isZero() ? "0" : ratioTex(b.neg(), a.scale(Rat.of(3)));
    const rootText = b.isZero() ? "0" : ratioText(b.neg(), a.scale(Rat.of(3)));
    return [{ tex: rootTex, text: rootText, multiplicity: 3 }];
  }
  if (P.isZero()) {
    // Depressed cubic y^3 + Q/(27a^3) = 0: cube roots of -Q/(27a^3).
    const baseTex = `\\sqrt[3]{${ratioTex(Q.neg(), a.pow(3).scale(Rat.of(27)))}}`;
    const baseText = `cubert(${ratioText(Q.neg(), a.pow(3).scale(Rat.of(27)))})`;
    return finish(
      [
        `${shiftTex}${baseTex}`,
        `${shiftTex}${omegaTex}\\left(${baseTex}\\right)`,
        `${shiftTex}${omega2Tex}\\left(${baseTex}\\right)`,
      ],
      [
        `${shiftText}${baseText}`,
        `${shiftText}${omegaText}*(${baseText})`,
        `${shiftText}${omega2Text}*(${baseText})`,
      ],
    );
  }
  const halfTex = ratioTex(Q.neg(), a.pow(3).scale(Rat.of(54)));
  const halfText = ratioText(Q.neg(), a.pow(3).scale(Rat.of(54)));
  // (Q^2 + 4P^3) / (2916 a^6) is the Cardano discriminant; when it
  // vanishes identically there is a double root.
  const discNum = Q.mul(Q).add(P.pow(3).scale(Rat.of(4)));
  if (discNum.isZero()) {
    const uTex = `\\sqrt[3]{${halfTex}}`;
    const uText = `cubert(${halfText})`;
    return [
      { tex: `${shiftTex}2${uTex}`, text: `${shiftText}2*(${uText})`, multiplicity: 1 },
      { tex: `${shiftTex}-${uTex}`, text: `${shiftText}-(${uText})`, multiplicity: 2 },
    ];
  }
  const pTex = ratioTex(P, a.pow(2).scale(Rat.of(9)));
  const pText = ratioText(P, a.pow(2).scale(Rat.of(9)));
  const discTex = `\\left(${halfTex}\\right)^{2} + \\left(${pTex}\\right)^{3}`;
  const discText = `(${halfText})^2 + (${pText})^3`;
  const uTex = `\\sqrt[3]{${halfTex} + \\sqrt{${discTex}}}`;
  const wTex = `\\sqrt[3]{${halfTex} - \\sqrt{${discTex}}}`;
  const uText = `cubert(${halfText} + sqrt(${discText}))`;
  const wText = `cubert(${halfText} - sqrt(${discText}))`;
  return finish(
    [
      `${shiftTex}${uTex} + ${wTex}`,
      `${shiftTex}${omegaTex}\\left(${uTex}\\right) + ${omega2Tex}\\left(${wTex}\\right)`,
      `${shiftTex}${omega2Tex}\\left(${uTex}\\right) + ${omegaTex}\\left(${wTex}\\right)`,
    ],
    [
      `${shiftText}${uText} + ${wText}`,
      `${shiftText}${omegaText}*(${uText}) + ${omega2Text}*(${wText})`,
      `${shiftText}${omega2Text}*(${uText}) + ${omegaText}*(${wText})`,
    ],
  );
}

// Ferrari's formula for a x^4 + b x^3 + c x^2 + d x + e = 0,
// written out in full in the coefficients: no auxiliary variables
// are introduced in the output. Internally, with
// P = 8ac - 3b^2, Q = b^3 - 4abc + 8a^2d,
// R = -3b^4 + 16ab^2c - 64a^2bd + 256a^3e (all substituted),
// the depressed quartic y^4 + py^2 + qy + r (y = x + b/(4a)) has
// p = P/(8a^2), q = Q/(8a^3), r = R/(256a^4). The resolvent
// cubic S^3 + 2P S^2 + (P^2 - R) S - 8Q^2 = 0 (S = 8a^2 s^2)
// gives s, and the roots are -b/(4a) + (-/+ s +/- sqrt(...))/2.
function quarticRootExpressions(a: Poly, b: Poly, c: Poly, d: Poly, e: Poly): RootExpression[] {
  const P = a
    .mul(c)
    .scale(Rat.of(8))
    .sub(b.mul(b).scale(Rat.of(3)));
  const Q = b
    .pow(3)
    .sub(a.mul(b).mul(c).scale(Rat.of(4)))
    .add(a.pow(2).mul(d).scale(Rat.of(8)));
  const R = b
    .pow(4)
    .scale(Rat.of(-3))
    .add(a.mul(b.pow(2)).mul(c).scale(Rat.of(16)))
    .sub(a.pow(2).mul(b).mul(d).scale(Rat.of(64)))
    .add(a.pow(3).mul(e).scale(Rat.of(256)));
  const shiftTex = b.isZero() ? "" : `${ratioTex(b.neg(), a.scale(Rat.of(4)))} + `;
  const shiftText = b.isZero() ? "" : `${ratioText(b.neg(), a.scale(Rat.of(4)))} + `;
  if (Q.isZero()) {
    // Biquadratic depressed quartic: y^2 = (-p +/- sqrt(p^2 - 4r))/2.
    const pTex = ratioTex(P, a.pow(2).scale(Rat.of(8)));
    const pText = ratioText(P, a.pow(2).scale(Rat.of(8)));
    const discTex = `\\left(${pTex}\\right)^{2} - 4\\left(${ratioTex(R, a.pow(4).scale(Rat.of(256)))}\\right)`;
    const discText = `(${pText})^2 - 4*(${ratioText(R, a.pow(4).scale(Rat.of(256)))})`;
    const roots: RootExpression[] = [];
    for (const sign of ["+", "-"]) {
      const innerTex = `\\frac{-\\left(${pTex}\\right) ${sign} \\sqrt{${discTex}}}{2}`;
      const innerText = `(-(${pText}) ${sign} sqrt(${discText}))/2`;
      roots.push(
        {
          tex: `${shiftTex}\\sqrt{${innerTex}}`,
          text: `${shiftText}sqrt(${innerText})`,
          multiplicity: 1,
        },
        {
          tex: `${shiftTex}-\\sqrt{${innerTex}}`,
          text: `${shiftText}-sqrt(${innerText})`,
          multiplicity: 1,
        },
      );
    }
    return roots;
  }
  const S = cubicRootExpressions(
    Poly.constant(Rat.of(1)),
    P.scale(Rat.of(2)),
    P.mul(P).sub(R),
    Q.mul(Q).scale(Rat.of(-8)),
  )[0]!;
  const aSqTex = a.tex() === "1" ? "" : `${factorTex(a)}^{2}`;
  const aSqText = a.toString() === "1" ? "" : `(${a.toString()})^2`;
  const sTex = `\\sqrt{\\frac{${S.tex}}{8${aSqTex}}}`;
  const sText = `sqrt((${S.text})/(8${aSqText ? `*${aSqText}` : ""}))`;
  const mTex = `\\frac{${S.tex} + ${P.tex()}}{16${aSqTex}}`;
  const mText = `((${S.text}) + (${P.toString()}))/(16${aSqText ? `*${aSqText}` : ""})`;
  // q/(2s), with q = Q/(8a^3).
  const aCubeTex = a.tex() === "1" ? "" : `${factorTex(a)}^{3}`;
  const aCubeText = a.toString() === "1" ? "" : `(${a.toString()})^3`;
  const tTex = `\\frac{${Q.tex()}}{16${aCubeTex}\\left(${sTex}\\right)}`;
  const tText = `(${Q.toString()})/(16${aCubeText ? `*${aCubeText}` : ""}*(${sText}))`;
  const roots: RootExpression[] = [];
  for (const sgn of [1, -1]) {
    // y^2 + sgn*s*y + m - sgn*q/(2s) = 0
    const discTex = `\\left(${sTex}\\right)^{2} - 4\\left(${mTex} ${sgn === 1 ? "-" : "+"} ${tTex}\\right)`;
    const discText = `(${sText})^2 - 4*((${mText}) ${sgn === 1 ? "-" : "+"} (${tText}))`;
    for (const pm of ["+", "-"]) {
      roots.push({
        tex: `${shiftTex}\\frac{${sgn === 1 ? "-" : ""}${sTex} ${pm} \\sqrt{${discTex}}}{2}`,
        text: `${shiftText}(${sgn === 1 ? "-" : ""}(${sText}) ${pm} sqrt(${discText}))/2`,
        multiplicity: 1,
      });
    }
  }
  return roots;
}

function ferrariExpanded(v: string, a: Poly, b: Poly, c: Poly, d: Poly, e: Poly): Solution {
  const roots = quarticRootExpressions(a, b, c, d, e);
  const texLines = roots.map((r) => `${v} = ${r.tex}`);
  const textLines = roots.map((r) => `${v} = ${r.text}`);
  return withAssumption(a, solutionFromLines(texLines, textLines));
}

function cardanoExpanded(v: string, a: Poly, b: Poly, c: Poly, d: Poly): Solution {
  const roots = cubicRootExpressions(a, b, c, d);
  const multTex = (m: number): string =>
    m === 2 ? " \\text{ (double root)}" : m === 3 ? " \\text{ (triple root)}" : "";
  const multText = (m: number): string =>
    m === 2 ? " (double root)" : m === 3 ? " (triple root)" : "";
  const texLines = roots.map((r) => `${v} = ${r.tex}${multTex(r.multiplicity)}`);
  const textLines = roots.map((r) => `${v} = ${r.text}${multText(r.multiplicity)}`);
  return withAssumption(a, solutionFromLines(texLines, textLines));
}

// Exact roots of a numeric-coefficient polynomial in v (ascending
// coefficients): rational roots factored out, a remaining quadratic
// by formula, a remaining cubic (only when the whole equation is
// cubic) by Cardano. A remaining factor of degree >= 3 in a higher
// equation is reported, not silently dropped.
export function numericRoots(coeffsIn: Rat[], v: string): Solution & { complete: boolean } {
  let coeffs = [...coeffsIn];
  while (coeffs.length > 1 && coeffs[coeffs.length - 1]!.isZero()) coeffs.pop();
  const rational: { root: Rat; mult: number }[] = [];
  while (coeffs.length > 1) {
    const root = findRationalRoot(coeffs);
    if (root === null) break;
    const deg = coeffs.length - 1;
    const next: Rat[] = Array.from({ length: deg }, () => R0);
    let carry = R0;
    for (let i = deg; i >= 1; i--) {
      carry = coeffs[i]!.add(carry.mul(root));
      next[i - 1] = carry;
    }
    coeffs = next;
    const ex = rational.find((f) => f.root.n === root.n && f.root.d === root.d);
    if (ex) ex.mult++;
    else rational.push({ root, mult: 1 });
  }
  const texLines: string[] = [];
  const textLines: string[] = [];
  for (const { root, mult } of rational) {
    const label = mult === 2 ? "double" : mult === 3 ? "triple" : `${mult}-fold`;
    texLines.push(`${v} = ${root.tex()}${mult > 1 ? ` \\text{ (${label} root)}` : ""}`);
    textLines.push(`${v} = ${root}${mult > 1 ? ` (${label} root)` : ""}`);
  }
  const remDeg = coeffs.length - 1;
  if (remDeg === 1) {
    const root = coeffs[0]!.neg().div(coeffs[1]!);
    texLines.push(`${v} = ${root.tex()}`);
    textLines.push(`${v} = ${root}`);
  } else if (remDeg === 2) {
    const rem = new Poly();
    coeffs.forEach((c, e) => {
      if (!c.isZero()) rem.terms.set(monoKey(new Map(e ? [[v, e]] : [])), c);
    });
    const roots = quadraticRoots(rem, v);
    if (roots) {
      texLines.push(...roots.texLines);
      textLines.push(...roots.textLines);
    }
  } else if (remDeg === 3) {
    const [nd, nc, nb, na] = coeffs as [Rat, Rat, Rat, Rat];
    const cardano = cardanoExpanded(
      v,
      Poly.constant(na),
      Poly.constant(nb),
      Poly.constant(nc),
      Poly.constant(nd),
    );
    if (!texLines.length) return { ...cardano, complete: true };
    // Cardano text is already one root per line; its TeX is an
    // aligned block, so strip the wrapper and re-join all lines.
    const cardanoTexLines = cardano.tex.split("\\] \\[");
    texLines.push(...cardanoTexLines);
    textLines.push(...cardano.text.split("\n"));
    return { ...solutionFromLines(texLines, textLines), complete: true };
  } else if (remDeg === 4) {
    const [ne, nd, nc, nb, na] = coeffs as [Rat, Rat, Rat, Rat, Rat];
    const ferrari = ferrariExpanded(
      v,
      Poly.constant(na),
      Poly.constant(nb),
      Poly.constant(nc),
      Poly.constant(nd),
      Poly.constant(ne),
    );
    if (!texLines.length) return { ...ferrari, complete: true };
    const ferrariTexLines = ferrari.tex.split("\\] \\[");
    texLines.push(...ferrariTexLines);
    textLines.push(...ferrari.text.split("\n"));
    return { ...solutionFromLines(texLines, textLines), complete: true };
  } else if (remDeg >= 5) {
    const note = `remaining factor of degree ${remDeg}: no general solution by radicals (Abel-Ruffini)`;
    texLines.push(`\\text{${note}}`);
    textLines.push(note);
    return { ...solutionFromLines(texLines, textLines), complete: false };
  }
  return { ...solutionFromLines(texLines, textLines), complete: true };
}

// Solve diff = 0 for one unknown, with symbolic coefficients. The
// unknown is x when present, else the unique highest-degree variable.
// A non-constant leading coefficient is assumed nonzero, and the
// assumption is stated in the result.
export function symbolicSolve(diff: Poly): Solution | null {
  // i is the imaginary unit: it may occur in coefficients, but it is
  // never the unknown or another variable.
  const vars = diff.variables().filter((v) => /^[a-zA-Z]$/.test(v) && v !== "i");
  if (!vars.length || diff.variables().some((v) => v !== "i" && !vars.includes(v))) return null;
  let unknown: string | null = vars.includes("x") ? "x" : null;
  if (unknown === null) {
    const degrees = vars.map((v) => degreeIn(diff, v));
    const max = Math.max(...degrees);
    if (max >= 1 && degrees.filter((d) => d === max).length === 1)
      unknown = vars[degrees.indexOf(max)]!;
  }
  if (unknown === null) return null;
  const deg = degreeIn(diff, unknown);
  if (deg === 1) {
    const a = coeffIn(diff, unknown, 1),
      b = coeffIn(diff, unknown, 0);
    return withAssumption(a, {
      tex: `${unknown} = ${ratioTex(b.neg(), a)}`,
      text: `${unknown} = ${ratioText(b.neg(), a)}`,
    });
  }
  if (deg === 2) {
    const a = coeffIn(diff, unknown, 2),
      b = coeffIn(diff, unknown, 1),
      c = coeffIn(diff, unknown, 0);
    if (vars.length === 1 && !diff.variables().includes("i")) {
      const roots = quadraticRoots(diff, unknown);
      return roots ? solutionFromLines(roots.texLines, roots.textLines) : null;
    }
    const disc = b.mul(b).sub(a.mul(c).scale(Rat.of(4)));
    const negB = b.neg();
    const negBTex = negB.terms.size > 1 ? `\\left(${negB.tex()}\\right)` : negB.tex();
    const denom = a.scale(Rat.of(2)).tex();
    if (disc.isZero()) {
      return withAssumption(a, {
        tex: `${unknown} = ${ratioTex(negB, a.scale(Rat.of(2)))}`,
        text: `${unknown} = ${ratioText(negB, a.scale(Rat.of(2)))}`,
      });
    }
    // Discriminant in the conventional order b^2 - 4ac, not the
    // polynomial sort order (-4ac + b^2).
    const bSqTex = b.isZero() ? "" : b.tex() === "1" ? "1" : `${factorTex(b)}^{2}`;
    const acTex =
      a.tex() === "1" && c.tex() === "1"
        ? "4"
        : a.tex() === "1"
          ? `4${factorTex(c)}`
          : c.tex() === "1"
            ? `4${factorTex(a)}`
            : `4${factorTex(a)}${factorTex(c)}`;
    const discTex = bSqTex ? `${bSqTex} - ${acTex}` : `-${acTex}`;
    const discText = b.isZero()
      ? `-4${a.toString() === "1" ? "" : factorText(a)}${c.toString() === "1" ? "" : factorText(c)}`
      : `${factorText(b)}^2 - 4${a.toString() === "1" ? "" : factorText(a)}${c.toString() === "1" ? "" : factorText(c)}`;
    if (b.isZero())
      return withAssumption(
        a,
        solutionFromLines(
          [
            `${unknown} = \\frac{\\sqrt{${discTex}}}{${denom}}`,
            `${unknown} = -\\frac{\\sqrt{${discTex}}}{${denom}}`,
          ],
          [
            `${unknown} = sqrt(${discText})/(${a.scale(Rat.of(2)).toString()})`,
            `${unknown} = -sqrt(${discText})/(${a.scale(Rat.of(2)).toString()})`,
          ],
        ),
      );
    return withAssumption(
      a,
      solutionFromLines(
        [
          `${unknown} = \\frac{${negBTex} + \\sqrt{${discTex}}}{${denom}}`,
          `${unknown} = \\frac{${negBTex} - \\sqrt{${discTex}}}{${denom}}`,
        ],
        [
          `${unknown} = (${negB.toString()} + sqrt(${discText}))/(${a.scale(Rat.of(2)).toString()})`,
          `${unknown} = (${negB.toString()} - sqrt(${discText}))/(${a.scale(Rat.of(2)).toString()})`,
        ],
      ),
    );
  }
  if (deg === 3) {
    const a = coeffIn(diff, unknown, 3),
      b = coeffIn(diff, unknown, 2),
      c = coeffIn(diff, unknown, 1),
      d = coeffIn(diff, unknown, 0);
    const numeric = [a, b, c, d].map((p) => p.constantValue());
    if (numeric.every((x) => x !== null)) {
      // Ascending coefficients d, c, b, a.
      const [na, nb, nc, nd] = numeric as [Rat, Rat, Rat, Rat];
      return numericRoots([nd, nc, nb, na], unknown);
    }
    return cardanoExpanded(unknown, a, b, c, d);
  }
  if (deg === 4) {
    const a = coeffIn(diff, unknown, 4),
      b = coeffIn(diff, unknown, 3),
      c = coeffIn(diff, unknown, 2),
      d = coeffIn(diff, unknown, 1),
      e = coeffIn(diff, unknown, 0);
    const numeric = [a, b, c, d, e].map((p) => p.constantValue());
    if (numeric.every((x) => x !== null)) {
      const [na, nb, nc, nd, ne] = numeric as [Rat, Rat, Rat, Rat, Rat];
      return numericRoots([ne, nd, nc, nb, na], unknown);
    }
    return ferrariExpanded(unknown, a, b, c, d, e);
  }
  if (deg >= 5) {
    // Numeric coefficients: rational roots and a remaining quadratic
    // or quartic are still exact; the rest is stated, not dropped.
    const coeffs: Rat[] = [];
    let numeric = true;
    for (let e = 0; e <= deg; e++) {
      const cv = coeffIn(diff, unknown, e).constantValue();
      if (cv === null) {
        numeric = false;
        break;
      }
      coeffs.push(cv);
    }
    if (numeric) return numericRoots(coeffs, unknown);
    const note = `degree ${deg} equation: no general solution by radicals (Abel-Ruffini)`;
    return { tex: `\\text{${note}}`, text: note };
  }
  return null;
}
