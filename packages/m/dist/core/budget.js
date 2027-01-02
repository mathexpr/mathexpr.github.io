// Computation budgets and limits for the M language implementation.
// Every operation is budgeted so no input can freeze the caller.
export class CasError extends Error {
}
export const MAX_INPUT = 1000;
export const MAX_DEPTH = 100;
export const MAX_TERMS = 4000;
export const MAX_DEGREE = 400;
export const MAX_COEFF_BITS = 20000;
let budget = 2_000_000;
export function tick(n = 1) {
    budget -= n;
    if (budget < 0)
        throw new CasError("computation budget exceeded");
}
/** Reset the computation budget. Called at every public API entry point. */
export function resetBudget() {
    budget = 2_000_000;
}
