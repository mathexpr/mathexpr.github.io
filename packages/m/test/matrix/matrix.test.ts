import { describe, expect, test } from "vitest";
import { CasError } from "../../src/core/budget.ts";
import {
  characteristicPolynomial,
  eigen,
  matrixDeterminant,
  parseMatrix,
} from "../../src/matrix/matrix.ts";

const eigenOf = (s: string) => eigen(parseMatrix(s));

// A v = lambda v, checked on the numeric approximations.
function checkPairs(input: string, matrix: number[][]): void {
  const result = eigenOf(input);
  expect(result.pairs.length).toBeGreaterThan(0);
  for (const pair of result.pairs) {
    const lambda = pair.eigenvalue.approx!;
    const v = pair.eigenvector!.approx!;
    expect(Math.hypot(...v.flatMap((z) => [z.re, z.im]))).toBeGreaterThan(0);
    matrix.forEach((row, i) => {
      let re = 0,
        im = 0;
      row.forEach((a, j) => {
        re += a * v[j]!.re;
        im += a * v[j]!.im;
      });
      const lvRe = lambda.re * v[i]!.re - lambda.im * v[i]!.im;
      const lvIm = lambda.re * v[i]!.im + lambda.im * v[i]!.re;
      expect(Math.hypot(re - lvRe, im - lvIm), `${input} row ${i}`).toBeLessThan(1e-8);
    });
  }
}

describe("parseMatrix, determinant, characteristic polynomial", () => {
  test("parses [[1,2],[3,4]] and rejects malformed input", () => {
    const rows = parseMatrix("[[1,2],[3,4]]");
    expect(rows.map((r) => r.map((e) => e.toString()))).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
    expect(matrixDeterminant(rows).toString()).toBe("-2");
    expect(characteristicPolynomial(rows).toString()).toBe("lambda^2 - 5lambda - 2");
    expect(characteristicPolynomial(rows).tex()).toContain("\\lambda^{2}");
    expect(() => parseMatrix("[[1,2,3],[4,5,6]]")).toThrow(CasError);
    expect(() => parseMatrix("[1,2]")).toThrow(CasError);
    expect(() => parseMatrix("[[1,2],[3]]")).toThrow(CasError);
  });
});

describe("eigen: numeric matrices", () => {
  test("2x2 rational eigenvalues and eigenvectors", () => {
    const r = eigenOf("[[2,1],[1,2]]");
    expect(r.eigenvalues.map((e) => e.text)).toEqual(["1", "3"]);
    expect(r.pairs.map((p) => p.eigenvector!.text)).toEqual(["[-1, 1]", "[1, 1]"]);
    expect(r.pairs[0]!.note).toContain("free variable set to 1");
    checkPairs("[[2,1],[1,2]]", [
      [2, 1],
      [1, 2],
    ]);
  });
  test("2x2 irrational and complex eigenvalues", () => {
    expect(eigenOf("[[0,2],[1,0]]").eigenvalues.map((e) => e.text)).toEqual([
      "sqrt(2)",
      "-sqrt(2)",
    ]);
    expect(eigenOf("[[0,-1],[1,0]]").eigenvalues.map((e) => e.text)).toEqual(["i", "-i"]);
    expect(eigenOf("[[1,2],[3,4]]").eigenvalues.map((e) => e.text)).toEqual([
      "(5 + sqrt(33))/(2)",
      "(5 - sqrt(33))/(2)",
    ]);
    checkPairs("[[1,2],[3,4]]", [
      [1, 2],
      [3, 4],
    ]);
    checkPairs("[[0,-1],[1,0]]", [
      [0, -1],
      [1, 0],
    ]);
  });
  test("3x3 rational, defective, and repeated eigenvalues", () => {
    const r = eigenOf("[[2,1,0],[0,3,0],[0,0,5]]");
    expect(r.eigenvalues.map((e) => e.text)).toEqual(["2", "3", "5"]);
    expect(r.pairs.map((p) => p.eigenvector!.text)).toEqual([
      "[1, 0, 0]",
      "[1, 1, 0]",
      "[0, 0, 1]",
    ]);
    const defective = eigenOf("[[1,1],[0,1]]");
    expect(defective.eigenvalues).toEqual([
      expect.objectContaining({ text: "1", multiplicity: 2 }),
    ]);
    expect(defective.pairs).toHaveLength(1);
    expect(defective.pairs[0]!.note).toContain("defective");
    const repeated = eigenOf("[[2,0,0],[0,2,0],[0,0,3]]");
    expect(repeated.eigenvalues.map((e) => [e.text, e.multiplicity])).toEqual([
      ["2", 2],
      ["3", 1],
    ]);
    expect(repeated.pairs.map((p) => p.eigenvector!.text)).toEqual([
      "[1, 0, 0]",
      "[0, 1, 0]",
      "[0, 0, 1]",
    ]);
    checkPairs("[[2,1,0],[0,3,0],[0,0,5]]", [
      [2, 1, 0],
      [0, 3, 0],
      [0, 0, 5],
    ]);
  });
  test("3x3 irrational eigenvalues by Cardano written out", () => {
    const r = eigenOf("[[1,2,3],[0,1,4],[5,6,0]]");
    expect(r.eigenvalues).toHaveLength(3);
    expect(r.eigenvalues[0]!.text).toContain("cubert(");
    expect(r.eigenvalues.map((e) => e.text).join(" ")).not.toMatch(
      /\b(alpha|beta|gamma|Delta|omega)\b/,
    );
    checkPairs("[[1,2,3],[0,1,4],[5,6,0]]", [
      [1, 2, 3],
      [0, 1, 4],
      [5, 6, 0],
    ]);
    // One rational root and a complex pair.
    const rotation = eigenOf("[[0,1,0],[0,0,1],[1,0,0]]");
    expect(rotation.eigenvalues.map((e) => e.text)).toEqual([
      "1",
      "(-1 + i*sqrt(3))/(2)",
      "(-1 - i*sqrt(3))/(2)",
    ]);
    checkPairs("[[0,1,0],[0,0,1],[1,0,0]]", [
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 0],
    ]);
  });
  test("1x1 and 4x4", () => {
    expect(eigenOf("[[7]]").eigenvalues.map((e) => e.text)).toEqual(["7"]);
    expect(eigenOf("[[7]]").pairs[0]!.eigenvector!.text).toBe("[1]");
    const four = eigenOf("[[1,0,0,0],[0,2,0,0],[0,0,3,0],[0,0,0,4]]");
    expect(four.eigenvalues).toEqual([]);
    expect(four.note).toContain("not implemented for 4x4");
    expect(four.characteristicPolynomial.text).toContain("lambda^4");
  });
});

