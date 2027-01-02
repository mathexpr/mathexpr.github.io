import { type Complex } from "./complex.ts";
import { Rat } from "../algebra/rat.ts";
export declare function bernoulli(n: number): Rat;
export interface ZetaExact {
    tex: string;
    text: string;
    coeff: Rat;
    power: number;
}
export declare function zetaExact(arg: Rat): ZetaExact | "pole" | null;
export declare function zetaComplex(s: Complex): Complex | null;
