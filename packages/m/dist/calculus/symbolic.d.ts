import type { Ast } from "../language/ast.ts";
import { Poly } from "../algebra/poly.ts";
export interface RootLines {
    texLines: string[];
    textLines: string[];
}
export declare function quadraticRoots(p: Poly, v: string): RootLines | null;
export declare function mainVariable(vars: Iterable<string>): string | null;
export declare function astDerivative(a: Ast, v: string): Ast;
export declare function simplifyAst(a: Ast): Ast;
export declare function astIntegral(a: Ast, v: string): Ast | null;
