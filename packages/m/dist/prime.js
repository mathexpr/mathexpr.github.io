// Primality testing and integer factorization on bigint.
//
// Algorithm choice (browser/Node, exact integer inputs up to the
// 100-digit pod limit):
//
// - Trial division by the primes up to 1000 strips small factors.
// - Primality below 2^64 is *proven* by deterministic Miller-Rabin
//   with Sinclair's seven bases {2, 325, 9375, 28178, 450775,
//   9780504, 1795265022}, a set verified to have no strong
//   pseudoprime below 2^64.
// - Above 2^64 we run Baillie-PSW (strong Miller-Rabin base 2 plus a
//   strong Lucas test with Selfridge parameters, for which no
//   counterexample is known at any size) plus extra Miller-Rabin
//   bases 3, 5, 7, 11, 13. A pass is reported as probable prime,
//   not as a proof.
// - Composite splitting is Pollard's rho with Brent's cycle
//   detection and batched gcd, expected O(sqrt(p)) modular
//   multiplications for the smallest prime factor p. That factors
//   every integer whose prime factors are up to about 10^12 within
//   the iteration budget, which covers the whole 64-bit range
//   comfortably. The number field sieve only wins for balanced
//   semiprimes of 80+ digits, where it needs large-memory linear
//   algebra far beyond a browser worker's budget; ECM would extend
//   the reach for medium factors but at much higher complexity.
//   Instead, when the budget runs out the factorization is returned
//   as explicitly incomplete with the unfactored composite part,
//   never silently dropped or mislabelled as prime.
import { isqrt } from "./values.js";
const TWO_POW_64 = 1n << 64n;
// Primes up to 1000 by sieve, for trial division.
const SMALL_PRIMES = (() => {
    const limit = 1000;
    const composite = Array.from({ length: limit + 1 }, () => false);
    const primes = [];
    for (let i = 2; i <= limit; i++) {
        if (composite[i])
            continue;
        primes.push(BigInt(i));
        for (let j = i * i; j <= limit; j += i)
            composite[j] = true;
    }
    return primes;
})();
function modNorm(a, n) {
    const r = a % n;
    return r < 0n ? r + n : r;
}
function modPow(base, exp, n) {
    let result = 1n;
    let b = modNorm(base, n);
    let e = exp;
    while (e > 0n) {
        if (e & 1n)
            result = (result * b) % n;
        b = (b * b) % n;
        e >>= 1n;
    }
    return result;
}
function gcd(a, b) {
    let x = a < 0n ? -a : a;
    let y = b < 0n ? -b : b;
    while (y !== 0n)
        [x, y] = [y, x % y];
    return x;
}
/** One strong Miller-Rabin round; n odd > 2. */
function strongProbablePrime(n, base) {
    const a = modNorm(base, n);
    if (a === 0n)
        return true;
    let d = n - 1n;
    let s = 0;
    while ((d & 1n) === 0n) {
        d >>= 1n;
        s++;
    }
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n)
        return true;
    for (let r = 1; r < s; r++) {
        x = (x * x) % n;
        if (x === n - 1n)
            return true;
    }
    return false;
}
/** Jacobi symbol (a / n) for odd positive n. */
function jacobi(a0, n) {
    let a = modNorm(a0, n);
    let m = n;
    let result = 1;
    while (a !== 0n) {
        while ((a & 1n) === 0n) {
            a >>= 1n;
            const m8 = m % 8n;
            if (m8 === 3n || m8 === 5n)
                result = -result;
        }
        [a, m] = [m, a];
        if (a % 4n === 3n && m % 4n === 3n)
            result = -result;
        a %= m;
    }
    return m === 1n ? result : 0;
}
/** (x / 2) mod n for odd n, where x is even as an integer. */
function halfMod(x, n) {
    const r = modNorm(x, n);
    return (r & 1n) === 0n ? r / 2n : (r + n) / 2n;
}
/**
 * Strong Lucas probable-prime test with Selfridge parameters:
 * first D in 5, -7, 9, -11, ... with Jacobi(D/n) = -1, P = 1,
 * Q = (1 - D) / 4. n must be odd, > 2, and not a perfect square.
 */
function strongLucasProbablePrime(n) {
    let dParam = 5n;
    for (;;) {
        const j = jacobi(dParam, n);
        if (j === -1)
            break;
        if (j === 0)
            return false; // |D| < n here, so gcd(D, n) > 1
        dParam = dParam > 0n ? -(dParam + 2n) : -(dParam - 2n);
    }
    const p = 1n;
    const q = (1n - dParam) / 4n;
    // n + 1 = d * 2^s with d odd.
    let d = n + 1n;
    let s = 0;
    while ((d & 1n) === 0n) {
        d >>= 1n;
        s++;
    }
    // Lucas sequences U_k, V_k and Q^k modulo n, binary ladder.
    let u = 1n; // U_1
    let v = p; // V_1
    let qk = modNorm(q, n); // Q^1
    const bits = d.toString(2);
    for (let i = 1; i < bits.length; i++) {
        // Double: U_2k = U_k V_k, V_2k = V_k^2 - 2 Q^k.
        u = (u * v) % n;
        v = modNorm(v * v - 2n * qk, n);
        qk = (qk * qk) % n;
        if (bits[i] === "1") {
            // Increment: U_{k+1} = (P U_k + V_k) / 2,
            //            V_{k+1} = (D U_k + P V_k) / 2.
            const uNext = halfMod(p * u + v, n);
            const vNext = halfMod(dParam * u + p * v, n);
            u = uNext;
            v = vNext;
            qk = (qk * q) % n;
            qk = modNorm(qk, n);
        }
    }
    if (u === 0n || v === 0n)
        return true;
    for (let r = 1; r < s; r++) {
        v = modNorm(v * v - 2n * qk, n);
        qk = (qk * qk) % n;
        if (v === 0n)
            return true;
    }
    return false;
}
// Sinclair's bases: deterministic Miller-Rabin for n < 2^64.
const BASES_64 = [2n, 325n, 9375n, 28178n, 450775n, 9780504n, 1795265022n];
/**
 * Primality of an integer: "prime" when proven (n < 2^64),
 * "probable-prime" when Baillie-PSW plus extra Miller-Rabin bases
 * pass above that, "composite" otherwise (always certain).
 */
