export declare class CasError extends Error {
}
export declare const MAX_INPUT = 1000;
export declare const MAX_DEPTH = 100;
export declare const MAX_TERMS = 4000;
export declare const MAX_DEGREE = 400;
export declare const MAX_COEFF_BITS = 20000;
export declare function tick(n?: number): void;
/** Reset the computation budget. Called at every public API entry point. */
export declare function resetBudget(): void;
