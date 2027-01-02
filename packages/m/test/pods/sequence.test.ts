import { describe, expect, test } from "vitest";
import { evaluate } from "../../src/pods/evaluate.ts";
import { identifySequence, parseSequence } from "../../src/pods/sequence.ts";

const pod = (input: string, title: string) => evaluate(input).pods.find((p) => p.title === title);
const titles = (input: string) => evaluate(input).pods.map((p) => p.title);

describe("sequence identification", () => {
  test("Fibonacci: Binet's formula written out, no phi variable", () => {
    const input = "1, 1, 2, 3, 5, 8, ...";
    expect(titles(input)).toEqual([
      "Input",
      "Sequence identification",
      "Closed form",
      "Continuation",
      "Recurrence relation",
    ]);
    expect(pod(input, "Sequence identification")!.text).toBe("Fibonacci numbers");
    const closed = pod(input, "Closed form")!;
    expect(closed.text).toBe(
      "a_n = (((1 + sqrt(5))/2)^(n + 1) - ((1 - sqrt(5))/2)^(n + 1))/sqrt(5)",
    );
    expect(closed.text).not.toContain("phi");
    expect(closed.tex).toContain("\\sqrt{5}");
    expect(closed.note).toBeUndefined();
    expect(pod(input, "Recurrence relation")!.text).toBe(
      "a_n = a_{n-1} + a_{n-2}, a_0 = 1, a_1 = 1",
    );
    expect(pod(input, "Continuation")!.text).toContain("13, 21, 34, 55");
  });
  test("standard Fibonacci and Lucas initial values", () => {
    expect(pod("0, 1, 1, 2, 3, 5, 8", "Closed form")!.text).toContain("^(n)");
    expect(pod("2, 1, 3, 4, 7, 11", "Sequence identification")!.text).toBe("Lucas numbers");
    expect(pod("2, 1, 3, 4, 7, 11", "Closed form")!.text).toBe(
      "a_n = ((1 + sqrt(5))/2)^n + ((1 - sqrt(5))/2)^n",
    );
    expect(pod("0, 1, 2, 5, 12, 29", "Sequence identification")!.text).toBe("Pell numbers");
  });
  test("polynomial, geometric, factorial, Catalan", () => {
    expect(pod("1, 4, 9, 16, 25, 36", "Closed form")!.text).toBe("a_n = n^2 + 2*n + 1");
    expect(pod("1, 4, 9, 16, 25, 36", "Continuation")!.text).toContain("49, 64, 81, 100");
    expect(pod("3, 6, 12, 24, 48", "Closed form")!.text).toBe("a_n = 3*2^n");
    expect(pod("3, 6, 12, 24, 48", "Recurrence relation")!.text).toContain("a_n = 2*a_{n-1}");
    expect(pod("1, 1, 2, 6, 24, 120", "Closed form")!.text).toBe("a_n = n!");
    expect(pod("1, 2, 6, 24, 120", "Closed form")!.text).toBe("a_n = (n + 1)!");
    expect(pod("1, 1, 2, 5, 14, 42", "Sequence identification")!.text).toBe("Catalan numbers");
    expect(pod("1, 1, 2, 5, 14, 42", "Closed form")!.text).toContain("binom(2n, n)/(n + 1)");
  });
  test("higher-order linear recurrence with generating function", () => {
    const input = "1, 1, 2, 4, 7, 13, 24, 44";
    expect(pod(input, "Recurrence relation")!.text).toContain("a_n = a_{n-1} + a_{n-2} + a_{n-3}");
    expect(pod(input, "Closed form")!.text).toContain("[x^n]");
    expect(pod(input, "Continuation")!.text).toContain("81, 149, 274");
  });
  test("derangements", () => {
    const input = "1, 0, 1, 2, 9, 44, 265, ...";
    expect(pod(input, "Sequence identification")!.text).toBe("Derangements (subfactorial numbers)");
    expect(pod(input, "Closed form")!.text).toContain("sum_{k=0}^{n}");
    expect(pod(input, "Recurrence relation")!.text).toContain("a_n = n*a_{n-1} + (-1)^n");
    expect(pod(input, "Continuation")!.text).toContain("1854, 14833, 133496");
  });
  test("unidentified sequence says so", () => {
    const input = "2, 3, 5, 7, 11, 13";
    expect(titles(input)).toEqual(["Input", "Sequence identification"]);
    expect(pod(input, "Sequence identification")!.text).toContain("no closed form");
  });
  test("parseSequence rejects non-sequences", () => {
    expect(parseSequence("1+1")).toBeNull();
    expect(parseSequence("gcd(12,18)")).toBeNull();
    expect(parseSequence("[[1,2],[3,4]]")).toBeNull();
    expect(parseSequence("x, y, z, w")).toBeNull();
    expect(parseSequence("1, 2, 3")).toBeNull();
    expect(parseSequence("1, 2, 3, ...")).not.toBeNull();
    expect(identifySequence(parseSequence("1, 2, 4, 8, 16")!)!.next.map(String)).toEqual([
      "32",
      "64",
      "128",
      "256",
      "512",
      "1024",
      "2048",
      "4096",
    ]);
  });
});
