export interface FactorialInfo {
    n: bigint;
    lastDigit: number;
    trailingZeros: bigint;
    lastNonZeroDigit: number;
    approxDigits: string;
}
export declare function factorialInfo(n: bigint): FactorialInfo;
export declare function lastNonZeroDigitOfFactorial(n: bigint): number;
export declare function lastNonZeroDigitsOfFactorial(n: bigint, k?: number): string;
export declare function factorialTail(n: bigint): {
    zeros: bigint;
    last6: string;
};
export declare function computeConstantPart(bits: number, part: string): bigint;
export declare function primeConstantParts(bits: number, parts: Record<string, bigint>): void;
export declare function isFactorialPartialOnly(): boolean;
export declare function setFactorialPartialOnly(v: boolean): void;
export declare function factorialDigits(n: bigint): {
    firstDigits: string;
    numberLength: bigint;
};
export declare function trialLeadingDigits(deadline: number): never;
