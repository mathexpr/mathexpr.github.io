import type { Ast } from "../language/ast.ts";
import type { Pod } from "./schema.ts";
export type { CasResult, Pod } from "./schema.ts";
export declare function derivativePod(v: string, exprTex: string, exprText: string, resultTex: string, resultText: string): Pod;
export declare function integralPod(v: string, exprTex: string, exprText: string, resultTex: string, resultText: string): Pod;
export declare function freeVariables(a: Ast, out?: Set<string>): Set<string>;
