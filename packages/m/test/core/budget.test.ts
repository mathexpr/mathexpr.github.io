import { describe, expect, test } from "vitest";
import { CasError, resetBudget, tick } from "../../src/core/budget.ts";

describe("budget", () => {
  test("CasError is an Error", () => {
    const e = new CasError("boom");
    expect(e).toBeInstanceOf(Error);
    expect(e.message).toBe("boom");
  });
  test("tick within the time budget does not throw", () => {
    resetBudget();
    expect(() => tick(100000)).not.toThrow();
    resetBudget();
  });
});
