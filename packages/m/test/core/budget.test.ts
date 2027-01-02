import { describe, expect, test } from "vitest";
import { CasError, resetBudget, tick } from "../../src/core/budget.ts";
import { trialLeadingDigits } from "../../src/numeric/factorial.ts";

describe("budget", () => {
  test("CasError is an Error", () => {
    const e = new CasError("boom");
    expect(e).toBeInstanceOf(Error);
    expect(e.message).toBe("boom");
  });
  test("trialLeadingDigits stops at its deadline, without overshooting a stage", () => {
    const t0 = performance.now();
    expect(() => trialLeadingDigits(t0 + 1000)).toThrow(CasError);
    const elapsed = performance.now() - t0;
    // Actually trialled for about the budget, and stopped
    // promptly at it: overshooting by a doubling stage took
    // over 6s for a 4.5s deadline and caused a page timeout
    // instead of the partial-information reveal.
    expect(elapsed).toBeGreaterThan(900);
    expect(elapsed).toBeLessThan(2000);
  });
  test("tick within the time budget does not throw", () => {
    resetBudget();
    expect(() => tick(100000)).not.toThrow();
    resetBudget();
  });
});
