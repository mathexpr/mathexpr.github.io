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
export declare function factorialDigits(n: bigint): {
    firstDigits: string;
    numberLength: bigint;
};
