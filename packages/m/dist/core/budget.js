// Time budget for direct library calls: no arbitrary size
// caps, work is bounded by a measured deadline checked at
// tick points. The SPA disables this and instead budgets
// only the UI rendering time per section (the page clock
// decides when partial sections replace the throbber), so
// computation stages never decide display timing.
export class CasError extends Error {
}
let budgetMs = 5000;
let deadline = Infinity;
let ticks = 0;
export function setTimeBudgetMs(ms) {
    budgetMs = ms;
}
export function budgetDeadline() {
    return budgetMs === null ? Infinity : performance.now() + budgetMs;
}
export function tick(n = 1) {
    ticks += n;
    if (ticks >= 10000) {
        ticks = 0;
        if (performance.now() > deadline)
            throw new CasError("computation budget exceeded");
    }
}
export function resetBudget() {
    deadline = budgetDeadline();
    ticks = 0;
}
