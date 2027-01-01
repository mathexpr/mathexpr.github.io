import type { Ast } from "./ast.ts";
import { type Poly } from "./poly.ts";
export declare function quadraticRoots(p: Poly, v: string): string | null;
export declare function mainVariable(vars: Iterable<string>): string | null;
export declare function astDerivative(a: Ast, v: string): Ast;
export declare function simplifyAst(a: Ast): Ast;
