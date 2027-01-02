import { describe, expect, test } from "vitest";
import {
  CasError,
  MAX_COEFF_BITS,
  MAX_DEPTH,
  MAX_DEGREE,
  MAX_INPUT,
  MAX_TERMS,
  resetBudget,
  tick,
} from "../../src/core/budget.ts";

describe("budget", () => {
  test("limits are positive constants", () => {
    for (const v of [MAX_INPUT, MAX_DEPTH, MAX_TERMS, MAX_DEGREE, MAX_COEFF_BITS]) {
      expect(v).toBeGreaterThan(0);
    }
  });
  test("CasError is an Error", () => {
    const e = new CasError("boom");
    expect(e).toBeInstanceOf(Error);
    expect(e.message).toBe("boom");
  });
  test("tick exhausts the budget and resetBudget restores it", () => {
    resetBudget();
    tick(2_000_000);
    expect(() => tick()).toThrow(CasError);
    resetBudget();
    expect(() => tick()).not.toThrow();
    resetBudget();
  });
});
