// Huge-factorial analysis without ever materializing the huge number:
// digit counts, trailing zeros, first/last digits of n! for huge n.
import { CasError, tick } from "../core/budget.js";
import { factorialBig } from "./values.js";
export function factorialInfo(n) {
    if (n < 0n)
        throw new CasError("factorial of a negative integer");
    if (n.toString().length > 2000)
        throw new CasError("factorial argument too large for digit analysis");
    let zeros = 0n;
    for (let p = 5n; p <= n; p *= 5n) {
        tick();
        zeros += n / p;
        if (p > n / 5n)
            break;
    }
    const lastNonZeroDigit = lastNonZeroDigitOfFactorial(n);
    // digit count via Stirling: log10(n!) ~ n log10(n/e) + log10(sqrt(2 pi n))
    const nf = Number(n);
    let approxDigits;
    if (Number.isFinite(nf) && nf > 0) {
        const log10Fact = nf * (Math.log10(nf) - Math.LOG10E) + 0.5 * Math.log10(2 * Math.PI * nf);
        approxDigits = log10Fact < 1e15 ? `${Math.floor(log10Fact) + 1}` : log10Fact.toExponential(6);
    }
    else {
        // n itself is astronomically large; report in terms of n
        approxDigits = `\\approx ${n} \\cdot \\log_{10}(${n}/e)`;
    }
    return {
        n,
        lastDigit: n >= 5n ? 0 : Number(factorialBig(n) % 10n),
        trailingZeros: zeros,
        lastNonZeroDigit,
        approxDigits,
    };
}
// Last non-zero digit of n! for arbitrarily large n, in O(log^2 n) states.
// F(n) = product of i<=n with all factors 2 and 5 removed, mod 10 (coprime to 10).
// F(n) = A(n) * F(n/2) * F(n/5) / F(n/10)  (mod 10), A = product of units mod 10 blocks.
// Then multiply by 2^(e2-e5) mod 10.
export function lastNonZeroDigitOfFactorial(n) {
    const inv = { 1: 1, 3: 7, 7: 3, 9: 9 };
    const memo = new Map();
    const F = (m) => {
        if (m === 0n)
            return 1;
        const key = m.toString();
        const hit = memo.get(key);
        if (hit !== undefined)
            return hit;
        tick();
        const q = m / 10n, r = Number(m % 10n);
        let a = q % 2n === 0n ? 1 : 9; // 9^q mod 10
        for (let i = 1; i <= r; i++)
            if (i % 2 && i % 5)
                a = (a * i) % 10;
        const v = (((((a * F(m / 2n)) % 10) * F(m / 5n)) % 10) * inv[F(m / 10n)]) % 10;
        memo.set(key, v);
        return v;
    };
    let e2 = 0n, e5 = 0n;
    for (let p = 2n; p <= n;) {
        e2 += n / p;
        if (p > n / 2n)
            break;
        p *= 2n;
    }
    for (let p = 5n; p <= n;) {
        e5 += n / p;
        if (p > n / 5n)
            break;
        p *= 5n;
    }
    const diff = e2 - e5;
    const pow2 = diff === 0n ? 1 : [6, 2, 4, 8][Number(diff % 4n)];
    return (F(n) * pow2) % 10;
}
// Last k non-zero digits of n! (zero-padded string), for huge n, k <= 6.
// Same recursion as the single-digit version, modulo 10^k; the stripped
// product is coprime to 10, hence invertible modulo 10^k. The product
// of units over a full period 10^k is -1 (k >= 2); prefix products over
// one period are precomputed once.
const prefixCache = new Map();
export function lastNonZeroDigitsOfFactorial(n, k = 6) {
    if (k < 1 || k > 6)
        throw new CasError("last non-zero digits: k must be 1..6");
    const mod = 10n ** BigInt(k);
    const period = Number(mod);
    let prefix = prefixCache.get(k);
    if (!prefix) {
        prefix = new Float64Array(period + 1);
        prefix[0] = 1;
        for (let i = 1; i <= period; i++) {
            prefix[i] = i % 2 && i % 5 ? (prefix[i - 1] * i) % period : prefix[i - 1];
        }
        prefixCache.set(k, prefix);
    }
    const invMod = (a) => {
        let [oldR, r] = [a % mod, mod];
        let [oldS, s2] = [1n, 0n];
        while (r) {
            const q = oldR / r;
            [oldR, r] = [r, oldR - q * r];
            [oldS, s2] = [s2, oldS - q * s2];
        }
        return ((oldS % mod) + mod) % mod;
    };
    const memo = new Map();
    const F = (m) => {
        if (m === 0n)
            return 1n;
        const key = m.toString();
        const hit = memo.get(key);
        if (hit !== undefined)
            return hit;
        tick();
        const q = m / mod, r = Number(m % mod);
        const a = ((q % 2n === 0n ? 1n : mod - 1n) * BigInt(prefix[r])) % mod;
        const v = (((((a * F(m / 2n)) % mod) * F(m / 5n)) % mod) * invMod(F(m / 10n))) % mod;
        memo.set(key, v);
        return v;
    };
    let e2 = 0n, e5 = 0n;
    for (let p = 2n; p <= n;) {
        e2 += n / p;
        if (p > n / 2n)
            break;
        p *= 2n;
    }
    for (let p = 5n; p <= n;) {
        e5 += n / p;
        if (p > n / 5n)
            break;
        p *= 5n;
    }
    let pow2 = 1n, base = 2n, e = e2 - e5;
    while (e > 0n) {
        if (e & 1n)
            pow2 = (pow2 * base) % mod;
        base = (base * base) % mod;
        e >>= 1n;
    }
    return ((F(n) * pow2) % mod).toString().padStart(k, "0");
}
// First 30 digits and exact number length of n! for huge n, via
// Stirling's series in fixed-point arithmetic (scale 10^160), so the
// fractional part of log10(n!) survives multiplication by n ~ 10^100.
export function factorialDigits(n) {
    const SCALE = 10n ** 160n;
    const div = (a, b) => (a * SCALE) / b; // fixed-point a/b, a,b scaled or plain? see uses
    // atanh(x) for fixed-point x in (0,1), returns fixed-point
    const atanh = (x) => {
        let sum = 0n, term = x;
        const x2 = (x * x) / SCALE;
        for (let k = 1n; term > 0n; k += 2n) {
            sum += term / k;
            term = (term * x2) / SCALE;
            tick();
        }
        return sum;
    };
    const ln2 = 2n * atanh(SCALE / 3n);
    const ln10 = 3n * ln2 + 2n * atanh(SCALE / 9n);
    const arctanInv = (m) => {
        // arctan(1/m) fixed-point
        let sum = 0n;
        let term = SCALE / m;
        const m2 = m * m;
        for (let k = 1n, sign = 1n; term > 0n; k += 2n, sign = -sign) {
            sum += sign * (term / k);
            term /= m2;
            tick();
        }
        return sum;
    };
    const pi = 16n * arctanInv(5n) - 4n * arctanInv(239n);
    // ln(pi) = ln2 + ln(pi/2); ln(pi/2) = 2 atanh((pi-2)/(pi+2))
    const lnPi = ln2 + 2n * atanh(((pi - 2n * SCALE) * SCALE) / (pi + 2n * SCALE));
    // ln(n): write n = m * 10^k with m in [1,10)
    const digits = n.toString();
    const k = BigInt(digits.length - 1);
    const mFixed = (BigInt(digits.slice(0, 80).padEnd(80, "0")) * SCALE) / 10n ** 79n;
    // ln(m) = 2 atanh((m-1)/(m+1)), m in [1,10): argument up to 9/11, slow but ok
    const lnM = 2n * atanh(((mFixed - SCALE) * SCALE) / (mFixed + SCALE));
    const lnN = lnM + k * ln10;
    // log10(n!) = n (ln n - 1)/ln10 + (ln(2 pi n))/(2 ln10) + 1/(12 n ln10)
    // Compute as a scaled integer: value * SCALE.
    const term1 = (n * (lnN - SCALE) * SCALE) / ln10; // n*(ln n -1)/ln10 * SCALE
    const term2 = ((ln2 + lnPi + lnN) * SCALE) / (2n * ln10);
    const total = term1 + term2; // 1/(12n ln10) is below scale for n > 10^150, tiny otherwise
    const intPart = total / SCALE;
    const frac = total % SCALE;
    // mantissa = 10^frac; compute via exp(frac * ln10) series in fixed point
    const x = (frac * ln10) / SCALE; // fixed-point in [0, ln10)
    let expSum = SCALE, expTerm = SCALE;
    for (let i = 1n; expTerm > 0n; i++) {
        expTerm = (expTerm * x) / SCALE / i;
        expSum += expTerm;
        tick();
    }
    const mantissa = expSum; // in [1,10) fixed-point
    const firstDigits = mantissa.toString().padStart(161, "0").slice(0, 30);
    void div;
    return { firstDigits, numberLength: intPart + 1n };
}