export function primality(n0) {
    const n = n0 < 0n ? -n0 : n0;
    if (n < 2n)
        return "composite";
    for (const p of SMALL_PRIMES) {
        if (n === p)
            return "prime";
        if (n % p === 0n)
            return "composite";
        if (p * p > n)
            return "prime";
    }
    if (n < TWO_POW_64) {
        return BASES_64.every((a) => strongProbablePrime(n, a)) ? "prime" : "composite";
    }
    const root = isqrt(n);
    if (root * root === n)
        return "composite";
    if (!strongProbablePrime(n, 2n))
        return "composite";
    if (!strongLucasProbablePrime(n))
        return "composite";
    for (const a of [3n, 5n, 7n, 11n, 13n])
        if (!strongProbablePrime(n, a))
            return "composite";
    return "probable-prime";
}
export function isPrime(n) {
    return primality(n) !== "composite";
}
// Deterministic splitmix-style generator over bigint, seeded from n
// and the attempt number, so factorization is reproducible.
function makeRandom(seed) {
    let state = seed & ((1n << 64n) - 1n);
    return () => {
        state = (state + 0x9e3779b97f4a7c15n) & ((1n << 64n) - 1n);
        let z = state;
        z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & ((1n << 64n) - 1n);
        z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & ((1n << 64n) - 1n);
        return z ^ (z >> 31n);
    };
}
/**
 * One Pollard-Brent attempt to split composite n. Returns a proper
 * divisor, or null when the shared iteration budget runs out.
 * `budget` is a one-element array so recursive splits share it.
 */
function pollardBrent(n, budget, attempt) {
    if (n % 2n === 0n)
        return 2n;
    const random = makeRandom(n + BigInt(attempt) * 0x2545f4914f6cdd1dn);
    const y0 = 1n + (random() % (n - 1n));
    const c = 1n + (random() % (n - 1n));
    const f = (x) => (x * x + c) % n;
    const batch = 128;
    let y = y0;
    let r = 1;
    let g = 1n;
    let x = 0n;
    let ys = 0n;
    while (g === 1n) {
        x = y;
        for (let i = 0; i < r; i++) {
            if (budget[0]-- <= 0)
                return null;
            y = f(y);
        }
        let k = 0;
        while (k < r && g === 1n) {
            ys = y;
            let prod = 1n;
            const take = Math.min(batch, r - k);
            for (let i = 0; i < take; i++) {
                if (budget[0]-- <= 0)
                    return null;
                y = f(y);
                prod = (prod * (x > y ? x - y : y - x)) % n;
            }
            g = gcd(prod, n);
            k += batch;
        }
        r *= 2;
    }
    if (g === n) {
        // The batch overshot: replay it one step at a time.
        do {
            if (budget[0]-- <= 0)
                return null;
            ys = f(ys);
            g = gcd(x > ys ? x - ys : ys - x, n);
        } while (g === 1n);
    }
    return g === n ? null : g;
}
/**
 * Factor |n| into primes. Trial division, deterministic
 * Miller-Rabin / Baillie-PSW primality, Pollard-Brent splitting
 * under a shared iteration budget (default sized to finish well
 * inside the SPA worker's hard timeout even for a 100-digit
 * unfactorable semiprime). On budget exhaustion the result is
 * explicitly incomplete: known prime factors plus the unfactored
 * composite remainder.
 */
export function factorInteger(n0, maxIterations = 4_000_000) {
    let rest = n0 < 0n ? -n0 : n0;
    const counts = new Map();
    const add = (p) => {
        counts.set(p, (counts.get(p) ?? 0) + 1);
    };
    if (rest < 2n)
        return { factors: [], complete: true, proven: true, unfactored: null };
    for (const p of SMALL_PRIMES) {
        if (p * p > rest)
            break;
        while (rest % p === 0n) {
            add(p);
            rest /= p;
        }
    }
    const budget = [maxIterations];
    let proven = true;
    let unfactored = null;
    const stack = rest > 1n ? [rest] : [];
    while (stack.length > 0) {
        const m = stack.pop();
        if (m === 1n)
            continue;
        const kind = primality(m);
        if (kind !== "composite") {
            if (kind === "probable-prime")
                proven = false;
            add(m);
            continue;
        }
        let divisor = null;
        for (let attempt = 0; divisor === null && budget[0] > 0 && attempt < 16; attempt++)
            divisor = pollardBrent(m, budget, attempt);
        if (divisor === null) {
            unfactored = unfactored === null ? m : unfactored * m;
            continue;
        }
        stack.push(divisor, m / divisor);
    }
    const factors = [...counts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return { factors, complete: unfactored === null, proven, unfactored };
}
