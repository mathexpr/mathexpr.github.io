import { Poly } from "./poly.ts";
import { Rat } from "./rat.ts";
export interface Solution {
    tex: string;
    text: string;
}
export declare function numericRoots(coeffsIn: Rat[], v: string): Solution & {
    complete: boolean;
};
export declare function symbolicSolve(diff: Poly): Solution | null;
