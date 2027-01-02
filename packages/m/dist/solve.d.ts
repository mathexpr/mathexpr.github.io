import { Poly } from "./poly.ts";
import { Rat } from "./rat.ts";
export interface Solution {
    tex: string;
    text: string;
}
export declare function solutionFromLines(texLines: string[], textLines: string[]): Solution;
export interface RootExpression {
    tex: string;
    text: string;
    multiplicity: number;
}
export declare function cubicRootExpressions(a: Poly, b: Poly, c: Poly, d: Poly): RootExpression[];
export declare function quarticRootExpressions(a: Poly, b: Poly, c: Poly, d: Poly, e: Poly): RootExpression[];
export declare function numericRoots(coeffsIn: Rat[], v: string): Solution & {
    complete: boolean;
};
export declare function symbolicSolve(diff: Poly): Solution | null;
