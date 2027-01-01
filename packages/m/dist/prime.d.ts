export type Primality = "prime" | "probable-prime" | "composite";
export interface Factorization {
    /** Prime factors with multiplicities, ascending. */
    factors: [bigint, number][];
    /** True when every factor is accounted for. */
    complete: boolean;
    /** True when primality of every factor is proven (all < 2^64). */
    proven: boolean;
    /** Composite remainder that could not be split within budget. */
    unfactored: bigint | null;
}
/**
 * Primality of an integer: "prime" when proven (n < 2^64),
 * "probable-prime" when Baillie-PSW plus extra Miller-Rabin bases
 * pass above that, "composite" otherwise (always certain).
 */
export declare function primality(n0: bigint): Primality;
export declare function isPrime(n: bigint): boolean;
/**
 * Factor |n| into primes. Trial division, deterministic
 * Miller-Rabin / Baillie-PSW primality, Pollard-Brent splitting
 * under a shared iteration budget (default sized to finish well
 * inside the SPA worker's hard timeout even for a 100-digit
 * unfactorable semiprime). On budget exhaustion the result is
 * explicitly incomplete: known prime factors plus the unfactored
 * composite remainder.
 */
export declare function factorInteger(n0: bigint, maxIterations?: number): Factorization;
