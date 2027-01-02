import { CasError } from "../core/budget.ts";

// ---------- exact rationals ----------
export function bgcd(a: bigint, b: bigint): bigint {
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
  n: bigint;
  d: bigint;
  constructor(n: bigint, d: bigint = 1n) {
    this.n = n;
    this.d = d;
    if (d === 0n) throw new CasError("division by zero");
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = bgcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
  }
  static of(n: bigint | number): Rat {
    return new Rat(BigInt(n));
  }
  add(o: Rat): Rat {
    return new Rat(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o: Rat): Rat {
    return new Rat(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o: Rat): Rat {
    return new Rat(this.n * o.n, this.d * o.d);
  }
  div(o: Rat): Rat {
    if (o.n === 0n) throw new CasError("division by zero");
    return new Rat(this.n * o.d, this.d * o.n);
  }
  neg(): Rat {
    return new Rat(-this.n, this.d);
  }
  pow(k: number): Rat {
    // Time-budget guard: a single BigInt power cannot be
    // interrupted by tick points, so an expansion beyond
    // ~10^7 digits, which cannot finish within the
    // per-section budget, is refused before it starts.
    const bits = Math.max(
      (this.n < 0n ? -this.n : this.n).toString(2).length,
      this.d.toString(2).length,
    );
    if (Math.abs(k) * (bits - 1) * Math.log10(2) > 10000000)
      throw new CasError("power expansion over time budget");
    if (k >= 0) return new Rat(this.n ** BigInt(k), this.d ** BigInt(k));
    if (this.n === 0n) throw new CasError("division by zero");
    return new Rat(this.d ** BigInt(-k), this.n ** BigInt(-k));
  }
  isZero(): boolean {
    return this.n === 0n;
  }
  isOne(): boolean {
    return this.n === 1n && this.d === 1n;
  }
  sign(): number {
    return this.n > 0n ? 1 : this.n < 0n ? -1 : 0;
  }
  toNumber(): number {
    return Number(this.n) / Number(this.d);
  }
  toString(): string {
    return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`;
  }
  tex(): string {
    if (this.d === 1n) return `${this.n}`;
    const s = this.n < 0n ? "-" : "";
    return `${s}\\frac{${this.n < 0n ? -this.n : this.n}}{${this.d}}`;
  }
}
export const R0 = Rat.of(0),
  R1 = Rat.of(1);
