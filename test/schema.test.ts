import { describe, expect, test } from "vitest";
import { casResultSchema, parseCasResult, podSchema } from "m";

describe("zod schema for evaluate JSON", () => {
  test("accepts a well-formed result", () => {
    const r = parseCasResult({
      ok: true,
      pods: [{ title: "Input", tex: "x", text: "x", plot: [{ x: 0, y: 1 }] }],
    });
    expect(r.pods[0]!.plot).toEqual([{ x: 0, y: 1 }]);
  });
  test("rejects malformed results", () => {
    expect(() => parseCasResult(null)).toThrow();
    expect(() => parseCasResult({ ok: "yes", pods: [] })).toThrow();
    expect(() => parseCasResult({ ok: true, pods: [{ title: 1, tex: "", text: "" }] })).toThrow();
    expect(() => podSchema.parse({ title: "t", tex: "x" })).toThrow();
    expect(casResultSchema.safeParse({ ok: false, pods: [], error: "e" }).success).toBe(true);
  });
});
