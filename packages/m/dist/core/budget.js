// Computation budget for the M language implementation.
// No arbitrary size caps: work is bounded by a measured time
// deadline, checked at tick points.
export class CasError extends Error {
}
let deadline = Infinity;
let ticks = 0;
export function tick(n = 1) {
    ticks += n;
    if (ticks >= 10000) {
        ticks = 0;
        if (performance.now() > deadline)
            throw new CasError("computation budget exceeded");
    }
}
export function resetBudget() {
    deadline = performance.now() + 5000;
    ticks = 0;
}
