import { Poly } from "../algebra/poly.ts";
export interface EigenValue {
    tex: string;
    text: string;
    multiplicity: number;
    approx?: {
        re: number;
        im: number;
    };
}
export interface EigenPair {
    eigenvalue: EigenValue;
    eigenvector: {
        tex: string;
        text: string;
        approx?: {
            re: number;
            im: number;
        }[];
    } | null;
    note?: string;
}
export interface EigenResult {
    characteristicPolynomial: {
        tex: string;
        text: string;
    };
    eigenvalues: EigenValue[];
    pairs: EigenPair[];
    note?: string;
}
export declare function parseMatrix(input: string): Poly[][];
export declare function matrixDeterminant(m: Poly[][]): Poly;
export declare function characteristicPolynomial(rows: Poly[][]): Poly;
export declare function eigen(rows: Poly[][]): EigenResult;
export interface MatrixValue {
    rows: Poly[][];
    tex: string;
    text: string;
}
export declare function evalMatrixExpression(input: string): MatrixValue | null;
