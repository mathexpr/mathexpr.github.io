import type { Ast } from "../language/ast.ts";
import { Poly } from "../algebra/poly.ts";
import { Rat } from "../algebra/rat.ts";
export interface Complex {
    re: number;
    im: number;
}
export interface Gaussian {
    re: Rat;
    im: Rat;
}
export declare function gammaComplex(z: Complex): Complex | null;
export declare function factorialComplex(z: Complex): Complex | null;
export declare function complexValue(a: Ast, env?: ReadonlyMap<string, number>): Complex | null;
export declare function gaussianValue(p: Poly): Gaussian | null;
export declare function gaussianPoly(g: Gaussian): Poly;
export declare function gaussianDiv(x: Gaussian, y: Gaussian): Gaussian;
export declare function formatGaussian(g: Gaussian): {
    tex: string;
    text: string;
};
export declare function formatComplex(z: Complex): string;
export declare function sqrtGaussianValue(g: Gaussian): Gaussian | null;
export declare function sqrtRatParts(r: Rat): {
    coeff: Rat;
    radicand: bigint;
};
export declare function sqrtGaussianExact(g: Gaussian): {
    tex: string;
    text: string;
};
