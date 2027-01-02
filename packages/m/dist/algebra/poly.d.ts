import { Rat } from "./rat.ts";
export type Mono = Map<string, number>;
export declare function monoKey(m: Mono): string;
export declare function parseKey(key: string): Mono;
export declare class Poly {
    terms: Map<string, Rat>;
    static zero(): Poly;
    static constant(c: Rat): Poly;
    static variable(name: string): Poly;
    clone(): Poly;
    isZero(): boolean;
    constantValue(): Rat | null;
    variables(): string[];
    degree(): number;
    private addTerm;
    add(o: Poly): Poly;
    neg(): Poly;
    sub(o: Poly): Poly;
    scale(c: Rat): Poly;
    mul(o: Poly): Poly;
    pow(k: number): Poly;
    derivative(v: string): Poly;
    integral(v: string): Poly;
    sortedTerms(): [string, Rat][];
    toString(): string;
    tex(): string;
}
