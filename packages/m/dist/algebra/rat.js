import { CasError, MAX_COEFF_BITS } from "../core/budget.js";
// ---------- exact rationals ----------
export function bgcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) {
        const t = a % b;
        a = b;
        b = t;
    }
    return a;
}
export class Rat {
    n;
    d;
    constructor(n, d = 1n) {
        this.n = n;
        this.d = d;
        if (d === 0n)
            throw new CasError("division by zero");
        if (d < 0n) {
            n = -n;
            d = -d;
        }
        const g = bgcd(n, d) || 1n;
        this.n = n / g;
        this.d = d / g;
        if (this.n.toString(2).length > MAX_COEFF_BITS || this.d.toString(2).length > MAX_COEFF_BITS)
            throw new CasError("coefficient too large");
    }
    static of(n) {
        return new Rat(BigInt(n));
    }
    add(o) {
        return new Rat(this.n * o.d + o.n * this.d, this.d * o.d);
    }
    sub(o) {
        return new Rat(this.n * o.d - o.n * this.d, this.d * o.d);
    }
    mul(o) {
        return new Rat(this.n * o.n, this.d * o.d);
    }
    div(o) {
        if (o.n === 0n)
            throw new CasError("division by zero");
        return new Rat(this.n * o.d, this.d * o.n);
    }
    neg() {
        return new Rat(-this.n, this.d);
    }
    pow(k) {
        if (k >= 0)
            return new Rat(this.n ** BigInt(k), this.d ** BigInt(k));
        if (this.n === 0n)
            throw new CasError("division by zero");
        return new Rat(this.d ** BigInt(-k), this.n ** BigInt(-k));
    }
    isZero() {
        return this.n === 0n;
    }
    isOne() {
        return this.n === 1n && this.d === 1n;
    }
    sign() {
        return this.n > 0n ? 1 : this.n < 0n ? -1 : 0;
    }
    toNumber() {
        return Number(this.n) / Number(this.d);
    }
    toString() {
        return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`;
    }
    tex() {
        if (this.d === 1n)
            return `${this.n}`;
        const s = this.n < 0n ? "-" : "";
        return `${s}\\frac{${this.n < 0n ? -this.n : this.n}}{${this.d}}`;
    }
}
export const R0 = Rat.of(0), R1 = Rat.of(1);
