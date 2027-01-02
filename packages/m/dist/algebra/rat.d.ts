export declare function bgcd(a: bigint, b: bigint): bigint;
export declare class Rat {
    n: bigint;
    d: bigint;
    constructor(n: bigint, d?: bigint);
    static of(n: bigint | number): Rat;
    add(o: Rat): Rat;
    sub(o: Rat): Rat;
    mul(o: Rat): Rat;
    div(o: Rat): Rat;
    neg(): Rat;
    pow(k: number): Rat;
    isZero(): boolean;
    isOne(): boolean;
    sign(): number;
    toNumber(): number;
    toString(): string;
    tex(): string;
}
export declare const R0: Rat, R1: Rat;