describe("eigen: symbolic matrices", () => {
  test("2x2 in the entries themselves", () => {
    const r = eigenOf("[[a,b],[c,d]]");
    expect(r.eigenvalues.map((e) => e.text)).toEqual([
      "((a + d) + sqrt(a^2 - 2ad + 4bc + d^2))/2",
      "((a + d) - sqrt(a^2 - 2ad + 4bc + d^2))/2",
    ]);
    expect(r.pairs[0]!.eigenvector!.text).toContain("-c");
    expect(r.pairs[0]!.note).toContain("adjugate column");
    expect(r.characteristicPolynomial.text).toContain("lambda^2");
  });
  test("3x3 eigenvalues written out, eigenvectors not written out", () => {
    const r = eigenOf("[[a,0,0],[0,b,0],[0,0,c]]");
    expect(r.eigenvalues.length).toBeGreaterThan(0);
    expect(r.pairs.every((p) => p.eigenvector === null)).toBe(true);
    expect(r.pairs[0]!.note).toContain("not written out");
  });
});

describe("eigen: complex entries", () => {
  test("[[i,0],[0,1]] has eigenvalues 1 and i exactly", () => {
    const r = eigenOf("[[i,0],[0,1]]");
    expect(r.eigenvalues.map((e) => e.text)).toEqual(["1", "i"]);
    expect(r.eigenvalues[1]!.approx).toEqual({ re: 0, im: 1 });
    expect(r.pairs).toHaveLength(2);
    for (const pair of r.pairs) {
      const v = pair.eigenvector!.approx!;
      expect(Math.hypot(...v.flatMap((z) => [z.re, z.im]))).toBeGreaterThan(0);
    }
  });
  test("[[0,i],[i,0]] and a 3x3 complex diagonal", () => {
    expect(eigenOf("[[0,i],[i,0]]").eigenvalues.map((e) => e.text)).toEqual(["i", "-i"]);
    const r = eigenOf("[[i,0,0],[0,2,0],[0,0,3]]");
    expect(r.eigenvalues).toHaveLength(3);
    const approx = r.eigenvalues.map((e) => e.approx!);
    for (const want of [
      { re: 0, im: 1 },
      { re: 2, im: 0 },
      { re: 3, im: 0 },
    ])
      expect(approx.some((z) => Math.hypot(z.re - want.re, z.im - want.im) < 1e-8)).toBe(true);
  });
});
