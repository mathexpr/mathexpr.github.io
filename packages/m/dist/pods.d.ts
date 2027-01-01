import type { Ast } from "./ast.ts";
export interface Pod {
    title: string;
    tex: string;
    text: string;
    plot?: {
        x: number;
        y: number;
    }[];
}
export interface CasResult {
    ok: boolean;
    pods: Pod[];
    error?: string;
}
export declare function derivativePod(v: string, exprTex: string, exprText: string, resultTex: string, resultText: string): Pod;
export declare function integralPod(v: string, exprTex: string, exprText: string, resultTex: string, resultText: string): Pod;
export declare function freeVariables(a: Ast, out?: Set<string>): Set<string>;
