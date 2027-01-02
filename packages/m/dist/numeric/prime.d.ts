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
/** Small primes are stored in a bitmap up to this limit. */
export declare const SMALL_PRIME_LIMIT = 10000000;
/** pi(x): the number of primes <= x, for x <= SMALL_PRIME_LIMIT. */
export declare function primePi(x: number): number;
/** All primes <= limit (limit <= SMALL_PRIME_LIMIT), from the bitmap. */
export declare function smallPrimesUpTo(limit: number): number[];
/**
 * Primality of an integer: "prime" when proven (n < 2^64),
 * "probable-prime" when Baillie-PSW plus extra Miller-Rabin bases
 * pass above that, "composite" otherwise (always certain).
 */
export declare function primality(n0: bigint): Primality;
export declare function isPrime(n: bigint): boolean;
export interface AdjacentPrime {
    /** The adjacent prime, or null when none exists / none was found. */
    prime: bigint | null;
    /** True when primality is proven (prime < 2^64); false for a
     * Baillie-PSW probable prime above that. */
    proven: boolean;
    /** False when the search span ran out before finding a prime;
     * true when the answer (including "none exists") is definite. */
    complete: boolean;
}
/**
 * The largest prime strictly below n. `prime: null` with
 * `complete: true` when none exists (n <= 2); `complete: false`
 * when no prime was found within `maxSpan` below n.
 */
export declare function previousPrime(n: bigint, maxSpan?: number): AdjacentPrime;
/**
 * The smallest prime strictly above n. `complete: false` when no
 * prime was found within `maxSpan` above n.
 */
export declare function nextPrime(n: bigint, maxSpan?: number): AdjacentPrime;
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
