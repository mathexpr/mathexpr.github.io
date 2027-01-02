import { describe, expect, test } from "vitest";
import {
  casResultSchema,
  parseCasResult,
  plotPointSchema,
  podSchema,
} from "../../src/pods/schema.ts";

describe("zod schema for evaluate JSON", () => {
  test("accepts a well-formed result", () => {
    const r = parseCasResult({
      ok: true,
      pods: [
        {
          title: "Input",
          tex: "x",
          text: "x",
          plot: [{ x: 0, y: 1 }],
          note: "small text",
          details: ["step one"],
        },
      ],
    });
    expect(r.pods[0]!.plot).toEqual([{ x: 0, y: 1 }]);
    expect(r.pods[0]!.note).toBe("small text");
    expect(r.pods[0]!.details).toEqual(["step one"]);
  });
  test("rejects malformed results", () => {
    expect(() => parseCasResult(null)).toThrow();
    expect(() => parseCasResult({ ok: "yes", pods: [] })).toThrow();
    expect(() => parseCasResult({ ok: true, pods: [{ title: 1, tex: "", text: "" }] })).toThrow();
    expect(() => podSchema.parse({ title: "t", tex: "x" })).toThrow();
    expect(casResultSchema.safeParse({ ok: false, pods: [], error: "e" }).success).toBe(true);
    expect(plotPointSchema.safeParse({ x: 0 }).success).toBe(false);
    expect(plotPointSchema.safeParse({ x: 0, y: 1 }).success).toBe(true);
  });
});

describe("plot breaks", () => {
  test("null plot entries are accepted as curve breaks", () => {
    const r = parseCasResult({
      ok: true,
      pods: [
        {
          title: "Plots",
          tex: "y = tan(x)",
          text: "plot",
          plot: [{ x: 0, y: 0 }, null, { x: 2, y: 1 }],
        },
      ],
    });
    expect(r.pods[0]!.plot).toContain(null);
  });
});
